-- 139 : Banniere exclusive Tiplouf pour Chamallow.
-- Conservation des huit droits historiques.
-- Aucune modification des collections, raretes ou monnaies.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '90s';
LOCK TABLE zenkai_private.dai_banner_grants IN ACCESS EXCLUSIVE MODE;
DO $guard$
DECLARE u uuid;
BEGIN
 SELECT id INTO STRICT u FROM public.profiles WHERE username = 'Chamallow' FOR UPDATE;
 IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = u) THEN RAISE EXCEPTION 'Compte Chamallow invalide'; END IF;
 IF to_regprocedure('public.exclusive_banner_state_v5()') IS NOT NULL THEN RAISE EXCEPTION 'RPC V5 deja existante'; END IF;
 IF (SELECT count(*) FROM zenkai_private.dai_banner_grants) <> 8 THEN RAISE EXCEPTION 'Droits historiques inattendus'; END IF;
END;
$guard$;
CREATE TEMP TABLE banner_snapshot_139 ON COMMIT DROP AS SELECT * FROM zenkai_private.dai_banner_grants;
ALTER TABLE zenkai_private.dai_banner_grants DROP CONSTRAINT dai_banner_grants_banner_id_check;
ALTER TABLE zenkai_private.dai_banner_grants ADD CONSTRAINT dai_banner_grants_banner_id_check CHECK (banner_id IN ('aquaelli_ogerpon','dai_dieu_zenkai','dai_dragon_infini','dai_empereur_ombres','dai_luffy_gear5','dai_transcendance_absolue','ikea_sukuna','kota_kaneki','chama_tiplouf'));
CREATE FUNCTION public.exclusive_banner_state_v5() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE u uuid := auth.uid();
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE = '42501'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(banner_id ORDER BY banner_id),'[]'::jsonb) FROM zenkai_private.dai_banner_grants WHERE user_id = u AND banner_id IN ('aquaelli_ogerpon','dai_dieu_zenkai','dai_dragon_infini','dai_empereur_ombres','dai_luffy_gear5','dai_transcendance_absolue','ikea_sukuna','kota_kaneki','chama_tiplouf'));
END;
$fn$;
REVOKE ALL ON FUNCTION public.exclusive_banner_state_v5() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.exclusive_banner_state_v5() TO authenticated;
CREATE OR REPLACE FUNCTION zenkai_private.guard_dai_banner_equipment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE v text := NEW.settings->'equippedCosmetics'->>'banner';
BEGIN
 IF v IN ('aquaelli_ogerpon','dai_dieu_zenkai','dai_dragon_infini','dai_empereur_ombres','dai_luffy_gear5','dai_transcendance_absolue','ikea_sukuna','kota_kaneki','chama_tiplouf') AND NOT zenkai_private.dai_has_banner(NEW.user_id,'banner',v) THEN RAISE EXCEPTION 'Banniere exclusive non debloquee' USING ERRCODE = '22023'; END IF;
 RETURN NEW;
