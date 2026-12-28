-- INSTALLATION 200 VERROUILLEE. Definition validee par la simulation 200.
-- Les RPC historiques, les raretes et les tables de possession restent intactes.
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $guard$
BEGIN
 IF md5(pg_get_functiondef('zenkai_private.open_boosters_core(text,integer,uuid,text,boolean,boolean)'::regprocedure)) IS DISTINCT FROM '1bbb5c0f05e757a3e0954bbd4bd79649'
 OR md5(pg_get_functiondef('zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)'::regprocedure)) IS DISTINCT FROM '4b6509182d3b09ff10800b71b0ae016c'
 OR md5(pg_get_functiondef('public.open_boosters(text,integer,uuid,text,boolean)'::regprocedure)) IS DISTINCT FROM 'bf0a1814bf55971f2cc97438cef295c9'
 OR md5(pg_get_functiondef('public.open_boosters_ghost_ready(text,integer,uuid,text,boolean)'::regprocedure)) IS DISTINCT FROM 'e41b599f00c43effe993dad2d6bd7fa2'
 THEN RAISE EXCEPTION 'Dependance boosters modifiee'; END IF;
 IF (SELECT count(*) FROM zenkai_private.renaissance_execution_config WHERE singleton AND NOT enabled)<>1
 OR has_function_privilege('authenticated','public.renaissance_execute_v5(uuid,integer,text)','EXECUTE')
 OR EXISTS(SELECT 1 FROM zenkai_private.renaissance_progression)
 OR EXISTS(SELECT 1 FROM zenkai_private.renaissance_execution_receipts)
 THEN RAISE EXCEPTION 'Renaissance non verrouillee'; END IF;
 IF EXISTS(SELECT 1 FROM auth.users WHERE id='00000000-0000-4000-8000-000000000001' OR email='manga-v6-fixture@example.invalid')
 OR EXISTS(SELECT 1 FROM public.profiles WHERE id='00000000-0000-4000-8000-000000000001')
 THEN RAISE EXCEPTION 'Identite fixture deja presente'; END IF;
END;
$guard$;

CREATE TABLE zenkai_private.manga_config_v6 (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 enabled boolean NOT NULL DEFAULT false
);
INSERT INTO zenkai_private.manga_config_v6 DEFAULT VALUES;

CREATE TABLE zenkai_private.manga_references_v6 (
 id text PRIMARY KEY CHECK(id ~ '^manga-[0-9]{2}-[a-z0-9-]+$'),
 position integer NOT NULL UNIQUE CHECK(position BETWEEN 1 AND 20),
 name text NOT NULL,
 series text NOT NULL,
 subtitle text NOT NULL,
 supply_limit integer NOT NULL CHECK(supply_limit IN (10,30,50,100)),
 packs text[] NOT NULL DEFAULT '{}' CHECK(
   array_position(packs,NULL) IS NULL AND
   packs <@ ARRAY['shonen','seinen','shojo','sport','protagoniste','antagoniste']::text[]
 ),
 image_path text,
 published boolean NOT NULL DEFAULT false,
 UNIQUE(id,supply_limit),
 CHECK(NOT published OR (cardinality(packs)>0 AND image_path IS NOT NULL AND image_path = '/manga/ascension/'||id||'.webp'))
);
-- Catalogue de travail V1. Aucune publication sans correspondances et visuels verifies.
INSERT INTO zenkai_private.manga_references_v6(id,position,name,series,subtitle,supply_limit) VALUES
 ('manga-01-tengen',1,'Tengen Uzui','Demon Slayer','Le Pilier du Son',100),
 ('manga-02-magna',2,'Magna Swing','Black Clover','L''Âme du Combattant',100),
 ('manga-03-kurama',3,'Kurama','Naruto','La Fureur de Kyûbi',30),
 ('manga-04-pain',4,'Pain','Naruto','La Douleur du Monde',30),
 ('manga-05-kakashi',5,'Kakashi Hatake','Naruto','Le Ninja Copieur',50),
 ('manga-06-rudo',6,'Rudo Surebrec','Gachiakuta','La Révolte des Oubliés',50),
 ('manga-07-zoro',7,'Roronoa Zoro','One Piece','Rien ne s''est passé',10),
 ('manga-08-sanji',8,'Sanji','One Piece','La Flamme du Sacrifice',50),
 ('manga-09-dabi',9,'Dabi','My Hero Academia','Le Passé ne meurt jamais',30),
 ('manga-10-ichigo',10,'Ichigo Kurosaki','Bleach','Le Sans-Nom',30),
 ('manga-11-yuji',11,'Yuji Itadori','Jujutsu Kaisen','L''Ultimatum',50),
 ('manga-12-goku',12,'Son Goku','Dragon Ball','Au-delà des limites',30),
 ('manga-13-chihiro',13,'Chihiro Rokuhira','Kagurabachi','La Lame Enflammée',50),
 ('manga-14-endeavor',14,'Endeavor','My Hero Academia','Le Héros Blessé',50),
 ('manga-15-senju',15,'Senju Kawaragi','Tokyo Revengers','La Reine du Brahman',100),
 ('manga-16-angry',16,'Angry','Tokyo Revengers','L''Ogre Bleu en Larmes',100),
 ('manga-17-nagi',17,'Seishiro Nagi','Blue Lock','Le Génie Absolu',50),
 ('manga-18-akashi',18,'Seijuro Akashi','Kuroko no Basket','L''Empereur Absolu',30),
 ('manga-19-taki-mitsuha',19,'Taki & Mitsuha','Your Name','Le Fil Rouge du Destin',50),
 ('manga-20-satoru-kayo',20,'Satoru & Kayo','Erased','Une Seconde Chance',50);

