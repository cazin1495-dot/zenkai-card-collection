-- 062: banniere Sukuna exclusive Ikea. Reutilise les droits de 061.
-- Aucun changement des droits Dai, des cartes, du calendrier ou des soldes.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='90s';
DO $guard$
DECLARE d uuid; i uuid;
BEGIN
 IF (SELECT md5(btrim(replace(prosrc,chr(13),''),E' \n\t')) FROM pg_proc WHERE oid=to_regprocedure('public.save_player_profile_settings(jsonb)')) IS DISTINCT FROM 'ac627db3c6763cfd76d47886eb2a1642'
 OR (SELECT md5(btrim(replace(prosrc,chr(13),''),E' \n\t')) FROM pg_proc WHERE oid=to_regprocedure('zenkai_private.dai_has_banner(uuid,text,text)')) IS DISTINCT FROM 'fa2f7ddff7baf0a465c440813a480d9b'
 OR (SELECT md5(btrim(replace(prosrc,chr(13),''),E' \n\t')) FROM pg_proc WHERE oid=to_regprocedure('zenkai_private.guard_dai_banner_equipment()')) IS DISTINCT FROM '225c34826dca520b4fc551db831c67a7'
 OR (SELECT md5(btrim(replace(prosrc,chr(13),''),E' \n\t')) FROM pg_proc WHERE oid=to_regprocedure('public.dai_banner_state()')) IS DISTINCT FROM '6c7703a7de4ab0a2ab12d43d7b9bdbfc'
 THEN RAISE EXCEPTION 'Fonctions 061 inattendues : aucune modification'; END IF;
 SELECT id INTO STRICT d FROM public.profiles WHERE username='Dai' FOR UPDATE;
 SELECT id INTO STRICT i FROM public.profiles WHERE username='Ikea' FOR UPDATE;
 IF d=i OR NOT EXISTS(SELECT 1 FROM auth.users WHERE id=i) THEN RAISE EXCEPTION 'Compte Ikea invalide'; END IF;
 IF (SELECT count(*) FROM zenkai_private.dai_banner_grants)<>4 OR (SELECT array_agg(banner_id ORDER BY banner_id) FROM zenkai_private.dai_banner_grants WHERE user_id=d) IS DISTINCT FROM ARRAY['dai_dieu_zenkai','dai_dragon_infini','dai_empereur_ombres','dai_transcendance_absolue'] THEN RAISE EXCEPTION 'Droits Dai inattendus'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.player_profile_settings'::regclass AND tgname='guard_dai_banner_equipment' AND tgenabled IN ('O','A') AND tgfoid='zenkai_private.guard_dai_banner_equipment()'::regprocedure) THEN RAISE EXCEPTION 'Protection des equipements absente'; END IF;
 IF to_regprocedure('public.exclusive_banner_state()') IS NOT NULL THEN RAISE EXCEPTION 'Migration deja installee ou conflit'; END IF;
END;
$guard$;
ALTER TABLE zenkai_private.dai_banner_grants DROP CONSTRAINT dai_banner_grants_banner_id_check;
ALTER TABLE zenkai_private.dai_banner_grants ADD CONSTRAINT dai_banner_grants_banner_id_check CHECK (banner_id IN ('dai_dragon_infini','dai_empereur_ombres','dai_dieu_zenkai','dai_transcendance_absolue','ikea_sukuna'));
-- Keep the old RPC compatible with the deployed 061 client (four known IDs).
CREATE OR REPLACE FUNCTION public.dai_banner_state()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=auth.uid();
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE='42501'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(banner_id ORDER BY banner_id),'[]'::jsonb) FROM zenkai_private.dai_banner_grants WHERE user_id=u AND banner_id IN ('dai_dragon_infini','dai_empereur_ombres','dai_dieu_zenkai','dai_transcendance_absolue'));
END;
$fn$;
CREATE FUNCTION public.exclusive_banner_state()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=auth.uid();
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE='42501'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(banner_id ORDER BY banner_id),'[]'::jsonb) FROM zenkai_private.dai_banner_grants WHERE user_id=u);
END;
$fn$;
REVOKE ALL ON FUNCTION public.exclusive_banner_state() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.exclusive_banner_state() TO authenticated;
-- The core profile validator already calls dai_has_banner for all categories.
CREATE OR REPLACE FUNCTION zenkai_private.guard_dai_banner_equipment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE v text:=NEW.settings->'equippedCosmetics'->>'banner';
BEGIN
 IF v IN ('dai_dragon_infini','dai_empereur_ombres','dai_dieu_zenkai','dai_transcendance_absolue','ikea_sukuna') AND NOT zenkai_private.dai_has_banner(NEW.user_id,'banner',v) THEN
   RAISE EXCEPTION 'Banniere exclusive non debloquee' USING ERRCODE='22023';
 END IF;
 RETURN NEW;
