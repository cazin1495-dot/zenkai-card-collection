
BEGIN;

SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '60s';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.cards
        WHERE id = 'al-399972'
          AND rarity = 'commune'
          AND active IS FALSE
    ) THEN
        RAISE EXCEPTION 'Carte archivee non conforme';
    END IF;
END;
$$;

ALTER TABLE public.cards
ADD CONSTRAINT mosu_hine_archivee
CHECK (
    id <> 'al-399972'
    OR active IS FALSE
);

DO $$
DECLARE
    contrainte text;
BEGIN
    BEGIN
        UPDATE public.cards
        SET active = true
        WHERE id = 'al-399972';

        RAISE EXCEPTION 'ECHEC - Reactivation autorisee';

    EXCEPTION WHEN check_violation THEN
        GET STACKED DIAGNOSTICS
            contrainte = CONSTRAINT_NAME;

        IF contrainte <> 'mosu_hine_archivee' THEN
            RAISE;
        END IF;

        RAISE NOTICE 'OK - Reactivation interdite';
    END;
END;
$$;

SAVEPOINT test_ajout_futur;

INSERT INTO public.cards (
    id, name, title, rarity, draw_packs,
    is_transcendance, is_custom_transcendance, active
)
VALUES (
    'zz-test-037-ajout',
    'Carte temporaire',
    'Test ajout futur',
    'commune',
    ARRAY['shonen'],
    false, false, true
);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.cards
        WHERE id = 'zz-test-037-ajout'
          AND active
    ) THEN
        RAISE EXCEPTION 'Ajout futur impossible';
    END IF;

    RAISE NOTICE 'OK - Ajout futur autorise';
END;
$$;

ROLLBACK TO SAVEPOINT test_ajout_futur;
RELEASE SAVEPOINT test_ajout_futur;

SELECT
    count(*) AS total,
    count(*) FILTER (WHERE active) AS actives,
    count(*) FILTER (WHERE NOT active) AS archivees
FROM public.cards;

COMMIT;
