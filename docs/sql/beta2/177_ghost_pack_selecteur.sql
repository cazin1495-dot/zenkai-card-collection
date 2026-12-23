-- Zenkai Beta 2 : selecteur prive Ghost Pack.
-- Archive de la definition installee et exportee depuis Supabase.
-- Empreinte live (fins de ligne mixtes) : 8591234e6dac7da078b6bd5cadaf2b5c
-- Empreintes de verification normalisees LF.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';

DO $guard$
BEGIN
    IF md5(replace(pg_get_functiondef('zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)'::regprocedure),chr(13),'')) IS DISTINCT FROM 'f54efc1476db6e53283a83e3c9025ed7'
       OR md5(pg_get_functiondef('zenkai_private.pack_candidates(text,public.card_rarity,text[])'::regprocedure)) IS DISTINCT FROM '1c8b7fab4675ba833b4529e1d96e2d62' THEN
        RAISE EXCEPTION 'Moteur de tirage ou catalogue different de la version auditee';
    END IF;
    IF to_regprocedure('zenkai_private.draw_ghost_pack_cards(text[])') IS NOT NULL THEN
        IF md5(replace(pg_get_functiondef('zenkai_private.draw_ghost_pack_cards(text[])'::regprocedure),chr(13),'')) IS DISTINCT FROM 'de41ffed2c7ef7773b166a0f71121f70' OR NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid='zenkai_private.draw_ghost_pack_cards(text[])'::regprocedure AND proowner='postgres'::regrole AND proacl::text='{postgres=X/postgres}') THEN
            RAISE EXCEPTION 'Selecteur existant different de l archive';
        END IF;
    END IF;
END;
$guard$;

CREATE OR REPLACE FUNCTION zenkai_private.draw_ghost_pack_cards(_owned_secrets text[])
 RETURNS text[]
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
    v_legendaries text[];
    v_mythic text;
    v_transcendances text[];
    v_secret text;
    v_trans_count integer;
BEGIN
    IF _owned_secrets IS NULL
       OR array_position(_owned_secrets, NULL) IS NOT NULL THEN
        RAISE EXCEPTION 'Collection invalide';
    END IF;

    -- Cartes 1 et 2 : legendaires distinctes.
    SELECT ARRAY(
        SELECT x.id
        FROM unnest(
            zenkai_private.pack_candidates(
                'zenkai', 'legendaire', ARRAY[]::text[]
            )
        ) AS x(id)
        ORDER BY random()
        LIMIT 2
    ) INTO v_legendaries;

    -- Carte 3 : mythique.
    SELECT x.id INTO v_mythic
    FROM unnest(
        zenkai_private.pack_candidates(
            'zenkai', 'mythique', ARRAY[]::text[]
        )
    ) AS x(id)
    ORDER BY random()
    LIMIT 1;

    -- Secrete non possedee.
    SELECT c.id INTO v_secret
    FROM public.cards c
    WHERE c.active
      AND c.rarity = 'secrete'
      AND NOT (c.id = ANY(_owned_secrets))
    ORDER BY random()
    LIMIT 1;

    -- Deux transcendances si toutes les secretes
    -- sont deja possedees.
    v_trans_count := CASE
        WHEN v_secret IS NULL THEN 2
        ELSE 1
    END;

    SELECT ARRAY(
        SELECT c.id
        FROM public.cards c
        WHERE c.id = ANY(
            zenkai_private.pack_candidates(
                'zenkai',
                'transcendance',
                ARRAY[]::text[]
            )
        )
          AND c.active
          AND c.rarity = 'transcendance'
          AND c.is_custom_transcendance
          AND c.is_transcendance
        ORDER BY random()
        LIMIT v_trans_count
    ) INTO v_transcendances;

    IF cardinality(v_legendaries) <> 2
       OR v_mythic IS NULL
       OR cardinality(v_transcendances) <> v_trans_count THEN
        RAISE EXCEPTION 'Catalogue Ghost Pack insuffisant';
    END IF;

    IF v_secret IS NULL THEN
        RETURN v_legendaries
            || ARRAY[v_mythic]
            || v_transcendances;
    END IF;

    RETURN v_legendaries
        || ARRAY[v_mythic]
        || v_transcendances
        || ARRAY[v_secret];
END;
$function$
;
REVOKE ALL ON FUNCTION zenkai_private.draw_ghost_pack_cards(text[]) FROM PUBLIC, anon, authenticated, service_role;

DO $verify$
BEGIN
    IF md5(replace(pg_get_functiondef('zenkai_private.draw_ghost_pack_cards(text[])'::regprocedure),chr(13),'')) IS DISTINCT FROM 'de41ffed2c7ef7773b166a0f71121f70'
       OR NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid='zenkai_private.draw_ghost_pack_cards(text[])'::regprocedure AND proowner='postgres'::regrole AND proacl::text='{postgres=X/postgres}') THEN
        RAISE EXCEPTION 'Selecteur ou permissions non conformes';
    END IF;
    IF has_function_privilege('anon','zenkai_private.draw_ghost_pack_cards(text[])'::regprocedure,'EXECUTE')
       OR has_function_privilege('authenticated','zenkai_private.draw_ghost_pack_cards(text[])'::regprocedure,'EXECUTE')
       OR has_function_privilege('service_role','zenkai_private.draw_ghost_pack_cards(text[])'::regprocedure,'EXECUTE') THEN
        RAISE EXCEPTION 'Selecteur accessible aux joueurs';
    END IF;
END;
$verify$;
COMMIT;
