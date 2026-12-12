BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
CREATE OR REPLACE FUNCTION zenkai_private.run_market_bots() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE
 s zenkai_private.market_bot_settings%ROWTYPE;
 m public.market_listings%ROWTYPE;
 c public.cards%ROWTYPE;
 cp public.user_cards%ROWTYPE;
 candidate record;
 bot uuid;
 quote bigint;
 balance bigint;
 credited bigint;

 day_key date;
 stamp timestamptz;
 purchased integer := 0;
BEGIN
 SELECT * INTO STRICT s FROM zenkai_private.market_bot_settings WHERE singleton FOR UPDATE;
 IF NOT s.enabled THEN RETURN 0; END IF;
 stamp := clock_timestamp();
 day_key := (stamp AT TIME ZONE 'Europe/Paris')::date;

 DELETE FROM zenkai_private.market_bot_queue q WHERE NOT EXISTS (SELECT 1 FROM public.market_listings l JOIN public.market_card_prices p ON p.card_id=l.card_id AND p.form=l.card_form JOIN public.cards catalogue ON catalogue.id=l.card_id WHERE l.id=q.listing_id AND l.status='active' AND l.kind='fixed' AND l.price<=p.current_price AND catalogue.active AND lower(catalogue.id) NOT LIKE 'noel-%');
 INSERT INTO zenkai_private.market_bot_queue(listing_id,due_at)
 SELECT l.id,stamp + (1 + floor(random()*180)) * interval '1 minute'
 FROM public.market_listings l JOIN public.market_card_prices p ON p.card_id=l.card_id AND p.form=l.card_form JOIN public.cards catalogue ON catalogue.id=l.card_id
 WHERE catalogue.active AND l.status='active' AND l.kind='fixed' AND l.price<=p.current_price AND lower(l.card_id) NOT LIKE 'noel-%'
 ON CONFLICT(listing_id) DO NOTHING;
 FOR candidate IN SELECT q.listing_id,l.seller_id FROM zenkai_private.market_bot_queue q JOIN public.market_listings l ON l.id=q.listing_id WHERE q.due_at<=stamp AND l.status='active' AND l.kind='fixed' ORDER BY q.due_at,q.listing_id LOOP
  EXIT WHEN purchased>=10;
  -- Same lock order as the human purchase: profile, listing, copy, catalogue.
  SELECT coins INTO balance FROM public.profiles WHERE id=candidate.seller_id FOR UPDATE SKIP LOCKED;
  IF NOT FOUND THEN CONTINUE; END IF;
  SELECT * INTO m FROM public.market_listings WHERE id=candidate.listing_id FOR UPDATE SKIP LOCKED;
  IF NOT FOUND THEN CONTINUE; END IF;
  IF m.status<>'active' OR m.kind<>'fixed' OR m.seller_id<>candidate.seller_id THEN CONTINUE; END IF;
  SELECT * INTO cp FROM public.user_cards WHERE id=m.copy_id AND user_id=m.seller_id FOR UPDATE;
  IF NOT FOUND OR cp.card_id<>m.card_id THEN CONTINUE; END IF;
  SELECT * INTO c FROM public.cards WHERE id=m.card_id FOR SHARE;
  IF NOT FOUND OR NOT c.active OR lower(c.id) LIKE 'noel-%' THEN CONTINUE; END IF;
  IF zenkai_private.market_listing_card_form(c,cp) IS DISTINCT FROM m.card_form OR (CASE WHEN m.card_form IN ('exclusive','awakened') THEN 'transcendance'::public.card_rarity ELSE c.rarity END) IS DISTINCT FROM m.rarity THEN CONTINUE; END IF;
  SELECT p.current_price INTO quote FROM public.market_card_prices p WHERE p.card_id=m.card_id AND p.form=m.card_form FOR SHARE;
  IF NOT FOUND OR quote IS NULL OR quote<m.price THEN CONTINUE; END IF;
  SELECT id INTO bot FROM zenkai_private.market_bots WHERE m.rarity=ANY(rarities) AND id<>m.seller_id AND NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=market_bots.id) ORDER BY random() LIMIT 1;
  IF NOT FOUND THEN CONTINUE; END IF;
  stamp := clock_timestamp();
  day_key := (stamp AT TIME ZONE 'Europe/Paris')::date;
  INSERT INTO zenkai_private.market_bot_purchases VALUES(m.id,bot,cp.id,m.seller_id,m.price,quote,stamp,day_key,to_jsonb(cp));
  credited := zenkai_private.allocate_reward_zen(m.seller_id,m.price,balance);
  UPDATE public.profiles SET coins=coins+credited WHERE id=m.seller_id;
  UPDATE public.market_listings SET status='sold',buyer_id=bot,resolved_at=stamp WHERE id=m.id;
  DELETE FROM public.user_cards WHERE id=cp.id AND user_id=m.seller_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Retrait incomplet'; END IF;
  DELETE FROM zenkai_private.market_bot_queue WHERE listing_id=m.id;

  purchased := purchased+1;
 END LOOP;
 RETURN purchased;
END;
$fn$;

SELECT cron.alter_job(3, schedule := '* * * * *');
COMMIT;
