BEGIN;

CREATE OR REPLACE FUNCTION public.list_bell_notifications()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    u uuid := auth.uid();
    result jsonb;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    PERFORM zenkai_private.sync_game_notifications(u);

    SELECT coalesce(
        jsonb_agg(
            jsonb_strip_nulls(
                jsonb_build_object(
                    'id', n.id,
                    'category', n.category,
                    'message', n.message,
                    'createdAt',
                    floor(
                        extract(epoch FROM n.created_at)
                        * 1000
                    )::bigint,
                    'read', n.read_at IS NOT NULL,
                    'destination', n.destination
                )
            ) ||
            CASE
                WHEN e.event_key LIKE 'friend-request:%'
                THEN jsonb_build_object(
                    'friendshipStatus',
                    coalesce(f.status, 'unavailable'),
                    'read',
                    CASE
                        WHEN f.status = 'pending'
                        THEN n.read_at IS NOT NULL
                        ELSE true
                    END
                ) ||
                CASE
                    WHEN f.status = 'pending'
                    THEN jsonb_build_object(
                        'friendshipId', f.id,
                        'requesterName',
                        coalesce(p.username, 'Joueur')
                    ) || jsonb_strip_nulls(
                        jsonb_build_object(
                            'requesterAvatarUrl', c.image_url
                        )
                    )
                    ELSE '{}'::jsonb
                END
                ELSE '{}'::jsonb
            END
            ORDER BY n.created_at DESC, n.event_id DESC
        ),
        '[]'::jsonb
    )
    INTO result
    FROM zenkai_private.game_notifications n
    LEFT JOIN zenkai_private.notification_events e
        ON e.event_id = n.event_id
        AND e.user_id = u
    LEFT JOIN public.friendships f
        ON f.addressee_id = u
        AND e.event_key = 'friend-request:' || f.id::text
    LEFT JOIN public.player_usernames p
        ON p.user_id = f.requester_id
    LEFT JOIN public.player_profile_settings ps
        ON ps.user_id = f.requester_id
    LEFT JOIN public.cards c
        ON c.id = (ps.settings->>'avatarCardId')
        AND c.active IS TRUE
    WHERE n.user_id = u
      AND n.category::text IN (
          'marche', 'social', 'echanges'
      );

    RETURN result;
END;
$function$
;

COMMIT;
