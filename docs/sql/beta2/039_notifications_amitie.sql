BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- Notifications automatiques des demandes et acceptations.

CREATE FUNCTION zenkai_private.notify_friendship_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    player_name text;
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.status = 'pending' THEN
            SELECT username INTO player_name
            FROM public.player_usernames
            WHERE user_id = NEW.requester_id;

            PERFORM zenkai_private.enqueue_notification(
                NEW.addressee_id,
                'friend-request:' || NEW.id::text,
                'social',
                coalesce(player_name, 'Un joueur')
                    || ' souhaite t’ajouter à ses amis.',
                '/friends'
            );
        END IF;

    ELSIF TG_OP = 'UPDATE' THEN
        IF OLD.status = 'pending'
           AND NEW.status = 'accepted' THEN

            SELECT username INTO player_name
            FROM public.player_usernames
            WHERE user_id = NEW.addressee_id;

            PERFORM zenkai_private.enqueue_notification(
                NEW.requester_id,
                'friend-accepted:' || NEW.id::text,
                'social',
                coalesce(player_name, 'Un joueur')
                    || ' a accepté ta demande d’ami.',
                '/friends'
            );
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION
zenkai_private.notify_friendship_change()
FROM PUBLIC, anon, authenticated;

CREATE TRIGGER notify_friendship_change
AFTER INSERT OR UPDATE OF status
ON public.friendships
FOR EACH ROW
EXECUTE FUNCTION zenkai_private.notify_friendship_change();

-- Rattrapage des demandes deja en attente.

SELECT zenkai_private.enqueue_notification(
    f.addressee_id,
    'friend-request:' || f.id::text,
    'social',
    coalesce(p.username, 'Un joueur')
        || ' souhaite t’ajouter à ses amis.',
    '/friends'
)
FROM public.friendships f
LEFT JOIN public.player_usernames p
    ON p.user_id = f.requester_id
WHERE f.status = 'pending';

-- Lecture des notifications du marche et des amis.
-- Les boutons dependent de l'etat reel de la demande.

CREATE FUNCTION public.list_bell_notifications()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    items jsonb;
    result jsonb;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    items := public.list_game_notifications(NULL);

    SELECT coalesce(
        jsonb_agg(
            item.value ||
            CASE
                WHEN e.event_key LIKE 'friend-request:%'
                THEN jsonb_build_object(
                    'friendshipStatus',
                    coalesce(f.status, 'unavailable'),
                    'read',
                    CASE
                        WHEN f.status = 'pending'
                        THEN (item.value->>'read')::boolean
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
            ORDER BY item.ordinality
        ),
        '[]'::jsonb
    )
    INTO result
    FROM jsonb_array_elements(items)
        WITH ORDINALITY AS item(value, ordinality)
    JOIN zenkai_private.game_notifications n
        ON n.id = (item.value->>'id')::uuid
        AND n.user_id = u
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
    WHERE n.category::text IN ('marche', 'social');

    RETURN result;
END;
$$;

-- Reponse securisee reservee au destinataire.
-- Une demande deja acceptee ne peut plus etre refusee.

CREATE FUNCTION public.respond_friend_request(
    _friendship_id uuid,
    _accept boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    changed_id uuid;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _friendship_id IS NULL OR _accept IS NULL THEN
        RAISE EXCEPTION 'Demande invalide'
            USING ERRCODE = '22023';
    END IF;

    IF _accept THEN
        UPDATE public.friendships
        SET status = 'accepted'
        WHERE id = _friendship_id
          AND addressee_id = u
          AND status = 'pending'
        RETURNING id INTO changed_id;
    ELSE
        DELETE FROM public.friendships
        WHERE id = _friendship_id
          AND addressee_id = u
          AND status = 'pending'
        RETURNING id INTO changed_id;
    END IF;

    IF changed_id IS NULL THEN
        RAISE EXCEPTION
            'Cette demande n’est plus disponible.';
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION
public.list_bell_notifications()
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION
public.respond_friend_request(uuid,boolean)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.list_bell_notifications()
TO authenticated;

GRANT EXECUTE ON FUNCTION
public.respond_friend_request(uuid,boolean)
TO authenticated;

-- Actions collectives limitees au marche et aux amis.

CREATE FUNCTION public.change_bell_notifications(
    _action text
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    IF _action = 'all' THEN
        PERFORM public.mark_all_game_notifications_read('marche');
        PERFORM public.mark_all_game_notifications_read('social');
    ELSIF _action = 'clear' THEN
        PERFORM public.clear_game_notifications('marche');
        PERFORM public.clear_game_notifications('social');
    ELSE
        RAISE EXCEPTION 'Action invalide'
            USING ERRCODE = '22023';
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION
public.change_bell_notifications(text)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.change_bell_notifications(text)
TO authenticated;

-- Verification des permissions et du rattrapage.

DO $$
BEGIN
    IF has_function_privilege(
        'anon',
        'public.respond_friend_request(uuid,boolean)',
        'EXECUTE'
    ) OR has_function_privilege(
        'anon',
        'public.list_bell_notifications()',
        'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'Permissions anonymes incorrectes';
    END IF;

    IF NOT has_function_privilege(
        'authenticated',
        'public.respond_friend_request(uuid,boolean)',
        'EXECUTE'
    ) OR NOT has_function_privilege(
        'authenticated',
        'public.list_bell_notifications()',
        'EXECUTE'
    ) THEN
        RAISE EXCEPTION 'Permissions joueurs incorrectes';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.friendships f
        WHERE f.status = 'pending'
          AND NOT EXISTS (
              SELECT 1
              FROM zenkai_private.notification_events e
              WHERE e.user_id = f.addressee_id
                AND e.event_key =
                    'friend-request:' || f.id::text
          )
    ) THEN
        RAISE EXCEPTION 'Rattrapage incomplet';
    END IF;

    RAISE NOTICE 'OK - Permissions securisees';
    RAISE NOTICE 'OK - Demandes existantes raccordees';
END;
$$;

COMMIT;
