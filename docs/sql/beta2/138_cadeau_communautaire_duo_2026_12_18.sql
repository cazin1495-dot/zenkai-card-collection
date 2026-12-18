-- Zenkai Beta 2 : 5 Sceaux Duo par compte. Distribution definitive.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
DO $gift$
DECLARE
    v_campaign constant text := 'cadeau-communautaire-duo-2026-12-18';
    v_message constant text := '🎁 Pour célébrer l’arrivée des nouvelles cartes Duo, nous vous offrons 5 Sceaux Duo ! Retrouvez vos cadeaux dans vos récompenses. Merci pour votre soutien et bons tirages à tous !';
    p public.profiles%ROWTYPE;
    v_user uuid;
    v_stock bigint;
    v_new jsonb;
    v_inserted integer;
    v_count integer := 0;
BEGIN
    INSERT INTO zenkai_private.community_gift_campaigns (campaign_key, distributed_at, recipient_count)
    VALUES (v_campaign, now(), 0) ON CONFLICT (campaign_key) DO NOTHING;
    GET DIAGNOSTICS v_inserted = ROW_COUNT;
    IF v_inserted <> 1 THEN RAISE EXCEPTION 'Campagne deja distribuee'; END IF;
    IF (SELECT count(*) FROM auth.users) <> 48 OR (SELECT count(*) FROM public.profiles) <> 48
       OR EXISTS (SELECT 1 FROM auth.users u WHERE NOT EXISTS (SELECT 1 FROM public.profiles p2 WHERE p2.id=u.id))
    THEN RAISE EXCEPTION 'Liste des comptes incoherente'; END IF;
    IF (SELECT md5(btrim(replace(prosrc, chr(13), ''), E' \n\t')) FROM pg_proc WHERE oid=to_regprocedure('public.redeem_reward_seal(text,uuid)')) IS DISTINCT FROM 'd4b13b438b31eda64ef234e5e8e645d4'
    THEN RAISE EXCEPTION 'Moteur des sceaux different'; END IF;
    IF (SELECT count(*) FROM public.cards WHERE active AND rarity='duo' AND NOT is_transcendance AND NOT is_custom_transcendance AND 'duo'=ANY(draw_packs) AND lower(id) NOT LIKE 'noel-%') <> 69
    THEN RAISE EXCEPTION 'Catalogue Duo incorrect'; END IF;
    INSERT INTO zenkai_private.community_gift_recipients (campaign_key,user_id,granted_at)
    SELECT v_campaign,id,now() FROM auth.users;
    GET DIAGNOSTICS v_inserted = ROW_COUNT;
    IF v_inserted <> 48 THEN RAISE EXCEPTION 'Destinataires incorrects'; END IF;
    FOR v_user IN SELECT user_id FROM zenkai_private.community_gift_recipients WHERE campaign_key=v_campaign ORDER BY user_id LOOP
        SELECT * INTO STRICT p FROM public.profiles WHERE id=v_user FOR UPDATE;
        IF jsonb_typeof(p.reward_packs) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Inventaire invalide'; END IF;
        IF p.reward_packs ? 'sceau_duo' AND (jsonb_typeof(p.reward_packs->'sceau_duo') IS DISTINCT FROM 'number' OR (p.reward_packs->>'sceau_duo') !~ '^[0-9]+$') THEN RAISE EXCEPTION 'Stock invalide'; END IF;
        v_stock := coalesce((p.reward_packs->>'sceau_duo')::bigint,0);
        IF v_stock < 0 OR v_stock > 9007199254740991 - 5 THEN RAISE EXCEPTION 'Stock hors limites'; END IF;
        v_new := jsonb_set(p.reward_packs,ARRAY['sceau_duo'],to_jsonb(v_stock+5),true);
        UPDATE public.profiles SET reward_packs=v_new WHERE id=v_user;
        GET DIAGNOSTICS v_inserted = ROW_COUNT;
        IF v_inserted <> 1 OR NOT EXISTS (SELECT 1 FROM public.profiles p2 WHERE p2.id=v_user AND p2.reward_packs=v_new AND (p2.reward_packs-'sceau_duo')=(p.reward_packs-'sceau_duo') AND (p2.reward_packs->>'sceau_duo')::bigint=v_stock+5 AND (to_jsonb(p2)-'reward_packs')=(to_jsonb(p)-'reward_packs')) THEN RAISE EXCEPTION 'Attribution incorrecte ou profil modifie'; END IF;
        PERFORM zenkai_private.enqueue_notification(v_user,v_campaign,'social',v_message,'/#recompenses');
        IF (SELECT count(*) FROM zenkai_private.notification_events WHERE user_id=v_user AND event_key=v_campaign) <> 1 OR NOT EXISTS (SELECT 1 FROM zenkai_private.notification_events WHERE user_id=v_user AND event_key=v_campaign AND category='social' AND destination='/#recompenses' AND message=v_message) THEN RAISE EXCEPTION 'Notification incorrecte'; END IF;
        v_count := v_count+1;
    END LOOP;
    IF v_count <> 48 OR (SELECT count(*) FROM auth.users) <> 48 OR (SELECT count(*) FROM public.profiles) <> 48 OR EXISTS (SELECT 1 FROM auth.users u WHERE NOT EXISTS (SELECT 1 FROM zenkai_private.community_gift_recipients r WHERE r.campaign_key=v_campaign AND r.user_id=u.id)) THEN RAISE EXCEPTION 'Distribution incomplete'; END IF;
    UPDATE zenkai_private.community_gift_campaigns SET recipient_count=v_count WHERE campaign_key=v_campaign;
END;
$gift$;
SET CONSTRAINTS ALL IMMEDIATE;
COMMIT;
SELECT c.campaign_key AS campagne,
 c.distributed_at AT TIME ZONE 'Europe/Paris' AS date_distribution_paris,
 c.recipient_count AS joueurs_beneficiaires,
 5::bigint*c.recipient_count AS sceaux_duo_distribues,
 (SELECT count(*) FROM zenkai_private.community_gift_recipients r WHERE r.campaign_key=c.campaign_key) AS attributions_enregistrees,
 (SELECT count(*) FROM zenkai_private.notification_events n JOIN zenkai_private.community_gift_recipients r ON r.user_id=n.user_id WHERE r.campaign_key=c.campaign_key AND n.event_key=c.campaign_key AND n.category='social' AND n.destination='/#recompenses') AS notifications_enregistrees,
 'COMMIT - DISTRIBUTION DEFINITIVE' AS mode
FROM zenkai_private.community_gift_campaigns c
WHERE c.campaign_key='cadeau-communautaire-duo-2026-12-18';
