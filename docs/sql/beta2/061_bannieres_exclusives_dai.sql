-- 061 : quatre bannieres exclusives, attribution unique au compte Dai.
-- Aucun changement au calendrier, aux tirages, aux raretes ou aux soldes.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '90s';
DO $guard$
BEGIN
 IF (SELECT md5(btrim(replace(prosrc,chr(13),substring(chr(13),1,0)),E' \n\r\t')) FROM pg_proc WHERE oid=to_regprocedure('public.save_player_profile_settings(jsonb)')) IS DISTINCT FROM 'fd47b22bfc30d61d1855be989047d575' THEN
   RAISE EXCEPTION 'Validation de profil differente de la migration 057 : aucune modification';
 END IF;
 IF (SELECT count(*) FROM public.profiles WHERE username='Dai') <> 1 THEN
   RAISE EXCEPTION 'Le compte Dai doit exister exactement une fois';
 END IF;
END;
$guard$;
CREATE TABLE zenkai_private.dai_banner_grants (
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 banner_id text NOT NULL CHECK (banner_id IN ('dai_dragon_infini','dai_empereur_ombres','dai_dieu_zenkai','dai_transcendance_absolue')),
 PRIMARY KEY(user_id,banner_id)
);
ALTER TABLE zenkai_private.dai_banner_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON zenkai_private.dai_banner_grants FROM PUBLIC,anon,authenticated;
CREATE FUNCTION zenkai_private.dai_has_banner(_user uuid,_category text,_id text)
RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $fn$
 SELECT _category='banner' AND EXISTS (SELECT 1 FROM zenkai_private.dai_banner_grants WHERE user_id=_user AND banner_id=_id);
$fn$;
REVOKE ALL ON FUNCTION zenkai_private.dai_has_banner(uuid,text,text) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.dai_banner_state()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=auth.uid();
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE='42501'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(banner_id ORDER BY banner_id),'[]'::jsonb) FROM zenkai_private.dai_banner_grants WHERE user_id=u);
END;
$fn$;
REVOKE ALL ON FUNCTION public.dai_banner_state() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.dai_banner_state() TO authenticated;
-- Defense in depth: no direct write can equip a Dai banner without its grant.
CREATE FUNCTION zenkai_private.guard_dai_banner_equipment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE v text:=NEW.settings->'equippedCosmetics'->>'banner';
BEGIN
 IF v IN ('dai_dragon_infini','dai_empereur_ombres','dai_dieu_zenkai','dai_transcendance_absolue') AND NOT zenkai_private.dai_has_banner(NEW.user_id,'banner',v) THEN
   RAISE EXCEPTION 'Banniere exclusive non debloquee' USING ERRCODE='22023';
 END IF;
 RETURN NEW;
END;
$fn$;
REVOKE ALL ON FUNCTION zenkai_private.guard_dai_banner_equipment() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER guard_dai_banner_equipment BEFORE INSERT OR UPDATE ON public.player_profile_settings
 FOR EACH ROW EXECUTE FUNCTION zenkai_private.guard_dai_banner_equipment();
