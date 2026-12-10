BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
LOCK TABLE public.profiles IN SHARE ROW EXCLUSIVE MODE;
DO $gift$
DECLARE
    v_campaign text := 'giveaway-discord-2026-12-10-2215';
    v_ids uuid[] := ARRAY[
        '77d9636c-b3a5-481c-bc24-c4cb75bfc370',
        '3defc134-a025-4ef8-9aac-c044c3bd08ea',
        '371893c0-90bb-4ef6-8552-0ce65dd8bcff',
        'ab73b52d-391e-4836-8493-b79f132abd76',
        '63854f12-761d-4e3f-b1fd-103535e8ab6f'
    ]::uuid[];
    v_player record;
    v_rewards jsonb;
    v_trans numeric;
    v_duo numeric;
    v_inserted integer;
    v_count integer := 0;
BEGIN
    IF (SELECT count(*) FROM public.profiles WHERE id = ANY(v_ids)) <> 5 THEN
        RAISE EXCEPTION 'Les cinq gagnants sont introuvables';
    END IF;
    INSERT INTO zenkai_private.community_gift_campaigns
        (campaign_key, distributed_at, recipient_count)
    VALUES (v_campaign, now(), 0)
    ON CONFLICT (campaign_key) DO NOTHING;
    GET DIAGNOSTICS v_inserted = ROW_COUNT;
    IF v_inserted <> 1 THEN RAISE EXCEPTION 'Giveaway deja distribue'; END IF;
    FOR v_player IN
        SELECT id, username, coins, reward_packs FROM public.profiles
        WHERE id = ANY(v_ids) ORDER BY id FOR UPDATE
    LOOP
        IF v_player.coins IS NULL OR v_player.coins < 0
           OR v_player.coins > 9007199254740991 - 7500
        THEN RAISE EXCEPTION 'Solde invalide : %', v_player.username; END IF;
        v_rewards := v_player.reward_packs;
        IF jsonb_typeof(v_rewards) IS DISTINCT FROM 'object' THEN
            RAISE EXCEPTION 'Recompenses invalides : %', v_player.username;
        END IF;
        IF v_rewards ? 'sceau_transcendance' AND (
            jsonb_typeof(v_rewards->'sceau_transcendance') IS DISTINCT FROM 'number'
            OR coalesce(v_rewards->>'sceau_transcendance','') !~ '^[0-9]+$'
        ) THEN RAISE EXCEPTION 'Compteur Transcendance invalide'; END IF;
        IF v_rewards ? 'sceau_duo' AND (
            jsonb_typeof(v_rewards->'sceau_duo') IS DISTINCT FROM 'number'
            OR coalesce(v_rewards->>'sceau_duo','') !~ '^[0-9]+$'
        ) THEN RAISE EXCEPTION 'Compteur Duo invalide'; END IF;
        v_trans := coalesce((v_rewards->>'sceau_transcendance')::numeric, 0);
        v_duo := coalesce((v_rewards->>'sceau_duo')::numeric, 0);
        IF v_trans < 0 OR v_trans > 9007199254740991 - 3
           OR v_duo < 0 OR v_duo > 9007199254740991 - 2
        THEN RAISE EXCEPTION 'Compteur hors limites'; END IF;
        v_rewards := jsonb_set(v_rewards,'{sceau_transcendance}',to_jsonb(v_trans + 3),true);
        v_rewards := jsonb_set(v_rewards,'{sceau_duo}',to_jsonb(v_duo + 2),true);
        INSERT INTO zenkai_private.community_gift_recipients
            (campaign_key, user_id, granted_at)
        VALUES (v_campaign, v_player.id, now());
        UPDATE public.profiles SET coins = coins + 7500, reward_packs = v_rewards WHERE id = v_player.id;
        IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_player.id
              AND coins = v_player.coins + 7500 AND reward_packs = v_rewards)
        THEN RAISE EXCEPTION 'Attribution non validee'; END IF;
        PERFORM zenkai_private.enqueue_notification(
            v_player.id,v_campaign,'social'::zenkai_private.notification_category,
            '🎉 Félicitations ! Tu as remporté le giveaway Discord Zenkai ! Tu reçois 7 500 Zen, 3 sceaux Transcendance et 2 sceaux Duo. Bravo et merci pour ta participation !',
            '/#recompenses'
        );
        IF (SELECT count(*) FROM zenkai_private.notification_events
            WHERE user_id = v_player.id AND event_key = v_campaign) <> 1
        THEN RAISE EXCEPTION 'Notification non validee'; END IF;
        v_count := v_count + 1;
        RAISE NOTICE 'GIVEAWAY DISTRIBUE : %', v_player.username;
    END LOOP;
    IF v_count <> 5 THEN RAISE EXCEPTION 'Distribution incomplete'; END IF;
    UPDATE zenkai_private.community_gift_campaigns SET recipient_count = v_count WHERE campaign_key = v_campaign;
END;
$gift$;
SET CONSTRAINTS ALL IMMEDIATE;
COMMIT;
SELECT p.username AS gagnant,7500 AS zen_offerts,3 AS sceaux_transcendance_offerts,2 AS sceaux_duo_offerts,
    p.coins AS nouveau_solde,p.reward_packs->>'sceau_transcendance' AS stock_transcendance,
    p.reward_packs->>'sceau_duo' AS stock_duo,
    r.granted_at AT TIME ZONE 'Europe/Paris' AS distribution_paris
FROM zenkai_private.community_gift_recipients r JOIN public.profiles p ON p.id = r.user_id
WHERE r.campaign_key = 'giveaway-discord-2026-12-10-2215' ORDER BY p.username;
