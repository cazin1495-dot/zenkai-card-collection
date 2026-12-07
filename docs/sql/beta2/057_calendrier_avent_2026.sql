-- 057 : Calendrier de l'Avent 2026, socle FERME.
-- Aucun changement du moteur de recharge / tirage dans ce script.
-- Activation et raccordement recharge dans une migration distincte.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '90s';

DO $guard$
BEGIN
    IF md5(pg_get_functiondef(to_regprocedure('public.save_player_profile_settings(jsonb)'))) IS DISTINCT FROM 'baf85507cdf3d2c7136a878d92398ef0' THEN
        RAISE EXCEPTION 'Signature inattendue : save_player_profile_settings';
    END IF;
    IF md5(pg_get_functiondef(to_regprocedure('public.save_player_profile_settings_v2(jsonb)'))) IS DISTINCT FROM 'ca3ff8cffc9a658ed138325e30da246a' THEN
        RAISE EXCEPTION 'Signature inattendue : save_player_profile_settings_v2';
    END IF;
    IF md5(pg_get_functiondef(to_regprocedure('public.profile_extras_state()'))) IS DISTINCT FROM 'a8b43962f63629b9c3f9cbb6220ff696' THEN
        RAISE EXCEPTION 'Signature inattendue : profile_extras_state';
    END IF;
    IF md5(pg_get_functiondef(to_regprocedure('zenkai_private.check_profile_zen_capacity()'))) IS DISTINCT FROM '9a1f6f36061bf839f5f808ec96c454fa' THEN
        RAISE EXCEPTION 'Signature inattendue : check_profile_zen_capacity';
    END IF;
END;
$guard$;

CREATE TABLE zenkai_private.advent_2026_settings (
    singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
    enabled_at timestamptz CHECK (enabled_at >= '2026-11-30 23:00:00+00' AND enabled_at < '2026-12-25 23:00:00+00')
);
INSERT INTO zenkai_private.advent_2026_settings(singleton) VALUES (true);

CREATE TABLE zenkai_private.advent_2026_rewards (
    day integer PRIMARY KEY CHECK (day BETWEEN 1 AND 25),
    zen bigint NOT NULL CHECK (zen >= 0),
    bonus_boosters integer NOT NULL CHECK (bonus_boosters >= 0),
    reward_packs jsonb NOT NULL CHECK (jsonb_typeof(reward_packs) = 'object'),
    cosmetics jsonb NOT NULL CHECK (jsonb_typeof(cosmetics) = 'array')
);
INSERT INTO zenkai_private.advent_2026_rewards VALUES
    (1, 1000, 2, '{}'::jsonb, '[]'::jsonb),
    (2, 500, 1, '{"rare":1}'::jsonb, '[]'::jsonb),
    (3, 1000, 2, '{"epique":1}'::jsonb, '[]'::jsonb),
    (4, 750, 2, '{"legendaire":1}'::jsonb, '[]'::jsonb),
    (5, 2000, 3, '{"epique":1}'::jsonb, '[{"category":"frame","id":"noel_2026_flocon","label":"Flocon givré"}]'::jsonb),
    (6, 1000, 2, '{"rare":1}'::jsonb, '[]'::jsonb),
    (7, 750, 2, '{"epique":1}'::jsonb, '[]'::jsonb),
    (8, 1000, 3, '{"rare":1}'::jsonb, '[]'::jsonb),
    (9, 1500, 2, '{"legendaire":1}'::jsonb, '[]'::jsonb),
    (10, 2500, 5, '{"legendaire":1}'::jsonb, '[{"category":"title","id":"Gardien de l’Hiver","label":"Gardien de l’Hiver"}]'::jsonb),
    (11, 1000, 2, '{"epique":1}'::jsonb, '[]'::jsonb),
    (12, 1500, 3, '{"rare":1}'::jsonb, '[]'::jsonb),
    (13, 1000, 2, '{"legendaire":1}'::jsonb, '[]'::jsonb),
    (14, 1500, 3, '{"epique":1}'::jsonb, '[]'::jsonb),
    (15, 3000, 0, '{"divin_1":1,"sceau_mythique":1}'::jsonb, '[{"category":"banner","id":"noel_2026_nuit","label":"Nuit étoilée de Noël"}]'::jsonb),
    (16, 1500, 2, '{"epique":1}'::jsonb, '[]'::jsonb),
    (17, 2000, 3, '{"legendaire":1}'::jsonb, '[]'::jsonb),
    (18, 1500, 3, '{"sceau_mythique":1}'::jsonb, '[]'::jsonb),
    (19, 2000, 2, '{"divin_1":1}'::jsonb, '[]'::jsonb),
    (20, 4000, 0, '{"divin_2":1,"sceau_mythique":2}'::jsonb, '[{"category":"frame","id":"noel_2026_couronne","label":"Couronne polaire"}]'::jsonb),
    (21, 2000, 3, '{"legendaire":1}'::jsonb, '[]'::jsonb),
    (22, 3000, 3, '{"divin_2":1}'::jsonb, '[]'::jsonb),
    (23, 3000, 3, '{"sceau_mythique":1}'::jsonb, '[]'::jsonb),
    (24, 4000, 5, '{"sceau_transcendance":1}'::jsonb, '[]'::jsonb),
    (25, 5000, 0, '{"divin_ultime":1,"sceau_duo":1,"sceau_transcendance":1}'::jsonb, '[{"category":"title","id":"Souverain de Noël","label":"Souverain de Noël"},{"category":"banner","id":"noel_2026_final","label":"Noël Zenkai 2026"},{"category":"frame","id":"noel_2026_relique","label":"Relique de Noël"}]'::jsonb);

