BEGIN;

DO $$
BEGIN
    IF to_regprocedure(
        'public.open_boosters(text,integer,uuid,text,boolean)'
    ) IS NULL THEN
        RAISE EXCEPTION 'Script 009 manquant';
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users) THEN
        RAISE EXCEPTION 'Des comptes existent deja';
    END IF;
END;
$$;

-- Catalogue eligible aux Sceaux Mythiques.
CREATE FUNCTION zenkai_private.mythic_seal_candidates()
RETURNS text[]
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
    SELECT zenkai_private.pack_candidates(
        'shonen',
        'mythique',
        ARRAY[]::text[]
    );
$$;

REVOKE ALL ON FUNCTION
    zenkai_private.mythic_seal_candidates()
FROM PUBLIC, anon, authenticated;

-- Activation securisee d'un Sceau Mythique.
CREATE FUNCTION public.redeem_mythic_seal(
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
    receipt zenkai_private.opening_receipts%ROWTYPE;
    v_payload jsonb := '{"kind":"sceau_mythique"}';
    v_result jsonb;
    v_pool text[];
    v_card text;
    v_copy uuid;
    v_available bigint;
    v_xp integer;
    v_new_collection boolean;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _request_id IS NULL THEN
        RAISE EXCEPTION 'Requete invalide'
            USING ERRCODE = '22023';
    END IF;

    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE id = u
    FOR UPDATE;

    -- Protection contre les requetes repetees.
    SELECT * INTO receipt
    FROM zenkai_private.opening_receipts
    WHERE user_id = u
      AND request_id = _request_id;

    IF FOUND THEN
        IF receipt.payload IS DISTINCT FROM v_payload THEN
            RAISE EXCEPTION 'Identifiant de requete deja utilise'
                USING ERRCODE = '22023';
        END IF;

        RETURN receipt.result;
    END IF;

    v_available := COALESCE(
        (p.reward_packs ->> 'sceau_mythique')::bigint,
        0
    );

    IF v_available < 1 THEN
        RAISE EXCEPTION 'Aucun Sceau Mythique disponible';
    END IF;

    v_pool := zenkai_private.mythic_seal_candidates();

    IF cardinality(v_pool) = 0 THEN
        RAISE EXCEPTION 'Aucune carte Mythique disponible';
    END IF;

    -- Tirage uniforme realise uniquement par Supabase.
    v_card := v_pool[
        1 + floor(random() * cardinality(v_pool))::integer
    ];

    SELECT NOT EXISTS (
        SELECT 1 FROM public.user_cards
        WHERE user_id = u
          AND card_id = v_card
    ) INTO v_new_collection;

    UPDATE public.profiles
    SET reward_packs = jsonb_set(
        reward_packs,
        '{sceau_mythique}',
        to_jsonb(v_available - 1),
        true
    )
    WHERE id = u;

    INSERT INTO public.user_cards (
        user_id,
        card_id,
        transcended,
        awaken_attempted
    )
    VALUES (u, v_card, false, false)
    RETURNING id INTO v_copy;

    v_xp := zenkai_private.record_discovery(u, v_card);

    IF v_xp NOT IN (0, 800) THEN
        RAISE EXCEPTION 'XP Mythique incorrecte';
    END IF;

    IF v_xp > 0 THEN
        PERFORM zenkai_private.award_xp(u, v_xp);
    END IF;

    v_result := jsonb_build_object(
        'request_id', _request_id,
        'consumed_reward', 'sceau_mythique',
        'zen_cost', 0,
        'stock_used', 0,
        'bonus_used', 0,
        'booster_xp', 0,
        'discovery_xp', v_xp,
        'discoveries', CASE WHEN v_xp > 0
            THEN '{"mythique":1}'::jsonb
            ELSE '{}'::jsonb
        END,
        'cards', jsonb_build_array(
            jsonb_build_object(
                'user_card_id', v_copy,
                'card_id', v_card,
                'custom_transcendance', false,
                'new_discovery', v_xp > 0,
                'new_to_collection', v_new_collection
            )
        )
    );

    INSERT INTO zenkai_private.opening_receipts (
        user_id, request_id, payload, result
    )
    VALUES (u, _request_id, v_payload, v_result);

    RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION
    public.redeem_mythic_seal(uuid)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.redeem_mythic_seal(uuid)
TO authenticated;

-- TESTS TEMPORAIRES.
SAVEPOINT tests_seals;

INSERT INTO auth.users (id, email)
VALUES
('00000000-0000-4000-8000-000000000001',
 'seal-a@example.invalid'),
('00000000-0000-4000-8000-000000000002',
 'seal-b@example.invalid');

UPDATE public.profiles
SET reward_packs = '{"sceau_mythique":1}',
    mission_opened = 3,
    mission_cards = 15,
    boosters_opened_total = 10
WHERE id = '00000000-0000-4000-8000-000000000001';

UPDATE public.booster_pity
SET counter = 249
WHERE user_id = '00000000-0000-4000-8000-000000000001';

DO $$
DECLARE
    pool text[];
BEGIN
    pool := zenkai_private.mythic_seal_candidates();

    IF cardinality(pool) = 0 OR EXISTS (
        SELECT 1
        FROM public.cards c
        WHERE c.id = ANY(pool)
          AND (
              c.rarity <> 'mythique'
              OR c.is_transcendance
              OR c.is_custom_transcendance
              OR NOT c.active
              OR lower(c.id) LIKE 'noel-%'
              OR cardinality(c.draw_packs) = 0
          )
    ) THEN
        RAISE EXCEPTION 'Catalogue du sceau incorrect';
    END IF;

    RAISE NOTICE 'OK 01 - % cartes Mythiques eligibles',
        cardinality(pool);

    RAISE NOTICE 'OK 02 - Noel et Transcendances exclus';
END;
$$;

SET LOCAL ROLE authenticated;

DO $$
DECLARE
    a uuid := '00000000-0000-4000-8000-000000000001';
    b uuid := '00000000-0000-4000-8000-000000000002';
    req uuid := gen_random_uuid();
    r jsonb;
    p public.profiles%ROWTYPE;
BEGIN
    PERFORM set_config(
        'request.jwt.claim.sub', a::text, true
    );

    r := public.redeem_mythic_seal(req);

    SELECT * INTO STRICT p
    FROM public.profiles WHERE id = a;

    IF jsonb_array_length(r -> 'cards') <> 1
       OR (SELECT count(*) FROM public.user_cards) <> 1
       OR (p.reward_packs ->> 'sceau_mythique')::integer <> 0
    THEN
        RAISE EXCEPTION 'Consommation du sceau incorrecte';
    END IF;

    RAISE NOTICE 'OK 03 - Un sceau pour une carte';

    IF p.xp <> 800 OR p.level <> 2
       OR (r ->> 'discovery_xp')::integer <> 800
       OR (r ->> 'booster_xp')::integer <> 0 THEN
        RAISE EXCEPTION 'XP du sceau incorrecte';
    END IF;

    RAISE NOTICE 'OK 04 - 800 XP de decouverte';

    IF p.coins <> 600
       OR p.boosters_stored <> 15
       OR p.bonus_boosters <> 0
       OR (p.reward_packs ->> 'classique')::integer <> 1
    THEN
        RAISE EXCEPTION 'Ressources incorrectes';
    END IF;

    RAISE NOTICE 'OK 05 - Aucun debit et recompense de niveau';

    IF p.mission_opened <> 3
       OR p.mission_cards <> 15
       OR p.boosters_opened_total <> 10
       OR (SELECT counter FROM public.booster_pity
           WHERE user_id = a) <> 249 THEN
        RAISE EXCEPTION 'Compteurs modifies';
    END IF;

    RAISE NOTICE 'OK 06 - Missions et garantie inchangees';

    IF public.redeem_mythic_seal(req) IS DISTINCT FROM r
       OR (SELECT count(*) FROM public.user_cards) <> 1
       OR (SELECT xp FROM public.profiles WHERE id = a) <> 800
    THEN
        RAISE EXCEPTION 'Double activation';
    END IF;

    RAISE NOTICE 'OK 07 - Protection contre les doubles activations';

    BEGIN
        PERFORM public.open_boosters('shonen', 1, req);
        RAISE EXCEPTION 'Requete reutilisee';
    EXCEPTION WHEN invalid_parameter_value THEN
        RAISE NOTICE 'OK 08 - Reutilisation interfonction bloquee';
    END;

    BEGIN
        PERFORM public.redeem_mythic_seal(gen_random_uuid());
        RAISE EXCEPTION 'Activation sans sceau autorisee';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Aucun Sceau Mythique disponible' THEN
            RAISE;
        END IF;
        RAISE NOTICE 'OK 09 - Activation sans sceau bloquee';
    END;

    PERFORM set_config(
        'request.jwt.claim.sub', b::text, true
    );

    IF EXISTS (SELECT 1 FROM public.user_cards) THEN
        RAISE EXCEPTION 'Collection privee visible';
    END IF;

    BEGIN
        PERFORM public.redeem_mythic_seal(req);
        RAISE EXCEPTION 'Requete privee reutilisee';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Aucun Sceau Mythique disponible' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 10 - Comptes et requetes isoles';
END;
$$;

RESET ROLE;

-- Simulation d'un joueur ayant deja decouvert
-- toutes les cartes Mythiques eligibles.
INSERT INTO zenkai_private.card_discoveries (
    user_id, card_id, discovery_xp
)
SELECT
    '00000000-0000-4000-8000-000000000001',
    candidate,
    800
FROM unnest(
    zenkai_private.mythic_seal_candidates()
) AS cards(candidate)
ON CONFLICT (user_id, card_id) DO NOTHING;

DELETE FROM public.user_cards
WHERE user_id = '00000000-0000-4000-8000-000000000001';

UPDATE public.profiles
SET reward_packs = jsonb_set(
    reward_packs, '{sceau_mythique}', '1'::jsonb
)
WHERE id = '00000000-0000-4000-8000-000000000001';

SET LOCAL ROLE authenticated;

DO $$
DECLARE
    u uuid := '00000000-0000-4000-8000-000000000001';
    r jsonb;
BEGIN
    PERFORM set_config(
        'request.jwt.claim.sub', u::text, true
    );

    r := public.redeem_mythic_seal(gen_random_uuid());

    IF (r ->> 'discovery_xp')::integer <> 0
       OR (SELECT xp FROM public.profiles WHERE id = u) <> 800
       OR (SELECT count(*) FROM public.user_cards) <> 1
    THEN
        RAISE EXCEPTION 'XP de decouverte attribuee deux fois';
    END IF;

    RAISE NOTICE 'OK 11 - Decouverte permanente meme apres suppression';
END;
$$;

RESET ROLE;

DO $$
BEGIN
    IF has_function_privilege(
        'anon',
        'public.redeem_mythic_seal(uuid)',
        'EXECUTE'
    ) OR has_function_privilege(
        'authenticated',
        'zenkai_private.mythic_seal_candidates()',
        'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'Permissions dangereuses';
    END IF;

    RAISE NOTICE 'OK 12 - Permissions securisees';
END;
$$;

ROLLBACK TO SAVEPOINT tests_seals;

COMMIT;

SELECT
    (SELECT count(*) FROM auth.users) AS comptes,
    (SELECT count(*) FROM public.profiles) AS profils,
    (SELECT count(*) FROM public.user_cards) AS collections,
    (SELECT count(*) FROM zenkai_private.card_discoveries)
        AS decouvertes,
    (SELECT count(*) FROM zenkai_private.opening_receipts)
        AS ouvertures,
    (SELECT count(*) FROM public.cards) AS cartes,
    cardinality(zenkai_private.mythic_seal_candidates())
        AS mythiques_eligibles;