END;
$fn$;
INSERT INTO zenkai_private.dai_banner_grants(user_id,banner_id) SELECT id,'ikea_sukuna' FROM public.profiles WHERE username='Ikea';
-- Temporary accounts only. No real profile is saved or altered during tests.
SAVEPOINT ikea_tests;
DO $test$
DECLARE u uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); owner_u uuid; dai_u uuid;
 cfg jsonb:='{"bio":"","avatarCardId":null,"avatarFrame":"steel","showcaseCardIds":[null,null,null,null,null,null,null,null],"equippedCosmetics":{},"customBanner":null,"equippedTitle":"Novice Zenkai","banner":"solar"}'::jsonb;
 eq jsonb;
BEGIN
 SELECT id INTO STRICT owner_u FROM public.profiles WHERE username='Ikea';
 SELECT id INTO STRICT dai_u FROM public.profiles WHERE username='Dai';
 PERFORM set_config('request.jwt.claim.sub',owner_u::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner_u,'role','authenticated')::text,true);
 IF public.exclusive_banner_state() IS DISTINCT FROM '["ikea_sukuna"]'::jsonb OR public.dai_banner_state() IS DISTINCT FROM '[]'::jsonb THEN RAISE EXCEPTION 'Droits Ikea incorrects'; END IF;
 PERFORM set_config('request.jwt.claim.sub',dai_u::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',dai_u,'role','authenticated')::text,true);
 IF jsonb_array_length(public.exclusive_banner_state())<>4 OR public.exclusive_banner_state() IS DISTINCT FROM public.dai_banner_state() THEN RAISE EXCEPTION 'Regression droits Dai'; END IF;
 INSERT INTO auth.users(id,email) VALUES (u,'ikea-test-'||u||'@example.invalid'),(o,'ikea-test-'||o||'@example.invalid');
 INSERT INTO zenkai_private.dai_banner_grants VALUES(u,'ikea_sukuna');
 eq:=jsonb_set(cfg,'{equippedCosmetics}','{"banner":"ikea_sukuna"}'::jsonb);
 PERFORM set_config('request.jwt.claim.sub',u::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 IF public.save_player_profile_settings_v2(eq) IS DISTINCT FROM eq THEN RAISE EXCEPTION 'Equipement Ikea incorrect'; END IF;
 BEGIN
   PERFORM public.save_player_profile_settings_v2(jsonb_set(cfg,'{equippedCosmetics}','{"frame":"ikea_sukuna"}'::jsonb));
   RAISE EXCEPTION 'Mauvaise categorie acceptee';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN
   PERFORM public.save_player_profile_settings_v2(jsonb_set(cfg,'{equippedCosmetics}','{"banner":"dai_dragon_infini"}'::jsonb));
   RAISE EXCEPTION 'Droit Dai partage';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 PERFORM set_config('request.jwt.claim.sub',o::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',o,'role','authenticated')::text,true);
 IF public.exclusive_banner_state() IS DISTINCT FROM '[]'::jsonb THEN RAISE EXCEPTION 'Fuite de droits'; END IF;
 BEGIN
   PERFORM public.save_player_profile_settings_v2(eq);
   RAISE EXCEPTION 'Banniere Ikea accessible sans droit';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 IF public.save_player_profile_settings_v2(cfg) IS DISTINCT FROM cfg THEN RAISE EXCEPTION 'Profil classique invalide'; END IF;
 BEGIN
   UPDATE public.player_profile_settings SET settings=eq-ARRAY['equippedTitle','banner'] WHERE user_id=o;
   RAISE EXCEPTION 'Ecriture directe non protegee';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END;
$test$;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK TO SAVEPOINT ikea_tests;
DO $verify$
BEGIN
 IF (SELECT count(*) FROM zenkai_private.dai_banner_grants)<>5
 OR (SELECT count(*) FROM zenkai_private.dai_banner_grants g JOIN public.profiles p ON p.id=g.user_id WHERE p.username='Ikea' AND g.banner_id='ikea_sukuna')<>1
 OR (SELECT count(*) FROM zenkai_private.dai_banner_grants g JOIN public.profiles p ON p.id=g.user_id WHERE p.username='Dai' AND g.banner_id<>'ikea_sukuna')<>4
 OR has_table_privilege('authenticated','zenkai_private.dai_banner_grants','INSERT,UPDATE,DELETE,SELECT')
 OR has_table_privilege('anon','zenkai_private.dai_banner_grants','INSERT,UPDATE,DELETE,SELECT')
 OR has_function_privilege('anon','public.exclusive_banner_state()','EXECUTE')
 OR NOT has_function_privilege('authenticated','public.exclusive_banner_state()','EXECUTE')
 OR has_function_privilege('authenticated','zenkai_private.dai_has_banner(uuid,text,text)','EXECUTE') THEN RAISE EXCEPTION 'Verification finale incorrecte'; END IF;
END;
$verify$;
NOTIFY pgrst,'reload schema';
COMMIT;
SELECT p.username,count(*) AS bannieres,array_agg(g.banner_id ORDER BY g.banner_id) AS droits FROM zenkai_private.dai_banner_grants g JOIN public.profiles p ON p.id=g.user_id GROUP BY p.username ORDER BY p.username;
