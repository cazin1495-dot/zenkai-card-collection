BEGIN;

CREATE OR REPLACE FUNCTION zenkai_private.sync_game_notifications(_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
    -- Serialisation des operations du compte.

    PERFORM 1
    FROM public.profiles
    WHERE id = _user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Profil introuvable';
    END IF;

    -- Rattrapage des annonces actives.

    PERFORM zenkai_private.queue_favorite_alerts(
        _user_id,NULL,NULL
    );

    -- Eviter les traitements sans travail.
    IF NOT EXISTS (
        SELECT 1
        FROM zenkai_private.notification_events e
        WHERE e.user_id = _user_id
          AND e.delivered_at IS NULL
    )
    AND NOT EXISTS (
        SELECT 1
        FROM zenkai_private.game_notifications n
        WHERE n.user_id = _user_id
        ORDER BY n.created_at DESC, n.event_id DESC
        OFFSET 100
        LIMIT 1
    ) THEN
        RETURN;
    END IF;

    -- Livraison unique des evenements en attente.

    WITH pending AS (
        UPDATE zenkai_private.notification_events
        SET delivered_at = clock_timestamp()
        WHERE user_id = _user_id
          AND delivered_at IS NULL
        RETURNING
            event_id,user_id,category,
            message,destination,created_at
    )
    INSERT INTO zenkai_private.game_notifications (
        event_id,user_id,category,
        message,destination,created_at
    )
    SELECT
        event_id,user_id,category,
        message,destination,created_at
    FROM pending
    ON CONFLICT (event_id)
    DO NOTHING;

    -- Conservation des 100 plus recentes.

    DELETE FROM zenkai_private.game_notifications n
    WHERE n.user_id = _user_id
      AND n.id IN (
          SELECT x.id
          FROM zenkai_private.game_notifications x
          WHERE x.user_id = _user_id
          ORDER BY x.created_at DESC,x.event_id DESC
          OFFSET 100
      );
END;
$function$
;

COMMIT;
