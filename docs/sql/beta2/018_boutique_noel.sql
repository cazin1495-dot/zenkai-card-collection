BEGIN;

DO $$
BEGIN
    IF to_regprocedure('public.list_trade_offers()') IS NULL THEN
        RAISE EXCEPTION 'Script 017 manquant';
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users) THEN
        RAISE EXCEPTION 'Des comptes existent deja';
    END IF;

    IF (
        SELECT count(*)
        FROM public.cards
        WHERE lower(id) LIKE 'noel-%'
          AND active
          AND rarity = 'mythique'
          AND cardinality(draw_packs) = 0
          AND NOT is_transcendance
          AND NOT is_custom_transcendance
    ) <> 8 THEN
        RAISE EXCEPTION 'Catalogue Noel incorrect';
    END IF;
END;
$$;

-- Configuration independante de la boutique Noel.
CREATE TABLE zenkai_private.christmas_shop_settings (
    singleton boolean PRIMARY KEY DEFAULT true
        CHECK (singleton),
    enabled boolean NOT NULL DEFAULT false,
    opens_at timestamptz,
    closes_at timestamptz,
    CHECK (
        NOT enabled OR (
            opens_at IS NOT NULL
            AND closes_at IS NOT NULL
        )
    ),
    CHECK (
        opens_at IS NULL
        OR closes_at IS NULL
        OR closes_at > opens_at
    )
);

INSERT INTO zenkai_private.christmas_shop_settings
    (singleton,enabled)
VALUES (true,false);

-- Prix officiels des cartes evenementielles.
CREATE TABLE zenkai_private.christmas_offers (
    card_id text PRIMARY KEY
        REFERENCES public.cards(id),
    price_zen bigint NOT NULL CHECK (price_zen > 0),
    on_sale boolean NOT NULL DEFAULT true,
    CHECK (lower(card_id) LIKE 'noel-%')
);

INSERT INTO zenkai_private.christmas_offers (
    card_id,price_zen,on_sale
)
VALUES
    ('noel-001',6000,true),
    ('noel-002',7500,true),
    ('noel-003',5000,true),
    ('noel-004',7500,true),
    ('noel-005',6500,true),
    ('noel-006',5000,true),
    ('noel-007',6000,true),
    ('noel-008',6500,true);

-- Historique permanent des achats.
CREATE TABLE zenkai_private.christmas_purchases (
    user_id uuid NOT NULL
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    card_id text NOT NULL
        REFERENCES zenkai_private.christmas_offers(card_id),
    request_id uuid NOT NULL,
    copy_id uuid NOT NULL UNIQUE,
    price_paid bigint NOT NULL CHECK (price_paid > 0),
    purchased_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id,card_id),
    UNIQUE (user_id,request_id)
);

REVOKE ALL ON
    zenkai_private.christmas_shop_settings,
    zenkai_private.christmas_offers,
    zenkai_private.christmas_purchases
FROM PUBLIC, anon, authenticated;

