-- Zenkai Beta 2 : Sceau Duo. Simulation transactionnelle.
-- Base : definitions de production exportees le 2026-12-07.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '120s';
DO $guard$
BEGIN
    IF (SELECT pg_catalog.md5(pg_catalog.btrim(pg_catalog.replace(prosrc, chr(13), ''), E' \n\t'))
        FROM pg_catalog.pg_proc WHERE oid = pg_catalog.to_regprocedure('public.redeem_reward_seal(text,uuid)'))
        IS DISTINCT FROM 'b911488460fc3656f3106a4695f44d1f' THEN
        RAISE EXCEPTION 'Definition de production differente : redeem_reward_seal';
    END IF;
    IF (SELECT pg_catalog.md5(pg_catalog.btrim(pg_catalog.replace(prosrc, chr(13), ''), E' \n\t'))
        FROM pg_catalog.pg_proc WHERE oid = pg_catalog.to_regprocedure('zenkai_private.pack_candidates(text,public.card_rarity,text[])'))
        IS DISTINCT FROM 'a061680052658131514f69ea52492839' THEN
        RAISE EXCEPTION 'Definition de production differente : pack_candidates';
    END IF;
    IF (SELECT pg_catalog.md5(pg_catalog.btrim(pg_catalog.replace(prosrc, chr(13), ''), E' \n\t'))
        FROM pg_catalog.pg_proc WHERE oid = pg_catalog.to_regprocedure('zenkai_private.record_discovery(uuid,text)'))
        IS DISTINCT FROM '4c354461b85de89daa759b8f45f26a6f' THEN
        RAISE EXCEPTION 'Definition de production differente : record_discovery';
    END IF;
    IF (SELECT pg_catalog.md5(pg_catalog.btrim(pg_catalog.replace(prosrc, chr(13), ''), E' \n\t'))
        FROM pg_catalog.pg_proc WHERE oid = pg_catalog.to_regprocedure('public.game_state()'))
        IS DISTINCT FROM '2aa4215a7262e778c75c94a266a5adb6' THEN
        RAISE EXCEPTION 'Definition de production differente : game_state';
    END IF;
    IF cardinality(zenkai_private.pack_candidates('duo','duo',ARRAY[]::text[])) = 0 THEN
        RAISE EXCEPTION 'Aucune carte Duo eligible';
    END IF;
    RAISE NOTICE 'OK - Definitions et catalogue Duo verifies';
END;
$guard$;

