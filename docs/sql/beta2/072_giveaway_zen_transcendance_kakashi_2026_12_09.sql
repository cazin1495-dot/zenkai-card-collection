BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $gift$
DECLARE
    v_campaign constant text :=
        'giveaway-zen-transcendance-2026-12-09';

    v_user_id constant uuid :=
        '8c9e25cb-9412-4f37-bb29-92373b7386c5';

    v_message constant text :=
        '🎉 Félicitations Kakashi ! Tu as remporté le giveaway Zenkai du 9 décembre 2026 ! Tu as reçu 5 000 Zen et 1 Sceau Transcendance. Merci pour ta participation et bon tirage à toi !';

    p public.profiles%ROWTYPE;
    v_stock bigint;
    v_new jsonb;
    v_zen bigint;
    v_inserted integer;

BEGIN
    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE id = v_user_id
      AND lower(username) = 'kakashi'
    FOR UPDATE;

    INSERT INTO zenkai_private.community_gift_campaigns
        (campaign_key, distributed_at, recipient_count)
    VALUES (v_campaign, now(), 0)
    ON CONFLICT (campaign_key) DO NOTHING;

    GET DIAGNOSTICS v_inserted = ROW_COUNT;

    IF v_inserted = 0 THEN
        RAISE NOTICE 'Giveaway deja attribue';
        RETURN;
    END IF;

    IF p.coins IS NULL
        OR p.coins < 0
        OR p.coins > 9007199254735991 THEN
        RAISE EXCEPTION 'Solde Zen invalide';
    END IF;

    IF jsonb_typeof(p.reward_packs)
        IS DISTINCT FROM 'object' THEN
        RAISE EXCEPTION 'Inventaire invalide';
    END IF;

    IF p.reward_packs ? 'sceau_transcendance' THEN
        IF jsonb_typeof(
            p.reward_packs->'sceau_transcendance'
        ) IS DISTINCT FROM 'number'
        OR (p.reward_packs->>'sceau_transcendance')
            !~ '^[0-9]+$' THEN
            RAISE EXCEPTION 'Stock invalide';
        END IF;
    END IF;

    v_stock := coalesce(
        (p.reward_packs->>'sceau_transcendance')::bigint,
        0
    );

    IF v_stock < 0 OR v_stock >= 9007199254740991 THEN
        RAISE EXCEPTION 'Stock hors limites';
    END IF;

    v_zen := p.coins::bigint + 5000;

    v_new := jsonb_set(
        p.reward_packs,
        ARRAY['sceau_transcendance'],
        to_jsonb(v_stock + 1),
        true
    );

    INSERT INTO zenkai_private.community_gift_recipients
        (campaign_key, user_id, granted_at)
    VALUES (v_campaign, p.id, now());

    UPDATE public.profiles
    SET coins = v_zen,
        reward_packs = v_new
    WHERE id = p.id;

    IF NOT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = p.id
          AND coins = v_zen
          AND reward_packs = v_new
    ) THEN
        RAISE EXCEPTION 'Attribution incorrecte';
    END IF;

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
          AND message = v_message
          AND category = 'social'
          AND destination = '/#recompenses'
    ) THEN
        RAISE EXCEPTION 'Notification incorrecte';
    END IF;

    UPDATE zenkai_private.community_gift_campaigns
    SET recipient_count = 1
    WHERE campaign_key = v_campaign;

    RAISE NOTICE 'Zen : % -> %', p.coins, v_zen;
    RAISE NOTICE 'Sceaux : % -> %', v_stock, v_stock + 1;

END;
$gift$;

COMMIT;

SELECT
    p.username AS gagnante,
    c.campaign_key AS campagne,
    c.recipient_count AS beneficiaires,
    5000 AS zen_attribues,
    1 AS sceaux_attribues,
    p.coins AS solde_zen_actuel,
    p.reward_packs->>'sceau_transcendance'
        AS stock_transcendance_actuel,
    (
        SELECT count(*)
        FROM zenkai_private.notification_events n
        WHERE n.user_id = p.id
          AND n.event_key = c.campaign_key
    ) AS notifications,
    c.distributed_at AT TIME ZONE 'Europe/Paris'
        AS date_attribution
FROM zenkai_private.community_gift_campaigns c
JOIN zenkai_private.community_gift_recipients r
    ON r.campaign_key = c.campaign_key
JOIN public.profiles p ON p.id = r.user_id
WHERE c.campaign_key =
    'giveaway-zen-transcendance-2026-12-09';
