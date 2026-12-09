BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $gift$
DECLARE
    v_campaign constant text :=
        'giveaway-zen-duo-2026-12-09';

    v_hurkyl constant uuid :=
        'b4cf10e4-4959-4f04-ba6f-1c2a49fd9a2a';

    v_kakashi constant uuid :=
        '8c9e25cb-9412-4f37-bb29-92373b7386c5';

    p public.profiles%ROWTYPE;

    v_stock bigint;
    v_zen bigint;
    v_new jsonb;
    v_message text;
    v_inserted integer;
    v_count integer := 0;

BEGIN
    -- Protection contre la double attribution.
    INSERT INTO zenkai_private.community_gift_campaigns
        (campaign_key, distributed_at, recipient_count)
    VALUES (v_campaign, now(), 0)
    ON CONFLICT (campaign_key) DO NOTHING;

    GET DIAGNOSTICS v_inserted = ROW_COUNT;

    IF v_inserted = 0 THEN
        RAISE NOTICE 'Giveaway deja attribue';
        RETURN;
    END IF;

    -- Verrouillage des deux profils dans un ordre stable.
    FOR p IN
        SELECT *
        FROM public.profiles
        WHERE (id = v_hurkyl AND lower(username) = 'hurkyl')
           OR (id = v_kakashi AND lower(username) = 'kakashi')
        ORDER BY id
        FOR UPDATE
    LOOP
        -- Verification du solde Zen.
        IF p.coins IS NULL
           OR p.coins < 0
           OR p.coins > 9007199254737991 THEN
            RAISE EXCEPTION 'Solde Zen invalide : %',
                p.username;
        END IF;

        -- Verification de l'inventaire.
        IF jsonb_typeof(p.reward_packs)
            IS DISTINCT FROM 'object' THEN
            RAISE EXCEPTION 'Inventaire invalide : %',
                p.username;
        END IF;

        IF p.reward_packs ? 'sceau_duo' THEN
            IF jsonb_typeof(p.reward_packs->'sceau_duo')
                IS DISTINCT FROM 'number'
               OR (p.reward_packs->>'sceau_duo')
                !~ '^[0-9]+$' THEN
                RAISE EXCEPTION 'Stock Duo invalide : %',
                    p.username;
            END IF;
        END IF;

        v_stock := coalesce(
            (p.reward_packs->>'sceau_duo')::bigint,
            0
        );

        IF v_stock < 0
           OR v_stock >= 9007199254740991 THEN
            RAISE EXCEPTION 'Stock hors limites : %',
                p.username;
        END IF;

        -- Ajout des recompenses aux ressources existantes.
        v_zen := p.coins::bigint + 3000;

        v_new := jsonb_set(
            p.reward_packs,
            ARRAY['sceau_duo'],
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

        -- Verification de l'attribution.
        IF NOT EXISTS (
            SELECT 1
            FROM public.profiles
            WHERE id = p.id
              AND coins = v_zen
              AND reward_packs = v_new
        ) THEN
            RAISE EXCEPTION 'Attribution incorrecte : %',
                p.username;
        END IF;

        -- Notification personnalisee.
        v_message := format(
            '🎉 Félicitations %s ! Tu as remporté le giveaway Zenkai du 9 décembre 2026 ! Tu as reçu 3 000 Zen et 1 Sceau Duo. Merci pour ta participation et bon tirage à toi !',
            p.username
        );

        PERFORM zenkai_private.enqueue_notification(
            p.id,
            v_campaign,
            'social',
            v_message,
            '/#recompenses'
        );

        -- Verification de la notification.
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
            RAISE EXCEPTION 'Notification incorrecte : %',
                p.username;
        END IF;

        v_count := v_count + 1;

        RAISE NOTICE '% : Zen % -> %, Sceaux Duo % -> %',
            p.username,
            p.coins,
            v_zen,
            v_stock,
            v_stock + 1;
    END LOOP;

    -- Les deux gagnants doivent recevoir leur cadeau.
    IF v_count <> 2 THEN
        RAISE EXCEPTION 'Nombre incorrect de beneficiaires : %',
            v_count;
    END IF;

    UPDATE zenkai_private.community_gift_campaigns
    SET recipient_count = v_count
    WHERE campaign_key = v_campaign;

END;
$gift$;

COMMIT;

-- Verification finale de la distribution.
SELECT
    p.username AS gagnant,
    c.campaign_key AS campagne,
    c.recipient_count AS beneficiaires,
    3000 AS zen_attribues,
    1 AS sceaux_duo_attribues,
    p.coins AS solde_zen_actuel,
    p.reward_packs->>'sceau_duo' AS stock_duo_actuel,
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
JOIN public.profiles p
    ON p.id = r.user_id
WHERE c.campaign_key = 'giveaway-zen-duo-2026-12-09'
ORDER BY p.username;