-- Verification de la periode officielle.
CREATE FUNCTION zenkai_private.christmas_is_open(
    _settings zenkai_private.christmas_shop_settings,
    _now timestamptz
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
    SELECT coalesce(
        _settings.enabled
        AND _now >= _settings.opens_at
        AND _now < _settings.closes_at,
        false
    );
$$;

-- Consultation de la boutique par le joueur.
CREATE FUNCTION public.event_shop_state()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    settings zenkai_private.christmas_shop_settings%ROWTYPE;
    v_now timestamptz := statement_timestamp();
    v_open boolean;
    v_balance bigint;
    v_offers jsonb;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    SELECT * INTO STRICT settings
    FROM zenkai_private.christmas_shop_settings
    WHERE singleton;

    SELECT coins INTO STRICT v_balance
    FROM public.profiles WHERE id = u;

    v_open := zenkai_private.christmas_is_open(
        settings,v_now
    );

    SELECT coalesce(
        jsonb_agg(
            jsonb_build_object(
                'card_id',o.card_id,
                'name',c.name,
                'rarity',c.rarity,
                'price_zen',o.price_zen,
                'on_sale',o.on_sale,
                'available',v_open AND o.on_sale AND c.active,
                'owned',EXISTS (
                    SELECT 1 FROM public.user_cards uc
                    WHERE uc.user_id = u
                      AND uc.card_id = o.card_id
                ),
                'already_purchased',EXISTS (
                    SELECT 1
                    FROM zenkai_private.christmas_purchases cp
                    WHERE cp.user_id = u
                      AND cp.card_id = o.card_id
                ),
                'affordable',v_balance >= o.price_zen
            )
            ORDER BY o.card_id
        ),
        '[]'::jsonb
    )
    INTO v_offers
    FROM zenkai_private.christmas_offers o
    JOIN public.cards c ON c.id = o.card_id;

    RETURN jsonb_build_object(
        'event','noel-2026',
        'enabled',settings.enabled,
        'open',v_open,
        'opens_at',settings.opens_at,
        'closes_at',settings.closes_at,
        'server_time',v_now,
        'coins',v_balance,
        'offers',v_offers
    );
END;
$$;

-- Achat securise et idempotent.
CREATE FUNCTION public.event_shop_buy_card(
    _card_id text,
    _expected_price bigint,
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
    settings zenkai_private.christmas_shop_settings%ROWTYPE;
    offer zenkai_private.christmas_offers%ROWTYPE;
    receipt zenkai_private.opening_receipts%ROWTYPE;
    v_now timestamptz;
    v_copy uuid;
    v_xp bigint;
    v_balance bigint;
    v_payload jsonb;
    v_result jsonb;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _card_id IS NULL
       OR _card_id NOT LIKE 'noel-%'
       OR _request_id IS NULL
       OR _expected_price IS NULL
       OR _expected_price <= 0 THEN
        RAISE EXCEPTION 'Achat invalide'
            USING ERRCODE = '22023';
    END IF;

    v_payload := jsonb_build_object(
        'kind','christmas_purchase',
        'card_id',_card_id,
        'expected_price',_expected_price
    );

    -- Verrou economique du joueur.
    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE id = u
    FOR UPDATE;

    -- Protection contre les doubles debits.
    SELECT * INTO receipt
    FROM zenkai_private.opening_receipts
    WHERE user_id = u
      AND request_id = _request_id;

    IF FOUND THEN
        IF receipt.payload IS DISTINCT FROM v_payload THEN
            RAISE EXCEPTION 'Identifiant deja utilise'
                USING ERRCODE = '22023';
        END IF;

        RETURN receipt.result;
    END IF;

    SELECT * INTO STRICT settings
    FROM zenkai_private.christmas_shop_settings
    WHERE singleton
    FOR SHARE;

    SELECT * INTO offer
    FROM zenkai_private.christmas_offers
    WHERE card_id = _card_id
    FOR SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Carte de Noel introuvable';
    END IF;

    PERFORM 1
    FROM public.cards c
    WHERE c.id = _card_id
      AND c.active
      AND c.rarity = 'mythique'
      AND cardinality(c.draw_packs) = 0
      AND NOT c.is_transcendance
      AND NOT c.is_custom_transcendance
    FOR SHARE;

    IF NOT FOUND OR NOT offer.on_sale THEN
        RAISE EXCEPTION 'Carte indisponible';
    END IF;

    v_now := clock_timestamp();

    IF NOT zenkai_private.christmas_is_open(
        settings,v_now
    ) THEN
        RAISE EXCEPTION 'Boutique de Noel fermee';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.user_cards
        WHERE user_id = u AND card_id = _card_id
    ) OR EXISTS (
        SELECT 1 FROM zenkai_private.christmas_purchases
        WHERE user_id = u AND card_id = _card_id
    ) THEN
        RAISE EXCEPTION 'Carte deja achetee ou possedee';
    END IF;

    IF offer.price_zen <> _expected_price THEN
        RAISE EXCEPTION 'Le prix a change';
    END IF;

    IF p.coins < offer.price_zen THEN
        RAISE EXCEPTION 'Solde de Zen insuffisant';
    END IF;

    -- Debit officiel.
    UPDATE public.profiles
    SET coins = coins - offer.price_zen
    WHERE id = u;

    -- Creation d'une copie normale, jamais transcendable.
    INSERT INTO public.user_cards (
        user_id,card_id,obtained_at,
        transcended,awaken_attempted
    )
    VALUES (
        u,_card_id,v_now,false,false
    )
    RETURNING id INTO STRICT v_copy;

    INSERT INTO zenkai_private.christmas_purchases (
        user_id,card_id,request_id,copy_id,
        price_paid,purchased_at
    )
    VALUES (
        u,_card_id,_request_id,v_copy,
        offer.price_zen,v_now
    );

    -- XP de premiere decouverte.
    v_xp := zenkai_private.record_discovery(
        u,_card_id
    );

    IF v_xp > 0 THEN
        PERFORM zenkai_private.award_xp(u,v_xp);
    END IF;

    SELECT coins INTO STRICT v_balance
    FROM public.profiles WHERE id = u;

    v_result := jsonb_build_object(
        'request_id',_request_id,
        'card_id',_card_id,
        'user_card_id',v_copy,
        'zen_cost',offer.price_zen,
        'discovery_xp',v_xp,
        'new_discovery',v_xp > 0,
        'coins',v_balance,
        'purchased_at',v_now
    );

    INSERT INTO zenkai_private.opening_receipts (
        user_id,request_id,payload,result
    )
    VALUES (
        u,_request_id,v_payload,v_result
    );

    RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION
    zenkai_private.christmas_is_open(
        zenkai_private.christmas_shop_settings,timestamptz
    ),
    public.event_shop_state(),
    public.event_shop_buy_card(text,bigint,uuid)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.event_shop_state(),
    public.event_shop_buy_card(text,bigint,uuid)
TO authenticated;

-- TESTS TEMPORAIRES.
SAVEPOINT tests_christmas;

INSERT INTO auth.users (id,email)
VALUES
('00000000-0000-4000-8000-000000000001',
 'christmas-a@example.invalid'),
('00000000-0000-4000-8000-000000000002',
 'christmas-b@example.invalid');

UPDATE public.profiles
SET coins = 10000
WHERE id = '00000000-0000-4000-8000-000000000001';

DO $$
DECLARE
    settings zenkai_private.christmas_shop_settings%ROWTYPE;
    t timestamptz := '2026-12-20 12:00:00+00';
BEGIN
    IF (
        SELECT count(*)
        FROM zenkai_private.christmas_offers
    ) <> 8 OR (
        SELECT sum(price_zen)
        FROM zenkai_private.christmas_offers
    ) <> 50000 THEN
        RAISE EXCEPTION 'Prix Noel incorrects';
    END IF;

    RAISE NOTICE 'OK 01 - Huit cartes et 50000 Zen';

    SELECT * INTO STRICT settings
    FROM zenkai_private.christmas_shop_settings
    WHERE singleton;

    IF zenkai_private.christmas_is_open(settings,t) THEN
        RAISE EXCEPTION 'Boutique ouverte par defaut';
    END IF;

    settings.enabled := true;
    settings.opens_at := t;
    settings.closes_at := t + interval '1 day';

    IF zenkai_private.christmas_is_open(
        settings,t - interval '1 second'
    ) OR NOT zenkai_private.christmas_is_open(
        settings,t
    ) OR zenkai_private.christmas_is_open(
        settings,t + interval '1 day'
    ) THEN
        RAISE EXCEPTION 'Limites horaires incorrectes';
    END IF;

    RAISE NOTICE 'OK 02 - Horaires et fermeture exacte';
END;
$$;

SET LOCAL ROLE authenticated;

DO $$
DECLARE
    u uuid := '00000000-0000-4000-8000-000000000001';
    r jsonb;
BEGIN
    PERFORM set_config(
        'request.jwt.claim.sub',u::text,true
    );

    r := public.event_shop_state();

    IF (r ->> 'open')::boolean IS DISTINCT FROM false
       OR jsonb_array_length(r -> 'offers') <> 8 THEN
        RAISE EXCEPTION 'Etat initial incorrect';
    END IF;

    BEGIN
        PERFORM public.event_shop_buy_card(
            'noel-001',6000,gen_random_uuid()
        );
        RAISE EXCEPTION 'Achat ferme autorise';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Boutique de Noel fermee' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 03 - Boutique fermee par defaut';
END;
$$;

RESET ROLE;

-- Simulation des periodes avant et apres evenement.
DO $$
DECLARE
    u uuid := '00000000-0000-4000-8000-000000000001';
    t timestamptz := clock_timestamp();
    mode integer;
BEGIN
    PERFORM set_config(
        'request.jwt.claim.sub',u::text,true
    );

    FOR mode IN 1..2 LOOP
        UPDATE zenkai_private.christmas_shop_settings
        SET enabled = true,
            opens_at = CASE
                WHEN mode = 1 THEN t + interval '1 day'
                ELSE t - interval '2 days'
            END,
            closes_at = CASE
                WHEN mode = 1 THEN t + interval '2 days'
                ELSE t - interval '1 day'
            END
        WHERE singleton;

        BEGIN
            PERFORM public.event_shop_buy_card(
                'noel-001',6000,gen_random_uuid()
            );
            RAISE EXCEPTION 'Achat hors periode autorise';
        EXCEPTION WHEN raise_exception THEN
            IF SQLERRM <> 'Boutique de Noel fermee' THEN
                RAISE;
            END IF;
        END;
    END LOOP;

    IF (SELECT coins FROM public.profiles
        WHERE id = u) <> 10000 THEN
        RAISE EXCEPTION 'Debit hors periode';
    END IF;

    RAISE NOTICE 'OK 04 - Achats hors periode refuses';
END;
$$;

-- Ouverture temporaire uniquement pour les tests.
UPDATE zenkai_private.christmas_shop_settings
SET enabled = true,
    opens_at = clock_timestamp() - interval '1 day',
    closes_at = clock_timestamp() + interval '1 day'
WHERE singleton;

UPDATE zenkai_private.christmas_offers
SET on_sale = false
WHERE card_id = 'noel-008';

SET LOCAL ROLE authenticated;

DO $$
DECLARE
    a uuid := '00000000-0000-4000-8000-000000000001';
    b uuid := '00000000-0000-4000-8000-000000000002';
    req uuid := '00000000-0000-4000-9000-000000000001';
    r jsonb;
    original jsonb;
    p public.profiles%ROWTYPE;
    v_copy uuid;
BEGIN
    PERFORM set_config(
        'request.jwt.claim.sub',a::text,true
    );

    BEGIN
        PERFORM public.event_shop_buy_card(
            'noel-008',6500,gen_random_uuid()
        );
        RAISE EXCEPTION 'Carte retiree vendue';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Carte indisponible' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 05 - Offre desactivee protegee';

    BEGIN
        PERFORM public.event_shop_buy_card(
            'noel-999',100,gen_random_uuid()
        );
        RAISE EXCEPTION 'Carte inconnue acceptee';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Carte de Noel introuvable' THEN
            RAISE;
        END IF;
    END;

    BEGIN
        PERFORM public.event_shop_buy_card(
            'al-30',100,gen_random_uuid()
        );
        RAISE EXCEPTION 'Carte classique acceptee';
    EXCEPTION WHEN invalid_parameter_value THEN
        NULL;
    END;

    RAISE NOTICE 'OK 06 - Catalogue evenementiel uniquement';

    BEGIN
        PERFORM public.event_shop_buy_card(
            'noel-001',1,gen_random_uuid()
        );
        RAISE EXCEPTION 'Prix falsifie accepte';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Le prix a change' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 07 - Prix falsifie refuse';

    PERFORM set_config(
        'request.jwt.claim.sub',b::text,true
    );

    BEGIN
        PERFORM public.event_shop_buy_card(
            'noel-001',6000,gen_random_uuid()
        );
        RAISE EXCEPTION 'Achat sans fonds autorise';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Solde de Zen insuffisant' THEN
            RAISE;
        END IF;
    END;

    IF (SELECT coins FROM public.profiles
        WHERE id = b) <> 500 THEN
        RAISE EXCEPTION 'Solde joueur B modifie';
    END IF;

    RAISE NOTICE 'OK 08 - Solde insuffisant bloque';

    PERFORM set_config(
        'request.jwt.claim.sub',a::text,true
    );

    original := public.event_shop_buy_card(
        'noel-001',6000,req
    );

    v_copy := (original ->> 'user_card_id')::uuid;

    SELECT * INTO STRICT p
    FROM public.profiles WHERE id = a;

    IF (original ->> 'zen_cost')::bigint <> 6000
       OR (original ->> 'discovery_xp')::bigint <> 800
       OR p.coins <> 4100
       OR p.xp <> 800
       OR p.level <> 2
       OR NOT EXISTS (
           SELECT 1 FROM public.user_cards
           WHERE id = v_copy
             AND user_id = a
             AND card_id = 'noel-001'
             AND NOT transcended
             AND NOT awaken_attempted
       ) THEN
        RAISE EXCEPTION 'Achat Noel incorrect';
    END IF;

    RAISE NOTICE 'OK 09 - Achat, carte et 800 XP conformes';

    IF p.boosters_stored <> 15
       OR p.bonus_boosters <> 0
       OR p.mission_opened <> 0
       OR p.mission_cards <> 0
       OR p.boosters_opened_total <> 0 THEN
        RAISE EXCEPTION 'Achat confondu avec ouverture';
    END IF;

    RAISE NOTICE 'OK 10 - Stocks et missions non alteres';

    r := public.event_shop_buy_card(
        'noel-001',6000,req
    );

    IF r IS DISTINCT FROM original
       OR (SELECT coins FROM public.profiles
           WHERE id = a) <> 4100
       OR (SELECT count(*) FROM public.user_cards
           WHERE user_id = a) <> 1 THEN
        RAISE EXCEPTION 'Double debit ou double carte';
    END IF;

    RAISE NOTICE 'OK 11 - Nouvelle tentative sans double achat';

    BEGIN
        PERFORM public.event_shop_buy_card(
            'noel-002',7500,req
        );
        RAISE EXCEPTION 'Identifiant reutilise';
    EXCEPTION WHEN invalid_parameter_value THEN
        NULL;
    END;

    BEGIN
        PERFORM public.event_shop_buy_card(
            'noel-001',6000,gen_random_uuid()
        );
        RAISE EXCEPTION 'Deuxieme exemplaire autorise';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Carte deja achetee ou possedee' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 12 - Exemplaire unique et requete protegee';

    SELECT item INTO STRICT r
    FROM jsonb_array_elements(
        public.event_shop_state() -> 'offers'
    ) item
    WHERE item ->> 'card_id' = 'noel-001';

    IF (r ->> 'owned')::boolean IS DISTINCT FROM true
       OR (r ->> 'already_purchased')::boolean
          IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'Carte achetee non reconnue';
    END IF;

    PERFORM set_config(
        'request.jwt.claim.sub',b::text,true
    );

    SELECT item INTO STRICT r
    FROM jsonb_array_elements(
        public.event_shop_state() -> 'offers'
    ) item
    WHERE item ->> 'card_id' = 'noel-001';

    IF (r ->> 'owned')::boolean
           IS DISTINCT FROM false
       OR (r ->> 'already_purchased')::boolean
           IS DISTINCT FROM false
       OR (SELECT count(*) FROM public.user_cards
           WHERE user_id = b) <> 0 THEN
        RAISE EXCEPTION 'Comptes non isoles';
    END IF;

    RAISE NOTICE 'OK 13 - Collections et achats isoles';
END;
$$;

RESET ROLE;

DO $$
DECLARE
    u uuid := '00000000-0000-4000-8000-000000000001';
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.user_cards uc
        JOIN public.cards c ON c.id = uc.card_id
        WHERE uc.user_id = u
          AND zenkai_private.trade_copy_allowed(uc,c)
    ) THEN
        RAISE EXCEPTION 'Carte Noel echangeable';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM zenkai_private.recycle_candidates(u)
    ) THEN
        RAISE EXCEPTION 'Carte Noel recyclable';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM zenkai_private.card_discoveries
        WHERE user_id = u
          AND card_id = 'noel-001'
    ) THEN
        RAISE EXCEPTION 'Decouverte non enregistree';
    END IF;

    RAISE NOTICE 'OK 14 - Protections et decouverte conservees';