CREATE TABLE zenkai_private.advent_2026_claims (
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    day integer NOT NULL REFERENCES zenkai_private.advent_2026_rewards(day),
    claimed_at timestamptz NOT NULL,
    reward jsonb NOT NULL CHECK (jsonb_typeof(reward) = 'object'),
    PRIMARY KEY (user_id, day)
);
ALTER TABLE zenkai_private.advent_2026_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE zenkai_private.advent_2026_rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE zenkai_private.advent_2026_claims ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON zenkai_private.advent_2026_settings, zenkai_private.advent_2026_rewards,
    zenkai_private.advent_2026_claims FROM PUBLIC, anon, authenticated;

CREATE FUNCTION zenkai_private.advent_2026_available_through(_at timestamptz, _enabled_at timestamptz)
RETURNS integer LANGUAGE sql IMMUTABLE SET search_path = '' AS $fn$
    SELECT CASE WHEN _enabled_at IS NOT NULL AND _at >= _enabled_at
        AND (_at AT TIME ZONE 'Europe/Paris')::date BETWEEN DATE '2026-12-01' AND DATE '2026-12-25'
        THEN extract(day FROM _at AT TIME ZONE 'Europe/Paris')::integer ELSE 0 END;
$fn$;

CREATE FUNCTION zenkai_private.advent_2026_has_cosmetic(_user uuid, _category text, _id text)
RETURNS boolean LANGUAGE sql STABLE SET search_path = '' AS $fn$
    SELECT EXISTS (
        SELECT 1 FROM zenkai_private.advent_2026_claims c
        CROSS JOIN LATERAL jsonb_array_elements(c.reward->'cosmetics') x(value)
        WHERE c.user_id = _user AND x.value->>'category' = _category AND x.value->>'id' = _id
    );
$fn$;

