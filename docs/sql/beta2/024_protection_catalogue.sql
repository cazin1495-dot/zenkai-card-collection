
BEGIN;

SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '60s';

LOCK TABLE public.cards IN ACCESS EXCLUSIVE MODE;

-- 1. Verification des protections precedentes.

DO $$
BEGIN
    IF to_regprocedure(
        'zenkai_private.protect_catalogue()'
    ) IS NULL THEN
        RAISE EXCEPTION 'Protection historique absente';
    END IF;

    IF (
        SELECT COUNT(*)
        FROM pg_trigger
        WHERE tgrelid = 'public.cards'::regclass
          AND tgfoid =
            'zenkai_private.protect_catalogue()'::regprocedure
          AND NOT tgisinternal
          AND tgtype = 27
    ) <> 1 THEN
        RAISE EXCEPTION
            'Protection UPDATE DELETE inattendue';
    END IF;

    IF (
        SELECT COUNT(*)
        FROM pg_trigger
        WHERE tgrelid = 'public.cards'::regclass
          AND tgfoid =
            'zenkai_private.protect_catalogue()'::regprocedure
          AND NOT tgisinternal
          AND tgtype = 34
    ) <> 1 THEN
        RAISE EXCEPTION
            'Protection TRUNCATE inattendue';
    END IF;

    RAISE NOTICE 'OK - Protections historiques presentes';
END;
$$;

-- 2. Photographie temporaire des identites officielles.

CREATE TEMP TABLE catalogue_snapshot_024
ON COMMIT DROP
AS
SELECT
    id,
    rarity,
    is_transcendance,
    is_custom_transcendance
FROM public.cards;

-- 3. Retrait des permissions de vidage du catalogue.

REVOKE TRUNCATE ON TABLE public.cards
FROM PUBLIC, anon, authenticated, service_role;

-- 4. Activation permanente des protections.

DO $$
DECLARE
    v_trigger record;
BEGIN
    FOR v_trigger IN
        SELECT tgname
        FROM pg_trigger
        WHERE tgrelid = 'public.cards'::regclass
          AND tgfoid =
            'zenkai_private.protect_catalogue()'::regprocedure
          AND NOT tgisinternal
    LOOP
        EXECUTE format(
            'ALTER TABLE public.cards ENABLE ALWAYS TRIGGER %I',
            v_trigger.tgname
        );

        RAISE NOTICE
            'OK - Protection permanente : %',
            v_trigger.tgname;
    END LOOP;
END;
$$;

-- 5. Verification des permissions effectives.

DO $$
DECLARE
    v_role text;
    v_permission text;
BEGIN
    FOREACH v_role IN ARRAY
        ARRAY['anon', 'authenticated', 'service_role']
    LOOP
        FOREACH v_permission IN ARRAY
            ARRAY['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']
        LOOP
            IF has_table_privilege(
                v_role,
                'public.cards',
                v_permission
            ) THEN
                RAISE EXCEPTION
                    'Permission inattendue : % %',
                    v_role,
                    v_permission;
            END IF;
        END LOOP;

        RAISE NOTICE
            'OK - Ecritures directes interdites : %',
            v_role;
    END LOOP;

    IF (
        SELECT COUNT(*)
        FROM pg_trigger
        WHERE tgrelid = 'public.cards'::regclass
          AND tgfoid =
            'zenkai_private.protect_catalogue()'::regprocedure
          AND NOT tgisinternal
          AND tgenabled = 'A'
    ) <> 2 THEN
        RAISE EXCEPTION
            'Protections permanentes incompletes';
    END IF;

    RAISE NOTICE 'OK - Deux protections permanentes actives';
END;
$$;

-- 6. Tests temporaires.
-- Toutes les donnees de test seront annulees.

SAVEPOINT tests_catalogue_024;

INSERT INTO public.cards (
    id,
    name,
    title,
    rarity,
    draw_packs,
    is_transcendance,
    is_custom_transcendance
)
VALUES
(
    'zz-test-024-classique',
    'Test classique temporaire',
    'Test catalogue 024',
    'commune',
    ARRAY['shonen'],
    false,
    false
),
(
    'zz-test-024-duo',
    'Test Duo temporaire',
    'Test catalogue 024',
    'duo',
    ARRAY['duo'],
    false,
    false
),
(
    'zz-test-024-transcendance',
    'Test Transcendance temporaire',
    'Test catalogue 024',
    'transcendance',
    ARRAY['shonen'],
    true,
    true
);

DO $$
BEGIN
    IF (
        SELECT COUNT(*)
        FROM public.cards
        WHERE id IN (
            'zz-test-024-classique',
            'zz-test-024-duo',
            'zz-test-024-transcendance'
        )
    ) <> 3 THEN
        RAISE EXCEPTION 'Ajouts futurs incomplets';
    END IF;

    RAISE NOTICE 'OK - Ajout futur classique autorise';
    RAISE NOTICE 'OK - Ajout futur Duo autorise';
    RAISE NOTICE 'OK - Ajout futur Transcendance autorise';

    UPDATE public.cards
    SET name = 'Test temporaire catalogue 024'
    WHERE id = 'pc5-chousou';

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Carte historique introuvable';
    END IF;

    RAISE NOTICE 'OK - Modification de metadata autorisee';
END;
$$;

-- 7. Tentatives de modification interdites.

DO $$
DECLARE
    v_case record;