CREATE TABLE zenkai_private.manga_issues_v6 (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 card_id text NOT NULL,
 supply_limit integer NOT NULL,
 serial integer NOT NULL CHECK(serial>=1 AND serial<=supply_limit),
 user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
 request_id uuid NOT NULL,
 booster_index integer NOT NULL CHECK(booster_index BETWEEN 1 AND 10),
 issued_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(card_id,supply_limit) REFERENCES zenkai_private.manga_references_v6(id,supply_limit),
 UNIQUE(card_id,serial),
 UNIQUE(user_id,card_id),
 UNIQUE(user_id,request_id,booster_index)
);
CREATE TABLE zenkai_private.manga_opening_receipts_v6 (
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 request_id uuid NOT NULL,
 result jsonb NOT NULL CHECK(jsonb_typeof(result)='object'),
 PRIMARY KEY(user_id,request_id)
);
ALTER TABLE zenkai_private.manga_config_v6 ENABLE ROW LEVEL SECURITY;
ALTER TABLE zenkai_private.manga_references_v6 ENABLE ROW LEVEL SECURITY;
ALTER TABLE zenkai_private.manga_issues_v6 ENABLE ROW LEVEL SECURITY;
ALTER TABLE zenkai_private.manga_opening_receipts_v6 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON zenkai_private.manga_config_v6,zenkai_private.manga_references_v6,zenkai_private.manga_issues_v6,zenkai_private.manga_opening_receipts_v6 FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION zenkai_private.manga_protect_issues_v6()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $f$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Numero Manga permanent'; END IF;
 -- Seule la suppression du profil peut anonymiser le proprietaire.
 IF OLD.user_id IS NULL OR NEW.user_id IS NOT NULL OR (to_jsonb(NEW)-'user_id') IS DISTINCT FROM (to_jsonb(OLD)-'user_id') THEN
   RAISE EXCEPTION 'Transfert ou modification Manga interdit';
 END IF;
 RETURN NEW;
END;
$f$;
CREATE TRIGGER manga_protect_issues_v6 BEFORE UPDATE OR DELETE ON zenkai_private.manga_issues_v6
FOR EACH ROW EXECUTE FUNCTION zenkai_private.manga_protect_issues_v6();
REVOKE ALL ON FUNCTION zenkai_private.manga_protect_issues_v6() FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION zenkai_private.manga_chance_v6(_rank integer,_pack text,_reward text,_bonus boolean)
RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path TO '' AS $f$
 SELECT CASE
 WHEN _rank BETWEEN 1 AND 5 AND _bonus IS NOT NULL
 AND _pack IN ('shonen','seinen','shojo','sport','protagoniste','antagoniste','zenkai')
 AND (_reward IS NULL OR (_reward='classique' AND _pack='shonen' AND NOT _bonus))
 AND NOT (_bonus AND _pack='zenkai')
 THEN _rank * CASE WHEN _pack='zenkai' THEN 0.002::numeric ELSE 0.001::numeric END
 ELSE 0::numeric END