-- Zenkai Beta 2 : optimisation des sceaux, prototype non installe.
CREATE OR REPLACE FUNCTION public.redeem_reward_seal(_seal text, _request_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    u uuid := auth.uid();
    p public.profiles%ROWTYPE;
    receipt zenkai_private.opening_receipts%ROWTYPE;

    v_payload jsonb;
    v_result jsonb;
    v_cards jsonb := '[]'::jsonb;
    v_discoveries jsonb := '{}'::jsonb;

    v_rarity public.card_rarity;
    v_last public.card_rarity;
    v_pool text[];
    v_cache jsonb := '{}'::jsonb;
    v_used text[] := ARRAY[]::text[];

    v_card text;
    v_copy uuid;
    v_available bigint;
    v_xp integer;
    v_expected_xp integer;
    v_total_xp integer := 0;
    v_new_collection boolean;

BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _request_id IS NULL
       OR _seal IS NULL
       OR _seal NOT IN (
           'sceau_mythique',
           'sceau_transcendance',
           'sceau_duo'
       ) THEN
        RAISE EXCEPTION 'Sceau ou requete invalide'
            USING ERRCODE = '22023';
    END IF;

    v_payload := jsonb_build_object('kind', _seal);

    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE id = u
    FOR UPDATE;

    -- Reprise des ouvertures deja enregistrees,
    -- y compris les anciens Sceaux Mythiques.

    SELECT * INTO receipt
    FROM zenkai_private.opening_receipts
    WHERE user_id = u
      AND request_id = _request_id;

    IF FOUND THEN
        IF receipt.payload IS DISTINCT FROM v_payload THEN
            RAISE EXCEPTION
                'Identifiant de requete deja utilise'
                USING ERRCODE = '22023';
        END IF;

        RETURN receipt.result;
    END IF;

    v_available := COALESCE(
        (p.reward_packs ->> _seal)::bigint,
        0
    );

    IF v_available < 1 THEN
        RAISE EXCEPTION 'Aucun sceau disponible';
    END IF;

    v_last := CASE _seal
        WHEN 'sceau_mythique'
            THEN 'mythique'::public.card_rarity
        WHEN 'sceau_duo'
            THEN 'duo'::public.card_rarity
        ELSE 'transcendance'::public.card_rarity
    END;

    -- Verification de toutes les raretes avant consommation.

    FOREACH v_rarity IN ARRAY ARRAY[
        'commune'::public.card_rarity,
        'non_commune'::public.card_rarity,
        'rare'::public.card_rarity,
        'epique'::public.card_rarity,
        v_last
    ]
    LOOP
        v_pool := zenkai_private.pack_candidates(
            CASE WHEN v_rarity = 'duo' THEN 'duo' ELSE 'shonen' END,
            v_rarity,
            ARRAY[]::text[]
        );
        v_cache := jsonb_set(v_cache, ARRAY[v_rarity::text], to_jsonb(v_pool), true);
        IF cardinality(v_pool) = 0 THEN
            RAISE EXCEPTION
                'Catalogue insuffisant pour le sceau : %',
                v_rarity;
        END IF;
    END LOOP;

    -- Consommation d'un seul sceau.

    UPDATE public.profiles
    SET reward_packs = jsonb_set(
        reward_packs,
        ARRAY[_seal],
        to_jsonb(v_available - 1),
        true
    )
    WHERE id = u;

    -- Tirage des cinq raretes garanties.

    FOREACH v_rarity IN ARRAY ARRAY[
        'commune'::public.card_rarity,
        'non_commune'::public.card_rarity,
        'rare'::public.card_rarity,
        'epique'::public.card_rarity,
        v_last
    ]
    LOOP
        SELECT ARRAY(
            SELECT x.id
            FROM jsonb_array_elements_text(v_cache -> v_rarity::text) WITH ORDINALITY AS x(id, ord)
            WHERE NOT (x.id = ANY(v_used))
            ORDER BY x.ord
        ) INTO v_pool;

        IF cardinality(v_pool) = 0 THEN
            RAISE EXCEPTION
                'Aucune carte disponible : %',
                v_rarity;
        END IF;

        v_card := v_pool[
            1 + floor(
                random() * cardinality(v_pool)
            )::integer
        ];

        SELECT NOT EXISTS (
            SELECT 1
            FROM public.user_cards
            WHERE user_id = u
              AND card_id = v_card
        )
        INTO v_new_collection;

        INSERT INTO public.user_cards (
            user_id,
            card_id,
            transcended,
            awaken_attempted
        )
        VALUES (
            u,
            v_card,
            false,
            false
        )
        RETURNING id INTO v_copy;

        v_xp := zenkai_private.record_discovery(
            u,
            v_card
        );

        v_expected_xp := CASE v_rarity
            WHEN 'commune' THEN 40
            WHEN 'non_commune' THEN 60
            WHEN 'rare' THEN 100
            WHEN 'epique' THEN 200
            WHEN 'mythique' THEN 800
            WHEN 'transcendance' THEN 2500
            WHEN 'duo' THEN 2500
        END;

        IF v_xp NOT IN (0, v_expected_xp) THEN
            RAISE EXCEPTION
                'XP de decouverte incoherente';
        END IF;

        v_total_xp := v_total_xp + v_xp;

        IF v_xp > 0 THEN
            v_discoveries := jsonb_set(
                v_discoveries,
                ARRAY[v_rarity::text],
                '1'::jsonb,
                true
            );
        END IF;

        v_used := array_append(v_used, v_card);

        v_cards := v_cards || jsonb_build_array(
            jsonb_build_object(
                'user_card_id', v_copy,
                'card_id', v_card,
                'custom_transcendance',
                    v_rarity = 'transcendance',
                'new_discovery', v_xp > 0,
                'new_to_collection', v_new_collection
            )
        );
    END LOOP;

    IF v_total_xp > 0 THEN
        PERFORM zenkai_private.award_xp(
            u,
            v_total_xp
        );
    END IF;

    v_result := jsonb_build_object(
        'request_id', _request_id,
        'consumed_reward', _seal,
        'opened', 1,
        'zen_cost', 0,
        'stock_used', 0,
        'bonus_used', 0,
        'booster_xp', 0,
        'discovery_xp', v_total_xp,
        'discoveries', v_discoveries,
        'cards', v_cards
    );

    INSERT INTO zenkai_private.opening_receipts (
        user_id,
        request_id,
        payload,
        result
    )
    VALUES (
        u,
        _request_id,
        v_payload,
        v_result
    );

    RETURN v_result;
END;
$function$;



-- Conserver la fonction et ses permissions, annuler toutes les donnees de test.
DO $permissions$
BEGIN
    IF has_function_privilege('anon','public.redeem_reward_seal(text,uuid)','EXECUTE')
       OR NOT has_function_privilege('authenticated','public.redeem_reward_seal(text,uuid)','EXECUTE') THEN
        RAISE EXCEPTION 'Permissions du sceau incorrectes';
    END IF;
    IF NOT (SELECT prosecdef FROM pg_proc WHERE oid = 'public.redeem_reward_seal(text,uuid)'::regprocedure) THEN
        RAISE EXCEPTION 'Securite du sceau incorrecte';
    END IF;
END;
$permissions$;

SAVEPOINT tests_sceau_duo;

DO $test$
DECLARE
    u uuid := gen_random_uuid();
    req uuid;
    receipt jsonb;
    replay jsonb;
    seal text;
    expected public.card_rarity[];
    actual public.card_rarity[];
    expected_last public.card_rarity;
    row_card jsonb;
    xp integer;
    i integer;
    pity_before integer;
    coins_before bigint;
    count_before bigint;
    rewards_before jsonb;
    mission_before integer;
BEGIN
    INSERT INTO auth.users(id,email)
    VALUES (u,'seal-duo-test-' || u::text || '@example.invalid');
    PERFORM set_config('request.jwt.claim.sub',u::text,true);
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
    -- Initialiser le compte de test selon le parcours normal.
    PERFORM public.game_state();
    UPDATE public.profiles SET reward_packs = reward_packs ||
        '{"sceau_duo":1,"sceau_mythique":1,"sceau_transcendance":1}'::jsonb WHERE id = u;
    IF NOT FOUND THEN RAISE EXCEPTION 'Profil temporaire absent'; END IF;
    SELECT counter INTO STRICT pity_before FROM public.booster_pity WHERE user_id = u;
    SELECT mission_opened INTO STRICT mission_before FROM public.profiles WHERE id = u;

    FOREACH seal IN ARRAY ARRAY['sceau_duo','sceau_mythique','sceau_transcendance'] LOOP
        expected_last := CASE seal WHEN 'sceau_duo' THEN 'duo'::public.card_rarity
            WHEN 'sceau_mythique' THEN 'mythique'::public.card_rarity
            ELSE 'transcendance'::public.card_rarity END;
        expected := ARRAY['commune','non_commune','rare','epique',expected_last::text]::public.card_rarity[];
        SELECT count(*) INTO count_before FROM public.user_cards WHERE user_id = u;
        req := gen_random_uuid();
        receipt := public.redeem_reward_seal(seal,req);
        IF receipt->>'consumed_reward' IS DISTINCT FROM seal
           OR (receipt->>'opened')::int IS DISTINCT FROM 1
           OR (receipt->>'zen_cost')::int IS DISTINCT FROM 0
           OR (receipt->>'stock_used')::int IS DISTINCT FROM 0
           OR (receipt->>'bonus_used')::int IS DISTINCT FROM 0
           OR (receipt->>'booster_xp')::int IS DISTINCT FROM 0
           OR jsonb_array_length(receipt->'cards') IS DISTINCT FROM 5 THEN
            RAISE EXCEPTION 'Recu incorrect : %',seal;
        END IF;
        actual := ARRAY[]::public.card_rarity[];
        xp := 0;
        i := 0;
        FOR row_card IN SELECT value FROM jsonb_array_elements(receipt->'cards') LOOP
            i := i+1;
            IF NOT (row_card->>'card_id' = ANY(zenkai_private.pack_candidates(
                CASE WHEN expected[i]='duo' THEN 'duo' ELSE 'shonen' END,
                expected[i],ARRAY[]::text[]))) THEN
                RAISE EXCEPTION 'Carte hors catalogue attendu : % / %',seal,i;
            END IF;
            IF (row_card->>'custom_transcendance')::boolean IS DISTINCT FROM (expected[i]='transcendance') THEN
                RAISE EXCEPTION 'Forme de carte incorrecte : % / %',seal,i;
            END IF;
            IF NOT EXISTS (SELECT 1 FROM public.user_cards c WHERE c.user_id=u AND c.id=(row_card->>'user_card_id')::uuid AND c.card_id=row_card->>'card_id') THEN
                RAISE EXCEPTION 'Carte absente de la collection';
            END IF;
            IF (row_card->>'new_discovery')::boolean THEN
                xp := xp + CASE expected[i] WHEN 'commune' THEN 40 WHEN 'non_commune' THEN 60 WHEN 'rare' THEN 100 WHEN 'epique' THEN 200 WHEN 'mythique' THEN 800 ELSE 2500 END;
            END IF;
        END LOOP;
        IF xp IS DISTINCT FROM (receipt->>'discovery_xp')::int THEN RAISE EXCEPTION 'XP incorrecte : %',seal; END IF;
        IF seal='sceau_duo' AND xp IS DISTINCT FROM 2900 THEN RAISE EXCEPTION 'XP Duo attendue sur compte neuf : %',xp; END IF;
        IF (SELECT count(*) FROM public.user_cards WHERE user_id=u) <> count_before+5 THEN RAISE EXCEPTION 'Nombre de cartes incorrect'; END IF;
        IF (SELECT (reward_packs->>seal)::int FROM public.profiles WHERE id=u) IS DISTINCT FROM 0 THEN RAISE EXCEPTION 'Stock incorrect : %',seal; END IF;
        SELECT reward_packs,coins INTO STRICT rewards_before,coins_before FROM public.profiles WHERE id=u;
        replay := public.redeem_reward_seal(seal,req);
        IF replay IS DISTINCT FROM receipt OR (SELECT count(*) FROM public.user_cards WHERE user_id=u) <> count_before+5
            OR (SELECT reward_packs FROM public.profiles WHERE id=u) IS DISTINCT FROM rewards_before
            OR (SELECT coins FROM public.profiles WHERE id=u) IS DISTINCT FROM coins_before THEN
            RAISE EXCEPTION 'Rejeu non idempotent : %',seal;
        END IF;
        BEGIN
            PERFORM public.redeem_reward_seal(seal,gen_random_uuid());
            RAISE EXCEPTION 'Ouverture sans stock acceptee';
        EXCEPTION WHEN raise_exception THEN
            IF SQLERRM <> 'Aucun sceau disponible' THEN RAISE; END IF;
        END;
        RAISE NOTICE 'OK - % : 5 cartes, XP, stock, rejeu, absence de stock',seal;
    END LOOP;
    IF (SELECT counter FROM public.booster_pity WHERE user_id=u) IS DISTINCT FROM pity_before OR
       (SELECT mission_opened FROM public.profiles WHERE id=u) IS DISTINCT FROM mission_before THEN
        RAISE EXCEPTION 'Pity ou mission modifies';
    END IF;
    -- Controle du retour de l'inventaire dans game_state.
    IF (public.game_state()->'reward_packs'->>'sceau_duo')::int IS DISTINCT FROM 0 THEN
        RAISE EXCEPTION 'Sceau Duo absent de game_state';
    END IF;
    RAISE NOTICE 'OK - Pity, missions et inventaire';
END;
$test$;
ROLLBACK TO SAVEPOINT tests_sceau_duo;
RELEASE SAVEPOINT tests_sceau_duo;

ROLLBACK;