END;
$$;

-- Fermeture temporaire apres achat.
UPDATE zenkai_private.christmas_shop_settings
SET enabled = false
WHERE singleton;

SET LOCAL ROLE authenticated;

DO $$
DECLARE
    u uuid := '00000000-0000-4000-8000-000000000001';
    req uuid := '00000000-0000-4000-9000-000000000001';
    r jsonb;
BEGIN
    PERFORM set_config(
        'request.jwt.claim.sub',u::text,true
    );

    r := public.event_shop_buy_card(
        'noel-001',6000,req
    );

    IF (r ->> 'zen_cost')::bigint <> 6000
       OR (SELECT coins FROM public.profiles
           WHERE id = u) <> 4100
       OR (SELECT count(*) FROM public.user_cards
           WHERE user_id = u) <> 1 THEN
        RAISE EXCEPTION 'Achat perdu apres fermeture';
    END IF;

    BEGIN
        PERFORM public.event_shop_buy_card(
            'noel-003',5000,gen_random_uuid()
        );
        RAISE EXCEPTION 'Achat apres fermeture autorise';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Boutique de Noel fermee' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 15 - Carte et recu conserves apres fermeture';
END;
$$;

RESET ROLE;

DO $$
BEGIN
    IF has_function_privilege(
        'anon','public.event_shop_state()','EXECUTE'
    ) OR has_function_privilege(
        'anon',
        'public.event_shop_buy_card(text,bigint,uuid)',
        'EXECUTE'
    ) OR has_table_privilege(
        'authenticated',
        'zenkai_private.christmas_shop_settings','UPDATE'
    ) OR has_table_privilege(
        'authenticated',
        'zenkai_private.christmas_offers','UPDATE'
    ) OR has_table_privilege(
        'authenticated',
        'zenkai_private.christmas_purchases','INSERT'
    ) OR has_table_privilege(
        'authenticated',
        'zenkai_private.christmas_purchases','DELETE'
    ) OR has_table_privilege(
        'authenticated','public.user_cards','INSERT'
    ) OR has_column_privilege(
        'authenticated','public.profiles','coins','UPDATE'
    ) THEN
        RAISE EXCEPTION 'Permissions dangereuses';
    END IF;

    RAISE NOTICE 'OK 16 - Permissions securisees';
