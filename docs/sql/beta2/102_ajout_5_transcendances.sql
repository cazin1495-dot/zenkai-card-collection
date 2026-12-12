BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
LOCK TABLE public.cards, zenkai_private.market_transcendance_members IN SHARE ROW EXCLUSIVE MODE;
CREATE TEMP TABLE snapshot_cards_102 ON COMMIT DROP AS SELECT id,to_jsonb(c) AS original FROM public.cards c;
CREATE TEMP TABLE snapshot_market_102 ON COMMIT DROP AS SELECT * FROM zenkai_private.market_transcendance_members;
CREATE TEMP TABLE additions_102 ON COMMIT DROP AS
SELECT * FROM (VALUES
('elizabeth-transcendance','Elizabeth','Seven Deadly Sins','/elizabeth-illustration.webp','ZEN-1087-TR','sds-elizabeth',120757,'protagoniste'),
('gai-huit-portes-transcendance','Gai · Huit Portes','Naruto Shippuden','/gai-huit-portes-illustration.webp','ZEN-1081-TR','al-307',120758,'protagoniste'),
('gohan-beast-transcendance','Gohan Beast','Dragon Ball Super','/gohan-beast-illustration.webp','ZEN-032-TR','al-2093',120759,'protagoniste'),
('aizen-hogyoku-transcendance','Aizen · Fusion Hōgyoku','Bleach','/aizen-hogyoku-illustration.webp','ZEN-033-TR','al-1086',120760,'antagoniste'),
('kakashi-double-mangekyo-transcendance','Kakashi Hatake · Double Mangekyō','Naruto Shippuden','/kakashi-double-mangekyo-illustration.webp','ZEN-039-TR','al-85',120761,'protagoniste')
) AS v(id,name,series,image_url,serial,member_id,sort_order,role);
DO $$ BEGIN
 IF (SELECT count(*) FROM public.cards) <> 6776 OR (SELECT count(*) FROM public.cards WHERE active) <> 6775 OR (SELECT count(*) FROM public.cards WHERE is_custom_transcendance AND active) <> 35 OR (SELECT count(*) FROM public.cards WHERE is_custom_transcendance) <> 35 OR (SELECT max(sort_order) FROM public.cards) <> 120756 OR (SELECT count(*) FROM snapshot_market_102) <> 35 THEN RAISE EXCEPTION 'Etat initial inattendu'; END IF;
 IF (SELECT count(*) FROM pg_trigger WHERE tgrelid='public.cards'::regclass AND tgenabled='A' AND tgname IN ('protect_catalogue_rows','protect_catalogue_truncate','protect_album_series_047')) <> 3 THEN RAISE EXCEPTION 'Protections manquantes'; END IF;
 IF EXISTS (SELECT 1 FROM additions_102 n JOIN public.cards c ON c.id=n.id OR c.transcendance_series_number=n.serial OR c.sort_order=n.sort_order OR (c.series=n.series AND lower(c.name)=lower(n.name))) THEN RAISE EXCEPTION 'Collision catalogue'; END IF;
 IF EXISTS (SELECT 1 FROM additions_102 n LEFT JOIN public.cards c ON c.id=n.member_id WHERE c.id IS NULL OR NOT c.active OR c.rarity='duo') THEN RAISE EXCEPTION 'Personnage origine invalide'; END IF;
 IF EXISTS (SELECT 1 FROM additions_102 n JOIN snapshot_market_102 m ON m.card_id=n.id) THEN RAISE EXCEPTION 'Collision Bourse'; END IF;
END $$;
INSERT INTO public.cards (id,name,title,rarity,description,sort_order,series,image_url,popularity,transcendance_series_number,is_transcendance,is_custom_transcendance,active,pack_ids,draw_packs,metadata)
SELECT id,name,series,'transcendance','',sort_order,series,image_url,0,serial,true,true,true,ARRAY['shonen',role,'zenkai'],ARRAY['shonen',role,'zenkai'],jsonb_build_object('source',jsonb_build_object('id',id,'name',name,'anime',series,'image_url',image_url,'pack_ids',ARRAY['shonen',role,'zenkai'],'rarity','Transcendance','series_number',serial),'eligibility',NULL)
FROM additions_102;
INSERT INTO zenkai_private.market_transcendance_members(card_id,member_id) SELECT id,member_id FROM additions_102;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM snapshot_cards_102 s LEFT JOIN public.cards c ON c.id=s.id WHERE c.id IS NULL OR to_jsonb(c) IS DISTINCT FROM s.original) THEN RAISE EXCEPTION 'Carte historique modifiee'; END IF;
 IF EXISTS (SELECT * FROM snapshot_market_102 EXCEPT SELECT * FROM zenkai_private.market_transcendance_members) THEN RAISE EXCEPTION 'Association historique modifiee'; END IF;
 IF (SELECT count(*) FROM public.cards) <> 6781 OR (SELECT count(*) FROM public.cards WHERE active) <> 6780 OR (SELECT count(*) FROM public.cards WHERE is_custom_transcendance AND active) <> 40 OR (SELECT count(*) FROM public.cards WHERE is_custom_transcendance) <> 40 OR (SELECT count(*) FROM zenkai_private.market_transcendance_members) <> 40 THEN RAISE EXCEPTION 'Totaux incorrects'; END IF;
 IF EXISTS (SELECT 1 FROM additions_102 n LEFT JOIN public.cards c ON c.id=n.id LEFT JOIN zenkai_private.market_transcendance_members m ON m.card_id=n.id WHERE c.id IS NULL OR ROW(c.name,c.series,c.image_url,c.transcendance_series_number,c.sort_order,c.rarity::text,c.active,c.is_transcendance,c.is_custom_transcendance,c.pack_ids,c.draw_packs,m.member_id) IS DISTINCT FROM ROW(n.name,n.series,n.image_url,n.serial,n.sort_order,'transcendance'::text,true,true,true,ARRAY['shonen',n.role,'zenkai'],ARRAY['shonen',n.role,'zenkai'],n.member_id)) THEN RAISE EXCEPTION 'Nouvelle carte incorrecte'; END IF;
 IF EXISTS (SELECT 1 FROM additions_102 n CROSS JOIN unnest(ARRAY['shonen','seinen','shojo','sport','protagoniste','antagoniste','zenkai','duo']) AS p(pack) WHERE (n.id=ANY(zenkai_private.pack_candidates(p.pack,'transcendance',ARRAY[]::text[]))) IS DISTINCT FROM (p.pack=ANY(ARRAY['shonen',n.role,'zenkai']))) THEN RAISE EXCEPTION 'Eligibilite tirage incorrecte'; END IF;
END $$;
SELECT c.id,c.name,c.rarity,c.transcendance_series_number,c.draw_packs,m.member_id FROM public.cards c JOIN additions_102 n ON n.id=c.id JOIN zenkai_private.market_transcendance_members m ON m.card_id=c.id ORDER BY c.sort_order;
-- Migration definitive. Executer uniquement apres publication des illustrations en production.
COMMIT;
