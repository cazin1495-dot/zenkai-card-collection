BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- Beta 2 : destinations internes uniquement. Aucune attribution de cadeau.
ALTER TABLE zenkai_private.notification_events
    DROP CONSTRAINT notification_events_destination_check,
    ADD CONSTRAINT notification_events_destination_check CHECK (
        destination IN ('/eveil', '/collection', '/friends', '/echanges',
            '/market', '/market#encheres', '/market#mes-ventes',
            '/market#mes-encheres', '/#recompenses')
    );
ALTER TABLE zenkai_private.game_notifications
    DROP CONSTRAINT game_notifications_destination_check,
    ADD CONSTRAINT game_notifications_destination_check CHECK (
        destination IN ('/eveil', '/collection', '/friends', '/echanges',
            '/market', '/market#encheres', '/market#mes-ventes',
            '/market#mes-encheres', '/#recompenses')
    );

-- Photographier les notifications apres acquisition des verrous.
-- Les seules differences autorisees concernent destination.
CREATE TEMP TABLE notification_events_before ON COMMIT DROP AS
SELECT event_id, destination, to_jsonb(e) - 'destination' AS contenu
FROM zenkai_private.notification_events e;
CREATE TEMP TABLE game_notifications_before ON COMMIT DROP AS
SELECT id, destination, to_jsonb(n) - 'destination' AS contenu
FROM zenkai_private.game_notifications n;

CREATE FUNCTION zenkai_private.resolve_notification_destination(
    _event_key text,
    _category zenkai_private.notification_category,
    _destination text
)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
    SELECT CASE
        -- Campagnes historiques explicitement identifiees.
        WHEN _category = 'social' AND _destination IS NULL
            AND _event_key IN (
                'giveaway-aquaelli-transcendance-2026-12-07',
                'giveaway-kota-sceau-transcendance-001',
                'communaute-beta2-2026-12-06',
                'cadeau-communaute-bonne-nuit-2026-12-07',
                'cadeau-tizenix-sceau-transcendance-001',
                'cadeau-compensation-divin-2026-12-07'
            ) THEN '/#recompenses'
        -- Les annonces actives conservent leur onglet d'origine.
        WHEN _category = 'marche' AND _destination IN ('/market', '/market#encheres') THEN
            CASE
                WHEN split_part(_event_key, ':', 1) = 'bought' THEN '/collection'
                WHEN split_part(_event_key, ':', 1) = 'sold' THEN
                    CASE WHEN _destination = '/market#encheres'
                        THEN '/market#mes-encheres' ELSE '/market#mes-ventes' END
                WHEN split_part(_event_key, ':', 1) = 'unsold'
                    AND _destination = '/market#encheres' THEN '/market#mes-encheres'
                ELSE _destination
            END
        ELSE _destination
    END;
$$;

REVOKE ALL ON FUNCTION zenkai_private.resolve_notification_destination(
    text, zenkai_private.notification_category, text
) FROM PUBLIC, anon, authenticated;

-- Le trigger couvre aussi les producteurs existants qui ne passent pas
-- par enqueue_notification. Il ne change ni les messages ni les droits.
CREATE FUNCTION zenkai_private.route_notification_event()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.destination := zenkai_private.resolve_notification_destination(
        NEW.event_key, NEW.category, NEW.destination
    );
    RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION zenkai_private.route_notification_event()
FROM PUBLIC, anon, authenticated;

CREATE TRIGGER route_notification_event_before_insert
BEFORE INSERT ON zenkai_private.notification_events
FOR EACH ROW EXECUTE FUNCTION zenkai_private.route_notification_event();

-- Tests de routage sans creation de comptes ou de notifications.
DO $$
DECLARE
    r record;
