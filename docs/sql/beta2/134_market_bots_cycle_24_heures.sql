
BEGIN;

DO $$
DECLARE
    v_jobid bigint;
BEGIN
    SELECT jobid INTO STRICT v_jobid
    FROM cron.job
    WHERE jobname = 'zenkai-market-bots'
      AND command = 'SELECT zenkai_private.run_market_bots();'
      AND active = true
      AND schedule = '*/20 * * * *';

    PERFORM cron.alter_job(
        v_jobid,
        schedule := '0 0 * * *'
    );

    IF NOT EXISTS (
        SELECT 1
        FROM cron.job
        WHERE jobid = v_jobid
          AND schedule = '0 0 * * *'
          AND active = true
          AND command = 'SELECT zenkai_private.run_market_bots();'
    ) THEN
        RAISE EXCEPTION 'Programmation des bots non validee';
    END IF;
END;
$$;

COMMIT;
