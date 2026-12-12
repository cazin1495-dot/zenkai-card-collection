BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
DO $migration$
DECLARE
 v_original text;
 v_modified text;
 v_old text;
 v_new text;
 v_count integer;
 v_expected integer;
 i integer;
 v_old_parts text[] := ARRAY['l.price<=p.current_price','floor(random()*180)','EXIT WHEN purchased>=10;','quote<m.price'];
 v_new_parts text[] := ARRAY['l.price::numeric<=p.current_price::numeric*1.20','floor(random()*30)','EXIT WHEN purchased>=30;','quote::numeric*1.20<m.price::numeric'];
BEGIN
 SELECT pg_get_functiondef('zenkai_private.run_market_bots()'::regprocedure) INTO STRICT v_original;
 v_modified := v_original;
 FOR i IN 1..cardinality(v_old_parts) LOOP
  v_old := v_old_parts[i];
  v_new := v_new_parts[i];
  v_expected := CASE WHEN i = 1 THEN 2 ELSE 1 END;
  v_count := (length(v_modified)-length(replace(v_modified,v_old,'')))/length(v_old);
  IF v_count <> v_expected THEN RAISE EXCEPTION 'Moteur inattendu : % (% occurrences)',v_old,v_count; END IF;
  v_modified := replace(v_modified,v_old,v_new);
 END LOOP;
 EXECUTE v_modified;
 IF pg_get_functiondef('zenkai_private.run_market_bots()'::regprocedure) IS DISTINCT FROM v_modified THEN RAISE EXCEPTION 'Verification du moteur echouee'; END IF;
END;
$migration$;
SELECT singleton FROM zenkai_private.market_bot_settings WHERE singleton FOR UPDATE;
UPDATE zenkai_private.market_bot_queue SET due_at = least(due_at,now()+(1+floor(random()*30))*interval '1 minute') WHERE due_at > now()+interval '30 minutes';
INSERT INTO zenkai_private.market_bot_queue(listing_id,due_at)
SELECT l.id,now()+(1+floor(random()*30))*interval '1 minute'
FROM public.market_listings l
JOIN public.market_card_prices p ON p.card_id=l.card_id AND p.form=l.card_form
JOIN public.cards c ON c.id=l.card_id
WHERE l.status='active' AND l.kind='fixed' AND c.active AND lower(c.id) NOT LIKE 'noel-%'
AND l.price::numeric<=p.current_price::numeric*1.20
ON CONFLICT(listing_id) DO NOTHING;
COMMIT;
