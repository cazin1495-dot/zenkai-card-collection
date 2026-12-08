-- 064: banniere personnelle Ogerpon, reservee au compte Aquaelli.
-- Les droits existants et les anciens clients restent compatibles.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='90s';
DO $guard$
DECLARE d uuid; i uuid; a uuid;
BEGIN
 IF (SELECT md5(btrim(replace(prosrc,chr(13),''),E' \n\t')) FROM pg_proc WHERE oid=to_regprocedure('public.save_player_profile_settings(jsonb)')) IS DISTINCT FROM 'ac627db3c6763cfd76d47886eb2a1642'
 OR (SELECT md5(btrim(replace(prosrc,chr(13),''),E' \n\t')) FROM pg_proc WHERE oid=to_regprocedure('zenkai_private.dai_has_banner(uuid,text,text)')) IS DISTINCT FROM 'fa2f7ddff7baf0a465c440813a480d9b'
 OR (SELECT md5(btrim(replace(prosrc,chr(13),''),E' \n\t')) FROM pg_proc WHERE oid=to_regprocedure('zenkai_private.guard_dai_banner_equipment()')) IS DISTINCT FROM '2ea3e4a843c6aa3afdcf2c5877b7467c'
 OR (SELECT md5(btrim(replace(prosrc,chr(13),''),E' \n\t')) FROM pg_proc WHERE oid=to_regprocedure('public.dai_banner_state()')) IS DISTINCT FROM 'a99842bfcbf84c4abd1045c0d758b307'
 OR (SELECT md5(btrim(replace(prosrc,chr(13),''),E' \n\t')) FROM pg_proc WHERE oid=to_regprocedure('public.exclusive_banner_state()')) IS DISTINCT FROM 'dcdb73d4612de9c3a508d98142dfb0a6'
 OR (SELECT md5(btrim(replace(prosrc,chr(13),''),E' \n\t')) FROM pg_proc WHERE oid=to_regprocedure('public.exclusive_banner_state_v2()')) IS DISTINCT FROM '6c7703a7de4ab0a2ab12d43d7b9bdbfc'
 THEN RAISE EXCEPTION 'Fonctions 063 inattendues : aucune modification'; END IF;
 SELECT id INTO STRICT d FROM public.profiles WHERE username='Dai' FOR UPDATE;
 SELECT id INTO STRICT i FROM public.profiles WHERE username='Ikea' FOR UPDATE;
 SELECT id INTO STRICT a FROM public.profiles WHERE username='Aquaelli' FOR UPDATE;
 IF d=i OR d=a OR i=a OR (SELECT count(*) FROM auth.users WHERE id IN (d,i,a))<>3 THEN RAISE EXCEPTION 'Comptes invalides'; END IF;
 IF (SELECT count(*) FROM zenkai_private.dai_banner_grants)<>6
 OR (SELECT array_agg(banner_id ORDER BY banner_id) FROM zenkai_private.dai_banner_grants WHERE user_id=d) IS DISTINCT FROM ARRAY['dai_dieu_zenkai','dai_dragon_infini','dai_empereur_ombres','dai_luffy_gear5','dai_transcendance_absolue']
 OR (SELECT array_agg(banner_id ORDER BY banner_id) FROM zenkai_private.dai_banner_grants WHERE user_id=i) IS DISTINCT FROM ARRAY['ikea_sukuna'] THEN RAISE EXCEPTION 'Droits 063 inattendus'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.player_profile_settings'::regclass AND tgname='guard_dai_banner_equipment' AND tgenabled IN ('O','A') AND tgfoid='zenkai_private.guard_dai_banner_equipment()'::regprocedure) THEN RAISE EXCEPTION 'Protection des equipements absente'; END IF;
 IF to_regprocedure('public.exclusive_banner_state_v3()') IS NOT NULL THEN RAISE EXCEPTION 'Migration deja installee ou conflit'; END IF;
