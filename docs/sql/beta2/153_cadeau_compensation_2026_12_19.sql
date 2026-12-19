-- Zenkai Beta 2 : cadeau communautaire du 19 decembre 2026.
-- Compensation des ralentissements et problemes techniques.
-- 150 000 Zen par joueur.
-- Distribution definitive validee : 50 joueurs, 7 500 000 Zen.
-- ARCHIVE HISTORIQUE - NE PAS REEXECUTER.

BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $gift$
DECLARE
    v_campaign constant text :=
        'cadeau-compensation-2026-12-19';

    v_message constant text :=
        '🎁 Cadeau de compensation ! Pour nous excuser des ralentissements et des problèmes techniques rencontrés aujourd''hui, nous vous offrons 150 000 Zen ! Merci pour votre patience, votre soutien et votre fidélité à Zenkai. ❤️';

    p public.profiles%ROWTYPE;
    v_inserted integer;
    v_count integer := 0;
    v_expected integer;
BEGIN
    LOCK TABLE public.profiles
        IN SHARE ROW EXCLUSIVE MODE;

    SELECT count(*) INTO v_expected FROM auth.users;

    IF v_expected <> 50
        OR (SELECT count(*) FROM public.profiles) <> v_expected
        OR EXISTS (
            SELECT 1 FROM auth.users u
            WHERE NOT EXISTS (
                SELECT 1 FROM public.profiles p2
                WHERE p2.id = u.id
            )
        )
    THEN
        RAISE EXCEPTION 'Liste des comptes modifiee ou incoherente';
    END IF;

    INSERT INTO zenkai_private.community_gift_campaigns
        (campaign_key, distributed_at, recipient_count)
    VALUES (v_campaign, now(), 0)
    ON CONFLICT (campaign_key) DO NOTHING;

    GET DIAGNOSTICS v_inserted = ROW_COUNT;

    IF v_inserted <> 1 THEN
        RAISE EXCEPTION 'Campagne deja distribuee';
    END IF;

    FOR p IN
        SELECT * FROM public.profiles
        ORDER BY id FOR UPDATE
    LOOP
        IF p.coins IS NULL
            OR p.coins < 0
            OR p.coins::numeric + 150000
                + zenkai_private.zen_commitments(p.id)
                > 9007199254740991::numeric
        THEN
            RAISE EXCEPTION 'Solde ou plafond Zen invalide';
        END IF;

        INSERT INTO zenkai_private.community_gift_recipients
            (campaign_key, user_id, granted_at)
        VALUES (v_campaign, p.id, now());

        UPDATE public.profiles
        SET coins = p.coins + 150000
        WHERE id = p.id;

        GET DIAGNOSTICS v_inserted = ROW_COUNT;

        IF v_inserted <> 1 OR NOT EXISTS (
            SELECT 1 FROM public.profiles p2
            WHERE p2.id = p.id
              AND p2.coins = p.coins + 150000
              AND (to_jsonb(p2) - 'coins')
                  = (to_jsonb(p) - 'coins')
        ) THEN
            RAISE EXCEPTION 'Attribution incorrecte ou profil modifie';
        END IF;

        PERFORM zenkai_private.assert_zen_capacity(p.id);

        PERFORM zenkai_private.enqueue_notification(
            p.id,
            v_campaign,
            'social',
            v_message,
            '/#recompenses'
        );

        IF (
            SELECT count(*)
            FROM zenkai_private.notification_events
            WHERE user_id = p.id
              AND event_key = v_campaign
        ) <> 1 OR NOT EXISTS (
            SELECT 1
            FROM zenkai_private.notification_events
            WHERE user_id = p.id
              AND event_key = v_campaign
              AND category::text = 'social'
              AND message = v_message
              AND destination = '/#recompenses'
        ) THEN
            RAISE EXCEPTION 'Notification incorrecte';
        END IF;

        v_count := v_count + 1;
    END LOOP;

    IF v_count <> v_expected
        OR (SELECT count(*) FROM auth.users) <> v_expected
        OR (SELECT count(*) FROM public.profiles) <> v_expected
    THEN
        RAISE EXCEPTION 'Distribution incomplete';
    END IF;

    UPDATE zenkai_private.community_gift_campaigns
    SET recipient_count = v_count
    WHERE campaign_key = v_campaign;
END;
$gift$;

SET CONSTRAINTS ALL IMMEDIATE;

COMMIT;

SELECT
    c.campaign_key AS campagne,
    c.recipient_count AS beneficiaires,
    150000 AS zen_par_joueur,
    c.recipient_count * 150000::bigint AS total_zen,
    (
        SELECT count(*)
        FROM zenkai_private.community_gift_recipients
        WHERE campaign_key = c.campaign_key
    ) AS attributions,
    (
        SELECT count(*)
        FROM zenkai_private.notification_events
        WHERE event_key = c.campaign_key
    ) AS notifications,
    'DISTRIBUTION DEFINITIVE' AS mode
FROM zenkai_private.community_gift_campaigns c
WHERE c.campaign_key = 'cadeau-compensation-2026-12-19';