END;
$fn$;
INSERT INTO zenkai_private.dai_banner_grants(user_id,banner_id) SELECT id,'chama_tiplouf' FROM public.profiles WHERE username = 'Chamallow';
DO $verify$
DECLARE u uuid; r record;
BEGIN
 SELECT id INTO STRICT u FROM public.profiles WHERE username = 'Chamallow';
 IF (SELECT count(*) FROM zenkai_private.dai_banner_grants) <> 9 THEN RAISE EXCEPTION 'Nombre final de droits incorrect'; END IF;
 IF EXISTS (SELECT * FROM banner_snapshot_139 EXCEPT SELECT * FROM zenkai_private.dai_banner_grants) THEN RAISE EXCEPTION 'Droits historiques modifies'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.player_profile_settings'::regclass AND tgname = 'guard_dai_banner_equipment' AND tgenabled IN ('O','A') AND tgfoid = 'zenkai_private.guard_dai_banner_equipment()'::regprocedure AND (tgtype & 23) = 23) THEN RAISE EXCEPTION 'Protection des equipements absente'; END IF;
 IF has_function_privilege('anon','public.exclusive_banner_state_v5()','EXECUTE') OR NOT has_function_privilege('authenticated','public.exclusive_banner_state_v5()','EXECUTE') THEN RAISE EXCEPTION 'Permissions RPC incorrectes'; END IF;
 FOR r IN SELECT id,username FROM public.profiles LOOP
  PERFORM set_config('request.jwt.claim.sub',r.id::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',r.id,'role','authenticated')::text,true);
  IF (public.exclusive_banner_state_v5() ? 'chama_tiplouf') IS DISTINCT FROM (r.id = u) THEN RAISE EXCEPTION 'Droit incorrect pour %',r.username; END IF;
  IF public.exclusive_banner_state_v4() ? 'chama_tiplouf' THEN RAISE EXCEPTION 'Compatibilite V4 incorrecte'; END IF;
  IF zenkai_private.dai_has_banner(r.id,'banner','chama_tiplouf') IS DISTINCT FROM (r.id = u) THEN RAISE EXCEPTION 'Autorisation incorrecte'; END IF;
  IF zenkai_private.dai_has_banner(r.id,'frame','chama_tiplouf') THEN RAISE EXCEPTION 'Categorie incorrecte'; END IF;
 END LOOP;
END;
$verify$;
SAVEPOINT chama_tests;
DO $test$
DECLARE u uuid; o uuid; cfg jsonb := '{"bio":"","avatarCardId":null,"avatarFrame":"steel","showcaseCardIds":[null,null,null,null,null,null,null,null],"equippedCosmetics":{"banner":"chama_tiplouf"},"customBanner":null,"equippedTitle":"Novice Zenkai","banner":"solar"}'::jsonb; classic jsonb;
BEGIN
 SELECT id INTO STRICT u FROM public.profiles WHERE username = 'Chamallow';
 SELECT id INTO STRICT o FROM public.profiles WHERE username = 'Kota';
 classic := jsonb_set(cfg,'{equippedCosmetics}','{}'::jsonb);
 PERFORM set_config('request.jwt.claim.sub',u::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 IF public.save_player_profile_settings_v2(cfg) IS DISTINCT FROM cfg THEN RAISE EXCEPTION 'Equipement Chama incorrect'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.player_profile_settings WHERE user_id = u AND settings->'equippedCosmetics'->>'banner' = 'chama_tiplouf') THEN RAISE EXCEPTION 'Banniere non sauvegardee'; END IF;
 BEGIN
  PERFORM public.save_player_profile_settings_v2(jsonb_set(cfg,'{equippedCosmetics}','{"frame":"chama_tiplouf"}'::jsonb));
  RAISE EXCEPTION 'Mauvaise categorie acceptee';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN
  PERFORM public.save_player_profile_settings_v2(jsonb_set(cfg,'{equippedCosmetics}','{"banner":"kota_kaneki"}'::jsonb));
  RAISE EXCEPTION 'Droit Kota partage';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 PERFORM set_config('request.jwt.claim.sub',o::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',o,'role','authenticated')::text,true);
 IF public.save_player_profile_settings_v2(classic) IS DISTINCT FROM classic THEN RAISE EXCEPTION 'Profil classique invalide'; END IF;
 BEGIN
  PERFORM public.save_player_profile_settings_v2(cfg);
  RAISE EXCEPTION 'Banniere accessible sans droit';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN
  UPDATE public.player_profile_settings SET settings = cfg - ARRAY['equippedTitle','banner'] WHERE user_id = o;
  RAISE EXCEPTION 'Ecriture directe non protegee';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 IF public.save_player_profile_settings_v2(jsonb_set(cfg,'{equippedCosmetics}','{"banner":"kota_kaneki"}'::jsonb)) IS DISTINCT FROM jsonb_set(cfg,'{equippedCosmetics}','{"banner":"kota_kaneki"}'::jsonb) THEN RAISE EXCEPTION 'Banniere Kota endommagee'; END IF;
END;
$test$;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK TO SAVEPOINT chama_tests;
NOTIFY pgrst, 'reload schema';
COMMIT;
SELECT p.username,g.banner_id,(SELECT count(*) FROM zenkai_private.dai_banner_grants) AS total_droits_exclusifs,to_regprocedure('public.exclusive_banner_state_v5()') IS NOT NULL AS rpc_v5_installee,'ATTRIBUTION DEFINITIVE' AS statut FROM zenkai_private.dai_banner_grants g JOIN public.profiles p ON p.id = g.user_id WHERE g.banner_id = 'chama_tiplouf';
