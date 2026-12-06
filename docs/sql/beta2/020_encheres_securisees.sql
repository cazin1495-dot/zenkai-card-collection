BEGIN;

DO $$
BEGIN
    IF to_regprocedure(
        'public.buy_market_listing(uuid,bigint)'
    ) IS NULL THEN
        RAISE EXCEPTION 'Script 019 manquant';
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users)
       OR EXISTS (SELECT 1 FROM public.market_listings) THEN
        RAISE EXCEPTION 'La Beta 2 doit encore etre vierge';
    END IF;

    IF (SELECT count(*) FROM public.cards) <> 6756 THEN
        RAISE EXCEPTION 'Catalogue incorrect';
    END IF;
END;
$$;

-- Extension du marche existant.

ALTER TABLE public.market_listings
    ADD COLUMN kind text NOT NULL DEFAULT 'fixed',
    ADD COLUMN auction_ends_at timestamptz,
    ADD COLUMN buyout_price bigint,
    ADD COLUMN auction_bid bigint,
    ADD COLUMN auction_bidder_id uuid
        REFERENCES public.profiles(id) ON DELETE RESTRICT,
    ADD COLUMN auction_bid_count bigint NOT NULL DEFAULT 0,
    ADD COLUMN auction_final_price bigint;

ALTER TABLE public.market_listings
ADD CONSTRAINT market_auction_valid CHECK (
    auction_bid_count BETWEEN 0 AND 9007199254740991
    AND (
        (
            kind = 'fixed'
            AND auction_ends_at IS NULL
            AND buyout_price IS NULL
            AND auction_bid IS NULL
            AND auction_bidder_id IS NULL
            AND auction_bid_count = 0
            AND auction_final_price IS NULL
        )
        OR (
            kind = 'auction'
            AND auction_ends_at IS NOT NULL
            AND (
                buyout_price IS NULL
                OR buyout_price BETWEEN
                    price + 1 AND 9007199254740991
            )
            AND (
                (
                    status = 'active'
                    AND auction_final_price IS NULL
                    AND (
                        (
                            auction_bid IS NULL
                            AND auction_bidder_id IS NULL
                            AND auction_bid_count = 0
                        )
                        OR (
                            auction_bid IS NOT NULL
                            AND auction_bidder_id IS NOT NULL
                            AND auction_bidder_id <> seller_id
                            AND auction_bid BETWEEN
                                price AND 9007199254740991
                            AND auction_bid_count > 0
                            AND (
                                buyout_price IS NULL
                                OR auction_bid < buyout_price
                            )
                        )
                    )
                )
                OR (
                    status = 'sold'
                    AND auction_bid IS NULL
                    AND auction_bidder_id IS NULL
                    AND auction_final_price IS NOT NULL
                    AND auction_final_price BETWEEN
                        price AND 9007199254740991
                )
                OR (
                    status = 'cancelled'
                    AND auction_bid IS NULL
                    AND auction_bidder_id IS NULL
                    AND auction_final_price IS NULL
                    AND auction_bid_count = 0
                )
            )
        )
    )
);

CREATE INDEX market_auction_due_idx
ON public.market_listings(auction_ends_at,id)
WHERE kind = 'auction' AND status = 'active';

-- Recus des offres : protection contre les repetitions.

CREATE TABLE zenkai_private.auction_bid_receipts (
    user_id uuid NOT NULL
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    request_id uuid NOT NULL,
    listing_id uuid NOT NULL
        REFERENCES public.market_listings(id),
    amount bigint NOT NULL,
    result jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id,request_id)
);

REVOKE ALL ON zenkai_private.auction_bid_receipts
FROM PUBLIC,anon,authenticated;

-- Conservation des fonctions du marche 019.
-- Elles deviennent internes pour empecher tout
-- contournement des regles des encheres.

ALTER FUNCTION public.create_market_listing(
    uuid,bigint,uuid
) SET SCHEMA zenkai_private;

ALTER FUNCTION public.buy_market_listing(
    uuid,bigint
) SET SCHEMA zenkai_private;

ALTER FUNCTION public.cancel_market_listing(
    uuid
) SET SCHEMA zenkai_private;

REVOKE ALL ON FUNCTION
    zenkai_private.create_market_listing(uuid,bigint,uuid),
    zenkai_private.buy_market_listing(uuid,bigint),
    zenkai_private.cancel_market_listing(uuid)
FROM PUBLIC,anon,authenticated;

-- Vente classique : compatibilite avec le script 019.

