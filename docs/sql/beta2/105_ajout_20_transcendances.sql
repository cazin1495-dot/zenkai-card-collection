BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
LOCK TABLE public.cards, zenkai_private.market_transcendance_members IN SHARE ROW EXCLUSIVE MODE;
CREATE TEMP TABLE snapshot_cards_105 ON COMMIT DROP AS SELECT id,to_jsonb(c) AS original FROM public.cards c;
CREATE TEMP TABLE snapshot_market_105 ON COMMIT DROP AS SELECT * FROM zenkai_private.market_transcendance_members;
CREATE TEMP TABLE additions_105 ON COMMIT DROP AS
SELECT * FROM (VALUES
('obito-jubito-transcendance','Obito Uchiha · Jūbito','Naruto Shippuden','/obito-jubito-illustration.webp','ZEN-038-TR','al-3149',120762,'antagoniste','shonen',0),
('itachi-susanoo-transcendance','Itachi Uchiha · Susanoo','Naruto Shippuden','/itachi-susanoo-illustration.webp','ZEN-037-TR','al-14',120763,'antagoniste','shonen',0),
('madara-jubi-transcendance','Madara · Jinchūriki de Jūbi','Naruto Shippuden','/madara-jubi-illustration.webp','ZEN-036-TR','al-53901',120764,'antagoniste','shonen',0),
('genos-mode-10-secondes-transcendance','Genos · Mode 10 secondes','One Punch Man','/genos-mode-10-secondes-illustration.webp','ZEN-035-TR','opm-genos',120765,'protagoniste','seinen',0),
('garou-cosmic-fear-transcendance','Garou · Cosmic Fear Mode','One Punch Man','/garou-cosmic-fear-illustration.webp','ZEN-034-TR','opm-garou',120766,'antagoniste','seinen',0),
('broly-full-power-transcendance','Broly · Full Power','Dragon Ball Super','/broly-full-power-illustration.webp','ZEN-031-TR',NULL,120767,'antagoniste','shonen',1438),
('kaido-hybride-transcendance','Kaido · Forme hybride','One Piece','/kaido-hybride-illustration.webp','ZEN-1093-TR','al-46109',120768,'antagoniste','shonen',0),
('rob-lucci-zoan-eveille-transcendance','Rob Lucci · Zoan éveillé','One Piece','/rob-lucci-zoan-eveille-illustration.webp','ZEN-1092-TR','r6-lucci',120769,'antagoniste','shonen',0),
('golden-freezer-transcendance','Golden Freezer','Dragon Ball','/golden-freezer-illustration.webp','ZEN-1090-TR','al-3694',120770,'antagoniste','shonen',0),
('yami-forme-demon-transcendance','Yami · Forme Démon','Black Clover','/yami-forme-demon-illustration.webp','ZEN-1089-TR','bc-yami',120771,'protagoniste','shonen',0),
('zeldris-transcendance','Zeldris · Énergie démoniaque','Seven Deadly Sins','/zeldris-illustration.webp','ZEN-1086-TR','sds-zeldris',120772,'antagoniste','shonen',0),
('vegetto-blue-transcendance','Vegetto Blue','Dragon Ball Super','/vegetto-blue-illustration.webp','ZEN-1085-TR',NULL,120773,'protagoniste','shonen',0),
('gogeta-film-z-transcendance','Gogeta · Film Z','Dragon Ball Z','/gogeta-film-z-illustration.webp','ZEN-1084-TR',NULL,120774,'protagoniste','shonen',0),
('dabi-phosphore-transcendance','Dabi · Phosphore','My Hero Academia','/dabi-phosphore-illustration.webp','ZEN-1079-TR','al-126378',120775,'antagoniste','shonen',0),
('sephiroth-safer-transcendance','Sephiroth · Safer Sephiroth','Final Fantasy VII','/sephiroth-safer-illustration.webp','ZEN-040-TR','ff7-sephiroth',120776,'antagoniste','shonen',0),
('maki-zenin-eveillee-transcendance','Maki Zenin · Éveillée','Jujutsu Kaisen','/maki-zenin-eveillee-illustration.webp','ZEN-041-TR','al-134167',120777,'protagoniste','shonen',0),
('yuta-rika-transcendance','Yuta Okkotsu · Rika','Jujutsu Kaisen','/yuta-rika-illustration.webp','ZEN-042-TR','al-129571',120778,'protagoniste','shonen',0),
('mereoleona-hellfire-incarnate-transcendance','Mereoleona · Hellfire Incarnate','Black Clover','/mereoleona-hellfire-incarnate-v3-illustration.webp','ZEN-043-TR','bc-mereoleona',120779,'protagoniste','shonen',0),
('derieri-energie-demoniaque-transcendance','Derieri · Énergie démoniaque','Seven Deadly Sins','/derieri-energie-demoniaque-illustration.webp','ZEN-044-TR',NULL,120780,'antagoniste','shonen',427),
('yuno-star-magic-transcendance','Yuno Grinberryall · Star Magic','Black Clover','/yuno_star_magic-transcendance.webp','ZEN-045-TR','bc-yuno',120781,'protagoniste','shonen',0)
) AS v(id,name,series,image_url,serial,member_id,sort_order,role,genre,popularity);
DO $$ BEGIN
 IF (SELECT count(*) FROM public.cards) <> 6781 OR (SELECT count(*) FROM public.cards WHERE active) <> 6780 OR (SELECT count(*) FROM public.cards WHERE is_custom_transcendance AND active) <> 40 OR (SELECT count(*) FROM public.cards WHERE is_custom_transcendance) <> 40 OR (SELECT max(sort_order) FROM public.cards) <> 120761 OR (SELECT count(*) FROM snapshot_market_105) <> 40 THEN RAISE EXCEPTION 'Etat initial inattendu'; END IF;
 IF (SELECT count(*) FROM pg_trigger WHERE tgrelid='public.cards'::regclass AND tgenabled='A' AND tgname IN ('protect_catalogue_rows','protect_catalogue_truncate','protect_album_series_047')) <> 3 THEN RAISE EXCEPTION 'Protections manquantes'; END IF;
 IF EXISTS (SELECT 1 FROM additions_105 n JOIN public.cards c ON c.id=n.id OR c.transcendance_series_number=n.serial OR c.sort_order=n.sort_order OR (c.series=n.series AND lower(c.name)=lower(n.name))) THEN RAISE EXCEPTION 'Collision catalogue'; END IF;
 IF EXISTS (SELECT 1 FROM additions_105 n LEFT JOIN public.cards c ON c.id=n.member_id WHERE n.member_id IS NOT NULL AND (c.id IS NULL OR NOT c.active OR c.rarity='duo')) THEN RAISE EXCEPTION 'Personnage origine invalide'; END IF;
 IF EXISTS (SELECT 1 FROM additions_105 n JOIN snapshot_market_105 m ON m.card_id=n.id) THEN RAISE EXCEPTION 'Collision Bourse'; END IF;
