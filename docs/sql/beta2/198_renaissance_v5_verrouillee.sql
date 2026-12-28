-- 198: installation verrouillee des fondations Renaissance V5.
-- Aucun sacrifice, aucune fixture, aucune activation. Executer integralement.
BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '60s';
DO $install$
DECLARE r record;
BEGIN
    IF to_regprocedure('zenkai_private.renaissance_plan_v5()') IS NOT NULL THEN
        RAISE EXCEPTION 'Plan V5 deja present';
    END IF;
    FOR r IN SELECT * FROM (VALUES
        ('zenkai_private.allocate_reward_zen(uuid,bigint,bigint)', 'f2e5e6cbf33fc209de93ffdd85518d52'),
        ('zenkai_private.zen_commitments(uuid)', 'd3ff520ad7397c3574c2783a2023f662'),
        ('public.renaissance_quote_v4()', 'acb1e2202027b71de06d1a9ccd3313d4'),
        ('public.renaissance_state_v3()', 'a5516b285314c73359984a951a31e7ce'),
        ('zenkai_private.renaissance_classification_v4(text,text,boolean,integer,boolean,boolean,boolean)', 'a387352b2e20e0685644fb52b92564ae'),
        ('zenkai_private.card_recycle_value(public.card_rarity,text,integer)', '86f7613e29fb870437f2a0e054a6ad2f')
    ) AS v(signature, expected) LOOP
        IF md5(pg_get_functiondef(r.signature::regprocedure)) IS DISTINCT FROM r.expected THEN
            RAISE EXCEPTION 'Dependance modifiee : %', r.signature;
        END IF;
    END LOOP;
    IF to_regprocedure('public.renaissance_quote_v5()') IS NOT NULL OR to_regclass('zenkai_private.renaissance_execution_config') IS NOT NULL OR to_regprocedure('zenkai_private.renaissance_reward_v5(integer)') IS NOT NULL THEN RAISE EXCEPTION 'Objets V5 deja presents'; END IF;
    IF to_regclass('zenkai_private.renaissance_execution_receipts') IS NOT NULL OR to_regprocedure('public.renaissance_execute_v5(uuid,integer,text)') IS NOT NULL THEN RAISE EXCEPTION 'Objets execution deja presents'; END IF;
IF md5(pg_get_functiondef('public.get_friend_profile(uuid)'::regprocedure)) IS DISTINCT FROM 'ca1114173e27d417437c42b035246ab2' THEN RAISE EXCEPTION 'Dependance modifiee: public.get_friend_profile(uuid)'; END IF;
IF md5(pg_get_functiondef('public.save_player_profile_settings(jsonb)'::regprocedure)) IS DISTINCT FROM 'c596ef0058db98e501275ea040243663' THEN RAISE EXCEPTION 'Dependance modifiee: public.save_player_profile_settings(jsonb)'; END IF;
IF md5(pg_get_functiondef('public.save_player_profile_settings_v2(jsonb)'::regprocedure)) IS DISTINCT FROM 'e0b5b754f5229dd05fd102a6cff91879' THEN RAISE EXCEPTION 'Dependance modifiee: public.save_player_profile_settings_v2(jsonb)'; END IF;
IF md5(pg_get_functiondef('zenkai_private.award_xp(uuid,bigint)'::regprocedure)) IS DISTINCT FROM '837680c116b0cb2fcfc538bb1a088e7d' THEN RAISE EXCEPTION 'Dependance modifiee: zenkai_private.award_xp(uuid,bigint)'; END IF;
IF to_regprocedure('zenkai_private.renaissance_effective_level(uuid,integer)') IS NOT NULL THEN RAISE EXCEPTION 'Objet deja present'; END IF;


    IF EXISTS (SELECT 1 FROM zenkai_private.renaissance_progression) THEN RAISE EXCEPTION 'Progression non vide'; END IF;
CREATE FUNCTION zenkai_private.renaissance_effective_level(_user_id uuid,_level integer)
RETURNS integer LANGUAGE sql STABLE SECURITY INVOKER SET search_path TO '' AS $f$
 SELECT CASE WHEN EXISTS (SELECT 1 FROM zenkai_private.renaissance_progression WHERE user_id=_user_id AND rang BETWEEN 1 AND 5) THEN 350 ELSE _level END;
