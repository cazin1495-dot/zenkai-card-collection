BEGIN;

CREATE TABLE public.player_profile_settings (
    user_id uuid PRIMARY KEY
        REFERENCES public.profiles(id)
        ON DELETE CASCADE,

    settings jsonb NOT NULL,

    updated_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT profile_settings_object
        CHECK (jsonb_typeof(settings) = 'object')
);

ALTER TABLE public.player_profile_settings
    ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.player_profile_settings
    FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.player_profile_settings
    TO authenticated;

CREATE POLICY profile_settings_read_own
ON public.player_profile_settings
FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()));

CREATE FUNCTION public.save_player_profile_settings(
    _settings jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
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
        ) THEN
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

REVOKE ALL ON FUNCTION
    public.save_player_profile_settings(jsonb)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.save_player_profile_settings(jsonb)
TO authenticated;

DO $$
BEGIN
    IF has_table_privilege(
        'authenticated',
        'public.player_profile_settings',
        'INSERT,UPDATE,DELETE'
    ) THEN
        RAISE EXCEPTION 'Ecriture directe non autorisee';
    END IF;

    IF has_function_privilege(
        'anon',
        'public.save_player_profile_settings(jsonb)',
        'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'Acces anonyme non autorise';
    END IF;

    RAISE NOTICE 'OK - Permissions securisees';
END;
$$;

COMMIT;