END;
$guard$;
ALTER TABLE zenkai_private.dai_banner_grants DROP CONSTRAINT dai_banner_grants_banner_id_check;
ALTER TABLE zenkai_private.dai_banner_grants ADD CONSTRAINT dai_banner_grants_banner_id_check CHECK (banner_id IN ('dai_dieu_zenkai','dai_dragon_infini','dai_empereur_ombres','dai_luffy_gear5','dai_transcendance_absolue','ikea_sukuna','aquaelli_ogerpon'));
CREATE OR REPLACE FUNCTION public.exclusive_banner_state_v2()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=auth.uid();
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE='42501'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(banner_id ORDER BY banner_id),'[]'::jsonb) FROM zenkai_private.dai_banner_grants WHERE user_id=u AND banner_id IN ('dai_dieu_zenkai','dai_dragon_infini','dai_empereur_ombres','dai_luffy_gear5','dai_transcendance_absolue','ikea_sukuna'));
END;
$fn$;
CREATE FUNCTION public.exclusive_banner_state_v3()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=auth.uid();
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE='42501'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(banner_id ORDER BY banner_id),'[]'::jsonb) FROM zenkai_private.dai_banner_grants WHERE user_id=u);
END;
$fn$;
REVOKE ALL ON FUNCTION public.exclusive_banner_state_v3() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.exclusive_banner_state_v3() TO authenticated;
CREATE OR REPLACE FUNCTION zenkai_private.guard_dai_banner_equipment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE v text:=NEW.settings->'equippedCosmetics'->>'banner';
BEGIN
 IF v IN ('dai_dieu_zenkai','dai_dragon_infini','dai_empereur_ombres','dai_luffy_gear5','dai_transcendance_absolue','ikea_sukuna','aquaelli_ogerpon') AND NOT zenkai_private.dai_has_banner(NEW.user_id,'banner',v) THEN
   RAISE EXCEPTION 'Banniere exclusive non debloquee' USING ERRCODE='22023';
 END IF;
 RETURN NEW;
END;
$fn$;
INSERT INTO zenkai_private.dai_banner_grants(user_id,banner_id) SELECT id,'aquaelli_ogerpon' FROM public.profiles WHERE username='Aquaelli';
SAVEPOINT aquaelli_tests;
DO $test$
DECLARE u uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); r record;
 cfg jsonb:='{"bio":"","avatarCardId":null,"avatarFrame":"steel","showcaseCardIds":[null,null,null,null,null,null,null,null],"equippedCosmetics":{},"customBanner":null,"equippedTitle":"Novice Zenkai","banner":"solar"}'::jsonb;
 eq jsonb;
