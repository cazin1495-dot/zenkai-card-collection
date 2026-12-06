BEGIN;

SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '120s';

SELECT pg_advisory_xact_lock(6756,21);
SELECT pg_advisory_xact_lock(6756,26);

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM auth.users)
       OR EXISTS (SELECT 1 FROM public.profiles)
       OR EXISTS (SELECT 1 FROM public.market_listings)
       OR EXISTS (SELECT 1 FROM public.user_cards)
    THEN
        RAISE EXCEPTION 'Beta2 doit etre vide';
    END IF;
END;
$$;

-- 1. Plafond absolu du solde disponible.

ALTER TABLE public.profiles
ADD CONSTRAINT profiles_coins_safe_max
CHECK (coins <= 9007199254740991);

-- 2. Index des engagements financiers.

CREATE INDEX market_zen_incoming_idx
ON public.market_listings(seller_id)
WHERE status = 'active'
  AND auction_bid IS NOT NULL;

CREATE INDEX market_zen_reserved_idx
ON public.market_listings(auction_bidder_id)
WHERE status = 'active'
  AND auction_bid IS NOT NULL;

-- 3. Total des engagements financiers.

CREATE FUNCTION zenkai_private.zen_commitments(
    _user_id uuid
)
RETURNS numeric
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
    SELECT
        COALESCE((
            SELECT sum(auction_bid)
            FROM public.market_listings
            WHERE status = 'active'
              AND auction_bidder_id = _user_id
        ),0)
        +
        COALESCE((
            SELECT sum(auction_bid)
            FROM public.market_listings
            WHERE status = 'active'
              AND seller_id = _user_id
        ),0);
$$;

