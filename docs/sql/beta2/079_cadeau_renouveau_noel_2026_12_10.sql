BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $gift$
DECLARE
    v_campaign constant text := 'cadeau-renouveau-noel-2026-12-10';
    v_message constant text := '🎄 Pour célébrer le renouvellement des 8 cartes exclusives de Noël, Zenkai vous offre 10 000 Zen ! Merci pour votre soutien et votre fidélité. Profitez bien de la magie des fêtes ! 🎁';
    p public.profiles%ROWTYPE;
    v_zen bigint;
    v_inserted integer;
    v_expected integer;
    v_count integer := 0;
BEGIN
    LOCK TABLE public.profiles IN SHARE ROW EXCLUSIVE MODE;
    SELECT count(*) INTO v_expected FROM public.profiles;
    IF v_expected = 0 THEN
        RAISE EXCEPTION 'Aucun profil trouve';
    END IF;

    INSERT INTO zenkai_private.community_gift_campaigns
        (campaign_key, distributed_at, recipient_count)
    VALUES (v_campaign, now(), 0)
    ON CONFLICT (campaign_key) DO NOTHING;
    GET DIAGNOSTICS v_inserted = ROW_COUNT;
    IF v_inserted <> 1 THEN
        RAISE EXCEPTION 'Cette campagne a deja ete distribuee';
    END IF;

    FOR p IN SELECT * FROM public.profiles ORDER BY id FOR UPDATE LOOP
        IF p.coins IS NULL OR p.coins < 0 OR p.coins > 9007199254730991 THEN
            RAISE EXCEPTION 'Solde Zen invalide pour %', p.username;
        END IF;
        v_zen := p.coins::bigint + 10000;
        INSERT INTO zenkai_private.community_gift_recipients
            (campaign_key, user_id, granted_at)
        VALUES (v_campaign, p.id, now());

        UPDATE public.profiles SET coins = v_zen WHERE id = p.id;
        GET DIAGNOSTICS v_inserted = ROW_COUNT;
        IF v_inserted <> 1 OR NOT EXISTS (
            SELECT 1 FROM public.profiles WHERE id = p.id
            AND coins = v_zen
            AND reward_packs IS NOT DISTINCT FROM p.reward_packs
        ) THEN
            RAISE EXCEPTION 'Attribution incorrecte pour %', p.username;
        END IF;

        PERFORM zenkai_private.enqueue_notification(
            p.id, v_campaign, 'social', v_message, '/#recompenses');
        IF (SELECT count(*) FROM zenkai_private.notification_events
            WHERE user_id = p.id AND event_key = v_campaign) <> 1 THEN
            RAISE EXCEPTION 'Notification incorrecte pour %', p.username;
        END IF;
        v_count := v_count + 1;
    END LOOP;

    IF v_count <> v_expected OR (SELECT count(*) FROM zenkai_private.community_gift_recipients
        WHERE campaign_key = v_campaign) <> v_expected THEN
        RAISE EXCEPTION 'Distribution incomplete';
    END IF;
    UPDATE zenkai_private.community_gift_campaigns
    SET recipient_count = v_count WHERE campaign_key = v_campaign;
    RAISE NOTICE 'CADEAU NOEL DISTRIBUE : % beneficiaires', v_count;
END;
$gift$;
COMMIT;

SELECT c.campaign_key AS campagne,
       c.recipient_count AS beneficiaires,
       10000 AS zen_par_joueur,
       c.recipient_count::bigint * 10000 AS total_zen,
       (SELECT count(*) FROM zenkai_private.notification_events n
        JOIN zenkai_private.community_gift_recipients r
          ON r.user_id = n.user_id AND r.campaign_key = c.campaign_key
        WHERE n.event_key = c.campaign_key) AS notifications,
       c.distributed_at AT TIME ZONE 'Europe/Paris' AS date_distribution
FROM zenkai_private.community_gift_campaigns c
WHERE c.campaign_key = 'cadeau-renouveau-noel-2026-12-10';