BEGIN
 FOR r IN SELECT p.id,p.username FROM public.profiles p WHERE p.username IN ('Dai','Ikea','Aquaelli') LOOP
   PERFORM set_config('request.jwt.claim.sub',r.id::text,true);
   PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',r.id,'role','authenticated')::text,true);
   IF r.username='Dai' THEN
     IF public.exclusive_banner_state_v3() IS DISTINCT FROM '["dai_dieu_zenkai","dai_dragon_infini","dai_empereur_ombres","dai_luffy_gear5","dai_transcendance_absolue"]'::jsonb OR public.exclusive_banner_state_v2() IS DISTINCT FROM public.exclusive_banner_state_v3() OR public.exclusive_banner_state() IS DISTINCT FROM public.dai_banner_state() OR jsonb_array_length(public.dai_banner_state())<>4 THEN RAISE EXCEPTION 'Regression Dai'; END IF;
   ELSIF r.username='Ikea' THEN
     IF public.exclusive_banner_state_v3() IS DISTINCT FROM '["ikea_sukuna"]'::jsonb OR public.exclusive_banner_state_v2() IS DISTINCT FROM public.exclusive_banner_state_v3() OR public.exclusive_banner_state() IS DISTINCT FROM public.exclusive_banner_state_v3() OR public.dai_banner_state() IS DISTINCT FROM '[]'::jsonb THEN RAISE EXCEPTION 'Regression Ikea'; END IF;
   ELSE
     IF public.exclusive_banner_state_v3() IS DISTINCT FROM '["aquaelli_ogerpon"]'::jsonb OR public.exclusive_banner_state_v2() IS DISTINCT FROM '[]'::jsonb OR public.exclusive_banner_state() IS DISTINCT FROM '[]'::jsonb OR public.dai_banner_state() IS DISTINCT FROM '[]'::jsonb THEN RAISE EXCEPTION 'Droits Aquaelli incorrects'; END IF;
   END IF;
 END LOOP;
 INSERT INTO auth.users(id,email) VALUES (u,'aquaelli-test-'||u||'@example.invalid'),(o,'aquaelli-test-'||o||'@example.invalid');
 INSERT INTO zenkai_private.dai_banner_grants(user_id,banner_id) VALUES(u,'aquaelli_ogerpon');
 eq:=jsonb_set(cfg,'{equippedCosmetics}','{"banner":"aquaelli_ogerpon"}'::jsonb);
 PERFORM set_config('request.jwt.claim.sub',u::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 IF public.save_player_profile_settings_v2(eq) IS DISTINCT FROM eq THEN RAISE EXCEPTION 'Equipement Ogerpon incorrect'; END IF;
 BEGIN
   PERFORM public.save_player_profile_settings_v2(jsonb_set(cfg,'{equippedCosmetics}','{"frame":"aquaelli_ogerpon"}'::jsonb));
   RAISE EXCEPTION 'Mauvaise categorie acceptee';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN
   PERFORM public.save_player_profile_settings_v2(jsonb_set(cfg,'{equippedCosmetics}','{"banner":"ikea_sukuna"}'::jsonb));
   RAISE EXCEPTION 'Droit Ikea partage';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 PERFORM set_config('request.jwt.claim.sub',o::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',o,'role','authenticated')::text,true);
 IF public.exclusive_banner_state_v3() IS DISTINCT FROM '[]'::jsonb THEN RAISE EXCEPTION 'Fuite de droits'; END IF;
 BEGIN
   PERFORM public.save_player_profile_settings_v2(eq);
   RAISE EXCEPTION 'Banniere Ogerpon accessible sans droit';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 IF public.save_player_profile_settings_v2(cfg) IS DISTINCT FROM cfg THEN RAISE EXCEPTION 'Profil classique invalide'; END IF;
 BEGIN
   UPDATE public.player_profile_settings SET settings=eq-ARRAY['equippedTitle','banner'] WHERE user_id=o;
   RAISE EXCEPTION 'Ecriture directe non protegee';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END;
$test$;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK TO SAVEPOINT aquaelli_tests;
DO $verify$
BEGIN
 IF (SELECT count(*) FROM zenkai_private.dai_banner_grants)<>7
 OR (SELECT array_agg(g.banner_id ORDER BY g.banner_id) FROM zenkai_private.dai_banner_grants g JOIN public.profiles p ON p.id=g.user_id WHERE p.username='Dai') IS DISTINCT FROM ARRAY['dai_dieu_zenkai','dai_dragon_infini','dai_empereur_ombres','dai_luffy_gear5','dai_transcendance_absolue']
 OR (SELECT array_agg(g.banner_id ORDER BY g.banner_id) FROM zenkai_private.dai_banner_grants g JOIN public.profiles p ON p.id=g.user_id WHERE p.username='Ikea') IS DISTINCT FROM ARRAY['ikea_sukuna']
 OR (SELECT array_agg(g.banner_id ORDER BY g.banner_id) FROM zenkai_private.dai_banner_grants g JOIN public.profiles p ON p.id=g.user_id WHERE p.username='Aquaelli') IS DISTINCT FROM ARRAY['aquaelli_ogerpon']
 OR has_table_privilege('authenticated','zenkai_private.dai_banner_grants','INSERT,UPDATE,DELETE,SELECT')
 OR has_table_privilege('anon','zenkai_private.dai_banner_grants','INSERT,UPDATE,DELETE,SELECT')
 OR has_function_privilege('anon','public.exclusive_banner_state_v3()','EXECUTE')
 OR NOT has_function_privilege('authenticated','public.exclusive_banner_state_v3()','EXECUTE')
 OR has_function_privilege('authenticated','zenkai_private.dai_has_banner(uuid,text,text)','EXECUTE') THEN RAISE EXCEPTION 'Verification finale incorrecte'; END IF;
END;
$verify$;
NOTIFY pgrst,'reload schema';
COMMIT;
SELECT p.username,count(*) AS bannieres,array_agg(g.banner_id ORDER BY g.banner_id) AS droits FROM zenkai_private.dai_banner_grants g JOIN public.profiles p ON p.id=g.user_id GROUP BY p.username ORDER BY p.username;
