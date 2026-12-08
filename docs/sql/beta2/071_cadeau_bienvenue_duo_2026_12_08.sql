-- Zenkai Beta 2 : cadeau de bienvenue aux comptes existants.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $gift$
DECLARE
    v_campaign constant text := 'cadeau-bienvenue-duo-2026-12-08';
    v_message constant text := '🎉 Pour célébrer l''arrivée de nouveaux joueurs dans la communauté Zenkai, nous vous offrons à tous 1 Sceau Duo ! Bienvenue aux nouveaux collectionneurs et merci à tous pour votre fidélité. Retrouvez votre cadeau dans vos récompenses. Bons tirages à tous !';
    v_user uuid;
    p public.profiles%ROWTYPE;
    v_stock bigint;
    v_new jsonb;
    v_inserted integer;
    v_expected integer;
    v_count integer := 0;
BEGIN
    INSERT INTO zenkai_private.community_gift_campaigns
        (campaign_key, distributed_at, recipient_count)
    VALUES (v_campaign, now(), 0)
    ON CONFLICT (campaign_key) DO NOTHING;
    GET DIAGNOSTICS v_inserted = ROW_COUNT;
    IF v_inserted = 0 THEN
        RAISE NOTICE 'Campagne deja distribuee : aucun nouveau cadeau';
        RETURN;
    END IF;

    IF to_regprocedure('public.redeem_reward_seal(text,uuid)') IS NULL THEN
        RAISE EXCEPTION 'Moteur des sceaux absent';
    END IF;
    IF coalesce(cardinality(zenkai_private.pack_candidates(
        'duo', 'duo'::public.card_rarity, ARRAY[]::text[])), 0) = 0 THEN
        RAISE EXCEPTION 'Catalogue Duo insuffisant';
    END IF;

    INSERT INTO zenkai_private.community_gift_recipients
        (campaign_key, user_id, granted_at)
    SELECT v_campaign, id, now() FROM auth.users;
    GET DIAGNOSTICS v_expected = ROW_COUNT;
    IF v_expected = 0 THEN
        RAISE EXCEPTION 'Aucun compte disponible';
    END IF;

    FOR v_user IN
        SELECT user_id FROM zenkai_private.community_gift_recipients
        WHERE campaign_key = v_campaign ORDER BY user_id
    LOOP
        SELECT * INTO STRICT p FROM public.profiles
        WHERE id = v_user FOR UPDATE;
        IF jsonb_typeof(p.reward_packs) IS DISTINCT FROM 'object' THEN
            RAISE EXCEPTION 'Inventaire invalide';
        END IF;
        IF p.reward_packs ? 'sceau_duo' THEN
            IF jsonb_typeof(p.reward_packs->'sceau_duo') IS DISTINCT FROM 'number'
                OR (p.reward_packs->>'sceau_duo') !~ '^[0-9]+$' THEN
                RAISE EXCEPTION 'Stock Duo invalide';
            END IF;
        END IF;
        v_stock := coalesce((p.reward_packs->>'sceau_duo')::bigint, 0);
        IF v_stock < 0 OR v_stock >= 9007199254740991 THEN
            RAISE EXCEPTION 'Stock hors limites';
        END IF;
        v_new := jsonb_set(p.reward_packs, ARRAY['sceau_duo'], to_jsonb(v_stock + 1), true);
        UPDATE public.profiles SET reward_packs = v_new WHERE id = v_user;
        IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_user AND reward_packs = v_new) THEN
            RAISE EXCEPTION 'Attribution incorrecte';
        END IF;

        PERFORM zenkai_private.enqueue_notification(
            v_user, v_campaign, 'social', v_message, '/#recompenses');
        IF (SELECT count(*) FROM zenkai_private.notification_events
            WHERE user_id = v_user AND event_key = v_campaign) <> 1
            OR NOT EXISTS (SELECT 1 FROM zenkai_private.notification_events
                WHERE user_id = v_user AND event_key = v_campaign
                  AND category = 'social' AND destination = '/#recompenses'
                  AND message = v_message) THEN
            RAISE EXCEPTION 'Notification incorrecte';
        END IF;
        v_count := v_count + 1;
    END LOOP;
    IF v_count <> v_expected THEN
        RAISE EXCEPTION 'Distribution incomplete';
    END IF;
    UPDATE zenkai_private.community_gift_campaigns
    SET recipient_count = v_count WHERE campaign_key = v_campaign;
END;
$gift$;

COMMIT;

SELECT c.campaign_key AS campagne,
       c.distributed_at AT TIME ZONE 'Europe/Paris' AS date_distribution,
       c.recipient_count AS joueurs_recompenses,
       c.recipient_count AS sceaux_duo_distribues,
       (SELECT count(*) FROM zenkai_private.community_gift_recipients r
        WHERE r.campaign_key = c.campaign_key) AS attributions_enregistrees,
       (SELECT count(*) FROM zenkai_private.notification_events n
        JOIN zenkai_private.community_gift_recipients r ON r.user_id = n.user_id
        WHERE r.campaign_key = c.campaign_key AND n.event_key = c.campaign_key
          AND n.category = 'social' AND n.destination = '/#recompenses') AS notifications_presentes,
       '/#recompenses' AS destination
FROM zenkai_private.community_gift_campaigns c
WHERE c.campaign_key = 'cadeau-bienvenue-duo-2026-12-08';
