-- 067 : banniere personnelle Kaneki, reservee au compte Kota.
-- Aucune modification des collections, monnaies, raretes ou missions.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='90s';
DO $guard$
DECLARE d uuid; i uuid; a uuid; k uuid;
BEGIN
 IF (SELECT md5(btrim(replace(prosrc,chr(13),''),E' \n\t')) FROM pg_proc WHERE oid=to_regprocedure('public.dai_banner_state()')) IS DISTINCT FROM 'a99842bfcbf84c4abd1045c0d758b307'
 OR (SELECT md5(btrim(replace(prosrc,chr(13),''),E' \n\t')) FROM pg_proc WHERE oid=to_regprocedure('public.exclusive_banner_state()')) IS DISTINCT FROM 'dcdb73d4612de9c3a508d98142dfb0a6'
 OR (SELECT md5(btrim(replace(prosrc,chr(13),''),E' \n\t')) FROM pg_proc WHERE oid=to_regprocedure('public.exclusive_banner_state_v2()')) IS DISTINCT FROM '53faced41c074fdeedccc674035081b0'
 OR (SELECT md5(btrim(replace(prosrc,chr(13),''),E' \n\t')) FROM pg_proc WHERE oid=to_regprocedure('public.exclusive_banner_state_v3()')) IS DISTINCT FROM '6c7703a7de4ab0a2ab12d43d7b9bdbfc'
 OR (SELECT md5(btrim(replace(prosrc,chr(13),''),E' \n\t')) FROM pg_proc WHERE oid=to_regprocedure('public.save_player_profile_settings(jsonb)')) IS DISTINCT FROM 'ac627db3c6763cfd76d47886eb2a1642'
 OR (SELECT md5(btrim(replace(prosrc,chr(13),''),E' \n\t')) FROM pg_proc WHERE oid=to_regprocedure('zenkai_private.dai_has_banner(uuid,text,text)')) IS DISTINCT FROM 'fa2f7ddff7baf0a465c440813a480d9b'
 OR (SELECT md5(btrim(replace(prosrc,chr(13),''),E' \n\t')) FROM pg_proc WHERE oid=to_regprocedure('zenkai_private.guard_dai_banner_equipment()')) IS DISTINCT FROM '2399b17779fd46f9652c1486152f63af'
 THEN RAISE EXCEPTION 'Fonctions 064 inattendues : aucune modification'; END IF;
 IF to_regprocedure('public.exclusive_banner_state_v4()') IS NOT NULL THEN
   RAISE EXCEPTION 'Migration deja installee ou conflit';
 END IF;
 SELECT id INTO STRICT d FROM public.profiles WHERE username='Dai' FOR UPDATE;
 SELECT id INTO STRICT i FROM public.profiles WHERE username='Ikea' FOR UPDATE;
 SELECT id INTO STRICT a FROM public.profiles WHERE username='Aquaelli' FOR UPDATE;
 SELECT id INTO STRICT k FROM public.profiles WHERE username='Kota' FOR UPDATE;
 IF (SELECT count(*) FROM auth.users WHERE id IN (d,i,a,k))<>4 THEN
   RAISE EXCEPTION 'Comptes invalides';
 END IF;
 LOCK TABLE zenkai_private.dai_banner_grants IN ACCESS EXCLUSIVE MODE;
 IF (SELECT count(*) FROM zenkai_private.dai_banner_grants)<>7
 OR (SELECT coalesce(jsonb_object_agg(username, droits),'{}'::jsonb) FROM (
    SELECT p.username, jsonb_agg(g.banner_id ORDER BY g.banner_id) AS droits
    FROM zenkai_private.dai_banner_grants g JOIN public.profiles p ON p.id=g.user_id
    GROUP BY p.username
  ) t) IS DISTINCT FROM '{"Dai":["dai_dieu_zenkai","dai_dragon_infini","dai_empereur_ombres","dai_luffy_gear5","dai_transcendance_absolue"],"Ikea":["ikea_sukuna"],"Aquaelli":["aquaelli_ogerpon"]}'::jsonb
 THEN RAISE EXCEPTION 'Droits existants inattendus'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_trigger
   WHERE tgrelid='public.player_profile_settings'::regclass
   AND tgname='guard_dai_banner_equipment' AND tgenabled IN ('O','A')
   AND tgfoid='zenkai_private.guard_dai_banner_equipment()'::regprocedure
   AND (tgtype & 4)=4 AND (tgtype & 16)=16 AND (tgtype & 2)=2 AND (tgtype & 1)=1)
 THEN RAISE EXCEPTION 'Protection des equipements absente ou inattendue'; END IF;
