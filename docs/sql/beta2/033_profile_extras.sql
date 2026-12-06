BEGIN;
SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='30s';
CREATE TABLE IF NOT EXISTS zenkai_private.profile_extras_v1 (
 user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
 equipped_title text NOT NULL DEFAULT 'Novice Zenkai',
 banner text NOT NULL DEFAULT 'solar' CHECK (banner IN ('solar','imperial','cosmic'))
);
ALTER TABLE zenkai_private.profile_extras_v1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON zenkai_private.profile_extras_v1 FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION public.profile_extras_state() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=auth.uid(); result jsonb;
BEGIN
 IF u IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=u) THEN RAISE EXCEPTION 'Profil indisponible' USING ERRCODE='42501'; END IF;
 SELECT jsonb_build_object('equippedTitle',equipped_title,'banner',banner) INTO result FROM zenkai_private.profile_extras_v1 WHERE user_id=u;
 RETURN coalesce(result,'{"equippedTitle":"Novice Zenkai","banner":"solar"}'::jsonb);
END;
$fn$;
CREATE OR REPLACE FUNCTION public.save_player_profile_settings_v2(_settings jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=auth.uid(); v_level integer; v_title text; v_banner text; base jsonb;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE='42501'; END IF;
 SELECT level INTO STRICT v_level FROM public.profiles WHERE id=u FOR UPDATE;
 IF jsonb_typeof(_settings) IS DISTINCT FROM 'object' OR jsonb_typeof(_settings->'equippedTitle') IS DISTINCT FROM 'string' OR jsonb_typeof(_settings->'banner') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Parametres invalides' USING ERRCODE='22023'; END IF;
 v_title:=_settings->>'equippedTitle';v_banner:=_settings->>'banner';
 IF v_banner NOT IN ('solar','imperial','cosmic') THEN RAISE EXCEPTION 'Banniere verrouillee' USING ERRCODE='22023'; END IF;
 IF v_title NOT IN ('Novice Zenkai','Collectionneur')
 AND NOT EXISTS(SELECT 1 FROM (VALUES
(15,'Initié'),
(30,'Guerrier Éveillé'),
(45,'Chasseur d''Élite'),
(60,'Maître du Ki'),
(75,'Super Guerrier'),
(90,'Légende Vivante'),
(105,'Héros Transcendé'),
(120,'Demi-Dieu'),
(135,'Seigneur Cosmique'),
(150,'Divinité Zenkai'),
(165,'Élu des Dieux'),
(180,'Gardien Céleste'),
(195,'Guerrier de l''Infini'),
(210,'Empereur Astral'),
(225,'Maître des Dimensions'),
(240,'Souverain Éternel'),
(255,'Titan de l''Univers'),
(270,'Dieu du Multivers'),
(285,'Absolu Céleste'),
(300,'Créateur des Mondes'),
(315,'Monarque de l''Infini'),
(330,'Entité Primordiale'),
(345,'Omnipotence'),
(350,'Zenkai Ultime')
 ) m(required_level,title) WHERE m.title=v_title AND v_level>=m.required_level)
 AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(public.secret_state()->'rewards') r WHERE r->>'title'=v_title)
 AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(public.album_state()) a WHERE (a->>'claimed')::boolean AND 'Maître '||(a->>'series')=v_title)
 THEN RAISE EXCEPTION 'Titre verrouille' USING ERRCODE='22023'; END IF;
 base:=public.save_player_profile_settings(_settings-ARRAY['equippedTitle','banner']);
 INSERT INTO zenkai_private.profile_extras_v1(user_id,equipped_title,banner) VALUES(u,v_title,v_banner) ON CONFLICT(user_id) DO UPDATE SET equipped_title=EXCLUDED.equipped_title,banner=EXCLUDED.banner;
 RETURN base||jsonb_build_object('equippedTitle',v_title,'banner',v_banner);
END;
$fn$;
REVOKE ALL ON FUNCTION public.profile_extras_state(),public.save_player_profile_settings_v2(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.profile_extras_state(),public.save_player_profile_settings_v2(jsonb) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