END $$;
INSERT INTO public.cards (id,name,title,rarity,description,sort_order,series,image_url,popularity,transcendance_series_number,is_transcendance,is_custom_transcendance,active,pack_ids,draw_packs,metadata)
SELECT id,name,series,'transcendance','',sort_order,series,image_url,popularity,serial,true,true,true,ARRAY[genre,role,'zenkai'],ARRAY[genre,role,'zenkai'],jsonb_build_object('source',jsonb_build_object('id',id,'name',name,'anime',series,'image_url',image_url,'pack_ids',ARRAY[genre,role,'zenkai'],'rarity','Transcendance','series_number',serial) || CASE WHEN popularity > 0 THEN jsonb_build_object('popularity',popularity) ELSE '{}'::jsonb END,'eligibility',NULL)
FROM additions_105;
INSERT INTO zenkai_private.market_transcendance_members(card_id,member_id) SELECT id,member_id FROM additions_105 WHERE member_id IS NOT NULL;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM snapshot_cards_105 s LEFT JOIN public.cards c ON c.id=s.id WHERE c.id IS NULL OR to_jsonb(c) IS DISTINCT FROM s.original) THEN RAISE EXCEPTION 'Carte historique modifiee'; END IF;
 IF EXISTS (SELECT * FROM snapshot_market_105 EXCEPT SELECT * FROM zenkai_private.market_transcendance_members) THEN RAISE EXCEPTION 'Association historique modifiee'; END IF;
 IF (SELECT count(*) FROM public.cards) <> 6801 OR (SELECT count(*) FROM public.cards WHERE active) <> 6800 OR (SELECT count(*) FROM public.cards WHERE is_custom_transcendance AND active) <> 60 OR (SELECT count(*) FROM public.cards WHERE is_custom_transcendance) <> 60 OR (SELECT count(*) FROM zenkai_private.market_transcendance_members) <> 56 THEN RAISE EXCEPTION 'Totaux incorrects'; END IF;
 IF EXISTS (SELECT 1 FROM additions_105 n LEFT JOIN public.cards c ON c.id=n.id LEFT JOIN zenkai_private.market_transcendance_members m ON m.card_id=n.id WHERE c.id IS NULL OR ROW(c.name,c.series,c.image_url,c.popularity,c.transcendance_series_number,c.sort_order,c.rarity::text,c.active,c.is_transcendance,c.is_custom_transcendance,c.pack_ids,c.draw_packs,m.member_id) IS DISTINCT FROM ROW(n.name,n.series,n.image_url,n.popularity,n.serial,n.sort_order,'transcendance'::text,true,true,true,ARRAY[n.genre,n.role,'zenkai'],ARRAY[n.genre,n.role,'zenkai'],n.member_id)) THEN RAISE EXCEPTION 'Nouvelle carte incorrecte'; END IF;
 IF EXISTS (SELECT 1 FROM additions_105 n CROSS JOIN unnest(ARRAY['shonen','seinen','shojo','sport','protagoniste','antagoniste','zenkai','duo']) AS p(pack) WHERE (n.id=ANY(zenkai_private.pack_candidates(p.pack,'transcendance',ARRAY[]::text[]))) IS DISTINCT FROM (p.pack=ANY(ARRAY[n.genre,n.role,'zenkai']))) THEN RAISE EXCEPTION 'Eligibilite tirage incorrecte'; END IF;
END $$;
SELECT c.id,c.name,c.rarity,c.transcendance_series_number,c.draw_packs,m.member_id FROM public.cards c JOIN additions_105 n ON n.id=c.id LEFT JOIN zenkai_private.market_transcendance_members m ON m.card_id=c.id ORDER BY c.sort_order;
-- Migration definitive. Executer uniquement apres publication des illustrations en production.
COMMIT;