END;
$guard$;
ALTER TABLE zenkai_private.dai_banner_grants DROP CONSTRAINT dai_banner_grants_banner_id_check;
ALTER TABLE zenkai_private.dai_banner_grants ADD CONSTRAINT dai_banner_grants_banner_id_check
 CHECK (banner_id IN ('aquaelli_ogerpon','dai_dieu_zenkai','dai_dragon_infini','dai_empereur_ombres','dai_luffy_gear5','dai_transcendance_absolue','ikea_sukuna','kota_kaneki'));

-- Ne pas envoyer de nouvel identifiant aux anciens clients v3.
CREATE OR REPLACE FUNCTION public.exclusive_banner_state_v3()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=auth.uid();
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE='42501'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(banner_id ORDER BY banner_id),'[]'::jsonb)
 FROM zenkai_private.dai_banner_grants WHERE user_id=u AND banner_id IN ('aquaelli_ogerpon','dai_dieu_zenkai','dai_dragon_infini','dai_empereur_ombres','dai_luffy_gear5','dai_transcendance_absolue','ikea_sukuna'));
END;
$fn$;

CREATE FUNCTION public.exclusive_banner_state_v4()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=auth.uid();
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE='42501'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(banner_id ORDER BY banner_id),'[]'::jsonb)
 FROM zenkai_private.dai_banner_grants WHERE user_id=u AND banner_id IN ('aquaelli_ogerpon','dai_dieu_zenkai','dai_dragon_infini','dai_empereur_ombres','dai_luffy_gear5','dai_transcendance_absolue','ikea_sukuna','kota_kaneki'));
END;
$fn$;
REVOKE ALL ON FUNCTION public.exclusive_banner_state_v4() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.exclusive_banner_state_v4() TO authenticated;

CREATE OR REPLACE FUNCTION zenkai_private.guard_dai_banner_equipment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE v text:=NEW.settings->'equippedCosmetics'->>'banner';
BEGIN
 IF v IN ('aquaelli_ogerpon','dai_dieu_zenkai','dai_dragon_infini','dai_empereur_ombres','dai_luffy_gear5','dai_transcendance_absolue','ikea_sukuna','kota_kaneki') AND NOT zenkai_private.dai_has_banner(NEW.user_id,'banner',v) THEN
   RAISE EXCEPTION 'Banniere exclusive non debloquee' USING ERRCODE='22023';
 END IF;
 RETURN NEW;
END;
$fn$;

INSERT INTO zenkai_private.dai_banner_grants(user_id,banner_id)
 SELECT id,'kota_kaneki' FROM public.profiles WHERE username='Kota';

-- Les tests utilisent deux comptes temporaires, annules avant COMMIT.
SAVEPOINT kota_tests;
DO $test$
DECLARE u uuid:=gen_random_uuid(); o uuid:=gen_random_uuid(); r record;
 cfg jsonb:='{"bio":"","avatarCardId":null,"avatarFrame":"steel","showcaseCardIds":[null,null,null,null,null,null,null,null],"equippedCosmetics":{},"customBanner":null,"equippedTitle":"Novice Zenkai","banner":"solar"}'::jsonb;
 eq jsonb;
 expected jsonb:='{"Dai":["dai_dieu_zenkai","dai_dragon_infini","dai_empereur_ombres","dai_luffy_gear5","dai_transcendance_absolue"],"Ikea":["ikea_sukuna"],"Aquaelli":["aquaelli_ogerpon"],"Kota":["kota_kaneki"]}'::jsonb;