$f$;
REVOKE ALL ON FUNCTION zenkai_private.renaissance_effective_level(uuid,integer) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.get_friend_profile(_friend_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    u uuid := auth.uid();
    f record;
    v_level integer;
    v_title text;
    v_banner text;
    v_settings jsonb;
    v_showcase jsonb;
    v_collection_count bigint;
BEGIN
    IF u IS NULL
       OR _friend_id IS NULL
       OR _friend_id = u
    THEN
        RAISE EXCEPTION 'Profil indisponible'
            USING ERRCODE = '42501';
    END IF;

    SELECT *
    INTO f
    FROM public.list_friendships_with_avatars() a
    WHERE a.status = 'accepted'
      AND (
          (a.requester_id = u
           AND a.addressee_id = _friend_id)
          OR
          (a.addressee_id = u
           AND a.requester_id = _friend_id)
      )
    LIMIT 1;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Profil indisponible'
            USING ERRCODE = '42501';
    END IF;

    SELECT
        p.level,
        ps.settings,
        COALESCE(e.equipped_title, 'Novice Zenkai'),
        COALESCE(e.banner, 'solar')
    INTO v_level, v_settings, v_title, v_banner
    FROM public.profiles p
    LEFT JOIN public.player_profile_settings ps
        ON ps.user_id = p.id
    LEFT JOIN zenkai_private.profile_extras_v1 e
        ON e.user_id = p.id
    WHERE p.id = _friend_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Profil indisponible'
            USING ERRCODE = '42501';
    END IF;

    v_settings := COALESCE(v_settings, '{}'::jsonb);

    -- Uniquement les cartes choisies pour la vitrine,
    -- toujours actives et toujours possedees.

    SELECT COALESCE(
        jsonb_agg(
            CASE
                WHEN c.id IS NULL THEN 'null'::jsonb
                ELSE jsonb_build_object(
                    'card_id', c.id,
                    'transcended', EXISTS (
                        SELECT 1
                        FROM public.user_cards uc
                        WHERE uc.user_id = _friend_id
                          AND uc.card_id = c.id
                          AND uc.transcended IS TRUE
                    )
                )
            END
            ORDER BY slot.position
        ),
        '[]'::jsonb
    )
    INTO v_showcase
    FROM jsonb_array_elements_text(
        CASE
            WHEN jsonb_typeof(
                v_settings->'showcaseCardIds'
            ) = 'array'
            THEN v_settings->'showcaseCardIds'
            ELSE '[null,null,null,null,null,null,null,null]'::jsonb
        END
    ) WITH ORDINALITY AS slot(card_id, position)
    LEFT JOIN public.cards c
        ON c.id = slot.card_id
        AND c.active IS TRUE
        AND EXISTS (
            SELECT 1
            FROM public.user_cards uc
            WHERE uc.user_id = _friend_id
              AND uc.card_id = c.id
        )
    WHERE slot.position <= 12;

    -- Statistique publique, sans transmettre la collection.

    SELECT count(DISTINCT uc.card_id)
    INTO v_collection_count
    FROM public.user_cards uc
    JOIN public.cards c ON c.id = uc.card_id
    WHERE uc.user_id = _friend_id
      AND c.active IS TRUE;

    -- Liste explicite des informations partagees.

    RETURN jsonb_build_object(
        'user_id', _friend_id,
        'username', CASE
            WHEN f.requester_id = u
            THEN f.addressee_username
            ELSE f.requester_username
        END,
        'level', v_level,
        'effective_level', zenkai_private.renaissance_effective_level(_friend_id,v_level),
        'bio', COALESCE(v_settings->>'bio', ''),
        'avatar_url', f.other_avatar_url,
        'avatar_card_id', f.other_avatar_card_id,
        'avatar_transcended', f.other_avatar_transcended,
        'avatar_frame', COALESCE(
            v_settings->>'avatarFrame', 'steel'
        ),
        'equipped_title', v_title,
        'banner', v_banner,
        'equipped_cosmetics', jsonb_strip_nulls(
            jsonb_build_object(
                'frame', v_settings->'equippedCosmetics'->>'frame',
                'aura', v_settings->'equippedCosmetics'->>'aura',
                'crown', v_settings->'equippedCosmetics'->>'crown',
                'banner', v_settings->'equippedCosmetics'->>'banner'
            )
        ),
        'custom_banner', CASE
            WHEN jsonb_typeof(
                v_settings->'customBanner'
            ) = 'object'
            THEN jsonb_build_object(
                'primary', v_settings->'customBanner'->'primary',
                'secondary', v_settings->'customBanner'->'secondary',
                'angle', v_settings->'customBanner'->'angle',
                'pattern', v_settings->'customBanner'->'pattern'
            )
            ELSE NULL
        END,
        'showcase', v_showcase,
        'collection_count', v_collection_count
    );
END;
$function$
;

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

    v_level := zenkai_private.renaissance_effective_level(u,v_level);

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
$function$
;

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
 v_level := zenkai_private.renaissance_effective_level(u,v_level);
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
$function$
;

CREATE OR REPLACE FUNCTION zenkai_private.award_xp(_user_id uuid, _amount bigint)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
    p public.profiles%ROWTYPE;
    reward zenkai_private.level_rewards%ROWTYPE;
    item record;
    spent bigint;
    unlocked jsonb;
BEGIN
    IF _amount IS NULL OR _amount < 0 THEN
        RAISE EXCEPTION 'Gain XP invalide';
    END IF;

    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE id = _user_id
    FOR UPDATE;

    IF _amount > 9007199254740991 - p.xp THEN
        RAISE EXCEPTION 'Limite XP depassee';
    END IF;

    SELECT COALESCE(sum(
        zenkai_private.xp_required_for_level(n)
    ), 0)
    INTO spent
    FROM generate_series(1, p.level - 1) AS levels(n);

    IF p.xp < spent OR (
        p.level < 350 AND
        p.xp >= spent +
            zenkai_private.xp_required_for_level(p.level)
    ) THEN
        RAISE EXCEPTION 'Progression incoherente';
    END IF;

    p.xp := p.xp + _amount;

    WHILE p.level < 350 LOOP
        EXIT WHEN p.xp < spent +
            zenkai_private.xp_required_for_level(p.level);

        spent := spent +
            zenkai_private.xp_required_for_level(p.level);

        p.level := p.level + 1;

        SELECT * INTO STRICT reward
        FROM zenkai_private.level_rewards
        WHERE level = p.level;

        p.coins := p.coins
            + zenkai_private.allocate_reward_zen(
                _user_id,reward.zen,p.coins
            );

        FOR item IN
            SELECT key, value
            FROM jsonb_each_text(reward.boosters)
        LOOP
            p.reward_packs := jsonb_set(
                p.reward_packs,
                ARRAY[item.key],
                to_jsonb(
                    COALESCE(
                        (p.reward_packs ->> item.key)::bigint, 0
                    ) + item.value::bigint
                ),
                true
            );
        END LOOP;

        SELECT COALESCE(
            jsonb_agg(DISTINCT value ORDER BY value),
            '[]'::jsonb
        )
        INTO unlocked
        FROM jsonb_array_elements(
            COALESCE(p.cosmetics -> 'unlocked', '[]'::jsonb)
            || to_jsonb(reward.cosmetics)
        );

        p.cosmetics := jsonb_set(
            p.cosmetics, '{unlocked}', unlocked, true
        );

        IF zenkai_private.renaissance_effective_level(_user_id,1) = 1 THEN
        p.cosmetics := jsonb_set(
            p.cosmetics,
            '{showcaseSlots}',
            to_jsonb(
                COALESCE(
                    (p.cosmetics ->> 'showcaseSlots')::integer,
                    0
                ) + reward.showcase_slots
            ),
            true
        );
        END IF;
    END LOOP;

    UPDATE public.profiles
    SET xp = p.xp,
        level = p.level,
        coins = p.coins,
        reward_packs = p.reward_packs,
        cosmetics = p.cosmetics
    WHERE id = _user_id;
END;
$function$
;


        EXECUTE $definition$
CREATE FUNCTION zenkai_private.renaissance_plan_v5()
RETURNS TABLE(copy_id uuid, card_id text, rarity text, category text, unit_value numeric, locked boolean)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path TO ''
AS $f$
DECLARE u uuid := auth.uid();
BEGIN
    IF u IS NULL THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE='42501'; END IF;
    RETURN QUERY
    WITH owned AS MATERIALIZED (
        SELECT uc.id, uc.card_id, c.rarity, c.name, c.popularity,
            zenkai_private.renaissance_classification_v4(c.id,c.rarity::text,c.active,cardinality(c.draw_packs),c.is_transcendance,c.is_custom_transcendance,uc.transcended) AS category
        FROM public.user_cards uc LEFT JOIN public.cards c ON c.id=uc.card_id
        WHERE uc.user_id=u
    )
    SELECT o.id,o.card_id,coalesce(o.rarity::text,'unknown'),o.category,
        CASE WHEN o.category='classic' THEN zenkai_private.card_recycle_value(o.rarity,o.name,o.popularity)::numeric
             WHEN o.category IN ('duo','exclusive','awakened') THEN
                CASE WHEN m.reference_price>0 AND m.floor_price>0 AND m.floor_price<=m.reference_price THEN round(m.floor_price::numeric*0.4) END
             ELSE 0::numeric END,
        EXISTS (SELECT 1 FROM public.market_listings l WHERE l.copy_id=o.id AND l.status='active')
    FROM owned o LEFT JOIN public.market_card_references m ON m.card_id=o.card_id
        AND m.form=CASE o.category WHEN 'duo' THEN 'base' WHEN 'exclusive' THEN 'exclusive' WHEN 'awakened' THEN 'awakened' END
    ORDER BY o.id;
END;
$f$;
        $definition$;
        REVOKE ALL ON FUNCTION zenkai_private.renaissance_plan_v5() FROM PUBLIC,anon,authenticated,service_role;
        IF EXISTS (SELECT 1 FROM unnest(ARRAY['anon','authenticated','service_role']) AS a(role_name) WHERE has_function_privilege(a.role_name,'zenkai_private.renaissance_plan_v5()','EXECUTE')) THEN
            RAISE EXCEPTION 'Acces prive incorrect';
        END IF;
        CREATE TABLE zenkai_private.renaissance_execution_config (
            singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
            enabled boolean NOT NULL DEFAULT false
        );
        INSERT INTO zenkai_private.renaissance_execution_config VALUES (true,false);
        ALTER TABLE zenkai_private.renaissance_execution_config ENABLE ROW LEVEL SECURITY;
        REVOKE ALL ON zenkai_private.renaissance_execution_config FROM PUBLIC,anon,authenticated,service_role;
        EXECUTE $reward$
CREATE FUNCTION zenkai_private.renaissance_reward_v5(_rang integer)
RETURNS TABLE(zen bigint, bonus_boosters integer)
LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path TO '' AS $f$
 SELECT v.zen,v.bonus FROM (VALUES (1,50000::bigint,10),(2,100000::bigint,20),(3,150000::bigint,30),(4,250000::bigint,40),(5,500000::bigint,50)) v(rang,zen,bonus) WHERE v.rang=_rang;
$f$;
        $reward$;
        REVOKE ALL ON FUNCTION zenkai_private.renaissance_reward_v5(integer) FROM PUBLIC,anon,authenticated,service_role;
        EXECUTE $quote$
CREATE FUNCTION public.renaissance_quote_v5()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $f$
DECLARE
 u uuid := auth.uid();
 q jsonb; e jsonb; plan jsonb; summary jsonb; payload jsonb;
 rank_next integer; prestige bigint := 0; bonus integer := 0;
 balance bigint; stock integer; commitments numeric; total numeric; credited numeric;
 enabled boolean; eligible boolean;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE='42501'; END IF;
 SELECT coins,bonus_boosters INTO STRICT balance,stock FROM public.profiles WHERE id=u;
 SELECT c.enabled INTO STRICT enabled FROM zenkai_private.renaissance_execution_config c WHERE singleton;
 IF enabled IS NULL THEN RAISE EXCEPTION 'Configuration invalide'; END IF;
 q := public.renaissance_quote_v4();
 e := public.renaissance_state_v3();
 rank_next := (e->>'rang_suivant')::integer;
 IF rank_next IS DISTINCT FROM (q->>'rang_suivant')::integer THEN RAISE EXCEPTION 'Rang incoherent'; END IF;
 IF rank_next IS NOT NULL THEN SELECT r.zen,r.bonus_boosters INTO STRICT prestige,bonus FROM zenkai_private.renaissance_reward_v5(rank_next) r; END IF;
 WITH p AS MATERIALIZED (SELECT * FROM zenkai_private.renaissance_plan_v5()),
 g AS (SELECT category,rarity,count(*) AS copies,count(*) FILTER (WHERE locked) AS locked_copies,
 count(*) FILTER (WHERE category IN ('classic','duo','exclusive','awakened') AND (unit_value IS NULL OR unit_value<=0)) AS invalid_prices,
 sum(CASE WHEN category IN ('classic','duo','exclusive','awakened') THEN unit_value ELSE 0 END) AS zen FROM p GROUP BY category,rarity)
 SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY copy_id),'[]'::jsonb),
 jsonb_build_object('copies_total',count(*),'copies_sacrifiables',count(*) FILTER (WHERE category IN ('classic','duo','exclusive','awakened')),
 'copies_protegees',count(*) FILTER (WHERE category NOT IN ('classic','duo','exclusive','awakened')),
 'copies_verrouillees',count(*) FILTER (WHERE locked),'copies_invalides',count(*) FILTER (WHERE category IN ('invalid','unknown') OR (category IN ('classic','duo','exclusive','awakened') AND (unit_value IS NULL OR unit_value<=0))),
 'zen_total',coalesce(sum(unit_value),0),'groupes',coalesce((SELECT jsonb_agg(to_jsonb(g) ORDER BY g.category,g.rarity) FROM g),'[]'::jsonb))
 INTO plan,summary FROM p HAVING count(*)=count(DISTINCT copy_id);
 IF summary IS NULL OR summary->>'copies_invalides' IS DISTINCT FROM '0' OR summary IS DISTINCT FROM (SELECT jsonb_object_agg(k,q->k) FROM jsonb_object_keys(summary) a(k)) THEN RAISE EXCEPTION 'Divergence plan V5 / devis V4'; END IF;
 commitments := zenkai_private.zen_commitments(u);
 total := (q->>'zen_total')::numeric + prestige;
 IF total<0 OR total>9007199254740991 OR commitments IS NULL OR commitments<0 OR balance<0 OR balance::numeric+commitments>9007199254740991 THEN RAISE EXCEPTION 'Capacite Zen incoherente'; END IF;
 credited := least(total,greatest(0::numeric,9007199254740991::numeric-balance-commitments));
 eligible := rank_next IS NOT NULL AND coalesce((q->>'conditions_remplies')::boolean,false) AND stock::bigint+bonus<=2147483647;
 payload := jsonb_build_object('user_id',u,'etat',e,'devis',q,'copies',plan,'balance',balance,'commitments',commitments,'stock',stock,'zen_prestige',prestige,'bonus_boosters',bonus,'zen_creditable_v5',credited,'zen_differe_v5',total-credited);
 RETURN q || jsonb_build_object('rang_actuel',e->'rang_actuel','zen_prestige',prestige,'bonus_boosters',bonus,'zen_total_v5',total,'zen_creditable_v5',credited,'zen_differe_v5',total-credited,'conditions_remplies',eligible,'execution_enabled',enabled,'quote_token',CASE WHEN eligible THEN encode(pg_catalog.sha256(convert_to(payload::text,'UTF8')),'hex') END);
