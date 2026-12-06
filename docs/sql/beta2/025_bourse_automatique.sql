BEGIN;

SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '120s';

DO $$
BEGIN
    IF to_regprocedure(
        'zenkai_private.refresh_market_prices()'
    ) IS NULL THEN
        RAISE EXCEPTION 'Moteur de la Bourse absent';
    END IF;
END;
$$;

-- Installation du planificateur Supabase.

CREATE EXTENSION IF NOT EXISTS pg_cron
WITH SCHEMA pg_catalog;

GRANT USAGE ON SCHEMA cron TO postgres;
GRANT ALL PRIVILEGES ON ALL TABLES
IN SCHEMA cron TO postgres;

-- Protection contre une double installation.

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM cron.job
        WHERE jobname = 'zenkai-bourse-quotidienne'
           OR command ILIKE '%refresh_market_prices%'
           OR command ILIKE '%run_daily_market_refresh%'
    ) THEN
        RAISE EXCEPTION
            'Automatisation de la Bourse deja presente';
    END IF;
END;
$$;

-- Journal prive des actualisations reussies.

CREATE TABLE zenkai_private.market_refresh_history (
    market_day date PRIMARY KEY,
    completed_at timestamptz NOT NULL,
    result jsonb NOT NULL
);

ALTER TABLE zenkai_private.market_refresh_history
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON zenkai_private.market_refresh_history
FROM PUBLIC, anon, authenticated, service_role;

-- Actualisation quotidienne avec protection
-- contre les executions simultanees.

CREATE FUNCTION zenkai_private.run_daily_market_refresh()
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_day date;
    v_result jsonb;
BEGIN
    PERFORM pg_advisory_xact_lock(6756,21);

    v_day := (
        clock_timestamp() AT TIME ZONE 'Europe/Paris'
    )::date;

    IF EXISTS (
        SELECT 1
        FROM zenkai_private.market_refresh_history
        WHERE market_day = v_day
    ) THEN
        RETURN jsonb_build_object(
            'status','already_completed',
            'date',v_day
        );
    END IF;

    v_result :=
        zenkai_private.refresh_market_prices();

    IF (v_result->>'date')::date
        IS DISTINCT FROM v_day
    THEN
        RAISE EXCEPTION
            'Changement de jour pendant le calcul';
    END IF;

    INSERT INTO zenkai_private.market_refresh_history (
        market_day,
        completed_at,
        result
    )
    VALUES (
        v_day,
        clock_timestamp(),
        v_result
    );

    RETURN v_result || jsonb_build_object(
        'status','completed'
    );
END;
$$;

REVOKE ALL ON FUNCTION
zenkai_private.run_daily_market_refresh()
FROM PUBLIC, anon, authenticated, service_role;

-- Verification des permissions.

DO $$
DECLARE
    v_role text;
BEGIN
    FOREACH v_role IN ARRAY
        ARRAY['anon','authenticated','service_role']
    LOOP
        IF has_function_privilege(
            v_role,
            'zenkai_private.run_daily_market_refresh()',
            'EXECUTE'
        ) THEN
            RAISE EXCEPTION
                'Permission inattendue : %', v_role;
        END IF;
    END LOOP;

    RAISE NOTICE 'OK - Automatisation privee';
END;
$$;

-- Photographie des prix avant les tests.

SELECT pg_advisory_xact_lock(6756,21);

CREATE TEMP TABLE prices_before_025
ON COMMIT DROP AS
SELECT * FROM public.market_card_prices;

CREATE TEMP TABLE references_before_025
ON COMMIT DROP AS
SELECT * FROM public.market_card_references;

SAVEPOINT tests_bourse_025;

-- Simulation d'un prix datant d'une ancienne journee.

UPDATE public.market_card_prices
SET calculated_at = clock_timestamp() - interval '2 days'
WHERE (card_id,form) = (
    SELECT card_id,form
    FROM public.market_card_prices
    ORDER BY card_id,form
    LIMIT 1
);

DO $$
DECLARE
    v_first jsonb;
    v_second jsonb;