BEGIN
 FOR r IN SELECT p.id,p.username FROM public.profiles p WHERE p.username IN ('Dai','Ikea','Aquaelli','Kota') LOOP
   PERFORM set_config('request.jwt.claim.sub',r.id::text,true);
   PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',r.id,'role','authenticated')::text,true);
   IF public.exclusive_banner_state_v4() IS DISTINCT FROM expected->r.username
     OR public.exclusive_banner_state_v3() IS DISTINCT FROM (CASE WHEN r.username='Kota' THEN '[]'::jsonb ELSE expected->r.username END)
   THEN RAISE EXCEPTION 'Droits ou compatibilite incorrects pour %',r.username; END IF;
   IF r.username='Kota' THEN
     IF public.exclusive_banner_state_v2() IS DISTINCT FROM '[]'::jsonb
       OR public.exclusive_banner_state() IS DISTINCT FROM '[]'::jsonb
       OR public.dai_banner_state() IS DISTINCT FROM '[]'::jsonb
       OR NOT zenkai_private.dai_has_banner(r.id,'banner','kota_kaneki')
     THEN RAISE EXCEPTION 'Droits Kota incorrects'; END IF;
   ELSE
     IF zenkai_private.dai_has_banner(r.id,'banner','kota_kaneki') THEN RAISE EXCEPTION 'Fuite de droits'; END IF;
   END IF;
 END LOOP;

 INSERT INTO auth.users(id,email) VALUES (u,'kota-test-'||u||'@example.invalid'),(o,'kota-test-'||o||'@example.invalid');
 INSERT INTO zenkai_private.dai_banner_grants(user_id,banner_id) VALUES(u,'kota_kaneki');
 eq:=jsonb_set(cfg,'{equippedCosmetics}','{"banner":"kota_kaneki"}'::jsonb);
 PERFORM set_config('request.jwt.claim.sub',u::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 IF public.exclusive_banner_state_v4() IS DISTINCT FROM '["kota_kaneki"]'::jsonb
 OR public.exclusive_banner_state_v3() IS DISTINCT FROM '[]'::jsonb
 OR public.save_player_profile_settings_v2(eq) IS DISTINCT FROM eq
 THEN RAISE EXCEPTION 'Equipement Kaneki incorrect'; END IF;
 BEGIN
   PERFORM public.save_player_profile_settings_v2(jsonb_set(cfg,'{equippedCosmetics}','{"frame":"kota_kaneki"}'::jsonb));
   RAISE EXCEPTION 'Mauvaise categorie acceptee';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN
   PERFORM public.save_player_profile_settings_v2(jsonb_set(cfg,'{equippedCosmetics}','{"banner":"ikea_sukuna"}'::jsonb));
   RAISE EXCEPTION 'Droit Ikea partage';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 PERFORM set_config('request.jwt.claim.sub',o::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',o,'role','authenticated')::text,true);
 IF public.exclusive_banner_state_v4() IS DISTINCT FROM '[]'::jsonb THEN RAISE EXCEPTION 'Fuite de droits'; END IF;
 BEGIN
   PERFORM public.save_player_profile_settings_v2(eq);
   RAISE EXCEPTION 'Kaneki accessible sans droit';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 IF public.save_player_profile_settings_v2(cfg) IS DISTINCT FROM cfg THEN RAISE EXCEPTION 'Profil classique invalide'; END IF;
 BEGIN
   UPDATE public.player_profile_settings SET settings=eq-ARRAY['equippedTitle','banner'] WHERE user_id=o;
   RAISE EXCEPTION 'Ecriture directe non protegee';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END;
$test$;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK TO SAVEPOINT kota_tests;
DO $verify$
BEGIN
 IF (SELECT count(*) FROM zenkai_private.dai_banner_grants)<>8
 OR (SELECT coalesce(jsonb_object_agg(username, droits),'{}'::jsonb) FROM (
    SELECT p.username, jsonb_agg(g.banner_id ORDER BY g.banner_id) AS droits
    FROM zenkai_private.dai_banner_grants g JOIN public.profiles p ON p.id=g.user_id
    GROUP BY p.username
  ) t) IS DISTINCT FROM '{"Dai":["dai_dieu_zenkai","dai_dragon_infini","dai_empereur_ombres","dai_luffy_gear5","dai_transcendance_absolue"],"Ikea":["ikea_sukuna"],"Aquaelli":["aquaelli_ogerpon"],"Kota":["kota_kaneki"]}'::jsonb
 OR has_table_privilege('authenticated','zenkai_private.dai_banner_grants','INSERT,UPDATE,DELETE,SELECT')
 OR has_table_privilege('anon','zenkai_private.dai_banner_grants','INSERT,UPDATE,DELETE,SELECT')
 OR has_function_privilege('anon','public.exclusive_banner_state_v4()','EXECUTE')
 OR NOT has_function_privilege('authenticated','public.exclusive_banner_state_v4()','EXECUTE')
 OR has_function_privilege('authenticated','zenkai_private.dai_has_banner(uuid,text,text)','EXECUTE')
 THEN RAISE EXCEPTION 'Verification finale incorrecte'; END IF;
END;
$verify$;
NOTIFY pgrst,'reload schema';
COMMIT;
SELECT p.username,count(*) AS bannieres,array_agg(g.banner_id ORDER BY g.banner_id) AS droits
FROM zenkai_private.dai_banner_grants g JOIN public.profiles p ON p.id=g.user_id
GROUP BY p.username ORDER BY p.username;