END;
$$;

ROLLBACK TO SAVEPOINT tests_christmas;

-- Verification finale avant validation.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM auth.users)
       OR EXISTS (SELECT 1 FROM public.user_cards)
       OR EXISTS (
           SELECT 1 FROM zenkai_private.christmas_purchases
       )
       OR EXISTS (
           SELECT 1 FROM zenkai_private.opening_receipts
       )
       OR (SELECT count(*) FROM public.cards) <> 6756
       OR (SELECT enabled
           FROM zenkai_private.christmas_shop_settings
           WHERE singleton) THEN
        RAISE EXCEPTION 'Etat final incorrect';
    END IF;
END;
$$;

COMMIT;

SELECT
    (SELECT count(*) FROM auth.users) AS comptes,
    (SELECT count(*) FROM public.profiles) AS profils,
    (SELECT count(*) FROM public.user_cards) AS collections,
    (SELECT count(*) FROM public.cards) AS cartes,
    (SELECT count(*) FROM zenkai_private.christmas_offers)
        AS offres_noel,
    (SELECT count(*) FROM zenkai_private.christmas_purchases)
        AS achats_noel,
    (SELECT sum(price_zen)
     FROM zenkai_private.christmas_offers) AS prix_total,
    (SELECT enabled
     FROM zenkai_private.christmas_shop_settings
     WHERE singleton) AS boutique_ouverte;
