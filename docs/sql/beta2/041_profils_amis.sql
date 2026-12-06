BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

CREATE FUNCTION public.get_friend_profile(
    _friend_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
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
$$;

REVOKE ALL ON FUNCTION
public.get_friend_profile(uuid)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.get_friend_profile(uuid)
TO authenticated;

DO $$
BEGIN
    IF has_function_privilege(
        'anon',
        'public.get_friend_profile(uuid)',
        'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'Acces anonyme interdit';
    END IF;

    IF NOT has_function_privilege(
        'authenticated',
        'public.get_friend_profile(uuid)',
        'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'Permission joueur manquante';
    END IF;

    RAISE NOTICE 'OK 01 - Permissions securisees';
END;
$$;

COMMIT;
