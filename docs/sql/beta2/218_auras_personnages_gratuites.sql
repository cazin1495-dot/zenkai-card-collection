-- Auras personnages gratuites : ajout strictement limite au validateur de profil.
-- Aucun changement des soldes, des cartes ou des recompenses de progression.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '90s';
DO $install$
DECLARE
    f text;
    anchor constant text := $anchor$('aura','aura_ultime',350),$anchor$;
    extension text := anchor;
    id text;
BEGIN
    f := pg_get_functiondef('public.save_player_profile_settings(jsonb)'::regprocedure);
    IF md5(f) IS DISTINCT FROM 'f6f23045cabca0f6e7ed68ec0d6b81e1'
      OR md5(pg_get_functiondef('public.save_player_profile_settings_v2(jsonb)'::regprocedure)) IS DISTINCT FROM '80b340aa2b9258898a357e0f5569bd25'
      OR md5(pg_get_functiondef('public.get_friend_profile_v6(uuid)'::regprocedure)) IS DISTINCT FROM '41c61a1556891ed35a3c88e00f95ecd3' THEN
        RAISE EXCEPTION 'Definitions production inattendues : aucune modification';
    END IF;
    IF (length(f)-length(replace(f,anchor,'')))/length(anchor) <> 1 THEN RAISE EXCEPTION 'Ancre non unique'; END IF;
    FOREACH id IN ARRAY ARRAY['aura_goku_ultra_instinct','aura_sukuna_energie_maudite','aura_ichigo_bankai','aura_naruto_kyubi','aura_sasuke_susanoo','aura_shoto_phosphore','aura_izuku_one_for_all','aura_katsuki_explosion'] LOOP
      IF strpos(f,id)<>0 THEN RAISE EXCEPTION 'Aura deja presente'; END IF;
      extension := extension || chr(13) || chr(10) || '                ' || format('(%L,%L,1),','aura',id);
    END LOOP;
    f := replace(f,anchor,extension);
    IF md5(f) IS DISTINCT FROM '1f0152c34c6dc7f166aba75d1e9d9736' THEN RAISE EXCEPTION 'Patch non conforme'; END IF;
    EXECUTE f;
    IF md5(pg_get_functiondef('public.save_player_profile_settings(jsonb)'::regprocedure)) IS DISTINCT FROM '1f0152c34c6dc7f166aba75d1e9d9736' THEN RAISE EXCEPTION 'Definition finale non conforme'; END IF;
END;
$install$;
-- Les comptes et ecritures de test sont annules avant COMMIT.
SAVEPOINT aura_tests;
DO $test$
DECLARE
    u uuid := gen_random_uuid();
    id text;
    cat text;
    cfg jsonb := '{"bio":"","avatarCardId":null,"avatarFrame":"steel","showcaseCardIds":[null,null,null,null,null,null,null,null],"equippedCosmetics":{},"customBanner":null,"equippedTitle":"Novice Zenkai","banner":"solar"}'::jsonb;
    eq jsonb;
    before_profile jsonb;
BEGIN
    INSERT INTO auth.users(id,email) VALUES(u,'aura-test-'||u||'@example.invalid');
    SELECT to_jsonb(p) INTO STRICT before_profile FROM public.profiles p WHERE p.id=u;
    IF before_profile->>'level' IS DISTINCT FROM '1' THEN RAISE EXCEPTION 'Niveau de test inattendu'; END IF;
    PERFORM set_config('request.jwt.claim.sub',u::text,true);
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
    FOREACH id IN ARRAY ARRAY['aura_goku_ultra_instinct','aura_sukuna_energie_maudite','aura_ichigo_bankai','aura_naruto_kyubi','aura_sasuke_susanoo','aura_shoto_phosphore','aura_izuku_one_for_all','aura_katsuki_explosion'] LOOP
        eq := jsonb_set(cfg,'{equippedCosmetics}',jsonb_build_object('aura',id));
        IF public.save_player_profile_settings_v2(eq) IS DISTINCT FROM eq THEN RAISE EXCEPTION 'Sauvegarde V2 invalide : %',id; END IF;
        IF public.save_player_profile_settings(eq-ARRAY['equippedTitle','banner']) IS DISTINCT FROM (eq-ARRAY['equippedTitle','banner']) THEN RAISE EXCEPTION 'Sauvegarde directe invalide'; END IF;
        IF NOT EXISTS (SELECT 1 FROM public.player_profile_settings WHERE user_id=u AND settings->'equippedCosmetics'->>'aura'=id) THEN RAISE EXCEPTION 'Aura non persistee'; END IF;
        FOREACH cat IN ARRAY ARRAY['frame','crown','banner'] LOOP
            BEGIN
                PERFORM public.save_player_profile_settings_v2(jsonb_set(cfg,'{equippedCosmetics}',jsonb_build_object(cat,id)));
                RAISE EXCEPTION 'Categorie incorrectement acceptee';
            EXCEPTION WHEN invalid_parameter_value THEN NULL;
            END;
        END LOOP;
    END LOOP;
    FOREACH id IN ARRAY ARRAY['aura_profil','aura_cosmique','aura_astrale','aura_divine','aura_ultime','aura_inconnue'] LOOP
        BEGIN
            PERFORM public.save_player_profile_settings_v2(jsonb_set(cfg,'{equippedCosmetics}',jsonb_build_object('aura',id)));
            RAISE EXCEPTION 'Aura verrouillee ou inconnue acceptee : %',id;
        EXCEPTION WHEN invalid_parameter_value THEN NULL;
        END;
    END LOOP;
    IF public.save_player_profile_settings_v2(cfg) IS DISTINCT FROM cfg THEN RAISE EXCEPTION 'Retrait aura impossible'; END IF;
    IF (SELECT to_jsonb(p) FROM public.profiles p WHERE p.id=u) IS DISTINCT FROM before_profile THEN RAISE EXCEPTION 'Profil economique modifie'; END IF;
    RAISE NOTICE 'OK - 8 auras gratuites, persistance, categories, anciennes auras et retrait';
END;
$test$;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK TO SAVEPOINT aura_tests;
DO $verify$
BEGIN
    IF has_function_privilege('anon','public.save_player_profile_settings(jsonb)','EXECUTE')
       OR has_function_privilege('anon','public.save_player_profile_settings_v2(jsonb)','EXECUTE')
       OR NOT has_function_privilege('authenticated','public.save_player_profile_settings(jsonb)','EXECUTE')
       OR NOT has_function_privilege('authenticated','public.save_player_profile_settings_v2(jsonb)','EXECUTE')
       OR has_table_privilege('authenticated','public.player_profile_settings','INSERT,UPDATE,DELETE') THEN RAISE EXCEPTION 'Permissions inattendues'; END IF;
END;
$verify$;
COMMIT;
SELECT 'AURAS GRATUITES AUTORISEES' AS statut, 8 AS nouvelles_auras,
       md5(pg_get_functiondef('public.save_player_profile_settings(jsonb)'::regprocedure)) AS signature;
