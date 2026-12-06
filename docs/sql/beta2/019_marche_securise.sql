BEGIN;

DO $$
BEGIN
    IF to_regprocedure('public.event_shop_state()') IS NULL THEN
        RAISE EXCEPTION 'Script 018 manquant';
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users) THEN
        RAISE EXCEPTION 'Des comptes existent deja';
    END IF;

    IF (SELECT count(*) FROM public.cards) <> 6756 THEN
        RAISE EXCEPTION 'Catalogue Beta 2 incorrect';
    END IF;
END;
$$;

CREATE TABLE public.market_listings (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id uuid NOT NULL,
    seller_id uuid NOT NULL,
    seller_name text NOT NULL,
    buyer_id uuid,
    copy_id uuid NOT NULL,
    card_id text NOT NULL REFERENCES public.cards(id),
    card_name text NOT NULL,
    rarity public.card_rarity NOT NULL CHECK (
        rarity IN (
            'commune','non_commune','rare',
            'epique','legendaire','mythique'
        )
    ),
    price bigint NOT NULL CHECK (
        price BETWEEN 1 AND 9007199254740991
    ),
    status text NOT NULL DEFAULT 'active'
        CHECK (status IN ('active','sold','cancelled')),
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    resolved_at timestamptz,
    UNIQUE (seller_id,request_id),
    CHECK (buyer_id IS NULL OR buyer_id <> seller_id),
    CHECK (
        (
            status = 'active'
            AND buyer_id IS NULL
            AND resolved_at IS NULL
        )
        OR (
            status = 'cancelled'
            AND buyer_id IS NULL
            AND resolved_at IS NOT NULL
        )
        OR (
            status = 'sold'
            AND buyer_id IS NOT NULL
            AND resolved_at IS NOT NULL
        )
    )
);

CREATE UNIQUE INDEX market_one_active_copy
ON public.market_listings(copy_id)
WHERE status = 'active';

CREATE INDEX market_active_idx
ON public.market_listings(created_at DESC,id)
WHERE status = 'active';

CREATE INDEX market_seller_idx
ON public.market_listings(seller_id,created_at DESC);

CREATE INDEX market_buyer_idx
ON public.market_listings(buyer_id,created_at DESC);

ALTER TABLE public.market_listings
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.market_listings
FROM PUBLIC,anon,authenticated;

-- Protection des exemplaires en vente.

CREATE FUNCTION zenkai_private.market_copy_locked(
    _copy_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.market_listings m
        WHERE m.copy_id = _copy_id
          AND m.status = 'active'
    );
$$;

CREATE FUNCTION zenkai_private.protect_market_copy()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF zenkai_private.market_copy_locked(OLD.id) THEN
        RAISE EXCEPTION 'Cette carte est deja en vente';
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER protect_market_copy_rows
BEFORE UPDATE OR DELETE ON public.user_cards
FOR EACH ROW
EXECUTE FUNCTION zenkai_private.protect_market_copy();

-- Conservation des protections du script 017.

CREATE OR REPLACE FUNCTION zenkai_private.trade_copy_allowed(
    _copy public.user_cards,
    _card public.cards
)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
    SELECT
        _card.active
        AND lower(_card.id) NOT LIKE 'noel-%'
        AND _card.rarity <> 'transcendance'
        AND NOT _card.is_transcendance
        AND NOT _card.is_custom_transcendance
        AND NOT _copy.transcended
        AND NOT zenkai_private.market_copy_locked(_copy.id);
$$;

-- Conservation des protections du script 015.

CREATE OR REPLACE FUNCTION zenkai_private.recycle_candidates(
    _user_id uuid
)
RETURNS TABLE (
    copy_id uuid,
    card_id text,
    rarity public.card_rarity,
    base_value integer,
    obtained_at timestamptz
)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
    WITH ranked AS (
        SELECT
            uc.id,
            uc.card_id,
            c.rarity,
            c.name,
            c.popularity,
            uc.obtained_at,
            row_number() OVER (
                PARTITION BY uc.card_id
                ORDER BY uc.obtained_at,uc.id
            ) AS position
        FROM public.user_cards uc
        JOIN public.cards c ON c.id = uc.card_id
        WHERE uc.user_id = _user_id
          AND c.active
          AND lower(c.id) NOT LIKE 'noel-%'
          AND c.rarity NOT IN ('duo','transcendance')
          AND NOT c.is_transcendance
          AND NOT c.is_custom_transcendance
          AND NOT uc.transcended
          AND NOT zenkai_private.market_copy_locked(uc.id)
    )
    SELECT
        r.id,
        r.card_id,
        r.rarity,
        zenkai_private.card_recycle_value(
            r.rarity,r.name,r.popularity
        ),
        r.obtained_at
    FROM ranked r
    WHERE r.position > 1;