END;
$f$;
        $quote$;
        REVOKE ALL ON FUNCTION public.renaissance_quote_v5() FROM PUBLIC,anon,authenticated,service_role;
        GRANT EXECUTE ON FUNCTION public.renaissance_quote_v5() TO authenticated;
        IF NOT has_function_privilege('authenticated','public.renaissance_quote_v5()','EXECUTE') OR has_function_privilege('anon','public.renaissance_quote_v5()','EXECUTE') OR has_function_privilege('service_role','public.renaissance_quote_v5()','EXECUTE') THEN RAISE EXCEPTION 'Permissions RPC invalides'; END IF;
        CREATE TABLE zenkai_private.renaissance_execution_receipts (
            user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
            request_id uuid NOT NULL,
            rang integer NOT NULL CHECK (rang BETWEEN 1 AND 5),
            quote_token text NOT NULL CHECK (quote_token ~ '^[0-9a-f]{64}$'),
            result jsonb NOT NULL CHECK (jsonb_typeof(result)='object'),
            created_at timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY(user_id,request_id), UNIQUE(user_id,rang)
        );
        ALTER TABLE zenkai_private.renaissance_execution_receipts ENABLE ROW LEVEL SECURITY;
        REVOKE ALL ON zenkai_private.renaissance_execution_receipts FROM PUBLIC,anon,authenticated,service_role;
        EXECUTE $entry$