-- Horloge de test uniquement dans une fonction privee, inaccessible aux joueurs.
CREATE FUNCTION zenkai_private.advent_2026_claim_for(_user uuid, _day integer, _test_now timestamptz DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SET search_path = '' AS $fn$
DECLARE
    p public.profiles%ROWTYPE;
    r zenkai_private.advent_2026_rewards%ROWTYPE;
    c zenkai_private.advent_2026_claims%ROWTYPE;
    v_now timestamptz;
    v_enabled timestamptz;
    v_packs jsonb;
    k text;
    qty bigint;
    old_qty bigint;
    v_reward jsonb;
BEGIN
    IF _user IS NULL THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE = '42501'; END IF;
    IF _day IS NULL OR _day NOT BETWEEN 1 AND 25 THEN RAISE EXCEPTION 'Case invalide' USING ERRCODE = '22023'; END IF;
    SELECT * INTO STRICT p FROM public.profiles WHERE id = _user FOR UPDATE;
    SELECT * INTO c FROM zenkai_private.advent_2026_claims WHERE user_id = _user AND day = _day;
    IF FOUND THEN
        RETURN jsonb_build_object('day',c.day,'claimed_at',c.claimed_at,'reward',c.reward,'already_claimed',true);
    END IF;
    SELECT enabled_at INTO STRICT v_enabled FROM zenkai_private.advent_2026_settings WHERE singleton FOR SHARE;
    v_now := coalesce(_test_now, clock_timestamp());
    IF _day > zenkai_private.advent_2026_available_through(v_now,v_enabled) THEN
        RAISE EXCEPTION 'Case indisponible' USING ERRCODE = '22023';
    END IF;
    SELECT * INTO STRICT r FROM zenkai_private.advent_2026_rewards WHERE day = _day;
    IF p.coins > 9007199254740991 - r.zen OR p.bonus_boosters::bigint + r.bonus_boosters > 2147483647 THEN
        RAISE EXCEPTION 'Capacite de recompense depassee';
    END IF;
    v_packs := p.reward_packs;
    IF jsonb_typeof(v_packs) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Inventaire invalide'; END IF;
    FOR k, qty IN SELECT key, value::bigint FROM jsonb_each_text(r.reward_packs) LOOP
        IF k NOT IN ('rare','epique','legendaire','divin_1','divin_2','divin_3','divin_ultime','sceau_mythique','sceau_transcendance','sceau_duo') OR qty <= 0 THEN
            RAISE EXCEPTION 'Recompense invalide';
        END IF;
        IF v_packs ? k AND (jsonb_typeof(v_packs->k) IS DISTINCT FROM 'number' OR v_packs->>k !~ '^[0-9]+$') THEN
            RAISE EXCEPTION 'Stock de recompense invalide';
        END IF;
        old_qty := coalesce((v_packs->>k)::bigint,0);
        IF old_qty < 0 OR old_qty > 9007199254740991 - qty THEN RAISE EXCEPTION 'Stock de recompense depasse'; END IF;
        v_packs := jsonb_set(v_packs,ARRAY[k],to_jsonb(old_qty+qty),true);
    END LOOP;
    v_reward := jsonb_build_object('zen',r.zen,'bonus_boosters',r.bonus_boosters,'reward_packs',r.reward_packs,'cosmetics',r.cosmetics);
    UPDATE public.profiles SET coins = p.coins + r.zen,
        bonus_boosters = p.bonus_boosters + r.bonus_boosters, reward_packs = v_packs WHERE id = _user;
    -- Le trigger de capacite Zen existant reste actif ; tout echec annule aussi le recu.
    INSERT INTO zenkai_private.advent_2026_claims(user_id,day,claimed_at,reward) VALUES (_user,_day,v_now,v_reward);
    RETURN jsonb_build_object('day',_day,'claimed_at',v_now,'reward',v_reward,'already_claimed',false);
END;
$fn$;

CREATE FUNCTION public.claim_advent_2026(_day integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
BEGIN
    RETURN zenkai_private.advent_2026_claim_for(auth.uid(),_day,NULL);
END;
$fn$;

CREATE FUNCTION public.advent_2026_state()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE
    u uuid := auth.uid();
    v_now timestamptz := statement_timestamp();
    v_enabled timestamptz;
    v_day integer;
    v_claims jsonb;
    v_cosmetics jsonb;
BEGIN
    IF u IS NULL OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id=u) THEN RAISE EXCEPTION 'Profil indisponible' USING ERRCODE='42501'; END IF;
    SELECT enabled_at INTO STRICT v_enabled FROM zenkai_private.advent_2026_settings WHERE singleton;
    v_day := zenkai_private.advent_2026_available_through(v_now,v_enabled);
    SELECT coalesce(jsonb_agg(jsonb_build_object('day',day,'claimed_at',claimed_at,'reward',reward) ORDER BY day),'[]'::jsonb)
      INTO v_claims FROM zenkai_private.advent_2026_claims WHERE user_id=u;
    SELECT coalesce(jsonb_agg(x.value ORDER BY c.day,x.value->>'id'),'[]'::jsonb) INTO v_cosmetics
      FROM zenkai_private.advent_2026_claims c CROSS JOIN LATERAL jsonb_array_elements(c.reward->'cosmetics') x(value) WHERE c.user_id=u;
    RETURN jsonb_build_object('server_time',v_now,'enabled_at',v_enabled,'active',v_day>0,'available_through',v_day,
      'closes_at',TIMESTAMPTZ '2026-12-25 23:00:00+00',
      'next_unlock_at',CASE WHEN v_day BETWEEN 1 AND 24 THEN (((v_now AT TIME ZONE 'Europe/Paris')::date+1)::timestamp AT TIME ZONE 'Europe/Paris') ELSE NULL END,
      'claims',v_claims,'cosmetics',v_cosmetics);
END;
$fn$;
REVOKE ALL ON FUNCTION zenkai_private.advent_2026_available_through(timestamptz,timestamptz),
    zenkai_private.advent_2026_has_cosmetic(uuid,text,text),
    zenkai_private.advent_2026_claim_for(uuid,integer,timestamptz),
    public.claim_advent_2026(integer), public.advent_2026_state() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_advent_2026(integer), public.advent_2026_state() TO authenticated;

-- Extensions strictement additives des validations de profil, corps historiques controles ci-dessus.
ALTER TABLE zenkai_private.profile_extras_v1 DROP CONSTRAINT profile_extras_v1_banner_check;
ALTER TABLE zenkai_private.profile_extras_v1 ADD CONSTRAINT profile_extras_v1_banner_check
    CHECK (banner IN ('solar','imperial','cosmic','noel_2026_nuit','noel_2026_final'));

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
        ) AND NOT zenkai_private.advent_2026_has_cosmetic(u,v_category,v_cosmetic) THEN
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

