BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

CREATE TABLE zenkai_private.market_bots (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL UNIQUE,
 rarities public.card_rarity[] NOT NULL
);
INSERT INTO zenkai_private.market_bots(name,rarities) VALUES
 ('Kuro_TCG',ARRAY['commune']::public.card_rarity[]),
 ('Aoi_Sora',ARRAY['non_commune']::public.card_rarity[]),
 ('Ryu_Zenkai',ARRAY['rare']::public.card_rarity[]),
 ('Mina_Collector',ARRAY['rare','epique']::public.card_rarity[]),
 ('Zenkai_Elite',ARRAY['epique']::public.card_rarity[]),
 ('Akira_Legend',ARRAY['legendaire']::public.card_rarity[]),
 ('Yuki_Emperor',ARRAY['legendaire','mythique']::public.card_rarity[]),
 ('Shin_Mythic',ARRAY['mythique']::public.card_rarity[]),
 ('Kami_Divine',ARRAY['transcendance']::public.card_rarity[]),
 ('Hikari_Duo',ARRAY['duo']::public.card_rarity[]);
CREATE TABLE zenkai_private.market_bot_settings (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 enabled boolean NOT NULL DEFAULT false,
 daily_budget bigint NOT NULL DEFAULT 100000 CHECK(daily_budget BETWEEN 0 AND 100000)
);
INSERT INTO zenkai_private.market_bot_settings DEFAULT VALUES;
CREATE TABLE zenkai_private.market_bot_queue (
 listing_id uuid PRIMARY KEY REFERENCES public.market_listings(id),
 due_at timestamptz NOT NULL
);
CREATE TABLE zenkai_private.market_bot_purchases (
 listing_id uuid PRIMARY KEY REFERENCES public.market_listings(id),
 bot_id uuid NOT NULL REFERENCES zenkai_private.market_bots(id),
 copy_id uuid NOT NULL UNIQUE,
 seller_id uuid NOT NULL,
 price bigint NOT NULL CHECK(price > 0),
 quote bigint NOT NULL CHECK(quote >= price),
 purchased_at timestamptz NOT NULL,
 budget_day date NOT NULL,
 copy_snapshot jsonb NOT NULL
);
CREATE INDEX ON zenkai_private.market_bot_purchases(budget_day);
REVOKE ALL ON zenkai_private.market_bots,zenkai_private.market_bot_settings,zenkai_private.market_bot_queue,zenkai_private.market_bot_purchases FROM PUBLIC,anon,authenticated;
ALTER TABLE zenkai_private.market_bots ENABLE ROW LEVEL SECURITY;
ALTER TABLE zenkai_private.market_bot_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE zenkai_private.market_bot_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE zenkai_private.market_bot_purchases ENABLE ROW LEVEL SECURITY;

-- Preserve the existing notification function verbatim except for the buyer guard.
DO $patch$
DECLARE d text; a text := '-- Notification acheteur.'; b text := E'    END IF;\n\n    -- Enchere expiree sans offre.';
BEGIN
 SELECT pg_get_functiondef('zenkai_private.notify_market_change()'::regprocedure) INTO d;
 IF length(d)-length(replace(d,a,'')) <> length(a) OR length(d)-length(replace(d,b,'')) <> length(b) THEN
  RAISE EXCEPTION 'Notification source inattendue : installation annulee';
 END IF;
 d := replace(d,a,a || E'\n        IF NOT EXISTS (SELECT 1 FROM zenkai_private.market_bots WHERE id = NEW.buyer_id) THEN');
 d := replace(d,b,E'        END IF;\n\n' || b);
 EXECUTE d;
END;
$patch$;

CREATE FUNCTION zenkai_private.run_market_bots() RETURNS integer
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
 remaining bigint;
 day_key date;
 stamp timestamptz;
 purchased integer := 0;