CREATE FUNCTION public.renaissance_execute_v5(_request_id uuid,_rang integer,_quote_token text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO '' AS $f$
DECLARE
 u uuid := auth.uid(); enabled boolean; p public.profiles%ROWTYPE;
 q jsonb; receipt zenkai_private.renaissance_execution_receipts%ROWTYPE;
 ids uuid[]; deleted_count bigint; credited bigint; result jsonb;
 current_rank integer; historical bigint; settings jsonb; slots jsonb;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Authentification requise' USING ERRCODE='42501'; END IF;
 IF _request_id IS NULL OR _rang IS NULL OR _rang NOT BETWEEN 1 AND 5 OR _quote_token IS NULL OR _quote_token !~ '^[0-9a-f]{64}$' THEN
   RAISE EXCEPTION 'Confirmation Renaissance invalide' USING ERRCODE='22023'; END IF;
 SELECT c.enabled INTO STRICT enabled FROM zenkai_private.renaissance_execution_config c WHERE c.singleton FOR SHARE;
 IF enabled IS DISTINCT FROM true THEN RAISE EXCEPTION 'Execution Renaissance desactivee' USING ERRCODE='55000'; END IF;
 -- Simulation uniquement : aucun compte existant ne peut atteindre les mutations.
 IF u <> '00000000-0000-4000-8000-000000000001'::uuid THEN RAISE EXCEPTION 'Identite de simulation obligatoire' USING ERRCODE='42501'; END IF;
 IF current_setting('transaction_isolation') <> 'read committed' THEN RAISE EXCEPTION 'Isolation inattendue'; END IF;
 SELECT * INTO p FROM public.profiles WHERE id=u FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Profil synthetique absent' USING ERRCODE='55000'; END IF;
 SELECT * INTO receipt FROM zenkai_private.renaissance_execution_receipts WHERE user_id=u AND request_id=_request_id;
 IF FOUND THEN
   IF receipt.rang IS DISTINCT FROM _rang OR receipt.quote_token IS DISTINCT FROM _quote_token THEN RAISE EXCEPTION 'Requete deja utilisee'; END IF;
   RETURN receipt.result;
 END IF;
 -- Verrous conservateurs de simulation : stabilisent les references, y compris les insertions.
 LOCK TABLE public.cards, public.market_card_references IN SHARE MODE;
 PERFORM uc.id FROM public.user_cards uc WHERE uc.user_id=u ORDER BY uc.id FOR UPDATE;
 q := public.renaissance_quote_v5();
 IF q->>'execution_enabled' IS DISTINCT FROM 'true' OR q->>'conditions_remplies' IS DISTINCT FROM 'true'
    OR (q->>'rang_suivant')::integer IS DISTINCT FROM _rang OR q->>'quote_token' IS DISTINCT FROM _quote_token THEN
    RAISE EXCEPTION 'Devis Renaissance obsolete ou non eligible'; END IF;
 SELECT coalesce(array_agg(copy_id ORDER BY copy_id),'{}'::uuid[]) INTO ids
 FROM zenkai_private.renaissance_plan_v5() WHERE category IN ('classic','duo','exclusive','awakened') AND NOT locked AND unit_value>0;
 IF cardinality(ids) IS DISTINCT FROM (q->>'copies_sacrifiables')::integer OR cardinality(ids)=0 THEN RAISE EXCEPTION 'Plan de suppression incoherent'; END IF;
 -- Identite synthetique imposee plus haut. Aucun compte reel autorise.
 DELETE FROM public.user_cards WHERE user_id=u AND id=ANY(ids);
 GET DIAGNOSTICS deleted_count=ROW_COUNT;
 IF deleted_count<>cardinality(ids) THEN RAISE EXCEPTION 'Suppression incomplete'; END IF;
 credited := zenkai_private.allocate_reward_zen(u,(q->>'zen_total_v5')::bigint,p.coins);
 IF credited IS DISTINCT FROM (q->>'zen_creditable_v5')::bigint THEN RAISE EXCEPTION 'Allocation divergente'; END IF;
 UPDATE public.profiles SET coins=coins+credited,bonus_boosters=bonus_boosters+(q->>'bonus_boosters')::integer,level=1,xp=0 WHERE id=u;
 INSERT INTO zenkai_private.renaissance_progression(user_id,rang,boosters_base,derniere_renaissance)
 VALUES(u,_rang,p.boosters_opened_total,clock_timestamp())
 ON CONFLICT(user_id) DO UPDATE SET rang=EXCLUDED.rang,boosters_base=EXCLUDED.boosters_base,derniere_renaissance=EXCLUDED.derniere_renaissance
 WHERE zenkai_private.renaissance_progression.rang=EXCLUDED.rang-1;
 IF NOT FOUND THEN RAISE EXCEPTION 'Progression divergente'; END IF;
 SELECT ps.settings INTO settings FROM public.player_profile_settings ps WHERE ps.user_id=u FOR UPDATE;
 IF FOUND THEN
   IF jsonb_typeof(settings->'showcaseCardIds') IS DISTINCT FROM 'array' OR jsonb_array_length(settings->'showcaseCardIds') NOT BETWEEN 8 AND 12 THEN RAISE EXCEPTION 'Vitrine incoherente'; END IF;
   SELECT jsonb_agg(CASE WHEN EXISTS (SELECT 1 FROM public.user_cards uc WHERE uc.user_id=u AND uc.card_id=a.value#>>'{}') THEN a.value ELSE 'null'::jsonb END ORDER BY a.ord) INTO slots FROM jsonb_array_elements(settings->'showcaseCardIds') WITH ORDINALITY a(value,ord);
   WHILE jsonb_array_length(slots)<12 LOOP slots:=slots||'[null]'::jsonb; END LOOP;
   settings:=jsonb_set(settings,'{showcaseCardIds}',slots);
   IF settings->>'avatarCardId' IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.cards c WHERE c.id=settings->>'avatarCardId' AND c.active AND (c.rarity::text='legendaire' OR EXISTS(SELECT 1 FROM public.user_cards uc WHERE uc.user_id=u AND uc.card_id=c.id))) THEN settings:=jsonb_set(settings,'{avatarCardId}','null'::jsonb); END IF;
   IF settings->>'avatarFrame'='rainbow' AND NOT EXISTS (SELECT 1 FROM public.user_cards uc JOIN public.cards c ON c.id=uc.card_id WHERE uc.user_id=u AND (uc.transcended OR c.is_transcendance OR c.rarity::text='transcendance')) THEN settings:=jsonb_set(settings,'{avatarFrame}','"steel"'::jsonb); END IF;
   PERFORM public.save_player_profile_settings(settings);
 END IF;

 result := jsonb_build_object('rang',_rang,'copies_sacrifiees',deleted_count,'zen_credites',credited,'zen_differes',(q->>'zen_differe_v5')::bigint,'bonus_boosters',(q->>'bonus_boosters')::integer);
 INSERT INTO zenkai_private.renaissance_execution_receipts(user_id,request_id,rang,quote_token,result) VALUES(u,_request_id,_rang,_quote_token,result);
 RETURN result;
END;
$f$;
        $entry$;
        REVOKE ALL ON FUNCTION public.renaissance_execute_v5(uuid,integer,text) FROM PUBLIC,anon,authenticated,service_role;

    IF (SELECT count(*) FROM zenkai_private.renaissance_execution_config WHERE singleton AND NOT enabled) <> 1
       OR EXISTS (SELECT 1 FROM zenkai_private.renaissance_execution_receipts)
       OR EXISTS (SELECT 1 FROM zenkai_private.renaissance_progression) THEN RAISE EXCEPTION 'Etat initial invalide'; END IF;
    FOR r IN SELECT unnest(ARRAY['anon','authenticated','service_role']) AS role_name LOOP
        IF has_function_privilege(r.role_name,'public.renaissance_execute_v5(uuid,integer,text)','EXECUTE')
           OR has_table_privilege(r.role_name,'zenkai_private.renaissance_execution_config','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
           OR has_table_privilege(r.role_name,'zenkai_private.renaissance_execution_receipts','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') THEN RAISE EXCEPTION 'Permissions execution invalides'; END IF;
    END LOOP;
    IF md5(pg_get_functiondef('public.renaissance_quote_v4()'::regprocedure)) IS DISTINCT FROM 'acb1e2202027b71de06d1a9ccd3313d4'
       OR md5(pg_get_functiondef('public.renaissance_state_v3()'::regprocedure)) IS DISTINCT FROM 'a5516b285314c73359984a951a31e7ce' THEN RAISE EXCEPTION 'V3/V4 modifiee'; END IF;
END;
$install$;
COMMIT;
SELECT NOT enabled AS execution_desactivee,
       NOT has_function_privilege('authenticated','public.renaissance_execute_v5(uuid,integer,text)','EXECUTE') AS execution_interdite,
       (SELECT count(*) FROM zenkai_private.renaissance_execution_receipts) AS recus,
       (SELECT count(*) FROM zenkai_private.renaissance_progression) AS renaissances
FROM zenkai_private.renaissance_execution_config WHERE singleton;
