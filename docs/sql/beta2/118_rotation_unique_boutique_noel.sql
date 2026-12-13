BEGIN;
LOCK TABLE public.cards IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE zenkai_private.christmas_offers IN ACCESS EXCLUSIVE MODE;
CREATE TEMP TABLE noel_before ON COMMIT DROP AS SELECT id,to_jsonb(c) AS data FROM public.cards c;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.cards) <> 6801 OR (SELECT count(*) FROM zenkai_private.christmas_offers) <> 8 OR EXISTS (SELECT 1 FROM zenkai_private.christmas_offers WHERE card_id NOT BETWEEN 'noel-001' AND 'noel-008' OR NOT on_sale) THEN RAISE EXCEPTION 'Etat initial inattendu'; END IF;
 IF EXISTS (SELECT 1 FROM public.cards WHERE id BETWEEN 'noel-009' AND 'noel-016' OR sort_order BETWEEN 110009 AND 110016) THEN RAISE EXCEPTION 'Collision catalogue'; END IF;
END $$;
ALTER TABLE zenkai_private.christmas_offers ADD COLUMN sale_starts_at timestamptz, ADD COLUMN sale_ends_at timestamptz, ADD CONSTRAINT christmas_sale_period CHECK (sale_starts_at IS NULL OR sale_ends_at IS NULL OR sale_starts_at < sale_ends_at);
UPDATE zenkai_private.christmas_offers SET sale_ends_at = '2026-12-13 23:00:00+00';
CREATE TEMP TABLE noel_new ON COMMIT DROP AS
SELECT 'noel-'||lpad(n::text,3,'0') AS id, name, series, category, price, popularity, 110000+n AS sort_order, '/noel-'||lpad(n::text,3,'0')||'-'||slug||'-hd.webp' AS image_url FROM (VALUES
(9,'Hinata Hyûga','Naruto','shonen',6000,25000,'hinata'),
(10,'Chifuyu Matsuno','Tokyo Revengers','shonen',5000,20000,'chifuyu'),
(11,'Ken Kaneki','Tokyo Ghoul','seinen',7500,50000,'kaneki'),
(12,'Nami','One Piece','shonen',6500,35000,'nami'),
(13,'Son Goku','Dragon Ball','shonen',7500,50000,'goku'),
(14,'Noelle Silva','Black Clover','shonen',5000,20000,'noelle'),
(15,'Mao Mao','Les Carnets de l’Apothicaire','seinen',6500,35000,'maomao'),
(16,'Kyouko Hori','Horimiya','shonen',6000,25000,'hori')) v(n,name,series,category,price,popularity,slug);
INSERT INTO public.cards(id,name,title,series,description,rarity,category,role,sort_order,pack_ids,draw_packs,image_url,popularity,active,is_transcendance,is_custom_transcendance,metadata)
SELECT id,name,series||' · NOËL-'||right(id,3),series,name||' dans une édition exclusive de Noël.','mythique',category,'protagoniste',sort_order,'{}','{}',image_url,popularity,true,false,false,
jsonb_build_object('source',jsonb_build_object('id',id,'name',name,'title',series||' · NOËL-'||right(id,3),'series',series,'description',name||' dans une édition exclusive de Noël.','rarity','mythique','category',category,'role','protagoniste','sort_order',sort_order,'pack_ids','[]'::jsonb,'image_url',image_url,'popularity',popularity),'eligibility',jsonb_build_object('id',id,'packs','[]'::jsonb,'drawable',false,'transcendance',false)) FROM noel_new;
INSERT INTO zenkai_private.christmas_offers(card_id,price_zen,on_sale,sale_starts_at) SELECT id,price,true,'2026-12-13 23:00:00+00' FROM noel_new;
DO $$ DECLARE s text; b text; old_s text := 'JOIN public.cards c ON c.id = o.card_id;'; old_b text := 'v_now := clock_timestamp();'; BEGIN
 s := pg_get_functiondef('public.event_shop_state()'::regprocedure);
 b := pg_get_functiondef('public.event_shop_buy_card(text,bigint,uuid)'::regprocedure);
 IF length(s)-length(replace(s,old_s,'')) <> length(old_s) OR length(b)-length(replace(b,old_b,'')) <> length(old_b) THEN RAISE EXCEPTION 'Fonctions inattendues'; END IF;
 EXECUTE replace(s,old_s,'JOIN public.cards c ON c.id = o.card_id WHERE (o.sale_starts_at IS NULL OR v_now >= o.sale_starts_at) AND (o.sale_ends_at IS NULL OR v_now < o.sale_ends_at);');
 EXECUTE replace(b,old_b,old_b||' IF (offer.sale_starts_at IS NOT NULL AND v_now < offer.sale_starts_at) OR (offer.sale_ends_at IS NOT NULL AND v_now >= offer.sale_ends_at) THEN RAISE EXCEPTION ''Carte indisponible''; END IF;');
END $$;
DO $$ DECLARE t timestamptz; actual text[]; expected text[]; BEGIN
 IF (SELECT count(*) FROM public.cards) <> 6809 OR EXISTS (SELECT 1 FROM noel_before b LEFT JOIN public.cards c ON c.id=b.id WHERE to_jsonb(c) IS DISTINCT FROM b.data) THEN RAISE EXCEPTION 'Catalogue historique modifie'; END IF;
 IF (SELECT sum(price_zen) FROM zenkai_private.christmas_offers WHERE card_id BETWEEN 'noel-009' AND 'noel-016') <> 50000 THEN RAISE EXCEPTION 'Prix inattendus'; END IF;
 FOREACH t IN ARRAY ARRAY['2026-12-13 22:59:59.999999+00'::timestamptz,'2026-12-13 23:00:00+00'::timestamptz,'2026-12-30 12:00:00+00'::timestamptz] LOOP
 SELECT array_agg(card_id ORDER BY card_id) INTO actual FROM zenkai_private.christmas_offers WHERE on_sale AND (sale_starts_at IS NULL OR t>=sale_starts_at) AND (sale_ends_at IS NULL OR t<sale_ends_at);
 SELECT array_agg('noel-'||lpad(i::text,3,'0') ORDER BY i) INTO expected FROM generate_series(CASE WHEN t<'2026-12-13 23:00:00+00' THEN 1 ELSE 9 END,CASE WHEN t<'2026-12-13 23:00:00+00' THEN 8 ELSE 16 END) i;
 IF actual IS DISTINCT FROM expected THEN RAISE EXCEPTION 'Basculement invalide a %',t; END IF;
 END LOOP;
END $$;
COMMIT;