$f$;
REVOKE ALL ON FUNCTION zenkai_private.manga_chance_v6(integer,text,text,boolean) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION zenkai_private.manga_attach_v6(_request_id uuid,_test_rolls double precision[] DEFAULT NULL,_test_picks double precision[] DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SET search_path TO '' AS $f$
DECLARE
 u uuid:=auth.uid();
 fixture constant uuid:='00000000-0000-4000-8000-000000000001';
 base zenkai_private.opening_receipts%ROWTYPE;
 previous jsonb;
 cfg boolean; rk integer; pack text; reward text; bonus boolean; n integer; expected_cards integer;
 chance numeric; rolls double precision[]; picks double precision[];
 b integer; selected record; serial_no integer; issue_id uuid;
 cards jsonb:='[]'::jsonb; answer jsonb; xp integer:=0;
BEGIN
 IF u IS NULL OR _request_id IS NULL THEN RAISE EXCEPTION 'Requete Manga invalide' USING ERRCODE='42501'; END IF;
 IF (_test_rolls IS NOT NULL OR _test_picks IS NOT NULL) AND u<>fixture THEN RAISE EXCEPTION 'Tirages de test interdits' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.profiles WHERE id=u FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Profil indisponible'; END IF;
 SELECT * INTO STRICT base FROM zenkai_private.opening_receipts WHERE user_id=u AND request_id=_request_id;
 SELECT result INTO previous FROM zenkai_private.manga_opening_receipts_v6 WHERE user_id=u AND request_id=_request_id;
 IF FOUND THEN RETURN previous; END IF;
 pack:=base.payload->>'pack'; reward:=base.payload->>'reward';
 bonus:=(base.payload->>'use_bonus')::boolean;
 n:=(base.payload->>'count')::integer;
 expected_cards:=n*5;
 IF base.result->>'ghost_pack'='true' THEN expected_cards:=expected_cards+5; END IF;
 IF pack IS NULL OR bonus IS NULL OR n IS NULL OR n NOT IN (1,5,10)
 OR base.result->>'request_id' IS DISTINCT FROM _request_id::text
 OR base.result->>'pack' IS DISTINCT FROM pack
 OR (base.result->>'opened')::integer IS DISTINCT FROM n
 OR jsonb_typeof(base.result->'cards') IS DISTINCT FROM 'array'
 OR jsonb_array_length(base.result->'cards') IS DISTINCT FROM expected_cards
 THEN RAISE EXCEPTION 'Recu officiel Manga invalide'; END IF;
 SELECT enabled INTO STRICT cfg FROM zenkai_private.manga_config_v6 WHERE singleton;
 SELECT coalesce((SELECT rang FROM zenkai_private.renaissance_progression WHERE user_id=u),0) INTO rk;
 chance:=zenkai_private.manga_chance_v6(rk,pack,reward,bonus);
 IF cfg AND chance>0 THEN
   -- Garde de simulation: aucun compte reel ne peut recevoir des Manga en SQL 200.
   IF u<>fixture THEN RAISE EXCEPTION 'Distribution Manga verrouillee' USING ERRCODE='55000'; END IF;
   IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'Isolation inattendue'; END IF;
   rolls:=_test_rolls; picks:=_test_picks;
   IF rolls IS NULL THEN SELECT array_agg(random() ORDER BY i) INTO rolls FROM generate_series(1,n) i; END IF;
   IF picks IS NULL THEN SELECT array_agg(random() ORDER BY i) INTO picks FROM generate_series(1,n) i; END IF;
   IF array_ndims(rolls) IS DISTINCT FROM 1 OR array_lower(rolls,1) IS DISTINCT FROM 1 OR cardinality(rolls)<>n
   OR array_ndims(picks) IS DISTINCT FROM 1 OR array_lower(picks,1) IS DISTINCT FROM 1 OR cardinality(picks)<>n
   OR EXISTS(SELECT 1 FROM unnest(rolls||picks) AS t(v) WHERE v IS NULL OR NOT(v>=0 AND v<1)) THEN RAISE EXCEPTION 'Aleas invalides'; END IF;
   IF EXISTS(SELECT 1 FROM unnest(rolls) AS t(v) WHERE v<chance) THEN
     -- Un seul verrou global, uniquement en cas de reussite du jet. Le profil est deja verrouille.
     SELECT enabled INTO STRICT cfg FROM zenkai_private.manga_config_v6 WHERE singleton FOR UPDATE;
     IF cfg THEN
       FOR b IN 1..n LOOP
         IF rolls[b]>=chance THEN CONTINUE; END IF;
         -- Les poids 1/3/5/10 suivent les limites initiales 10/30/50/100.
         -- Le registre append-only conserve chaque numero, meme apres suppression du compte.
         WITH eligible AS (
           SELECT r.id,r.supply_limit, r.supply_limit/10 AS weight,
                coalesce((SELECT max(i.serial) FROM zenkai_private.manga_issues_v6 i WHERE i.card_id=r.id),0) AS issued
           FROM zenkai_private.manga_references_v6 r
           WHERE r.published AND (pack='zenkai' OR pack=ANY(r.packs))
           AND NOT EXISTS(SELECT 1 FROM zenkai_private.manga_issues_v6 i WHERE i.user_id=u AND i.card_id=r.id)
         ), available AS (
           SELECT *,sum(weight) OVER(ORDER BY id) AS cumulative,sum(weight) OVER() AS total
           FROM eligible WHERE issued<supply_limit
         )
         SELECT id,supply_limit,issued INTO selected FROM available
         WHERE cumulative>picks[b]*total ORDER BY cumulative LIMIT 1;
         IF NOT FOUND THEN CONTINUE; END IF;
         serial_no:=selected.issued+1;
         INSERT INTO zenkai_private.manga_issues_v6(card_id,supply_limit,serial,user_id,request_id,booster_index)
         VALUES(selected.id,selected.supply_limit,serial_no,u,_request_id,b)
         RETURNING id INTO issue_id;
         cards:=cards||jsonb_build_array(jsonb_build_object('issue_id',issue_id,'card_id',selected.id,'serial',serial_no,'supply_limit',selected.supply_limit,'booster_index',b));
       END LOOP;
     END IF;
   END IF;
 END IF;
 xp:=15000*jsonb_array_length(cards);
 IF xp>0 THEN PERFORM zenkai_private.award_xp(u,xp); END IF;
 answer:=jsonb_build_object('manga_cards',cards,'manga_discovery_xp',xp);
 INSERT INTO zenkai_private.manga_opening_receipts_v6(user_id,request_id,result) VALUES(u,_request_id,answer);
 RETURN answer;
END;
$f$;
REVOKE ALL ON FUNCTION zenkai_private.manga_attach_v6(uuid,double precision[],double precision[]) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.open_boosters_manga_ready(_pack text,_count integer,_request_id uuid,_reward text DEFAULT NULL,_use_bonus boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO '' AS $f$
DECLARE u uuid:=auth.uid(); existed boolean; base jsonb; sidecar jsonb;
BEGIN
 IF u IS NULL OR _request_id IS NULL THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE='42501'; END IF;
 -- Meme verrou profil que le moteur d'ouverture. Aucune reexecution sur un ancien recu.
 PERFORM 1 FROM public.profiles WHERE id=u FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Profil indisponible'; END IF;
 SELECT EXISTS(SELECT 1 FROM zenkai_private.opening_receipts WHERE user_id=u AND request_id=_request_id) INTO existed;
 -- Appel du moteur officiel, sans en modifier aucun octet.
 base:=zenkai_private.open_boosters_core(_pack,_count,_request_id,_reward,_use_bonus,true);
 IF existed THEN
   SELECT result INTO sidecar FROM zenkai_private.manga_opening_receipts_v6 WHERE user_id=u AND request_id=_request_id;
   -- Un ancien recu anterieur a Manga ne peut jamais devenir une nouvelle chance.
 ELSE
   sidecar:=zenkai_private.manga_attach_v6(_request_id);
 END IF;
 RETURN base||coalesce(sidecar,'{"manga_cards":[],"manga_discovery_xp":0}'::jsonb);
END;
$f$;
-- Le nouveau RPC sera accorde uniquement apres validation du frontend et des protections.
REVOKE ALL ON FUNCTION public.open_boosters_manga_ready(text,integer,uuid,text,boolean) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.manga_catalogue_v6()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $f$
 SELECT jsonb_build_object(
   'enabled',(SELECT enabled FROM zenkai_private.manga_config_v6 WHERE singleton),
   'rank',coalesce((SELECT rang FROM zenkai_private.renaissance_progression WHERE user_id=auth.uid()),0),
   'cards',coalesce((
     SELECT jsonb_agg(jsonb_build_object('card_id',r.id,'position',r.position,'name',r.name,'series',r.series,
       'subtitle',r.subtitle,'supply_limit',r.supply_limit,'image_path',r.image_path,'packs',r.packs,
       'issued',(SELECT count(*) FROM zenkai_private.manga_issues_v6 i WHERE i.card_id=r.id),
       'serial',(SELECT serial FROM zenkai_private.manga_issues_v6 i WHERE i.card_id=r.id AND i.user_id=auth.uid())
     ) ORDER BY r.position)
     FROM zenkai_private.manga_references_v6 r WHERE r.published
   ),'[]'::jsonb)
 )
$f$;
REVOKE ALL ON FUNCTION public.manga_catalogue_v6() FROM PUBLIC,anon,authenticated,service_role;
-- Aucune permission client pendant la simulation.

DO $checks$
DECLARE role_name text; t text; f text;
BEGIN
 IF (SELECT count(*) FROM zenkai_private.manga_references_v6)<>20
 OR (SELECT sum(supply_limit) FROM zenkai_private.manga_references_v6)<>1040
 OR EXISTS(SELECT 1 FROM zenkai_private.manga_references_v6 WHERE published OR image_path IS NOT NULL OR cardinality(packs)<>0)
 OR (SELECT count(*) FROM zenkai_private.manga_config_v6 WHERE singleton AND NOT enabled)<>1
 OR EXISTS(SELECT 1 FROM zenkai_private.manga_issues_v6)
 OR EXISTS(SELECT 1 FROM zenkai_private.manga_opening_receipts_v6)
 THEN RAISE EXCEPTION 'Etat Manga initial invalide'; END IF;
 FOREACH role_name IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
   FOREACH t IN ARRAY ARRAY['zenkai_private.manga_config_v6','zenkai_private.manga_references_v6','zenkai_private.manga_issues_v6','zenkai_private.manga_opening_receipts_v6'] LOOP
     IF has_table_privilege(role_name,t,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') THEN
       RAISE EXCEPTION 'Droits de table Manga excessifs : % %',role_name,t;
     END IF;
   END LOOP;
   FOREACH f IN ARRAY ARRAY['public.open_boosters_manga_ready(text,integer,uuid,text,boolean)','public.manga_catalogue_v6()','zenkai_private.manga_attach_v6(uuid,double precision[],double precision[])','zenkai_private.manga_chance_v6(integer,text,text,boolean)','zenkai_private.manga_protect_issues_v6()'] LOOP
     IF has_function_privilege(role_name,f,'EXECUTE') THEN RAISE EXCEPTION 'Droits RPC Manga excessifs : % %',role_name,f; END IF;
   END LOOP;
 END LOOP;
 IF md5(pg_get_functiondef('zenkai_private.open_boosters_core(text,integer,uuid,text,boolean,boolean)'::regprocedure)) IS DISTINCT FROM '1bbb5c0f05e757a3e0954bbd4bd79649'
 OR md5(pg_get_functiondef('zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)'::regprocedure)) IS DISTINCT FROM '4b6509182d3b09ff10800b71b0ae016c'
 OR md5(pg_get_functiondef('public.open_boosters(text,integer,uuid,text,boolean)'::regprocedure)) IS DISTINCT FROM 'bf0a1814bf55971f2cc97438cef295c9'
 OR md5(pg_get_functiondef('public.open_boosters_ghost_ready(text,integer,uuid,text,boolean)'::regprocedure)) IS DISTINCT FROM 'e41b599f00c43effe993dad2d6bd7fa2'
 THEN RAISE EXCEPTION 'Moteur historique modifie'; END IF;
 IF (SELECT count(*) FROM zenkai_private.renaissance_execution_config WHERE singleton AND NOT enabled)<>1
 OR has_function_privilege('authenticated','public.renaissance_execute_v5(uuid,integer,text)','EXECUTE')
 OR EXISTS(SELECT 1 FROM zenkai_private.renaissance_progression)
 OR EXISTS(SELECT 1 FROM zenkai_private.renaissance_execution_receipts)
 THEN RAISE EXCEPTION 'Renaissance non verrouillee'; END IF;
END;
$checks$;
COMMIT;
SELECT 'INSTALLATION 200 OK - VERROUILLEE' AS resultat,
  (SELECT count(*) FROM zenkai_private.manga_references_v6) AS references,
  (SELECT sum(supply_limit) FROM zenkai_private.manga_references_v6) AS stock_mondial,
  (SELECT count(*) FROM zenkai_private.manga_references_v6 WHERE published) AS publiees,
  (SELECT count(*) FROM zenkai_private.manga_issues_v6) AS emissions,
  (SELECT count(*) FROM zenkai_private.manga_opening_receipts_v6) AS recus,
  (SELECT NOT enabled FROM zenkai_private.manga_config_v6 WHERE singleton) AS manga_desactive,
  NOT has_function_privilege('authenticated','public.open_boosters_manga_ready(text,integer,uuid,text,boolean)','EXECUTE') AS rpc_interdit,
  (SELECT NOT enabled FROM zenkai_private.renaissance_execution_config WHERE singleton) AS renaissance_desactivee;
