BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
DO $migration$
DECLARE
 v_original text;
 v_modified text;
 v_old text;
 v_count integer;
BEGIN
 SELECT pg_get_functiondef('zenkai_private.run_market_bots()'::regprocedure) INTO STRICT v_original;
 v_modified := v_original;
 v_old := '(1 + floor(random()*30)) * interval ''1 minute''';
 v_count := (length(v_modified)-length(replace(v_modified,v_old,'')))/length(v_old);
 IF v_count <> 1 THEN RAISE EXCEPTION 'Delai actuel inattendu'; END IF;
 v_modified := replace(v_modified,v_old,'interval ''0 seconds''');
 v_old := 'EXIT WHEN purchased>=30;';
 v_count := (length(v_modified)-length(replace(v_modified,v_old,'')))/length(v_old);
 IF v_count <> 1 THEN RAISE EXCEPTION 'Plafond actuel inattendu'; END IF;
 v_modified := replace(v_modified,v_old,'');
 IF position('quote::numeric*1.20<m.price::numeric' IN v_modified)=0 THEN RAISE EXCEPTION 'Protection du prix absente'; END IF;
 EXECUTE v_modified;
 IF pg_get_functiondef('zenkai_private.run_market_bots()'::regprocedure) IS DISTINCT FROM v_modified THEN RAISE EXCEPTION 'Verification du moteur echouee'; END IF;
END;
$migration$;
SELECT singleton FROM zenkai_private.market_bot_settings WHERE singleton FOR UPDATE;
UPDATE zenkai_private.market_bot_queue SET due_at=now() WHERE due_at>now();
COMMIT;