$$;

-- Creation d'une annonce.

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
    p public.profiles%ROWTYPE;
    v_copy public.user_cards%ROWTYPE;
    c public.cards%ROWTYPE;
    m public.market_listings%ROWTYPE;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _copy_id IS NULL
       OR _request_id IS NULL
       OR _price IS NULL
       OR _price NOT BETWEEN 1 AND 9007199254740991 THEN
        RAISE EXCEPTION 'Prix ou requete invalide'
            USING ERRCODE = '22023';
    END IF;

    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE id = u
    FOR UPDATE;

    SELECT * INTO m
    FROM public.market_listings
    WHERE seller_id = u
      AND request_id = _request_id;

    IF FOUND THEN
        IF m.copy_id <> _copy_id
           OR m.price <> _price THEN
            RAISE EXCEPTION 'Identifiant deja utilise'
                USING ERRCODE = '22023';
        END IF;

        RETURN to_jsonb(m);
    END IF;

    SELECT * INTO v_copy
    FROM public.user_cards
    WHERE id = _copy_id
      AND user_id = u
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Carte indisponible';
    END IF;

    IF zenkai_private.market_copy_locked(_copy_id) THEN
        RAISE EXCEPTION 'Cette carte est deja en vente';
    END IF;

    SELECT * INTO STRICT c
    FROM public.cards
    WHERE id = v_copy.card_id
    FOR SHARE;

    IF NOT c.active
       OR lower(c.id) LIKE 'noel-%' THEN
        RAISE EXCEPTION 'Carte non commercialisable';
    END IF;

    IF c.rarity IN ('duo','transcendance')
       OR c.is_transcendance
       OR c.is_custom_transcendance
       OR v_copy.transcended THEN
        RAISE EXCEPTION 'Marche premium non disponible';
    END IF;

    INSERT INTO public.market_listings (
        request_id,seller_id,seller_name,
        copy_id,card_id,card_name,rarity,price
    )
    VALUES (
        _request_id,u,p.username,
        _copy_id,c.id,c.name,c.rarity,_price
    )
    RETURNING * INTO STRICT m;

    RETURN to_jsonb(m);
END;
$$;

-- Annulation d'une annonce.