CREATE OR REPLACE FUNCTION public.save_player_profile_settings_v2(_settings jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u uuid:=auth.uid(); v_level integer; v_title text; v_banner text; base jsonb;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE='42501'; END IF;
 SELECT level INTO STRICT v_level FROM public.profiles WHERE id=u FOR UPDATE;
 IF jsonb_typeof(_settings) IS DISTINCT FROM 'object' OR jsonb_typeof(_settings->'equippedTitle') IS DISTINCT FROM 'string' OR jsonb_typeof(_settings->'banner') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Parametres invalides' USING ERRCODE='22023'; END IF;
 v_title:=_settings->>'equippedTitle';v_banner:=_settings->>'banner';
 IF v_banner NOT IN ('solar','imperial','cosmic') AND NOT zenkai_private.advent_2026_has_cosmetic(u,'banner',v_banner) THEN RAISE EXCEPTION 'Banniere verrouillee' USING ERRCODE='22023'; END IF;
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
 AND NOT zenkai_private.advent_2026_has_cosmetic(u,'title',v_title)
 THEN RAISE EXCEPTION 'Titre verrouille' USING ERRCODE='22023'; END IF;
 base:=public.save_player_profile_settings(_settings-ARRAY['equippedTitle','banner']);
 INSERT INTO zenkai_private.profile_extras_v1(user_id,equipped_title,banner) VALUES(u,v_title,v_banner) ON CONFLICT(user_id) DO UPDATE SET equipped_title=EXCLUDED.equipped_title,banner=EXCLUDED.banner;
 RETURN base||jsonb_build_object('equippedTitle',v_title,'banner',v_banner);
END;
$function$;

-- Tests transactionnels ; aucun compte de test ni attribution ne subsiste.
SAVEPOINT advent_tests;
DO $test$
DECLARE
    u uuid := gen_random_uuid();
    other_u uuid := gen_random_uuid();
    p0 public.profiles%ROWTYPE;
    p1 public.profiles%ROWTYPE;
    r jsonb;
    cfg jsonb := '{"bio":"","avatarCardId":null,"avatarFrame":"steel","showcaseCardIds":[null,null,null,null,null,null,null,null],"equippedCosmetics":{},"customBanner":null,"equippedTitle":"Novice Zenkai","banner":"solar"}'::jsonb;
    v_test timestamptz := '2026-12-25 22:59:59+00';
    k text;
    total bigint;
    d integer;
BEGIN
    IF (SELECT count(*) FROM zenkai_private.advent_2026_rewards) <> 25 OR
       (SELECT sum(zen) FROM zenkai_private.advent_2026_rewards) <> 48000 OR
       (SELECT sum(bonus_boosters) FROM zenkai_private.advent_2026_rewards) <> 58 OR
       (SELECT sum(jsonb_array_length(cosmetics)) FROM zenkai_private.advent_2026_rewards) <> 7 THEN RAISE EXCEPTION 'Catalogue incorrect'; END IF;
    INSERT INTO auth.users(id,email) VALUES (u,'advent-'||u||'@example.invalid'),(other_u,'advent-'||other_u||'@example.invalid');
    SELECT * INTO STRICT p0 FROM public.profiles WHERE id=u;
    PERFORM set_config('request.jwt.claim.sub',u::text,true);
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
    IF (public.advent_2026_state()->>'active')::boolean IS DISTINCT FROM false THEN RAISE EXCEPTION 'Calendrier actif trop tot'; END IF;
    BEGIN
        PERFORM public.claim_advent_2026(1);
        RAISE EXCEPTION 'Cadeau accessible avant activation';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    BEGIN
        PERFORM public.save_player_profile_settings_v2(jsonb_set(cfg,'{equippedCosmetics}', '{"frame":"noel_2026_flocon"}'));
        RAISE EXCEPTION 'Cadre accessible sans droit';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    BEGIN
        PERFORM public.save_player_profile_settings_v2(jsonb_set(cfg,'{banner}','"noel_2026_final"'));
        RAISE EXCEPTION 'Banniere accessible sans droit';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    BEGIN
        PERFORM public.save_player_profile_settings_v2(jsonb_set(cfg,'{equippedTitle}','"Souverain de Noël"'));
        RAISE EXCEPTION 'Titre accessible sans droit';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    UPDATE zenkai_private.advent_2026_settings SET enabled_at='2026-12-07 20:00:00+00' WHERE singleton;
    IF zenkai_private.advent_2026_available_through('2026-12-07 19:59:59+00','2026-12-07 20:00:00+00') <> 0
       OR zenkai_private.advent_2026_available_through('2026-12-07 22:59:59+00','2026-12-07 20:00:00+00') <> 7
       OR zenkai_private.advent_2026_available_through('2026-12-07 23:00:00+00','2026-12-07 20:00:00+00') <> 8
       OR zenkai_private.advent_2026_available_through('2026-12-25 22:59:59+00','2026-12-07 20:00:00+00') <> 25
       OR zenkai_private.advent_2026_available_through('2026-12-25 23:00:00+00','2026-12-07 20:00:00+00') <> 0 THEN RAISE EXCEPTION 'Frontiere horaire incorrecte'; END IF;
    BEGIN
        PERFORM zenkai_private.advent_2026_claim_for(u,8,'2026-12-07 22:59:59+00');
        RAISE EXCEPTION 'Case future accessible';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    BEGIN
        PERFORM zenkai_private.advent_2026_claim_for(u,25,'2026-12-25 23:00:00+00');
        RAISE EXCEPTION 'Case accessible apres fermeture';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    FOR d IN 1..25 LOOP
        r := zenkai_private.advent_2026_claim_for(u,d,v_test);
        IF (r->>'already_claimed')::boolean IS DISTINCT FROM false THEN RAISE EXCEPTION 'Premier cadeau incorrect'; END IF;
        r := zenkai_private.advent_2026_claim_for(u,d,v_test);
        IF (r->>'already_claimed')::boolean IS DISTINCT FROM true THEN RAISE EXCEPTION 'Rejeu incorrect'; END IF;
    END LOOP;
    SELECT * INTO STRICT p1 FROM public.profiles WHERE id=u;
    IF p1.coins <> p0.coins+48000 OR p1.bonus_boosters <> p0.bonus_boosters+58 OR
       p1.boosters_stored <> p0.boosters_stored OR p1.stock_updated_at IS DISTINCT FROM p0.stock_updated_at OR
       p1.xp <> p0.xp OR p1.level <> p0.level OR p1.cosmetics IS DISTINCT FROM p0.cosmetics THEN RAISE EXCEPTION 'Solde ou effets secondaires incorrects'; END IF;
    FOR k,total IN SELECT x.key,sum(x.value::bigint) FROM zenkai_private.advent_2026_rewards a CROSS JOIN LATERAL jsonb_each_text(a.reward_packs) x GROUP BY x.key LOOP
        IF coalesce((p1.reward_packs->>k)::bigint,0) <> coalesce((p0.reward_packs->>k)::bigint,0)+total THEN RAISE EXCEPTION 'Stock incorrect : %',k; END IF;
    END LOOP;
    IF (SELECT count(*) FROM zenkai_private.advent_2026_claims WHERE user_id=u) <> 25 OR
       EXISTS(SELECT 1 FROM zenkai_private.advent_2026_claims WHERE user_id=other_u) OR
       jsonb_array_length(public.advent_2026_state()->'cosmetics') <> 7 THEN RAISE EXCEPTION 'Registre incorrect'; END IF;
    cfg := cfg || '{"equippedTitle":"Souverain de Noël","banner":"noel_2026_final","equippedCosmetics":{"frame":"noel_2026_relique"}}'::jsonb;
    IF public.save_player_profile_settings_v2(cfg) IS DISTINCT FROM cfg THEN RAISE EXCEPTION 'Equipement incorrect'; END IF;
    PERFORM set_config('request.jwt.claim.sub',other_u::text,true);
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',other_u,'role','authenticated')::text,true);
    IF jsonb_array_length(public.advent_2026_state()->'claims') <> 0 THEN RAISE EXCEPTION 'Fuite de recus'; END IF;
    BEGIN
        PERFORM public.save_player_profile_settings_v2(cfg);
        RAISE EXCEPTION 'Cosmetiques partages entre comptes';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    RAISE NOTICE 'OK - 25 cases, rejeux, minuit Paris, fermeture, stocks, equipements et isolation';
END;
$test$;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK TO SAVEPOINT advent_tests;

DO $verify$
BEGIN
    IF EXISTS (SELECT 1 FROM zenkai_private.advent_2026_claims) OR
       EXISTS (SELECT 1 FROM zenkai_private.advent_2026_settings WHERE enabled_at IS NOT NULL) OR
       has_function_privilege('authenticated','zenkai_private.advent_2026_claim_for(uuid,integer,timestamptz)','EXECUTE') OR
       has_function_privilege('anon','public.claim_advent_2026(integer)','EXECUTE') OR
       has_function_privilege('anon','public.advent_2026_state()','EXECUTE') OR
       has_table_privilege('authenticated','zenkai_private.advent_2026_claims','INSERT,UPDATE,DELETE,SELECT') OR
       has_table_privilege('authenticated','zenkai_private.advent_2026_rewards','INSERT,UPDATE,DELETE,SELECT') OR
       has_table_privilege('authenticated','zenkai_private.advent_2026_settings','INSERT,UPDATE,DELETE,SELECT') THEN RAISE EXCEPTION 'Etat final ou permissions incorrectes'; END IF;
END;
$verify$;
NOTIFY pgrst, 'reload schema';
COMMIT;
SELECT 'SOCLE INSTALLE - CALENDRIER FERME' AS resultat,
    (SELECT count(*) FROM zenkai_private.advent_2026_rewards) AS cases,
    (SELECT sum(zen) FROM zenkai_private.advent_2026_rewards) AS zen,
    (SELECT sum(bonus_boosters) FROM zenkai_private.advent_2026_rewards) AS boosters_bonus,
    (SELECT sum(jsonb_array_length(cosmetics)) FROM zenkai_private.advent_2026_rewards) AS cosmetiques,
    (SELECT count(*) FROM zenkai_private.advent_2026_claims) AS attributions,
    (SELECT enabled_at FROM zenkai_private.advent_2026_settings WHERE singleton) AS activation;