CREATE OR REPLACE FUNCTION public.save_player_profile_settings(_settings jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    u uuid := auth.uid();
    v_level integer;
    v_capacity integer;
    v_avatar text;
    v_frame text;
    v_card text;
    v_category text;
    v_cosmetic text;
    v_banner jsonb;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    SELECT p.level INTO v_level
    FROM public.profiles p
    WHERE p.id = u
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Profil indisponible'
            USING ERRCODE = '42501';
    END IF;

    IF jsonb_typeof(_settings)
        IS DISTINCT FROM 'object'
    THEN
        RAISE EXCEPTION 'Profil invalide'
            USING ERRCODE = '22023';
    END IF;

    IF NOT (_settings ?& ARRAY[
        'bio',
        'avatarCardId',
        'avatarFrame',
        'showcaseCardIds',
        'equippedCosmetics',
        'customBanner'
    ])
    OR (
        _settings - ARRAY[
            'bio',
            'avatarCardId',
            'avatarFrame',
            'showcaseCardIds',
            'equippedCosmetics',
            'customBanner'
        ]
    ) <> '{}'::jsonb
    THEN
        RAISE EXCEPTION 'Champs de profil invalides'
            USING ERRCODE = '22023';
    END IF;

    IF jsonb_typeof(_settings->'bio')
        IS DISTINCT FROM 'string'
        OR length(_settings->>'bio') > 160
    THEN
        RAISE EXCEPTION 'Biographie invalide'
            USING ERRCODE = '22023';
    END IF;

    IF jsonb_typeof(_settings->'avatarCardId')
        NOT IN ('string','null')
    THEN
        RAISE EXCEPTION 'Avatar invalide'
            USING ERRCODE = '22023';
    END IF;

    v_avatar := _settings->>'avatarCardId';

    IF v_avatar IS NOT NULL AND NOT EXISTS (
        SELECT 1
        FROM public.cards c
        WHERE c.id = v_avatar
        AND c.active
        AND (
            c.rarity::text = 'legendaire'
            OR EXISTS (
                SELECT 1
                FROM public.user_cards uc
                WHERE uc.user_id = u
                AND uc.card_id = c.id
            )
        )
    ) THEN
        RAISE EXCEPTION 'Avatar non disponible'
            USING ERRCODE = '22023';
    END IF;

    IF jsonb_typeof(_settings->'avatarFrame')
        IS DISTINCT FROM 'string'
    THEN
        RAISE EXCEPTION 'Cadre invalide'
            USING ERRCODE = '22023';
    END IF;

    v_frame := _settings->>'avatarFrame';

    IF v_frame NOT IN (
        'steel','solar','imperial','rainbow'
    )
    OR (v_frame = 'solar' AND v_level < 2)
    OR (v_frame = 'imperial' AND v_level < 4)
    OR (
        v_frame = 'rainbow'
        AND NOT EXISTS (
            SELECT 1
            FROM public.user_cards uc
            JOIN public.cards c
                ON c.id = uc.card_id
            WHERE uc.user_id = u
            AND (
                uc.transcended
                OR c.is_transcendance
                OR c.rarity::text = 'transcendance'
            )
        )
    ) THEN
        RAISE EXCEPTION 'Cadre non debloque'
            USING ERRCODE = '22023';
    END IF;

    v_capacity := 8
        + CASE WHEN v_level >= 45 THEN 1 ELSE 0 END
        + CASE WHEN v_level >= 90 THEN 1 ELSE 0 END
        + CASE WHEN v_level >= 210 THEN 1 ELSE 0 END
        + CASE WHEN v_level >= 315 THEN 1 ELSE 0 END;

    IF jsonb_typeof(_settings->'showcaseCardIds')
        IS DISTINCT FROM 'array'
    THEN
        RAISE EXCEPTION 'Vitrine invalide'
            USING ERRCODE = '22023';
    END IF;

    IF jsonb_array_length(_settings->'showcaseCardIds')
        NOT BETWEEN 8 AND v_capacity
    THEN
        RAISE EXCEPTION 'Capacite de vitrine depassee'
            USING ERRCODE = '22023';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM jsonb_array_elements(
            _settings->'showcaseCardIds'
        ) a(value)
        WHERE jsonb_typeof(a.value)
            NOT IN ('string','null')
    ) THEN
        RAISE EXCEPTION 'Carte de vitrine invalide'
            USING ERRCODE = '22023';
    END IF;

    FOR v_card IN
        SELECT jsonb_array_elements_text(
            _settings->'showcaseCardIds'
        )
    LOOP
        IF v_card IS NOT NULL AND NOT EXISTS (
            SELECT 1
            FROM public.user_cards uc
            WHERE uc.user_id = u
            AND uc.card_id = v_card
        ) THEN
            RAISE EXCEPTION 'Carte non possedee'
                USING ERRCODE = '22023';
        END IF;
    END LOOP;

    IF jsonb_typeof(_settings->'equippedCosmetics')
        IS DISTINCT FROM 'object'
    THEN
        RAISE EXCEPTION 'Cosmetiques invalides'
            USING ERRCODE = '22023';
    END IF;

    FOR v_category, v_cosmetic IN
        SELECT key, value
        FROM jsonb_each_text(
            _settings->'equippedCosmetics'
        )
    LOOP
        IF NOT EXISTS (
            SELECT 1
            FROM (VALUES
                ('frame','cadre_argent',30),
                ('frame','cadre_or',75),
                ('frame','cadre_celeste',180),
                ('frame','cadre_cosmique',285),
                ('frame','cadre_ultime',345),

                ('aura','aura_profil',120),
                ('aura','aura_cosmique',150),
                ('aura','aura_astrale',240),
                ('aura','aura_divine',315),
                ('aura','aura_ultime',350),

                ('crown','couronne',150),
                ('crown','couronne_celeste',300),
                ('crown','couronne_ultime',350),

                ('banner','banniere_personnalisable',105),
                ('banner','banniere_divinite',150),
                ('banner','banniere_animee_exclusive',270),
                ('banner','banniere_omnipotence',345),
                ('banner','banniere_zenkai_ultime',350)
            ) c(category, id, required_level)
            WHERE c.category = v_category
            AND c.id = v_cosmetic
            AND v_level >= c.required_level
        ) AND NOT zenkai_private.advent_2026_has_cosmetic(u,v_category,v_cosmetic)
          AND NOT zenkai_private.dai_has_banner(u,v_category,v_cosmetic) THEN
            RAISE EXCEPTION 'Cosmetique non debloque'
                USING ERRCODE = '22023';
        END IF;
    END LOOP;

    v_banner := _settings->'customBanner';

    IF v_banner <> 'null'::jsonb THEN
        IF v_level < 105
        OR jsonb_typeof(v_banner)
            IS DISTINCT FROM 'object'
        THEN
            RAISE EXCEPTION 'Banniere non debloquee'
                USING ERRCODE = '22023';
        END IF;

        IF NOT (
            v_banner ?& ARRAY[
                'primary','secondary','angle','pattern'
            ]
        )
        OR (
            v_banner - ARRAY[
                'primary','secondary','angle','pattern'
            ]
        ) <> '{}'::jsonb
        OR jsonb_typeof(v_banner->'primary')
            IS DISTINCT FROM 'string'
        OR jsonb_typeof(v_banner->'secondary')
            IS DISTINCT FROM 'string'
        OR jsonb_typeof(v_banner->'pattern')
            IS DISTINCT FROM 'string'
        OR v_banner->'angle' NOT IN (
            '90'::jsonb,'135'::jsonb,'180'::jsonb
        )
        OR v_banner->>'primary' NOT IN (
            '#581c87','#0f172a','#1e40af',
            '#9f1239','#854d0e','#065f46',
            '#475569','#155e75','#111111','#86198f'
        )
        OR v_banner->>'secondary' NOT IN (
            '#581c87','#0f172a','#1e40af',
            '#9f1239','#854d0e','#065f46',
            '#475569','#155e75','#111111','#86198f'
        )
        OR v_banner->>'pattern' NOT IN (
            'none','stars','energy','geometry'
        )
        THEN
            RAISE EXCEPTION 'Banniere invalide'
                USING ERRCODE = '22023';
        END IF;
    END IF;

    INSERT INTO public.player_profile_settings (
        user_id, settings, updated_at
    )
    VALUES (u, _settings, now())
    ON CONFLICT (user_id)
    DO UPDATE SET
        settings = EXCLUDED.settings,
        updated_at = EXCLUDED.updated_at;

    RETURN _settings;
