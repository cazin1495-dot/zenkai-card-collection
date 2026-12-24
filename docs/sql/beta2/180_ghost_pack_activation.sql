BEGIN;

SET LOCAL lock_timeout = '5s';

-- 180 : Activation du Ghost Pack Corrupted Edition

DO $$
DECLARE
    f record;
    actual_hash text;
BEGIN
    FOR f IN
        SELECT * FROM (VALUES
            (
                'zenkai_private.ghost_pack_roll()',
                'bb7e6a7e1e05a4f80aea42c6358e1ba4'
            ),
            (
                'zenkai_private.draw_ghost_pack_cards(text[])',
                '8591234e6dac7da078b6bd5cadaf2b5c'
            ),
            (
                'zenkai_private.open_boosters_core(text,integer,uuid,text,boolean,boolean)',
                '20ab44de0edc6748c1c6413585b81129'
            ),
            (
                'public.open_boosters(text,integer,uuid,text,boolean)',
                'bf0a1814bf55971f2cc97438cef295c9'
            ),
            (
                'public.open_boosters_ghost_ready(text,integer,uuid,text,boolean)',
                'e41b599f00c43effe993dad2d6bd7fa2'
            ),
            (
                'zenkai_private.secret_after_opening()',
                'e3e2c54c1de0bb0309b5d4b69873ee8f'
            )
        ) AS checks(signature, expected_hash)
    LOOP
        SELECT md5(
            pg_get_functiondef(
                to_regprocedure(f.signature)
            )
        ) INTO actual_hash;

        IF actual_hash IS DISTINCT FROM f.expected_hash THEN
            RAISE EXCEPTION
                'Empreinte inattendue : % (obtenu : %)',
                f.signature, actual_hash;
        END IF;
    END LOOP;

    IF zenkai_private.ghost_pack_roll() THEN
        RAISE EXCEPTION 'Ghost Pack deja actif';
    END IF;
END;
$$;

-- Activation : 1 chance sur 2000

CREATE OR REPLACE FUNCTION zenkai_private.ghost_pack_roll()
RETURNS boolean
LANGUAGE sql
VOLATILE
SET search_path TO ''
AS $function$
    SELECT pg_catalog.random() < 0.0005::double precision;
$function$;

REVOKE ALL ON FUNCTION zenkai_private.ghost_pack_roll()
FROM PUBLIC, anon, authenticated, service_role;

-- Derniers controles avant validation definitive

DO $$
DECLARE
    hits integer;
BEGIN
    IF has_function_privilege(
        'authenticated',
        'zenkai_private.ghost_pack_roll()',
        'EXECUTE'
    ) OR has_function_privilege(
        'anon',
        'zenkai_private.ghost_pack_roll()',
        'EXECUTE'
    ) OR has_function_privilege(
        'service_role',
        'zenkai_private.ghost_pack_roll()',
        'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'Permissions incorrectes';
    END IF;

    SELECT count(*) FILTER (
        WHERE zenkai_private.ghost_pack_roll()
    )
    INTO hits
    FROM generate_series(1, 200000);

    IF hits NOT BETWEEN 50 AND 150 THEN
        RAISE EXCEPTION
            'Resultat statistique inattendu : %', hits;
    END IF;

    RAISE NOTICE 'SIMULATION VALIDEE : % sur 200000', hits;
END;
$$;

COMMIT;

-- Verification definitive de l'activation

SELECT
    regexp_replace(
        p.prosrc, '[[:space:]]', '', 'g'
    ) = 'SELECTpg_catalog.random()<0.0005::doubleprecision;'
        AS ghost_pack_actif,

    0.05 AS probabilite_pourcent,

    2000 AS une_chance_sur,

    p.provolatile = 'v'
        AS tirage_aleatoire_independant,

    NOT has_function_privilege(
        'authenticated', p.oid, 'EXECUTE'
    ) AND NOT has_function_privilege(
        'anon', p.oid, 'EXECUTE'
    ) AND NOT has_function_privilege(
        'service_role', p.oid, 'EXECUTE'
    ) AS tirage_prive_protege,

    md5(pg_get_functiondef(
        'zenkai_private.open_boosters_core(text,integer,uuid,text,boolean,boolean)'::regprocedure
    )) = '20ab44de0edc6748c1c6413585b81129'
        AS moteur_inchange,

    md5(pg_get_functiondef(p.oid))
        AS empreinte_activation

FROM pg_proc p
WHERE p.oid = 'zenkai_private.ghost_pack_roll()'::regprocedure;
