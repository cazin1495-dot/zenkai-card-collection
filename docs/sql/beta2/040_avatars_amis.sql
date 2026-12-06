BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

CREATE FUNCTION public.list_friendships_with_avatars()
RETURNS TABLE (
    id uuid,
    requester_id uuid,
    addressee_id uuid,
    status text,
    created_at timestamptz,
    requester_username text,
    addressee_username text,
    other_avatar_url text,
    other_avatar_card_id text,
    other_avatar_transcended boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT
        f.id,
        f.requester_id,
        f.addressee_id,
        f.status,
        f.created_at,
        f.requester_username,
        f.addressee_username,
        c.image_url::text,
        c.id,
        EXISTS (
            SELECT 1
            FROM public.user_cards uc
            WHERE uc.user_id = ps.user_id
              AND uc.card_id = c.id
              AND uc.transcended IS TRUE
        )
    FROM public.list_friendships() f
    LEFT JOIN public.player_profile_settings ps
        ON ps.user_id = CASE
            WHEN f.requester_id = auth.uid()
            THEN f.addressee_id
            ELSE f.requester_id
        END
    LEFT JOIN public.cards c
        ON c.id = ps.settings->>'avatarCardId'
        AND c.active IS TRUE
        AND (
            c.rarity::text = 'legendaire'
            OR EXISTS (
                SELECT 1
                FROM public.user_cards uc
                WHERE uc.user_id = ps.user_id
                  AND uc.card_id = c.id
            )
        )
    WHERE auth.uid() IN (
        f.requester_id,
        f.addressee_id
    )
    ORDER BY f.created_at DESC, f.id;
$$;

REVOKE ALL ON FUNCTION
public.list_friendships_with_avatars()
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.list_friendships_with_avatars()
TO authenticated;

DO $$
BEGIN
    IF has_function_privilege(
        'anon',
        'public.list_friendships_with_avatars()',
        'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'Acces anonyme interdit';
    END IF;

    IF NOT has_function_privilege(
        'authenticated',
        'public.list_friendships_with_avatars()',
        'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'Permission joueur manquante';
    END IF;

    RAISE NOTICE 'OK 01 - Permissions securisees';
END;
$$;

COMMIT;
