BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
SELECT singleton FROM zenkai_private.market_bot_settings WHERE singleton FOR UPDATE;
DO $migration$
DECLARE
 v_original text;
 v_modified text;
 v_old text;
 v_count integer;
BEGIN
 SELECT pg_get_functiondef('zenkai_private.run_market_bots()'::regprocedure) INTO STRICT v_original;
 v_modified := v_original;
 v_old := 'l.price::numeric<=p.current_price::numeric*1.20';
 v_count := (length(v_modified)-length(replace(v_modified,v_old,'')))/length(v_old);
 IF v_count <> 2 THEN RAISE EXCEPTION 'Filtres de prix inattendus'; END IF;
 v_modified := replace(v_modified,v_old,'l.price > 0');
 v_old := 'quote::numeric*1.20<m.price::numeric';
 v_count := (length(v_modified)-length(replace(v_modified,v_old,'')))/length(v_old);
 IF v_count <> 1 THEN RAISE EXCEPTION 'Protection de prix inattendue'; END IF;
 v_modified := replace(v_modified,v_old,'m.price <= 0');
 EXECUTE v_modified;
 IF pg_get_functiondef('zenkai_private.run_market_bots()'::regprocedure) IS DISTINCT FROM v_modified THEN RAISE EXCEPTION 'Verification du moteur echouee'; END IF;
END;
$migration$;
ALTER TABLE zenkai_private.market_bot_purchases DROP CONSTRAINT market_bot_purchases_check;
COMMIT;