CREATE FUNCTION public.create_market_listing(
    _copy_id uuid,
    _price bigint,
    _request_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    PERFORM 1 FROM public.profiles
    WHERE id = u FOR UPDATE;

    IF EXISTS (
        SELECT 1 FROM public.market_listings
        WHERE seller_id = u
          AND request_id = _request_id
          AND kind <> 'fixed'
    ) THEN
        RAISE EXCEPTION 'Identifiant deja utilise';
    END IF;

    RETURN zenkai_private.create_market_listing(
        _copy_id,_price,_request_id
    );
END;
$$;

CREATE FUNCTION public.buy_market_listing(
    _listing_id uuid,
    _expected_price bigint
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.market_listings
        WHERE id = _listing_id AND kind = 'fixed'
    ) THEN
        RAISE EXCEPTION 'Annonce fixe indisponible';
    END IF;

    RETURN zenkai_private.buy_market_listing(
        _listing_id,_expected_price
    );
END;
$$;

CREATE FUNCTION public.cancel_market_listing(
    _listing_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.market_listings
        WHERE id = _listing_id AND kind = 'fixed'
    ) THEN
        RAISE EXCEPTION 'Annonce fixe indisponible';
    END IF;

    RETURN zenkai_private.cancel_market_listing(
        _listing_id
    );
END;
$$;

-- Calcul officiel de la surenchere.

CREATE FUNCTION zenkai_private.minimum_auction_bid(
    _start bigint,
    _bid bigint
)
RETURNS bigint
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
    SELECT CASE
        WHEN _bid IS NULL THEN _start
        ELSE _bid + greatest(
            50::bigint,
            ceil(_bid::numeric / 10)::bigint
        )
    END;
$$;

-- Verrouillage des profils avant l'annonce.
-- Toujours dans le meme ordre que les echanges.

CREATE FUNCTION zenkai_private.lock_auction(
    _listing_id uuid,
    _actor uuid
)
RETURNS public.market_listings
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    previous_row public.market_listings%ROWTYPE;
    current_row public.market_listings%ROWTYPE;
BEGIN
    SELECT * INTO previous_row
    FROM public.market_listings
    WHERE id = _listing_id
      AND kind = 'auction';

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Enchere indisponible';
    END IF;

    PERFORM 1
    FROM public.profiles
    WHERE id IN (
        previous_row.seller_id,
        previous_row.auction_bidder_id,
        _actor
    )
    ORDER BY id
    FOR UPDATE;

    IF NOT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = _actor
    ) THEN
        RAISE EXCEPTION 'Profil introuvable';
    END IF;

    SELECT * INTO STRICT current_row
    FROM public.market_listings
    WHERE id = _listing_id
    FOR UPDATE;

    IF current_row.auction_bidder_id
       IS DISTINCT FROM previous_row.auction_bidder_id THEN
        RAISE EXCEPTION 'Enchere modifiee, veuillez reessayer'
            USING ERRCODE = '40001';
    END IF;

    RETURN current_row;
END;
$$;

-- Creation d'une enchere.