END;
$function$;
-- Resolve the exact existing username once; rights are attached to the UUID forever.
DO $grant$
DECLARE u uuid;
BEGIN
 SELECT id INTO STRICT u FROM public.profiles WHERE username='Dai' FOR UPDATE;
 IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id=u) THEN RAISE EXCEPTION 'Compte auth Dai absent'; END IF;
 INSERT INTO zenkai_private.dai_banner_grants(user_id,banner_id)
 SELECT u,id FROM unnest(ARRAY['dai_dragon_infini','dai_empereur_ombres','dai_dieu_zenkai','dai_transcendance_absolue']) x(id);
END;
$grant$;
SAVEPOINT dai_tests;
DO $test$
DECLARE
 u uuid:=gen_random_uuid(); other_u uuid:=gen_random_uuid(); owner_u uuid;
 b text;
 cfg jsonb:='{"bio":"","avatarCardId":null,"avatarFrame":"steel","showcaseCardIds":[null,null,null,null,null,null,null,null],"equippedCosmetics":{},"customBanner":null,"equippedTitle":"Novice Zenkai","banner":"solar"}'::jsonb;
BEGIN
 SELECT id INTO STRICT owner_u FROM public.profiles WHERE username='Dai';
 PERFORM set_config('request.jwt.claim.sub',owner_u::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner_u,'role','authenticated')::text,true);
 IF jsonb_array_length(public.dai_banner_state()) <> 4 THEN RAISE EXCEPTION 'Droits Dai incomplets'; END IF;
 INSERT INTO auth.users(id,email) VALUES (u,'dai-test-'||u||'@example.invalid'),(other_u,'dai-test-'||other_u||'@example.invalid');
 INSERT INTO zenkai_private.dai_banner_grants SELECT u,id FROM unnest(ARRAY['dai_dragon_infini','dai_empereur_ombres','dai_dieu_zenkai','dai_transcendance_absolue']) x(id);
 PERFORM set_config('request.jwt.claim.sub',u::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 FOR b IN SELECT unnest(ARRAY['dai_dragon_infini','dai_empereur_ombres','dai_dieu_zenkai','dai_transcendance_absolue']) LOOP
   cfg:=jsonb_set(cfg,'{equippedCosmetics}',jsonb_build_object('banner',b));
   IF public.save_player_profile_settings_v2(cfg) IS DISTINCT FROM cfg THEN RAISE EXCEPTION 'Sauvegarde banniere incorrecte'; END IF;
   BEGIN
     PERFORM public.save_player_profile_settings_v2(jsonb_set(cfg,'{equippedCosmetics}',jsonb_build_object('frame',b)));
     RAISE EXCEPTION 'Categorie incorrectement autorisee';
   EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 END LOOP;
 PERFORM set_config('request.jwt.claim.sub',other_u::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',other_u,'role','authenticated')::text,true);
 IF public.dai_banner_state() <> '[]'::jsonb THEN RAISE EXCEPTION 'Fuite de droits'; END IF;
 FOR b IN SELECT unnest(ARRAY['dai_dragon_infini','dai_empereur_ombres','dai_dieu_zenkai','dai_transcendance_absolue']) LOOP
   cfg:=jsonb_set(cfg,'{equippedCosmetics}',jsonb_build_object('banner',b));
   BEGIN
     PERFORM public.save_player_profile_settings_v2(cfg);
     RAISE EXCEPTION 'Banniere accessible sans droit';
   EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 END LOOP;
 -- Une sauvegarde classique doit rester possible.
 cfg:=jsonb_set(cfg,'{equippedCosmetics}','{}'::jsonb);
 IF public.save_player_profile_settings_v2(cfg) IS DISTINCT FROM cfg THEN RAISE EXCEPTION 'Regression profil classique'; END IF;
END;
$test$;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK TO SAVEPOINT dai_tests;
DO $verify$
BEGIN
 IF (SELECT count(*) FROM zenkai_private.dai_banner_grants) <> 4
 OR (SELECT count(DISTINCT user_id) FROM zenkai_private.dai_banner_grants) <> 1
 OR EXISTS(SELECT 1 FROM zenkai_private.dai_banner_grants g JOIN public.profiles p ON p.id=g.user_id WHERE p.username IS DISTINCT FROM 'Dai')
 OR has_table_privilege('authenticated','zenkai_private.dai_banner_grants','INSERT,UPDATE,DELETE,SELECT')
 OR has_function_privilege('anon','public.dai_banner_state()','EXECUTE')
 OR has_function_privilege('authenticated','zenkai_private.dai_has_banner(uuid,text,text)','EXECUTE') THEN RAISE EXCEPTION 'Droits finaux incorrects'; END IF;
END;
$verify$;
NOTIFY pgrst,'reload schema';
COMMIT;
SELECT 'BANNIERES DAI DEBLOQUEES' AS resultat,p.username,count(*) AS bannieres,
 array_agg(g.banner_id ORDER BY g.banner_id) AS droits
FROM zenkai_private.dai_banner_grants g JOIN public.profiles p ON p.id=g.user_id GROUP BY p.username;