BEGIN
    FOR v_case IN
        SELECT *
        FROM (
            VALUES
            (
                'Rarete historique',
                $q$
                UPDATE public.cards
                SET rarity = 'commune'
                WHERE id = 'pc5-chousou'
                $q$,
                'Rarete historique protegee'
            ),
            (
                'Identifiant historique',
                $q$
                UPDATE public.cards
                SET id = 'zz-test-024-id-modifie'
                WHERE id = 'pc5-chousou'
                $q$,
                'Identifiant historique protege'
            ),
            (
                'Identite Transcendance',
                $q$
                UPDATE public.cards
                SET is_transcendance = true
                WHERE id = 'pc5-chousou'
                $q$,
                'Identite Transcendance protegee'
            ),
            (
                'Transcendance personnalisee',
                $q$
                UPDATE public.cards
                SET is_custom_transcendance = false
                WHERE id = 'trans-gon'
                $q$,
                'Identite Transcendance protegee'
            ),
            (
                'Identite speciale Emma',
                $q$
                UPDATE public.cards
                SET is_transcendance = false
                WHERE id = 'c5-emma-tr'
                $q$,
                'Identite Transcendance protegee'
            ),
            (
                'Rarete Duo',
                $q$
                UPDATE public.cards
                SET rarity = 'mythique'
                WHERE id = 'duo-goku-vegeta'
                $q$,
                'Rarete historique protegee'
            ),
            (
                'Suppression historique',
                $q$
                DELETE FROM public.cards
                WHERE id = 'pc5-chousou'
                $q$,
                'Suppression du catalogue interdite'
            )
        ) AS cases(label, instruction, expected_error)
    LOOP
        BEGIN
            EXECUTE v_case.instruction;

            RAISE EXCEPTION
                'ECHEC SECURITE : %',
                v_case.label;

        EXCEPTION WHEN raise_exception THEN
            IF SQLERRM IS DISTINCT FROM
                v_case.expected_error
            THEN
                RAISE;
            END IF;

            RAISE NOTICE
                'OK - Operation bloquee : %',
                v_case.label;
        END;
    END LOOP;
END;
$$;

-- 8. Test du vidage sur une table temporaire uniquement.
-- Aucun TRUNCATE execute sur le vrai catalogue.

CREATE TEMP TABLE catalogue_truncate_test_024 (
    id integer
);

INSERT INTO catalogue_truncate_test_024
VALUES (1);

CREATE TRIGGER test_catalogue_truncate_024
BEFORE TRUNCATE
ON catalogue_truncate_test_024
FOR EACH STATEMENT
EXECUTE FUNCTION zenkai_private.protect_catalogue();

ALTER TABLE catalogue_truncate_test_024
ENABLE ALWAYS TRIGGER test_catalogue_truncate_024;

DO $$
BEGIN
    BEGIN
        TRUNCATE TABLE catalogue_truncate_test_024;

        RAISE EXCEPTION
            'ECHEC SECURITE : TRUNCATE autorise';

    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM IS DISTINCT FROM
            'Suppression du catalogue interdite'
        THEN
            RAISE;
        END IF;

        RAISE NOTICE 'OK - Vidage du catalogue bloque';
    END;

    IF (
        SELECT COUNT(*)
        FROM catalogue_truncate_test_024
    ) <> 1 THEN
        RAISE EXCEPTION 'Donnee de test perdue';
    END IF;
END;
$$;

-- 9. Annulation de toutes les donnees de test.

ROLLBACK TO SAVEPOINT tests_catalogue_024;
RELEASE SAVEPOINT tests_catalogue_024;

-- 10. Comparaison exacte avec les identites initiales.

DO $$
BEGIN
    IF EXISTS (
        SELECT
            id,
            rarity,
            is_transcendance,
            is_custom_transcendance
        FROM public.cards

        EXCEPT

        SELECT *
        FROM catalogue_snapshot_024
    ) OR EXISTS (
        SELECT *
        FROM catalogue_snapshot_024

        EXCEPT

        SELECT
            id,
            rarity,
            is_transcendance,
            is_custom_transcendance
        FROM public.cards
    ) THEN
        RAISE EXCEPTION
            'Le catalogue historique a ete modifie';
    END IF;

    RAISE NOTICE 'OK - Toutes les identites sont intactes';
    RAISE NOTICE 'OK - Aucune rarete modifiee';
    RAISE NOTICE 'OK - Aucune carte supprimee';
    RAISE NOTICE 'OK - Toutes les donnees de test annulees';
END;
$$;

-- 11. Rapport final.

SELECT
    rarity,
    COUNT(*) AS cartes
FROM public.cards
GROUP BY rarity
ORDER BY rarity;

SELECT
    COUNT(*) AS total_cartes,
    COUNT(*) FILTER (
        WHERE is_transcendance
    ) AS identites_transcendance,
    COUNT(*) FILTER (
        WHERE is_custom_transcendance
    ) AS transcendances_personnalisees
FROM public.cards;

SELECT
    tgname AS protection,
    tgenabled AS activation
FROM pg_trigger
WHERE tgrelid = 'public.cards'::regclass
  AND tgfoid =
    'zenkai_private.protect_catalogue()'::regprocedure
  AND NOT tgisinternal;

SELECT
    r.role_name,
    has_table_privilege(
        r.role_name,
        'public.cards',
        'TRUNCATE'
    ) AS peut_vider_catalogue
FROM (
    VALUES
        ('anon'),
        ('authenticated'),
        ('service_role')
) AS r(role_name);

COMMIT;