CREATE FUNCTION zenkai_private.assert_zen_capacity(
    _user_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    balance bigint;
BEGIN
    SELECT coins INTO balance
    FROM public.profiles
    WHERE id = _user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN;
    END IF;

    IF balance::numeric
        + zenkai_private.zen_commitments(_user_id)
        > 9007199254740991::numeric
    THEN
        RAISE EXCEPTION
            'Plafond Zen engagements depasse'
            USING ERRCODE = '23514';
    END IF;
END;
$$;

-- 4. Verification a la fin des transactions.
-- Les remboursements peuvent etre effectues avant
-- la liberation effective des reservations.

CREATE FUNCTION zenkai_private.check_profile_zen_capacity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF NEW.coins IS NOT DISTINCT FROM OLD.coins THEN
            RETURN NULL;
        END IF;
    END IF;

    PERFORM zenkai_private.assert_zen_capacity(NEW.id);

    RETURN NULL;
END;
$$;

CREATE FUNCTION zenkai_private.check_market_zen_capacity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    ids uuid[] := ARRAY[]::uuid[];
    participant uuid;
BEGIN
    IF TG_OP <> 'INSERT' THEN
        ids := ids || ARRAY[
            OLD.seller_id,
            OLD.auction_bidder_id
        ];
    END IF;

    IF TG_OP <> 'DELETE' THEN
        ids := ids || ARRAY[
            NEW.seller_id,
            NEW.auction_bidder_id
        ];
    END IF;

    FOR participant IN
        SELECT DISTINCT x
        FROM unnest(ids) AS x
        WHERE x IS NOT NULL
        ORDER BY x
    LOOP
        PERFORM zenkai_private.assert_zen_capacity(
            participant
        );
    END LOOP;

    RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER zen_capacity_profile
AFTER INSERT OR UPDATE ON public.profiles
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION
zenkai_private.check_profile_zen_capacity();

CREATE CONSTRAINT TRIGGER zen_capacity_market
AFTER INSERT OR UPDATE OR DELETE
ON public.market_listings
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION
zenkai_private.check_market_zen_capacity();

-- 5. Conservation des recompenses automatiques
-- qui ne peuvent pas encore etre creditees.

CREATE TABLE zenkai_private.pending_zen_rewards (
    user_id uuid PRIMARY KEY
        REFERENCES public.profiles(id)
        ON DELETE CASCADE,

    amount numeric NOT NULL
        CHECK (amount > 0 AND scale(amount) = 0),

    updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE zenkai_private.pending_zen_rewards
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
zenkai_private.pending_zen_rewards
FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION zenkai_private.allocate_reward_zen(
    _user_id uuid,
    _reward bigint,
    _coins bigint
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    credited bigint;
    remaining bigint;
BEGIN
    IF _reward IS NULL
       OR _reward < 0
       OR _coins IS NULL
       OR _coins < 0
       OR _coins > 9007199254740991
    THEN
        RAISE EXCEPTION 'Recompense Zen invalide';
    END IF;

    credited := LEAST(
        _reward::numeric,
        GREATEST(
            0::numeric,
            9007199254740991::numeric
                - _coins
                - zenkai_private.zen_commitments(
                    _user_id
                )
        )
    )::bigint;

    remaining := _reward - credited;

    IF remaining > 0 THEN
        INSERT INTO zenkai_private.pending_zen_rewards AS r(
            user_id,amount,updated_at
        )
        VALUES (
            _user_id,remaining,clock_timestamp()
        )
        ON CONFLICT (user_id)
        DO UPDATE SET
            amount = r.amount + EXCLUDED.amount,
            updated_at = clock_timestamp();
    END IF;

    RETURN credited;
END;
$$;

-- 6. Adapter les recompenses automatiques existantes.
-- Aucun montant ni seuil de progression modifie.

DO $patch$
DECLARE
    src text;
    old_code text;
    new_code text;
BEGIN
    src := pg_get_functiondef(
        'zenkai_private.award_xp(uuid,bigint)'
        ::regprocedure
    );

    old_code := 'p.coins := p.coins + reward.zen;';

    new_code := $code$p.coins := p.coins
            + zenkai_private.allocate_reward_zen(
                _user_id,reward.zen,p.coins
            );$code$;

    IF length(src) - length(
        replace(src,old_code,'')
    ) <> length(old_code) THEN
        RAISE EXCEPTION 'Moteur XP inattendu';
    END IF;

    EXECUTE replace(src,old_code,new_code);

    RAISE NOTICE 'OK - Gains de niveau proteges';

    src := pg_get_functiondef(
        'zenkai_private.grant_secret(uuid,text)'
        ::regprocedure
    );

    old_code := 'SET coins = coins + reward.zen';

    new_code := $code$SET coins = coins
        + zenkai_private.allocate_reward_zen(
            _user_id,reward.zen,coins
        )$code$;

    IF length(src) - length(
        replace(src,old_code,'')
    ) <> length(old_code) THEN
        RAISE EXCEPTION 'Moteur secret inattendu';
    END IF;

    EXECUTE replace(src,old_code,new_code);

    RAISE NOTICE 'OK - Recompenses secretes protegees';
END;
$patch$;

-- 7. Recuperation des recompenses en attente.

CREATE FUNCTION public.claim_pending_zen()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    balance bigint;
    pending numeric;
    credited bigint;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    SELECT coins INTO balance
    FROM public.profiles
    WHERE id = u
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Profil introuvable';
    END IF;

    SELECT amount INTO pending
    FROM zenkai_private.pending_zen_rewards
    WHERE user_id = u
    FOR UPDATE;

    pending := COALESCE(pending,0);

    credited := LEAST(
        pending,
        GREATEST(
            0::numeric,
            9007199254740991::numeric
                - balance
                - zenkai_private.zen_commitments(u)
        )
    )::bigint;

    IF credited > 0 THEN
        UPDATE public.profiles
        SET coins = coins + credited
        WHERE id = u;

        pending := pending - credited;

        IF pending = 0 THEN
            DELETE FROM zenkai_private.pending_zen_rewards
            WHERE user_id = u;
        ELSE
            UPDATE zenkai_private.pending_zen_rewards
            SET amount = pending,
                updated_at = clock_timestamp()
            WHERE user_id = u;
        END IF;
    END IF;

    RETURN jsonb_build_object(
        'credited',credited,
        'coins',balance + credited,
        'pending',pending::text
    );
END;
$$;

CREATE FUNCTION public.pending_zen_state()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    pending numeric;
BEGIN
    IF u IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = u
    ) THEN
        RAISE EXCEPTION 'Profil introuvable'
            USING ERRCODE = '42501';
    END IF;

    SELECT amount INTO pending
    FROM zenkai_private.pending_zen_rewards
    WHERE user_id = u;

    RETURN jsonb_build_object(
        'pending',COALESCE(pending,0)::text
    );
END;
$$;

REVOKE ALL ON FUNCTION
    zenkai_private.zen_commitments(uuid),
    zenkai_private.assert_zen_capacity(uuid),
    zenkai_private.check_profile_zen_capacity(),
    zenkai_private.check_market_zen_capacity(),
    zenkai_private.allocate_reward_zen(uuid,bigint,bigint)
FROM PUBLIC,anon,authenticated,service_role;

REVOKE ALL ON FUNCTION
    public.claim_pending_zen(),
    public.pending_zen_state()
FROM PUBLIC,anon,authenticated,service_role;

GRANT EXECUTE ON FUNCTION
    public.claim_pending_zen(),
    public.pending_zen_state()
TO authenticated;

-- 8. Tests temporaires.

SAVEPOINT tests_029g;

DO $$
DECLARE
    a uuid := gen_random_uuid();
    b uuid := gen_random_uuid();
    c uuid := gen_random_uuid();

    copy_a uuid := gen_random_uuid();
    copy_c uuid := gen_random_uuid();

    ceiling bigint := 9007199254740991;

    listing_a uuid;
    listing_c uuid;

    pending_before numeric;
    r jsonb;
BEGIN
    INSERT INTO auth.users(id,email)
    VALUES
        (a,a::text || '@test029g.invalid'),
        (b,b::text || '@test029g.invalid'),
        (c,c::text || '@test029g.invalid');

    INSERT INTO public.user_cards(id,user_id,card_id)
    VALUES
        (copy_a,a,'pc5-chousou'),
        (copy_c,c,'pc5-chousou');

    PERFORM zenkai_private.record_discovery(
        b,'pc5-chousou'
    );

    UPDATE public.profiles
    SET coins = 1000
    WHERE id IN (a,b,c);

    -- Test du plafond absolu.

    BEGIN
        UPDATE public.profiles
        SET coins = ceiling + 1
        WHERE id = a;

        RAISE EXCEPTION 'TEST - Plafond absolu absent';

    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE 'OK - Plafond absolu applique';
    END;

    UPDATE public.profiles
    SET coins = ceiling - 100
    WHERE id = a;

    PERFORM set_config(
        'request.jwt.claims','{}',true
    );

    PERFORM set_config(
        'request.jwt.claim.sub',a::text,true
    );

    listing_a := (
        public.create_market_auction(
            copy_a,100,60,NULL::bigint,
            gen_random_uuid()
        )->>'id'
    )::uuid;

    PERFORM set_config(
        'request.jwt.claim.sub',b::text,true
    );

    PERFORM public.place_market_bid(
        listing_a,100,gen_random_uuid()
    );

    SET CONSTRAINTS
        public.zen_capacity_profile,
        public.zen_capacity_market
    IMMEDIATE;

    SET CONSTRAINTS
        public.zen_capacity_profile,
        public.zen_capacity_market
    DEFERRED;

    -- Le vendeur doit conserver une marge
    -- permettant de recevoir ses 100 Zen.

    BEGIN
        UPDATE public.profiles
        SET coins = coins + 1
        WHERE id = a;

        SET CONSTRAINTS
            public.zen_capacity_profile,
            public.zen_capacity_market
        IMMEDIATE;

        RAISE EXCEPTION 'TEST - Recette non protegee';

    EXCEPTION WHEN check_violation THEN
        IF SQLERRM <> 'Plafond Zen engagements depasse' THEN
            RAISE;
        END IF;

        RAISE NOTICE 'OK - Recette du vendeur protegee';
    END;

    SET CONSTRAINTS
        public.zen_capacity_profile,
        public.zen_capacity_market
    DEFERRED;

    -- Refuser une surenchere que le vendeur
    -- ne pourrait pas encaisser.

    BEGIN
        PERFORM set_config(
            'request.jwt.claim.sub',c::text,true
        );

        PERFORM public.place_market_bid(
            listing_a,150,gen_random_uuid()
        );

        SET CONSTRAINTS
            public.zen_capacity_profile,
            public.zen_capacity_market
        IMMEDIATE;

        RAISE EXCEPTION 'TEST - Surenchere hors plafond';

    EXCEPTION WHEN check_violation THEN
        IF SQLERRM <> 'Plafond Zen engagements depasse' THEN
            RAISE;
        END IF;

        RAISE NOTICE 'OK - Surenchere hors plafond refusee';
    END;

    SET CONSTRAINTS
        public.zen_capacity_profile,
        public.zen_capacity_market
    DEFERRED;

    IF (
        SELECT coins FROM public.profiles WHERE id = b
    ) IS DISTINCT FROM 900::bigint
    OR (
        SELECT coins FROM public.profiles WHERE id = c
    ) IS DISTINCT FROM 1000::bigint
    OR NOT EXISTS (
        SELECT 1 FROM public.market_listings
        WHERE id = listing_a
          AND auction_bid = 100
          AND auction_bidder_id = b
    ) THEN
        RAISE EXCEPTION 'Surenchere partiellement appliquee';
    END IF;

    RAISE NOTICE 'OK - Aucun debit lors du refus';

    -- Placer B exactement au plafond
    -- en tenant compte de sa reservation.

    UPDATE public.profiles
    SET coins = ceiling - 100
    WHERE id = b;

    BEGIN
        UPDATE public.profiles
        SET coins = coins + 1
        WHERE id = b;

        SET CONSTRAINTS
            public.zen_capacity_profile,
            public.zen_capacity_market
        IMMEDIATE;

        RAISE EXCEPTION 'TEST - Reservation non protegee';

    EXCEPTION WHEN check_violation THEN
        IF SQLERRM <> 'Plafond Zen engagements depasse' THEN
            RAISE;
        END IF;

        RAISE NOTICE 'OK - Reservation encherisseur protegee';
    END;

    SET CONSTRAINTS
        public.zen_capacity_profile,
        public.zen_capacity_market
    DEFERRED;

    -- Recompense automatique sans place disponible.

    PERFORM zenkai_private.grant_secret(a,'zero');

    SELECT amount INTO pending_before
    FROM zenkai_private.pending_zen_rewards
    WHERE user_id = a;

    IF pending_before IS NULL
       OR pending_before < (
           SELECT zen
           FROM zenkai_private.secret_rewards
           WHERE secret_id = 'zero'
       )
       OR (
           SELECT coins FROM public.profiles WHERE id = a
       ) IS DISTINCT FROM ceiling - 100
    THEN
        RAISE EXCEPTION 'Recompense automatique perdue';
    END IF;

    RAISE NOTICE 'OK - Recompense excedentaire conservee';

    -- Finaliser une enchere au plafond du vendeur.

    UPDATE public.market_listings
    SET auction_ends_at = clock_timestamp()
        - interval '1 second'
    WHERE id = listing_a;

    PERFORM set_config(
        'request.jwt.claim.sub',a::text,true
    );

    PERFORM public.settle_market_auction(listing_a);

    IF (
        SELECT coins FROM public.profiles WHERE id = a
    ) IS DISTINCT FROM ceiling
    OR (
        SELECT user_id FROM public.user_cards
        WHERE id = copy_a
    ) IS DISTINCT FROM b
    OR NOT EXISTS (
        SELECT 1 FROM public.market_listings
        WHERE id = listing_a
          AND status = 'sold'
          AND auction_final_price = 100
    ) THEN
        RAISE EXCEPTION 'Finalisation au plafond incorrecte';
    END IF;

    RAISE NOTICE 'OK - Enchere finalisee au plafond';

    -- Nouvelle enchere avec remboursement
    -- du precedent encherisseur au plafond.

    UPDATE public.profiles
    SET coins = 1000
    WHERE id = b;

    PERFORM set_config(
        'request.jwt.claim.sub',c::text,true
    );

    listing_c := (
        public.create_market_auction(
            copy_c,100,60,NULL::bigint,
            gen_random_uuid()
        )->>'id'
    )::uuid;

    PERFORM set_config(
        'request.jwt.claim.sub',b::text,true
    );

    PERFORM public.place_market_bid(
        listing_c,100,gen_random_uuid()
    );

    UPDATE public.profiles
    SET coins = ceiling - 100
    WHERE id = b;

    PERFORM set_config(
        'request.jwt.claim.sub',a::text,true
    );

    PERFORM public.place_market_bid(
        listing_c,150,gen_random_uuid()
    );

    IF (
        SELECT coins FROM public.profiles WHERE id = b
    ) IS DISTINCT FROM ceiling THEN
        RAISE EXCEPTION 'Remboursement au plafond incorrect';
    END IF;

    RAISE NOTICE 'OK - Surenchere et remboursement au plafond';

    -- Supprimer le vendeur et rembourser A.

    PERFORM set_config(
        'request.jwt.claim.sub','',true
    );

    DELETE FROM auth.users WHERE id = c;

    IF (
        SELECT coins FROM public.profiles WHERE id = a
    ) IS DISTINCT FROM ceiling THEN
        RAISE EXCEPTION 'Remboursement suppression incorrect';
    END IF;

    RAISE NOTICE 'OK - Suppression et remboursement au plafond';

    -- Recuperation partielle des gains en attente.

    PERFORM set_config(
        'request.jwt.claim.sub',a::text,true
    );

    r := public.claim_pending_zen();

    IF (r->>'credited')::bigint <> 0 THEN
        RAISE EXCEPTION 'Credit sans capacite disponible';
    END IF;

    UPDATE public.profiles
    SET coins = ceiling - 50
    WHERE id = a;

    r := public.claim_pending_zen();

    IF (r->>'credited')::bigint <> 50
       OR (r->>'coins')::bigint <> ceiling
       OR (r->>'pending')::numeric
          IS DISTINCT FROM pending_before - 50
    THEN
        RAISE EXCEPTION 'Recuperation partielle incorrecte';
    END IF;

    r := public.claim_pending_zen();

    IF (r->>'credited')::bigint <> 0 THEN
        RAISE EXCEPTION 'Double credit detecte';
    END IF;

    RAISE NOTICE 'OK - Gains recuperes sans double credit';

    SET CONSTRAINTS ALL IMMEDIATE;

    RAISE NOTICE 'OK - Tous les engagements respectent le plafond';
END;
$$;

ROLLBACK TO SAVEPOINT tests_029g;
RELEASE SAVEPOINT tests_029g;

-- 9. Verification des permissions et des donnees.

DO $$
BEGIN
    IF has_table_privilege(
        'authenticated',
        'zenkai_private.pending_zen_rewards',
        'INSERT,UPDATE,DELETE'
    ) OR has_function_privilege(
        'authenticated',
        'zenkai_private.allocate_reward_zen(uuid,bigint,bigint)',
        'EXECUTE'
    ) OR has_function_privilege(
        'anon',
        'public.claim_pending_zen()',
        'EXECUTE'
    ) OR NOT has_function_privilege(
        'authenticated',
        'public.claim_pending_zen()',
        'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'Permissions financieres invalides';
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users)
       OR EXISTS (SELECT 1 FROM public.profiles)
       OR EXISTS (SELECT 1 FROM public.user_cards)
       OR EXISTS (SELECT 1 FROM public.market_listings)
       OR EXISTS (
           SELECT 1
           FROM zenkai_private.pending_zen_rewards
       )
       OR EXISTS (
           SELECT 1
           FROM zenkai_private.auction_bid_receipts
       )
       OR EXISTS (
           SELECT 1
           FROM zenkai_private.notification_events
       ) THEN
        RAISE EXCEPTION 'Donnees de test residuelles';
    END IF;

    IF (SELECT count(*) FROM public.cards) <> 6756
       OR (SELECT count(*) FROM public.market_card_prices)
          <> 6748 THEN
        RAISE EXCEPTION 'Catalogue ou Bourse inattendus';
    END IF;

    RAISE NOTICE 'OK - Permissions financieres protegees';
    RAISE NOTICE 'OK - Toutes les donnees de test annulees';
    RAISE NOTICE 'OK - Catalogue et Bourse preserves';
END;
$$;

SELECT
    (SELECT count(*) FROM auth.users) AS comptes,
    (SELECT count(*) FROM public.user_cards) AS copies,
    (SELECT count(*) FROM public.cards) AS cartes,
    (SELECT count(*) FROM public.market_card_prices) AS prix;

COMMIT;