CREATE FUNCTION public.cancel_market_listing(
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

    PERFORM 1
    FROM public.profiles
    WHERE id = u
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Profil introuvable';
    END IF;

    SELECT * INTO m
    FROM public.market_listings
    WHERE id = _listing_id
      AND seller_id = u
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Annonce indisponible';
    END IF;

    IF m.status = 'cancelled' THEN
        RETURN to_jsonb(m);
    END IF;

    IF m.status <> 'active' THEN
        RAISE EXCEPTION 'Annonce indisponible';
    END IF;

    UPDATE public.market_listings
    SET status = 'cancelled',
        resolved_at = clock_timestamp()
    WHERE id = m.id
    RETURNING * INTO STRICT m;

    RETURN to_jsonb(m);
END;
$$;

-- Achat et transfert atomique.

CREATE FUNCTION public.buy_market_listing(
    _listing_id uuid,
    _expected_price bigint
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    m public.market_listings%ROWTYPE;
    v_copy public.user_cards%ROWTYPE;
    c public.cards%ROWTYPE;
    buyer_balance bigint;
    seller_balance bigint;
    discovery_xp bigint;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _expected_price IS NULL
       OR _expected_price NOT BETWEEN 1 AND 9007199254740991 THEN
        RAISE EXCEPTION 'Prix ou requete invalide'
            USING ERRCODE = '22023';
    END IF;

    SELECT * INTO m
    FROM public.market_listings
    WHERE id = _listing_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Annonce indisponible';
    END IF;

    IF m.seller_id = u THEN
        RAISE EXCEPTION 'Achat de sa propre annonce interdit';
    END IF;

    PERFORM zenkai_private.lock_trade_players(
        u,m.seller_id
    );

    SELECT * INTO STRICT m
    FROM public.market_listings
    WHERE id = _listing_id
    FOR UPDATE;

    IF m.price <> _expected_price THEN
        RAISE EXCEPTION 'Le prix de vente a change';
    END IF;

    IF m.status = 'sold'
       AND m.buyer_id = u THEN
        RETURN to_jsonb(m);
    END IF;

    IF m.status <> 'active' THEN
        RAISE EXCEPTION 'Annonce indisponible';
    END IF;

    SELECT * INTO v_copy
    FROM public.user_cards
    WHERE id = m.copy_id
      AND user_id = m.seller_id
    FOR UPDATE;

    IF NOT FOUND
       OR v_copy.card_id <> m.card_id THEN
        RAISE EXCEPTION 'Carte indisponible';
    END IF;

    SELECT * INTO STRICT c
    FROM public.cards
    WHERE id = m.card_id
    FOR SHARE;

    IF NOT c.active
       OR lower(c.id) LIKE 'noel-%'
       OR c.rarity <> m.rarity
       OR c.rarity IN ('duo','transcendance')
       OR c.is_transcendance
       OR c.is_custom_transcendance
       OR v_copy.transcended THEN
        RAISE EXCEPTION 'Carte non commercialisable';
    END IF;

    SELECT coins INTO STRICT buyer_balance
    FROM public.profiles WHERE id = u;

    SELECT coins INTO STRICT seller_balance
    FROM public.profiles WHERE id = m.seller_id;

    IF buyer_balance < m.price THEN
        RAISE EXCEPTION 'Solde de Zen insuffisant';
    END IF;

    IF seller_balance > 9007199254740991 - m.price THEN
        RAISE EXCEPTION 'Solde vendeur hors limite';
    END IF;

    UPDATE public.profiles
    SET coins = coins - m.price
    WHERE id = u;

    UPDATE public.profiles
    SET coins = coins + m.price
    WHERE id = m.seller_id;

    UPDATE public.market_listings
    SET status = 'sold',
        buyer_id = u,
        resolved_at = clock_timestamp()
    WHERE id = m.id
    RETURNING * INTO STRICT m;

    UPDATE public.user_cards
    SET user_id = u
    WHERE id = m.copy_id
      AND user_id = m.seller_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Transfert incomplet';
    END IF;

    discovery_xp := zenkai_private.record_discovery(
        u,m.card_id
    );

    IF discovery_xp > 0 THEN
        PERFORM zenkai_private.award_xp(
            u,discovery_xp
        );
    END IF;

    IF buyer_balance = m.price THEN
        PERFORM zenkai_private.grant_secret(u,'zero');
    END IF;

    RETURN to_jsonb(m);
END;
$$;

-- Consultation du marche.

CREATE FUNCTION public.list_market_listings(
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
            to_jsonb(x) - 'request_id' - 'buyer_id'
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
        ORDER BY m.created_at DESC,m.id
        LIMIT _limit OFFSET _offset
    ) x;

    RETURN result;
END;
$$;

-- Historique personnel.

CREATE FUNCTION public.list_my_market_transactions(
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
            to_jsonb(x)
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
        ORDER BY m.created_at DESC,m.id
        LIMIT _limit OFFSET _offset
    ) x;

    RETURN result;
END;
$$;

-- Permissions.

REVOKE ALL ON FUNCTION
    zenkai_private.market_copy_locked(uuid),
    zenkai_private.protect_market_copy(),
    zenkai_private.trade_copy_allowed(
        public.user_cards,public.cards
    ),
    zenkai_private.recycle_candidates(uuid)
FROM PUBLIC,anon,authenticated;

REVOKE ALL ON FUNCTION
    public.create_market_listing(uuid,bigint,uuid),
    public.cancel_market_listing(uuid),
    public.buy_market_listing(uuid,bigint),
    public.list_market_listings(integer,integer),
    public.list_my_market_transactions(integer,integer)
FROM PUBLIC,anon,authenticated;

GRANT EXECUTE ON FUNCTION
    public.create_market_listing(uuid,bigint,uuid),
    public.cancel_market_listing(uuid),
    public.buy_market_listing(uuid,bigint),
    public.list_market_listings(integer,integer),
    public.list_my_market_transactions(integer,integer)
TO authenticated;

-- TESTS TEMPORAIRES.

SAVEPOINT tests_market;

CREATE FUNCTION pg_temp.market_assert(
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

CREATE FUNCTION pg_temp.market_error(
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

CREATE FUNCTION pg_temp.market_actor(_id uuid)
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
    premium_card text;

    ca uuid;
    cb uuid;
    ce uuid;
    cd uuid;
    cp uuid;
    ct uuid;

    req uuid := gen_random_uuid();
    req2 uuid := gen_random_uuid();

    listing uuid;
    listing2 uuid;
    listing3 uuid;

    sb bigint;
    bb bigint;
    r jsonb;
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

    SELECT id INTO STRICT premium_card
    FROM public.cards
    WHERE active AND rarity = 'transcendance'
    ORDER BY id LIMIT 1;

    INSERT INTO auth.users(id,email)
    VALUES
        (a,a::text || '@market-test.invalid'),
        (b,b::text || '@market-test.invalid'),
        (d,d::text || '@market-test.invalid');

    INSERT INTO public.user_cards(user_id,card_id)
    VALUES(a,ordinary) RETURNING id INTO ca;

    INSERT INTO public.user_cards(user_id,card_id)
    VALUES(a,ordinary) RETURNING id INTO cb;

    INSERT INTO public.user_cards(user_id,card_id)
    VALUES(a,event_card) RETURNING id INTO ce;

    INSERT INTO public.user_cards(user_id,card_id)
    VALUES(a,duo_card) RETURNING id INTO cd;

    INSERT INTO public.user_cards(user_id,card_id)
    VALUES(a,premium_card) RETURNING id INTO cp;

    INSERT INTO public.user_cards(
        user_id,card_id,transcended,awaken_attempted
    )
    VALUES(a,ordinary,true,true)
    RETURNING id INTO ct;

    INSERT INTO public.user_cards(user_id,card_id)
    VALUES(b,ordinary);

    PERFORM zenkai_private.record_discovery(b,ordinary);

    UPDATE public.profiles
    SET coins = CASE
        WHEN id = d THEN 10
        ELSE 500
    END
    WHERE id IN (a,b,d);

    PERFORM pg_temp.market_actor(NULL);

    PERFORM pg_temp.market_error(
        format(
            'SELECT public.create_market_listing(%L,100,%L)',
            ca,req
        ),
        'Authentification requise'
    );

    PERFORM pg_temp.market_assert(
        true,'01 - Authentification obligatoire'
    );

    PERFORM pg_temp.market_actor(b);

    PERFORM pg_temp.market_error(
        format(
            'SELECT public.create_market_listing(%L,100,%L)',
            ca,req
        ),
        'Carte indisponible'
    );

    PERFORM pg_temp.market_assert(
        true,'02 - Propriete protegee'
    );

    PERFORM pg_temp.market_actor(a);

    PERFORM pg_temp.market_error(
        format(
            'SELECT public.create_market_listing(%L,0,%L)',
            ca,req
        ),
        'Prix ou requete invalide'
    );

    PERFORM pg_temp.market_error(
        format(
            'SELECT public.create_market_listing(%L,9007199254740992,%L)',
            ca,req
        ),
        'Prix ou requete invalide'
    );

    PERFORM pg_temp.market_assert(
        true,'03 - Prix invalides refuses'
    );

    PERFORM pg_temp.market_error(
        format(
            'SELECT public.create_market_listing(%L,100,%L)',
            ce,req
        ),
        'Carte non commercialisable'
    );

    PERFORM pg_temp.market_assert(
        true,'04 - Cartes Noel protegees'
    );

    PERFORM pg_temp.market_error(
        format(
            'SELECT public.create_market_listing(%L,100,%L)',
            cd,req
        ),
        'Marche premium non disponible'
    );

    PERFORM pg_temp.market_error(
        format(
            'SELECT public.create_market_listing(%L,100,%L)',
            cp,req
        ),
        'Marche premium non disponible'
    );

    PERFORM pg_temp.market_error(
        format(
            'SELECT public.create_market_listing(%L,100,%L)',
            ct,req
        ),
        'Marche premium non disponible'
    );

    PERFORM pg_temp.market_assert(
        true,'05 - Cartes premium protegees'
    );

    listing := (
        public.create_market_listing(ca,200,req)->>'id'
    )::uuid;

    PERFORM pg_temp.market_assert(
        zenkai_private.market_copy_locked(ca),
        '06 - Exemplaire reserve'
    );

    PERFORM pg_temp.market_assert(
        (
            public.create_market_listing(ca,200,req)->>'id'
        )::uuid = listing,
        '07 - Requete idempotente'
    );

    PERFORM pg_temp.market_error(
        format(
            'SELECT public.create_market_listing(%L,201,%L)',
            ca,req
        ),
        'Identifiant deja utilise'
    );

    PERFORM pg_temp.market_error(
        format(
            'SELECT public.create_market_listing(%L,200,%L)',
            ca,req2
        ),
        'Cette carte est deja en vente'
    );

    PERFORM pg_temp.market_assert(
        true,'08 - Double annonce bloquee'
    );

    PERFORM pg_temp.market_assert(
        NOT EXISTS (
            SELECT 1
            FROM zenkai_private.recycle_candidates(a)
            WHERE card_id = ordinary
        ),
        '09 - Dernier exemplaire libre protege'
    );

    PERFORM pg_temp.market_error(
        format(
            'SELECT public.recycle_copies(ARRAY[%L]::uuid[],1)',
            ca
        ),
        'Les doublons ont change'
    );

    PERFORM pg_temp.market_error(
        format(
            'SELECT zenkai_private.trade_snapshot(%L,ARRAY[%L]::uuid[])',
            a,ca
        ),
        'Carte non echangeable ou indisponible'
    );

    PERFORM pg_temp.market_assert(
        true,'10 - Recyclage et echanges bloques'
    );

    PERFORM pg_temp.market_error(
        format(
            'DELETE FROM public.user_cards WHERE id = %L',
            ca
        ),
        'Cette carte est deja en vente'
    );

    PERFORM pg_temp.market_error(
        format(
            'UPDATE public.user_cards SET user_id = %L WHERE id = %L',
            b,ca
        ),
        'Cette carte est deja en vente'
    );

    PERFORM pg_temp.market_assert(
        true,'11 - Verrou de collection'
    );

    PERFORM pg_temp.market_error(
        format(
            'SELECT public.buy_market_listing(%L,200)',
            listing
        ),
        'Achat de sa propre annonce interdit'
    );

    PERFORM pg_temp.market_assert(
        true,'12 - Auto-achat interdit'
    );

    PERFORM pg_temp.market_actor(d);

    PERFORM pg_temp.market_error(
        format(
            'SELECT public.buy_market_listing(%L,200)',
            listing
        ),
        'Solde de Zen insuffisant'
    );

    PERFORM pg_temp.market_error(
        format(
            'SELECT public.cancel_market_listing(%L)',
            listing
        ),
        'Annonce indisponible'
    );

    PERFORM pg_temp.market_assert(
        jsonb_array_length(
            public.list_my_market_transactions()
        ) = 0,
        '13 - Solde et historique proteges'
    );

    PERFORM pg_temp.market_actor(b);

    PERFORM pg_temp.market_error(
        format(
            'SELECT public.buy_market_listing(%L,199)',
            listing
        ),
        'Le prix de vente a change'
    );

    PERFORM pg_temp.market_assert(
        jsonb_array_length(
            public.list_market_listings()
        ) = 1,
        '14 - Prix falsifie refuse'
    );

    SELECT coins INTO sb
    FROM public.profiles WHERE id = a;

    SELECT coins INTO bb
    FROM public.profiles WHERE id = b;

    r := public.buy_market_listing(listing,200);

    PERFORM pg_temp.market_assert(
        r->>'status' = 'sold'
        AND (SELECT coins FROM public.profiles
             WHERE id = a) = sb + 200
        AND (SELECT coins FROM public.profiles
             WHERE id = b) = bb - 200,
        '15 - Paiement integral'
    );

    PERFORM pg_temp.market_assert(
        EXISTS (
            SELECT 1 FROM public.user_cards
            WHERE id = ca
              AND user_id = b
              AND card_id = ordinary
        )
        AND NOT zenkai_private.market_copy_locked(ca),
        '16 - Meme exemplaire transfere'
    );

    PERFORM pg_temp.market_assert(
        public.buy_market_listing(listing,200) = r
        AND (SELECT coins FROM public.profiles
             WHERE id = b) = bb - 200,
        '17 - Aucun double debit'
    );

    PERFORM pg_temp.market_actor(d);

    PERFORM pg_temp.market_error(
        format(
            'SELECT public.buy_market_listing(%L,200)',
            listing
        ),
        'Annonce indisponible'
    );

    PERFORM pg_temp.market_assert(
        true,'18 - Double achat impossible'
    );

    PERFORM pg_temp.market_actor(a);

    listing2 := (
        public.create_market_listing(cb,10,req2)->>'id'
    )::uuid;

    r := public.cancel_market_listing(listing2);

    PERFORM pg_temp.market_assert(
        r->>'status' = 'cancelled'
        AND public.cancel_market_listing(listing2) = r
        AND NOT zenkai_private.market_copy_locked(cb)
        AND EXISTS (
            SELECT 1 FROM public.user_cards
            WHERE id = cb AND user_id = a
        )
        AND (SELECT coins FROM public.profiles
             WHERE id = a) = sb + 200,
        '19 - Annulation securisee'
    );

    PERFORM pg_temp.market_assert(
        jsonb_array_length(
            public.list_market_listings()
        ) = 0
        AND jsonb_array_length(
            public.list_my_market_transactions()
        ) = 2,
        '20 - Historique conserve'
    );

    listing3 := (
        public.create_market_listing(
            cb,10,gen_random_uuid()
        )->>'id'
    )::uuid;

    PERFORM pg_temp.market_actor(d);

    r := public.buy_market_listing(listing3,10);

    PERFORM pg_temp.market_assert(
        r->>'status' = 'sold'
        AND EXISTS (
            SELECT 1 FROM public.user_cards
            WHERE id = cb AND user_id = d
        )
        AND (SELECT coins FROM public.profiles
             WHERE id = a) = sb + 210
        AND zenkai_private.record_discovery(d,ordinary) = 0,
        '21 - Remise en vente et decouverte'
    );

    PERFORM pg_temp.market_assert(
        (SELECT rarity FROM public.cards
         WHERE id = ordinary) = 'commune'
        AND NOT has_table_privilege(
            'authenticated',
            'public.market_listings',
            'SELECT,INSERT,UPDATE,DELETE'
        )
        AND NOT has_function_privilege(
            'anon',
            'public.buy_market_listing(uuid,bigint)',
            'EXECUTE'
        )
        AND has_function_privilege(
            'authenticated',
            'public.buy_market_listing(uuid,bigint)',
            'EXECUTE'
        ),
        '22 - Raretes et permissions protegees'
    );

    PERFORM pg_temp.market_actor(a);
END;
$$;

SET LOCAL ROLE authenticated;

DO $$
BEGIN
    IF jsonb_array_length(
        public.list_my_market_transactions()
    ) <> 3 THEN
        RAISE EXCEPTION 'Historique incorrect';
    END IF;

    RAISE NOTICE 'OK - 23 - RPC authenticated';
END;
$$;

RESET ROLE;

ROLLBACK TO SAVEPOINT tests_market;
RELEASE SAVEPOINT tests_market;

-- VERIFICATION FINALE.

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM auth.users)
       OR EXISTS (SELECT 1 FROM public.profiles)
       OR EXISTS (SELECT 1 FROM public.user_cards)
       OR EXISTS (SELECT 1 FROM public.market_listings)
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

    RAISE NOTICE 'OK - 24 - Base intacte et sans donnees de test';
END;
$$;

COMMIT;

SELECT
    (SELECT count(*) FROM auth.users) AS comptes,
    (SELECT count(*) FROM public.profiles) AS profils,
    (SELECT count(*) FROM public.user_cards) AS collections,
    (SELECT count(*) FROM public.cards) AS cartes,
    (SELECT count(*) FROM public.market_listings) AS annonces;