CREATE FUNCTION public.create_market_auction(
    _copy_id uuid,
    _start_price bigint,
    _duration_minutes integer,
    _buyout_price bigint,
    _request_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    m public.market_listings%ROWTYPE;
    r jsonb;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _copy_id IS NULL
       OR _request_id IS NULL
       OR _duration_minutes IS NULL
       OR _duration_minutes NOT IN (
           60,360,720,1440,2880
       )
       OR _start_price IS NULL
       OR _start_price NOT BETWEEN
           1 AND 9007199254740991
       OR (
           _buyout_price IS NOT NULL
           AND (
               _buyout_price <= _start_price
               OR _buyout_price > 9007199254740991
           )
       ) THEN
        RAISE EXCEPTION 'Parametres enchere invalides'
            USING ERRCODE = '22023';
    END IF;

    PERFORM 1 FROM public.profiles
    WHERE id = u FOR UPDATE;

    SELECT * INTO m
    FROM public.market_listings
    WHERE seller_id = u
      AND request_id = _request_id;

    IF FOUND THEN
        IF m.kind <> 'auction'
           OR m.copy_id <> _copy_id
           OR m.price <> _start_price
           OR m.buyout_price
                IS DISTINCT FROM _buyout_price
           OR m.auction_ends_at - m.created_at
                IS DISTINCT FROM make_interval(
                    mins => _duration_minutes
                ) THEN
            RAISE EXCEPTION 'Identifiant deja utilise';
        END IF;

        RETURN to_jsonb(m);
    END IF;

    -- Reutilisation des protections du script 019.

    r := zenkai_private.create_market_listing(
        _copy_id,_start_price,_request_id
    );

    UPDATE public.market_listings
    SET kind = 'auction',
        auction_ends_at = created_at + make_interval(
            mins => _duration_minutes
        ),
        buyout_price = _buyout_price
    WHERE id = (r->>'id')::uuid
    RETURNING * INTO STRICT m;

    RETURN to_jsonb(m);
END;
$$;

-- Transfert final : aucune creation de Zen.
-- Le montant a deja ete reserve ou debite.

CREATE FUNCTION zenkai_private.finish_auction(
    _listing_id uuid,
    _winner uuid,
    _amount bigint
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    m public.market_listings%ROWTYPE;
    v_xp bigint;
BEGIN
    SELECT * INTO STRICT m
    FROM public.market_listings
    WHERE id = _listing_id
    FOR UPDATE;

    IF m.kind <> 'auction'
       OR m.status <> 'active'
       OR _winner IS NULL
       OR _winner = m.seller_id
       OR _amount IS NULL
       OR _amount < m.price THEN
        RAISE EXCEPTION 'Cloture invalide';
    END IF;

    UPDATE public.profiles
    SET coins = coins + _amount
    WHERE id = m.seller_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Vendeur introuvable';
    END IF;

    UPDATE public.market_listings
    SET status = 'sold',
        buyer_id = _winner,
        auction_final_price = _amount,
        auction_bid = NULL,
        auction_bidder_id = NULL,
        resolved_at = clock_timestamp()
    WHERE id = m.id
    RETURNING * INTO STRICT m;

    -- L'annonce est maintenant resolue.
    -- Le verrou de collection est libere.

    UPDATE public.user_cards
    SET user_id = _winner
    WHERE id = m.copy_id
      AND user_id = m.seller_id
      AND card_id = m.card_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Transfert incomplet';
    END IF;

    v_xp := zenkai_private.record_discovery(
        _winner,m.card_id
    );

    IF v_xp > 0 THEN
        PERFORM zenkai_private.award_xp(
            _winner,v_xp
        );
    END IF;

    RETURN to_jsonb(m) - 'request_id';
END;
$$;

-- Encherir ou acheter immediatement.

CREATE FUNCTION public.place_market_bid(
    _listing_id uuid,
    _amount bigint,
    _request_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    m public.market_listings%ROWTYPE;
    receipt zenkai_private.auction_bid_receipts%ROWTYPE;
    payable bigint;
    reserved bigint := 0;
    balance bigint;
    accepted_amount bigint;
    v_minimum bigint;
    immediate boolean;
    r jsonb;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _listing_id IS NULL
       OR _request_id IS NULL
       OR _amount IS NULL
       OR _amount NOT BETWEEN 1 AND 9007199254740991 THEN
        RAISE EXCEPTION 'Offre invalide'
            USING ERRCODE = '22023';
    END IF;

    m := zenkai_private.lock_auction(_listing_id,u);

    SELECT * INTO receipt
    FROM zenkai_private.auction_bid_receipts
    WHERE user_id = u
      AND request_id = _request_id;

    IF FOUND THEN
        IF receipt.listing_id <> _listing_id
           OR receipt.amount <> _amount THEN
            RAISE EXCEPTION 'Identifiant deja utilise';
        END IF;

        RETURN receipt.result;
    END IF;

    IF m.status <> 'active'
       OR clock_timestamp() >= m.auction_ends_at THEN
        RAISE EXCEPTION 'Enchere terminee';
    END IF;

    IF m.seller_id = u THEN
        RAISE EXCEPTION 'Auto-enchere interdite';
    END IF;

    PERFORM 1
    FROM public.cards c
    JOIN public.user_cards uc ON uc.card_id = c.id
    WHERE uc.id = m.copy_id
      AND uc.user_id = m.seller_id
      AND c.active
      AND lower(c.id) NOT LIKE 'noel-%'
      AND c.rarity NOT IN ('duo','transcendance')
      AND NOT c.is_transcendance
      AND NOT c.is_custom_transcendance
      AND NOT uc.transcended
    FOR SHARE OF c;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Carte indisponible';
    END IF;

    immediate := m.buyout_price IS NOT NULL
        AND _amount >= m.buyout_price;

    IF immediate THEN
        accepted_amount := m.buyout_price;
    ELSE
        accepted_amount := _amount;

        v_minimum := zenkai_private.minimum_auction_bid(
            m.price,m.auction_bid
        );

        IF accepted_amount < v_minimum THEN
            RAISE EXCEPTION 'Surenchere insuffisante';
        END IF;
    END IF;

    -- Ne debiter que la difference si le joueur
    -- augmente sa propre offre.

    IF m.auction_bidder_id = u THEN
        reserved := m.auction_bid;
    END IF;

    payable := accepted_amount - reserved;

    SELECT coins INTO STRICT balance
    FROM public.profiles WHERE id = u;

    IF balance < payable THEN
        RAISE EXCEPTION 'Solde de Zen insuffisant';
    END IF;

    -- Remboursement du precedent encherisseur.

    IF m.auction_bidder_id IS NOT NULL
       AND m.auction_bidder_id <> u THEN

        UPDATE public.profiles
        SET coins = coins + m.auction_bid
        WHERE id = m.auction_bidder_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Remboursement impossible';
        END IF;
    END IF;

    UPDATE public.profiles
    SET coins = coins - payable
    WHERE id = u;

    IF immediate THEN
        UPDATE public.market_listings
        SET auction_bid_count = auction_bid_count + 1
        WHERE id = m.id;

        r := zenkai_private.finish_auction(
            m.id,u,accepted_amount
        );

        IF balance = payable THEN
            PERFORM zenkai_private.grant_secret(u,'zero');
        END IF;
    ELSE
        UPDATE public.market_listings
        SET auction_bid = accepted_amount,
            auction_bidder_id = u,
            auction_bid_count = auction_bid_count + 1
        WHERE id = m.id
        RETURNING * INTO STRICT m;

        r := to_jsonb(m) - 'request_id';
    END IF;

    r := r || jsonb_build_object(
        'purchased',immediate,
        'amount',accepted_amount,
        'debited',payable
    );

    INSERT INTO zenkai_private.auction_bid_receipts (
        user_id,request_id,listing_id,amount,result
    )
    VALUES (
        u,_request_id,_listing_id,_amount,r
    );

    RETURN r;
END;
$$;

-- Achat immediat avec verification du prix.

CREATE FUNCTION public.buyout_market_auction(
    _listing_id uuid,
    _expected_price bigint,
    _request_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_price bigint;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    SELECT buyout_price INTO v_price
    FROM public.market_listings
    WHERE id = _listing_id
      AND kind = 'auction';

    IF NOT FOUND
       OR v_price IS NULL
       OR v_price IS DISTINCT FROM _expected_price THEN
        RAISE EXCEPTION 'Prix achat immediat invalide';
    END IF;

    RETURN public.place_market_bid(
        _listing_id,v_price,_request_id
    );
END;
$$;

-- Annulation : uniquement avant toute offre.

CREATE FUNCTION public.cancel_market_auction(
    _listing_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    m public.market_listings%ROWTYPE;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    m := zenkai_private.lock_auction(_listing_id,u);

    IF m.seller_id <> u THEN
        RAISE EXCEPTION 'Annulation interdite';
    END IF;

    IF m.status = 'cancelled' THEN
        RETURN to_jsonb(m);
    END IF;

    IF m.status <> 'active'
       OR m.auction_bid IS NOT NULL
       OR clock_timestamp() >= m.auction_ends_at THEN
        RAISE EXCEPTION 'Annulation interdite';
    END IF;

    UPDATE public.market_listings
    SET status = 'cancelled',
        resolved_at = clock_timestamp()
    WHERE id = m.id
    RETURNING * INTO STRICT m;

    RETURN to_jsonb(m);
END;
$$;

-- Cloture apres expiration.
-- Appel repetable sans double paiement.

CREATE FUNCTION public.settle_market_auction(
    _listing_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    m public.market_listings%ROWTYPE;
    r jsonb;
    empty_balance boolean;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    m := zenkai_private.lock_auction(_listing_id,u);

    IF m.status <> 'active' THEN
        RETURN to_jsonb(m) - 'request_id';
    END IF;

    IF clock_timestamp() < m.auction_ends_at THEN
        RAISE EXCEPTION 'Enchere encore active';
    END IF;

    IF m.auction_bid IS NULL THEN
        UPDATE public.market_listings
        SET status = 'cancelled',
            resolved_at = clock_timestamp()
        WHERE id = m.id
        RETURNING * INTO STRICT m;

        RETURN to_jsonb(m) - 'request_id';
    END IF;

    SELECT coins = 0 INTO STRICT empty_balance
    FROM public.profiles
    WHERE id = m.auction_bidder_id;

    r := zenkai_private.finish_auction(
        m.id,m.auction_bidder_id,m.auction_bid
    );

    IF empty_balance THEN
        PERFORM zenkai_private.grant_secret(
            m.auction_bidder_id,'zero'
        );
    END IF;

    RETURN r;
END;
$$;

-- Recherche des encheres a cloturer.

CREATE FUNCTION public.list_due_market_auctions(
    _limit integer DEFAULT 100
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    r jsonb;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _limit IS NULL
       OR _limit NOT BETWEEN 1 AND 200 THEN
        RAISE EXCEPTION 'Limite invalide';
    END IF;

    SELECT coalesce(
        jsonb_agg(x.id ORDER BY x.auction_ends_at,x.id),
        '[]'::jsonb
    )
    INTO r
    FROM (
        SELECT id,auction_ends_at
        FROM public.market_listings
        WHERE kind = 'auction'
          AND status = 'active'
          AND auction_ends_at <= statement_timestamp()
        ORDER BY auction_ends_at,id
        LIMIT _limit
    ) x;

    RETURN r;
END;
$$;

-- Consultation du marche actualisee.

CREATE OR REPLACE FUNCTION public.list_market_listings(
    _limit integer DEFAULT 100,
    _offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    result jsonb;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _limit IS NULL
       OR _limit NOT BETWEEN 1 AND 200
       OR _offset IS NULL
       OR _offset < 0 THEN
        RAISE EXCEPTION 'Pagination invalide';
    END IF;

    SELECT coalesce(
        jsonb_agg(
            (
                to_jsonb(x)
                - 'request_id'
                - 'buyer_id'
            ) || jsonb_build_object(
                'is_highest_bidder',
                coalesce(
                    x.auction_bidder_id = auth.uid(),
                    false
                )
            )
            ORDER BY x.created_at DESC,x.id
        ),
        '[]'::jsonb
    )
    INTO result
    FROM (
        SELECT m.*
        FROM public.market_listings m
        JOIN public.cards c ON c.id = m.card_id
        WHERE m.status = 'active'
          AND c.active
          AND (
              m.kind = 'fixed'
              OR m.auction_ends_at > statement_timestamp()
          )
        ORDER BY m.created_at DESC,m.id
        LIMIT _limit OFFSET _offset
    ) x;

    RETURN result;
END;
$$;

-- Historique personnel et offres actuellement reservees.

CREATE OR REPLACE FUNCTION public.list_my_market_transactions(
    _limit integer DEFAULT 100,
    _offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    result jsonb;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _limit IS NULL
       OR _limit NOT BETWEEN 1 AND 200
       OR _offset IS NULL
       OR _offset < 0 THEN
        RAISE EXCEPTION 'Pagination invalide';
    END IF;

    SELECT coalesce(
        jsonb_agg(
            to_jsonb(x) - 'request_id'
            ORDER BY x.created_at DESC,x.id
        ),
        '[]'::jsonb
    )
    INTO result
    FROM (
        SELECT m.*
        FROM public.market_listings m
        WHERE m.seller_id = u
           OR m.buyer_id = u
           OR m.auction_bidder_id = u
        ORDER BY m.created_at DESC,m.id
        LIMIT _limit OFFSET _offset
    ) x;

    RETURN result;
END;
$$;

-- Permissions.

REVOKE ALL ON FUNCTION
    zenkai_private.minimum_auction_bid(bigint,bigint),
    zenkai_private.lock_auction(uuid,uuid),
    zenkai_private.finish_auction(uuid,uuid,bigint)
FROM PUBLIC,anon,authenticated;

REVOKE ALL ON FUNCTION
    public.create_market_listing(uuid,bigint,uuid),
    public.buy_market_listing(uuid,bigint),
    public.cancel_market_listing(uuid),
    public.create_market_auction(uuid,bigint,integer,bigint,uuid),
    public.place_market_bid(uuid,bigint,uuid),
    public.buyout_market_auction(uuid,bigint,uuid),
    public.cancel_market_auction(uuid),
    public.settle_market_auction(uuid),
    public.list_due_market_auctions(integer),
    public.list_market_listings(integer,integer),
    public.list_my_market_transactions(integer,integer)
FROM PUBLIC,anon,authenticated;

GRANT EXECUTE ON FUNCTION
    public.create_market_listing(uuid,bigint,uuid),
    public.buy_market_listing(uuid,bigint),
    public.cancel_market_listing(uuid),
    public.create_market_auction(uuid,bigint,integer,bigint,uuid),
    public.place_market_bid(uuid,bigint,uuid),
    public.buyout_market_auction(uuid,bigint,uuid),
    public.cancel_market_auction(uuid),
    public.settle_market_auction(uuid),
    public.list_due_market_auctions(integer),
    public.list_market_listings(integer,integer),
    public.list_my_market_transactions(integer,integer)
TO authenticated;

-- TESTS TEMPORAIRES.

SAVEPOINT tests_auction;

CREATE FUNCTION pg_temp.auction_assert(
    _condition boolean,
    _message text
)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
    IF _condition IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'Test echoue : %',_message;
    END IF;

    RAISE NOTICE 'OK - %',_message;
END;
$$;

CREATE FUNCTION pg_temp.auction_error(
    _statement text,
    _message text
)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
    BEGIN
        EXECUTE _statement;
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM <> _message THEN
            RAISE;
        END IF;
        RETURN;
    END;

    RAISE EXCEPTION 'Erreur attendue absente : %',_message;
END;
$$;

CREATE FUNCTION pg_temp.auction_actor(_id uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
    PERFORM set_config(
        'request.jwt.claim.sub',
        coalesce(_id::text,''),
        true
    );

    PERFORM set_config(
        'request.jwt.claims',
        CASE
            WHEN _id IS NULL THEN '{}'
            ELSE jsonb_build_object(
                'sub',_id,'role','authenticated'
            )::text
        END,
        true
    );
END;
$$;

DO $$
DECLARE
    a uuid := gen_random_uuid();
    b uuid := gen_random_uuid();
    d uuid := gen_random_uuid();

    ordinary text;
    event_card text;
    duo_card text;

    ca uuid;
    cb uuid;
    cc uuid;
    cd uuid;
    ce uuid;
    cf uuid;
    cg uuid;

    listing uuid;
    listing2 uuid;
    listing3 uuid;
    listing4 uuid;
    listing5 uuid;

    req uuid := gen_random_uuid();
    bid_req uuid := gen_random_uuid();
    buy_req uuid := gen_random_uuid();

    r jsonb;
    original jsonb;
    duration integer;
    initial_total numeric;
BEGIN
    SELECT id INTO STRICT ordinary
    FROM public.cards
    WHERE active AND rarity = 'commune'
      AND NOT is_transcendance
      AND NOT is_custom_transcendance
    ORDER BY id LIMIT 1;

    SELECT id INTO STRICT event_card
    FROM public.cards
    WHERE lower(id) LIKE 'noel-%'
    ORDER BY id LIMIT 1;

    SELECT id INTO STRICT duo_card
    FROM public.cards
    WHERE active AND rarity = 'duo'
    ORDER BY id LIMIT 1;

    INSERT INTO auth.users(id,email)
    VALUES
        (a,a::text || '@auction-test.invalid'),
        (b,b::text || '@auction-test.invalid'),
        (d,d::text || '@auction-test.invalid');

    INSERT INTO public.user_cards(user_id,card_id)
    VALUES(a,ordinary) RETURNING id INTO ca;

    INSERT INTO public.user_cards(user_id,card_id)
    VALUES(a,ordinary) RETURNING id INTO cb;

    INSERT INTO public.user_cards(user_id,card_id)
    VALUES(a,ordinary) RETURNING id INTO cc;

    INSERT INTO public.user_cards(user_id,card_id)
    VALUES(a,ordinary) RETURNING id INTO cd;

    INSERT INTO public.user_cards(user_id,card_id)
    VALUES(a,event_card) RETURNING id INTO ce;

    INSERT INTO public.user_cards(user_id,card_id)
    VALUES(a,duo_card) RETURNING id INTO cf;

    INSERT INTO public.user_cards(user_id,card_id)
    VALUES(a,ordinary) RETURNING id INTO cg;

    INSERT INTO public.user_cards(user_id,card_id)
    VALUES(b,ordinary),(d,ordinary);

    PERFORM zenkai_private.record_discovery(b,ordinary);
    PERFORM zenkai_private.record_discovery(d,ordinary);

    UPDATE public.profiles
    SET coins = 5000
    WHERE id IN (a,b,d);

    SELECT sum(coins) INTO initial_total
    FROM public.profiles;

    PERFORM pg_temp.auction_assert(
        zenkai_private.minimum_auction_bid(100,NULL) = 100
        AND zenkai_private.minimum_auction_bid(100,100) = 150
        AND zenkai_private.minimum_auction_bid(100,1000) = 1100
        AND zenkai_private.minimum_auction_bid(100,1001) = 1102,
        '01 - Calcul officiel des surencheres'
    );

    PERFORM pg_temp.auction_actor(NULL);

    PERFORM pg_temp.auction_error(
        format(
            'SELECT public.create_market_auction(%L,100,60,NULL,%L)',
            ca,req
        ),
        'Authentification requise'
    );

    PERFORM pg_temp.auction_assert(
        true,'02 - Authentification obligatoire'
    );

    PERFORM pg_temp.auction_actor(a);

    PERFORM pg_temp.auction_error(
        format(
            'SELECT public.create_market_auction(%L,100,30,NULL,%L)',
            ca,req
        ),
        'Parametres enchere invalides'
    );

    PERFORM pg_temp.auction_error(
        format(
            'SELECT public.create_market_auction(%L,100,60,100,%L)',
            ca,req
        ),
        'Parametres enchere invalides'
    );

    PERFORM pg_temp.auction_assert(
        true,'03 - Duree et prix immediat proteges'
    );

    FOREACH duration IN ARRAY ARRAY[
        60,360,720,1440,2880
    ]
    LOOP
        r := public.create_market_auction(
            cg,100,duration,NULL,gen_random_uuid()
        );

        PERFORM pg_temp.auction_assert(
            (r->>'auction_ends_at')::timestamptz
            - (r->>'created_at')::timestamptz
            = make_interval(mins => duration),
            '04 - Duree autorisee : ' || duration
        );

        PERFORM public.cancel_market_auction(
            (r->>'id')::uuid
        );
    END LOOP;

    PERFORM pg_temp.auction_error(
        format(
            'SELECT public.create_market_auction(%L,100,60,NULL,%L)',
            ce,req
        ),
        'Carte non commercialisable'
    );

    PERFORM pg_temp.auction_error(
        format(
            'SELECT public.create_market_auction(%L,100,60,NULL,%L)',
            cf,req
        ),
        'Marche premium non disponible'
    );

    PERFORM pg_temp.auction_assert(
        true,'05 - Cartes evenementielles et premium protegees'
    );

    r := public.create_market_auction(
        ca,100,60,1000,req
    );

    listing := (r->>'id')::uuid;

    PERFORM pg_temp.auction_assert(
        zenkai_private.market_copy_locked(ca)
        AND public.create_market_auction(
            ca,100,60,1000,req
        ) = r,
        '06 - Exemplaire reserve et creation idempotente'
    );

    PERFORM pg_temp.auction_error(
        format(
            'SELECT public.create_market_listing(%L,100,%L)',
            ca,gen_random_uuid()
        ),
        'Cette carte est deja en vente'
    );

    PERFORM pg_temp.auction_error(
        format(
            'SELECT zenkai_private.trade_snapshot(%L,ARRAY[%L]::uuid[])',
            a,ca
        ),
        'Carte non echangeable ou indisponible'
    );

    PERFORM pg_temp.auction_assert(
        NOT EXISTS (
            SELECT 1
            FROM zenkai_private.recycle_candidates(a)
            WHERE copy_id = ca
        ),
        '07 - Recyclage et echanges bloques'
    );

    PERFORM pg_temp.auction_error(
        format(
            'SELECT public.place_market_bid(%L,100,%L)',
            listing,gen_random_uuid()
        ),
        'Auto-enchere interdite'
    );

    PERFORM pg_temp.auction_error(
        format(
            'SELECT public.cancel_market_listing(%L)',
            listing
        ),
        'Annonce fixe indisponible'
    );

    PERFORM pg_temp.auction_assert(
        true,'08 - Contournements vendeur bloques'
    );

    PERFORM pg_temp.auction_actor(b);

    PERFORM pg_temp.auction_error(
        format(
            'SELECT public.buy_market_listing(%L,100)',
            listing
        ),
        'Annonce fixe indisponible'
    );

    PERFORM pg_temp.auction_error(
        format(
            'SELECT public.place_market_bid(%L,99,%L)',
            listing,gen_random_uuid()
        ),
        'Surenchere insuffisante'
    );

    original := public.place_market_bid(
        listing,100,bid_req
    );

    PERFORM pg_temp.auction_assert(
        (SELECT coins FROM public.profiles
         WHERE id = b) = 4900
        AND (SELECT coins FROM public.profiles
             WHERE id = a) = 5000
        AND (original->>'amount')::bigint = 100,
        '09 - Premiere offre reservee'
    );

    PERFORM pg_temp.auction_assert(
        public.place_market_bid(
            listing,100,bid_req
        ) = original
        AND (SELECT coins FROM public.profiles
             WHERE id = b) = 4900,
        '10 - Aucun double debit'
    );

    PERFORM public.place_market_bid(
        listing,150,gen_random_uuid()
    );

    PERFORM pg_temp.auction_assert(
        (SELECT coins FROM public.profiles
         WHERE id = b) = 4850,
        '11 - Surenchere personnelle : difference seule'
    );

    PERFORM pg_temp.auction_actor(a);

    PERFORM pg_temp.auction_error(
        format(
            'SELECT public.cancel_market_auction(%L)',
            listing
        ),
        'Annulation interdite'
    );

    PERFORM pg_temp.auction_assert(
        true,'12 - Annulation interdite apres offre'
    );

    PERFORM pg_temp.auction_actor(d);

    PERFORM public.place_market_bid(
        listing,200,gen_random_uuid()
    );

    PERFORM pg_temp.auction_assert(
        (SELECT coins FROM public.profiles
         WHERE id = b) = 5000
        AND (SELECT coins FROM public.profiles
             WHERE id = d) = 4800,
        '13 - Remboursement integral du joueur depasse'
    );

    PERFORM pg_temp.auction_error(
        format(
            'SELECT public.settle_market_auction(%L)',
            listing
        ),
        'Enchere encore active'
    );

    PERFORM pg_temp.auction_error(
        format(
            'SELECT public.buyout_market_auction(%L,999,%L)',
            listing,gen_random_uuid()
        ),
        'Prix achat immediat invalide'
    );

    PERFORM pg_temp.auction_assert(
        true,'14 - Cloture anticipee et prix falsifie refuses'
    );

    PERFORM pg_temp.auction_actor(b);

    original := public.buyout_market_auction(
        listing,1000,buy_req
    );

    PERFORM pg_temp.auction_assert(
        (original->>'purchased')::boolean
        AND (SELECT coins FROM public.profiles
             WHERE id = b) = 4000
        AND (SELECT coins FROM public.profiles
             WHERE id = d) = 5000
        AND (SELECT coins FROM public.profiles
             WHERE id = a) = 6000
        AND EXISTS (
            SELECT 1 FROM public.user_cards
            WHERE id = ca AND user_id = b
        ),
        '15 - Achat immediat et remboursement adverse'
    );

    PERFORM pg_temp.auction_assert(
        public.buyout_market_auction(
            listing,1000,buy_req
        ) = original
        AND (SELECT coins FROM public.profiles
             WHERE id = b) = 4000,
        '16 - Achat immediat idempotent'
    );

    PERFORM pg_temp.auction_actor(a);

    listing2 := (
        public.create_market_auction(
            cb,100,60,500,gen_random_uuid()
        )->>'id'
    )::uuid;

    PERFORM pg_temp.auction_actor(b);

    PERFORM public.place_market_bid(
        listing2,100,gen_random_uuid()
    );

    r := public.buyout_market_auction(
        listing2,500,gen_random_uuid()
    );

    PERFORM pg_temp.auction_assert(
        (r->>'debited')::bigint = 400
        AND (SELECT coins FROM public.profiles
             WHERE id = b) = 3500
        AND (SELECT coins FROM public.profiles
             WHERE id = a) = 6500,
        '17 - Achat immediat avec Zen deja reserves'
    );

    PERFORM pg_temp.auction_actor(a);

    listing3 := (
        public.create_market_auction(
            cc,100,60,NULL,gen_random_uuid()
        )->>'id'
    )::uuid;

    PERFORM pg_temp.auction_actor(d);

    PERFORM public.place_market_bid(
        listing3,100,gen_random_uuid()
    );

    UPDATE public.market_listings
    SET auction_ends_at = clock_timestamp()
        - interval '1 second'
    WHERE id = listing3;

    PERFORM pg_temp.auction_error(
        format(
            'SELECT public.place_market_bid(%L,150,%L)',
            listing3,gen_random_uuid()
        ),
        'Enchere terminee'
    );

    PERFORM pg_temp.auction_assert(
        public.list_due_market_auctions()
            @> jsonb_build_array(listing3),
        '18 - Expiration exacte et detection de cloture'
    );

    original := public.settle_market_auction(listing3);

    PERFORM pg_temp.auction_assert(
        original->>'status' = 'sold'
        AND (SELECT coins FROM public.profiles
             WHERE id = a) = 6600
        AND (SELECT coins FROM public.profiles
             WHERE id = d) = 4900
        AND EXISTS (
            SELECT 1 FROM public.user_cards
            WHERE id = cc AND user_id = d
        ),
        '19 - Cloture et transfert du meme exemplaire'
    );

    PERFORM pg_temp.auction_assert(
        public.settle_market_auction(listing3) = original
        AND (SELECT coins FROM public.profiles
             WHERE id = a) = 6600,
        '20 - Aucun double paiement a la cloture'
    );

    PERFORM pg_temp.auction_actor(a);

    listing4 := (
        public.create_market_auction(
            cd,100,60,NULL,gen_random_uuid()
        )->>'id'
    )::uuid;

    UPDATE public.market_listings
    SET auction_ends_at = clock_timestamp()
        - interval '1 second'
    WHERE id = listing4;

    r := public.settle_market_auction(listing4);

    PERFORM pg_temp.auction_assert(
        r->>'status' = 'cancelled'
        AND NOT zenkai_private.market_copy_locked(cd)
        AND EXISTS (
            SELECT 1 FROM public.user_cards
            WHERE id = cd AND user_id = a
        ),
        '21 - Restitution sans encherisseur'
    );

    -- Verification du marche classique apres modification.

    listing5 := (
        public.create_market_listing(
            cd,100,gen_random_uuid()
        )->>'id'
    )::uuid;

    PERFORM pg_temp.auction_actor(b);

    PERFORM public.buy_market_listing(listing5,100);

    PERFORM pg_temp.auction_assert(
        EXISTS (
            SELECT 1 FROM public.user_cards
            WHERE id = cd AND user_id = b
        )
        AND (SELECT coins FROM public.profiles
             WHERE id = a) = 6700
        AND (SELECT coins FROM public.profiles
             WHERE id = b) = 3400,
        '22 - Marche classique toujours fonctionnel'
    );

    PERFORM pg_temp.auction_assert(
        (SELECT sum(coins)
         FROM public.profiles) = initial_total
        AND (SELECT count(*) FROM public.user_cards) = 9
        AND (SELECT count(*) FROM public.cards) = 6756,
        '23 - Conservation des Zen et des exemplaires'
    );

    PERFORM pg_temp.auction_assert(
        NOT has_function_privilege(
            'anon',
            'public.place_market_bid(uuid,bigint,uuid)',
            'EXECUTE'
        )
        AND NOT has_function_privilege(
            'authenticated',
            'zenkai_private.finish_auction(uuid,uuid,bigint)',
            'EXECUTE'
        )
        AND NOT has_function_privilege(
            'authenticated',
            'zenkai_private.buy_market_listing(uuid,bigint)',
            'EXECUTE'
        )
        AND NOT has_table_privilege(
            'authenticated',
            'zenkai_private.auction_bid_receipts',
            'SELECT,INSERT,UPDATE,DELETE'
        )
        AND has_function_privilege(
            'authenticated',
            'public.place_market_bid(uuid,bigint,uuid)',
            'EXECUTE'
        ),
        '24 - Permissions securisees'
    );

    PERFORM pg_temp.auction_actor(a);
END;
$$;

SET LOCAL ROLE authenticated;

DO $$
BEGIN
    IF jsonb_array_length(
        public.list_market_listings()
    ) <> 0 THEN
        RAISE EXCEPTION 'Annonces resolues encore actives';
    END IF;

    IF jsonb_array_length(
        public.list_my_market_transactions()
    ) <> 10 THEN
        RAISE EXCEPTION 'Historique incorrect';
    END IF;

    RAISE NOTICE 'OK - 25 - RPC authenticated';
END;
$$;

RESET ROLE;

ROLLBACK TO SAVEPOINT tests_auction;
RELEASE SAVEPOINT tests_auction;

-- VERIFICATION FINALE.

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM auth.users)
       OR EXISTS (SELECT 1 FROM public.profiles)
       OR EXISTS (SELECT 1 FROM public.user_cards)
       OR EXISTS (SELECT 1 FROM public.market_listings)
       OR EXISTS (
           SELECT 1
           FROM zenkai_private.auction_bid_receipts
       )
       OR EXISTS (
           SELECT 1
           FROM zenkai_private.card_discoveries
       )
       OR (SELECT count(*) FROM public.cards) <> 6756
       OR (SELECT enabled
           FROM zenkai_private.christmas_shop_settings
           WHERE singleton) IS DISTINCT FROM false THEN
        RAISE EXCEPTION 'Etat final incorrect';
    END IF;

    RAISE NOTICE 'OK - 26 - Base intacte et sans donnees de test';
END;
$$;

COMMIT;

SELECT
    (SELECT count(*) FROM auth.users) AS comptes,
    (SELECT count(*) FROM public.profiles) AS profils,
    (SELECT count(*) FROM public.user_cards) AS collections,
    (SELECT count(*) FROM public.cards) AS cartes,
    (SELECT count(*) FROM public.market_listings) AS annonces,
    (SELECT count(*) FROM public.market_listings
     WHERE kind = 'auction') AS encheres,
    (SELECT count(*)
     FROM zenkai_private.auction_bid_receipts) AS offres;