BEGIN
 SELECT * INTO STRICT s FROM zenkai_private.market_bot_settings WHERE singleton FOR UPDATE;
 IF NOT s.enabled THEN RETURN 0; END IF;
 stamp := clock_timestamp();
 day_key := (stamp AT TIME ZONE 'Europe/Paris')::date;
 SELECT s.daily_budget-coalesce(sum(price),0) INTO remaining FROM zenkai_private.market_bot_purchases WHERE budget_day=day_key;
 DELETE FROM zenkai_private.market_bot_queue q WHERE NOT EXISTS (SELECT 1 FROM public.market_listings l WHERE l.id=q.listing_id AND l.status='active' AND l.kind='fixed');
 INSERT INTO zenkai_private.market_bot_queue(listing_id,due_at)
 SELECT l.id,stamp + (15 + floor(random()*166)) * interval '1 minute'
 FROM public.market_listings l JOIN public.market_card_prices p ON p.card_id=l.card_id AND p.form=l.card_form
 WHERE l.status='active' AND l.kind='fixed' AND l.price<=p.current_price AND lower(l.card_id) NOT LIKE 'noel-%'
 ON CONFLICT(listing_id) DO NOTHING;
 FOR candidate IN SELECT q.listing_id,l.seller_id FROM zenkai_private.market_bot_queue q JOIN public.market_listings l ON l.id=q.listing_id WHERE q.due_at<=stamp AND l.status='active' AND l.kind='fixed' AND l.price<=remaining ORDER BY q.due_at,q.listing_id LIMIT 10 LOOP
  EXIT WHEN remaining<=0 OR (clock_timestamp() AT TIME ZONE 'Europe/Paris')::date<>day_key;
  -- Same lock order as the human purchase: profile, listing, copy, catalogue.
  SELECT coins INTO balance FROM public.profiles WHERE id=candidate.seller_id FOR UPDATE SKIP LOCKED;
  IF NOT FOUND THEN CONTINUE; END IF;
  SELECT * INTO m FROM public.market_listings WHERE id=candidate.listing_id FOR UPDATE SKIP LOCKED;
  IF NOT FOUND THEN CONTINUE; END IF;
  IF m.status<>'active' OR m.kind<>'fixed' OR m.seller_id<>candidate.seller_id OR m.price>remaining OR balance>9007199254740991-m.price THEN CONTINUE; END IF;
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
  EXIT WHEN (stamp AT TIME ZONE 'Europe/Paris')::date<>day_key;
  INSERT INTO zenkai_private.market_bot_purchases VALUES(m.id,bot,cp.id,m.seller_id,m.price,quote,stamp,day_key,to_jsonb(cp));
  UPDATE public.profiles SET coins=coins+m.price WHERE id=m.seller_id;
  UPDATE public.market_listings SET status='sold',buyer_id=bot,resolved_at=stamp WHERE id=m.id;
  DELETE FROM public.user_cards WHERE id=cp.id AND user_id=m.seller_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Retrait incomplet'; END IF;
  DELETE FROM zenkai_private.market_bot_queue WHERE listing_id=m.id;
  remaining := remaining-m.price;
  purchased := purchased+1;
 END LOOP;
 RETURN purchased;
END;
$fn$;
REVOKE ALL ON FUNCTION zenkai_private.run_market_bots() FROM PUBLIC,anon,authenticated;

DO $check$
BEGIN
 IF (SELECT count(*) FROM zenkai_private.market_bots)<>10 OR zenkai_private.run_market_bots()<>0 THEN RAISE EXCEPTION 'Installation invalide'; END IF;
 IF EXISTS(SELECT 1 FROM cron.job WHERE jobname='zenkai-market-bots') THEN RAISE EXCEPTION 'Tache deja existante'; END IF;
END;
$check$;
SELECT cron.schedule('zenkai-market-bots','*/5 * * * *','SELECT zenkai_private.run_market_bots();');
COMMIT;
SELECT enabled,daily_budget,(SELECT count(*) FROM zenkai_private.market_bots) AS bots,(SELECT count(*) FROM zenkai_private.market_bot_purchases) AS purchases FROM zenkai_private.market_bot_settings;