BEGIN
    FOR r IN SELECT * FROM (VALUES
        ('giveaway-aquaelli-transcendance-2026-12-07','social',NULL,'/#recompenses'),
        ('cadeau-compensation-divin-2026-12-07','social',NULL,'/#recompenses'),
        ('future-giveaway','social','/#recompenses','/#recompenses'),
        ('social-inconnu','social',NULL,NULL),
        ('friend-request:test','social','/friends','/friends'),
        ('friend-accepted:test','social','/friends','/friends'),
        ('favorite:test','marche','/market','/market'),
        ('favorite:test','marche','/market#encheres','/market#encheres'),
        ('outbid:test:2','marche','/market#encheres','/market#encheres'),
        ('outbid-buyout:test','marche','/market#encheres','/market#encheres'),
        ('sold:test','marche','/market','/market#mes-ventes'),
        ('sold:test','marche','/market#encheres','/market#mes-encheres'),
        ('unsold:test','marche','/market#encheres','/market#mes-encheres'),
        ('bought:test','marche','/market','/collection'),
        ('bought:test','marche','/market#encheres','/collection'),
        ('sold:test','marche','/market#mes-ventes','/market#mes-ventes'),
        ('mission:test','missions','/eveil','/eveil'),
        ('trade:test','echanges','/echanges','/echanges')
    ) AS t(event_key, category, destination, expected)
    LOOP
        IF zenkai_private.resolve_notification_destination(
            r.event_key, r.category::zenkai_private.notification_category, r.destination
        ) IS DISTINCT FROM r.expected THEN
            RAISE EXCEPTION 'Routage incorrect : %', r.event_key;
        END IF;
    END LOOP;
    IF EXISTS (
        SELECT 1 FROM unnest(ARRAY['anon','authenticated']) AS t(role_name)
        WHERE has_function_privilege(role_name,
            'zenkai_private.resolve_notification_destination(text,zenkai_private.notification_category,text)', 'EXECUTE')
           OR has_function_privilege(role_name,
            'zenkai_private.route_notification_event()', 'EXECUTE')
    ) THEN
        RAISE EXCEPTION 'Permissions de routage incorrectes';
    END IF;
    RAISE NOTICE 'OK - 18 cas de routage et permissions';
END;
$$;

-- Rattrapage des evenements, livres ou non.
UPDATE zenkai_private.notification_events e
SET destination = zenkai_private.resolve_notification_destination(e.event_key, e.category, e.destination)
WHERE e.destination IS DISTINCT FROM
    zenkai_private.resolve_notification_destination(e.event_key, e.category, e.destination);

-- Rattrapage uniquement des notifications encore presentes dans la cloche.
-- Une notification supprimee n'est jamais recreee.
UPDATE zenkai_private.game_notifications n
SET destination = zenkai_private.resolve_notification_destination(e.event_key, n.category, n.destination)
FROM zenkai_private.notification_events e
WHERE e.event_id = n.event_id AND e.user_id = n.user_id
  AND n.destination IS DISTINCT FROM
      zenkai_private.resolve_notification_destination(e.event_key, n.category, n.destination);

DO $$
DECLARE
    v_events bigint;
    v_notifications bigint;
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_temp.notification_events_before b
        FULL JOIN zenkai_private.notification_events e USING (event_id)
        WHERE b.contenu IS DISTINCT FROM (to_jsonb(e) - 'destination')
           OR b.event_id IS NULL OR e.event_id IS NULL
    ) OR EXISTS (
        SELECT 1
        FROM pg_temp.game_notifications_before b
        FULL JOIN zenkai_private.game_notifications n USING (id)
        WHERE b.contenu IS DISTINCT FROM (to_jsonb(n) - 'destination')
           OR b.id IS NULL OR n.id IS NULL
    ) THEN
        RAISE EXCEPTION 'Modification autre que destination detectee';
    END IF;
    IF EXISTS (
        SELECT 1 FROM zenkai_private.notification_events e
        WHERE e.category = 'social' AND e.event_key IN (
            'giveaway-aquaelli-transcendance-2026-12-07',
            'giveaway-kota-sceau-transcendance-001',
            'communaute-beta2-2026-12-06',
            'cadeau-communaute-bonne-nuit-2026-12-07',
            'cadeau-tizenix-sceau-transcendance-001',
            'cadeau-compensation-divin-2026-12-07'
        ) AND e.destination IS DISTINCT FROM '/#recompenses'
    ) THEN
        RAISE EXCEPTION 'Destination cadeau incorrecte';
    END IF;
    SELECT count(*) INTO v_events FROM pg_temp.notification_events_before b
        JOIN zenkai_private.notification_events e USING (event_id)
        WHERE b.destination IS DISTINCT FROM e.destination;
    SELECT count(*) INTO v_notifications FROM pg_temp.game_notifications_before b
        JOIN zenkai_private.game_notifications n USING (id)
        WHERE b.destination IS DISTINCT FROM n.destination;
    RAISE NOTICE 'OK - Evenements corriges : %, notifications visibles corrigees : %', v_events, v_notifications;
    RAISE NOTICE 'OK - Identifiants, destinataires, messages, dates et lecture inchanges';
END;
$$;

-- Simulation uniquement. Remplacer par COMMIT apres validation et archivage.
COMMIT;
