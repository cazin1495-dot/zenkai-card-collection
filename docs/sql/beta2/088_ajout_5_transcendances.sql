BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
LOCK TABLE public.cards, zenkai_private.market_transcendance_members IN SHARE ROW EXCLUSIVE MODE;
CREATE TEMP TABLE snapshot_cards_088 ON COMMIT DROP AS SELECT id,to_jsonb(c) AS original FROM public.cards c;
CREATE TEMP TABLE snapshot_market_088 ON COMMIT DROP AS SELECT * FROM zenkai_private.market_transcendance_members;
CREATE TEMP TABLE additions_088 ON COMMIT DROP AS
SELECT * FROM (VALUES
('hitsugaya-bankai-mature-transcendance','Toushirou Hitsugaya · Bankai mature','Bleach','/hitsugaya-bankai-mature-corrige.webp','ZEN-1091-TR','al-245',120752),
('bardock-super-saiyan-transcendance','Bardock · Super Saiyan','Dragon Ball','/bardock-super-saiyan.webp','ZEN-1088-TR','al-6122',120753),
('yamato-forme-hybride-transcendance','Yamato · Forme hybride','One Piece','/yamato-forme-hybride-corrigee.webp','ZEN-1083-TR','al-176840',120754),
('shoto-phosphore-transcendance','Shoto Todoroki · Phosphore','My Hero Academia','/shoto-phosphore.webp','ZEN-1080-TR','al-89220',120755),
('nezuko-forme-demoniaque-transcendance','Nezuko Kamado · Forme démoniaque','Demon Slayer','/nezuko-transcendance-corrigee.webp','ZEN-1082-TR','trans-ds-nezuko',120756)
) AS v(id,name,series,image_url,serial,member_id,sort_order);
DO $$ BEGIN
 IF (SELECT count(*) FROM public.cards) <> 6771 OR (SELECT count(*) FROM public.cards WHERE active) <> 6770 OR (SELECT count(*) FROM public.cards WHERE is_custom_transcendance AND active) <> 30 OR (SELECT count(*) FROM public.cards WHERE is_custom_transcendance) <> 30 OR (SELECT max(sort_order) FROM public.cards) <> 120751 OR (SELECT count(*) FROM snapshot_market_088) <> 30 THEN RAISE EXCEPTION 'Etat initial inattendu'; END IF;
 IF (SELECT count(*) FROM pg_trigger WHERE tgrelid='public.cards'::regclass AND tgenabled='A' AND tgname IN ('protect_catalogue_rows','protect_catalogue_truncate','protect_album_series_047')) <> 3 THEN RAISE EXCEPTION 'Protections manquantes'; END IF;
 IF EXISTS (SELECT 1 FROM additions_088 n JOIN public.cards c ON c.id=n.id OR c.transcendance_series_number=n.serial OR c.sort_order=n.sort_order OR (c.series=n.series AND lower(c.name)=lower(n.name))) THEN RAISE EXCEPTION 'Collision catalogue'; END IF;
 IF EXISTS (SELECT 1 FROM additions_088 n LEFT JOIN public.cards c ON c.id=n.member_id WHERE c.id IS NULL OR NOT c.active OR c.rarity='duo') THEN RAISE EXCEPTION 'Personnage origine invalide'; END IF;
 IF EXISTS (SELECT 1 FROM additions_088 n JOIN snapshot_market_088 m ON m.card_id=n.id) THEN RAISE EXCEPTION 'Collision Bourse'; END IF;
END $$;
INSERT INTO public.cards (id,name,title,rarity,description,sort_order,series,image_url,popularity,transcendance_series_number,is_transcendance,is_custom_transcendance,active,pack_ids,draw_packs,metadata)
SELECT id,name,series,'transcendance','',sort_order,series,image_url,0,serial,true,true,true,ARRAY['shonen','protagoniste','zenkai'],ARRAY['shonen','protagoniste','zenkai'],jsonb_build_object('source',jsonb_build_object('id',id,'name',name,'anime',series,'image_url',image_url,'pack_ids',ARRAY['shonen','protagoniste','zenkai'],'rarity','Transcendance','series_number',serial),'eligibility',NULL)
FROM additions_088;
INSERT INTO zenkai_private.market_transcendance_members(card_id,member_id) SELECT id,member_id FROM additions_088;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM snapshot_cards_088 s LEFT JOIN public.cards c ON c.id=s.id WHERE c.id IS NULL OR to_jsonb(c) IS DISTINCT FROM s.original) THEN RAISE EXCEPTION 'Carte historique modifiee'; END IF;
 IF EXISTS (SELECT * FROM snapshot_market_088 EXCEPT SELECT * FROM zenkai_private.market_transcendance_members) THEN RAISE EXCEPTION 'Association historique modifiee'; END IF;
 IF (SELECT count(*) FROM public.cards) <> 6776 OR (SELECT count(*) FROM public.cards WHERE active) <> 6775 OR (SELECT count(*) FROM public.cards WHERE is_custom_transcendance AND active) <> 35 OR (SELECT count(*) FROM public.cards WHERE is_custom_transcendance) <> 35 OR (SELECT count(*) FROM zenkai_private.market_transcendance_members) <> 35 THEN RAISE EXCEPTION 'Totaux incorrects'; END IF;
 IF EXISTS (SELECT 1 FROM additions_088 n LEFT JOIN public.cards c ON c.id=n.id LEFT JOIN zenkai_private.market_transcendance_members m ON m.card_id=n.id WHERE c.id IS NULL OR ROW(c.name,c.series,c.image_url,c.transcendance_series_number,c.sort_order,c.rarity::text,c.active,c.is_transcendance,c.is_custom_transcendance,c.pack_ids,c.draw_packs,m.member_id) IS DISTINCT FROM ROW(n.name,n.series,n.image_url,n.serial,n.sort_order,'transcendance'::text,true,true,true,ARRAY['shonen','protagoniste','zenkai'],ARRAY['shonen','protagoniste','zenkai'],n.member_id)) THEN RAISE EXCEPTION 'Nouvelle carte incorrecte'; END IF;
 IF EXISTS (SELECT 1 FROM additions_088 n CROSS JOIN unnest(ARRAY['shonen','seinen','shojo','sport','protagoniste','antagoniste','zenkai','duo']) AS p(pack) WHERE (n.id=ANY(zenkai_private.pack_candidates(p.pack,'transcendance',ARRAY[]::text[]))) IS DISTINCT FROM (p.pack=ANY(ARRAY['shonen','protagoniste','zenkai']))) THEN RAISE EXCEPTION 'Eligibilite tirage incorrecte'; END IF;
END $$;
SELECT c.id,c.name,c.rarity,c.transcendance_series_number,c.draw_packs,m.member_id FROM public.cards c JOIN additions_088 n ON n.id=c.id JOIN zenkai_private.market_transcendance_members m ON m.card_id=c.id ORDER BY c.sort_order;
-- Migration definitive. Executer uniquement apres publication des illustrations en production.
COMMIT;