BEGIN
    v_first :=
        zenkai_private.run_daily_market_refresh();

    IF v_first->>'status'
        IS DISTINCT FROM 'completed'
    THEN
        RAISE EXCEPTION
            'Premier calcul non valide';
    END IF;

    IF coalesce(
        (v_first->>'updated_prices')::bigint,0
    ) < 1 THEN
        RAISE EXCEPTION
            'Prix ancien non actualise';
    END IF;

    RAISE NOTICE
        'OK - Actualisation quotidienne fonctionnelle';

    IF (
        SELECT count(*)
        FROM zenkai_private.market_refresh_history
    ) <> 1 THEN
        RAISE EXCEPTION 'Journal quotidien invalide';
    END IF;

    RAISE NOTICE 'OK - Actualisation enregistree';
END;
$$;

CREATE TEMP TABLE prices_after_first_025
ON COMMIT DROP AS
SELECT * FROM public.market_card_prices;

DO $$
DECLARE
    v_result jsonb;
BEGIN
    v_result :=
        zenkai_private.run_daily_market_refresh();

    IF v_result->>'status'
        IS DISTINCT FROM 'already_completed'
    THEN
        RAISE EXCEPTION 'Double calcul non bloque';
    END IF;

    IF EXISTS (
        SELECT * FROM public.market_card_prices
        EXCEPT
        SELECT * FROM prices_after_first_025
    ) OR EXISTS (
        SELECT * FROM prices_after_first_025
        EXCEPT
        SELECT * FROM public.market_card_prices
    ) THEN
        RAISE EXCEPTION
            'Modification pendant le second calcul';
    END IF;

    RAISE NOTICE 'OK - Double actualisation interdite';
    RAISE NOTICE 'OK - Aucun prix modifie au second passage';
END;
$$;

ROLLBACK TO SAVEPOINT tests_bourse_025;
RELEASE SAVEPOINT tests_bourse_025;

-- Verification de l'annulation complete des tests.

DO $$
BEGIN
    IF EXISTS (
        SELECT * FROM public.market_card_prices
        EXCEPT
        SELECT * FROM prices_before_025
    ) OR EXISTS (
        SELECT * FROM prices_before_025
        EXCEPT
        SELECT * FROM public.market_card_prices
    ) THEN
        RAISE EXCEPTION 'Prix initiaux modifies';
    END IF;

    IF EXISTS (
        SELECT * FROM public.market_card_references
        EXCEPT
        SELECT * FROM references_before_025
    ) OR EXISTS (
        SELECT * FROM references_before_025
        EXCEPT
        SELECT * FROM public.market_card_references
    ) THEN
        RAISE EXCEPTION 'References initiales modifiees';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM zenkai_private.market_refresh_history
    ) THEN
        RAISE EXCEPTION 'Historique de test conserve';
    END IF;

    RAISE NOTICE 'OK - Prix initiaux intacts';
    RAISE NOTICE 'OK - References initiales intactes';
    RAISE NOTICE 'OK - Toutes les donnees de test annulees';
END;
$$;

-- Verification automatique toutes les cinq minutes.

SELECT cron.schedule(
    'zenkai-bourse-quotidienne',
    '*/5 * * * *',
    'SELECT zenkai_private.run_daily_market_refresh();'
) AS job_id;

DO $$
BEGIN
    IF (
        SELECT count(*)
        FROM cron.job
        WHERE jobname = 'zenkai-bourse-quotidienne'
          AND schedule = '*/5 * * * *'
          AND active
          AND username = current_user
    ) <> 1 THEN
        RAISE EXCEPTION 'Planification invalide';
    END IF;

    RAISE NOTICE 'OK - Planification automatique active';
END;
$$;

SELECT jobid,jobname,schedule,active
FROM cron.job
WHERE jobname = 'zenkai-bourse-quotidienne';

SELECT
    (SELECT count(*) FROM public.cards) AS cartes,
    (SELECT count(*) FROM public.market_card_references)
        AS references,
    (SELECT count(*) FROM public.market_card_prices)
        AS prix;

COMMIT;
