-- Zenkai Beta 2 : cadeau communautaire exceptionnel de lancement de l'Avent.
-- Une seule distribution aux comptes existants lors de l'attribution.
-- Ne modifie ni les cases de l'Avent, ni les raretes, ni les autres recompenses.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $gift$
DECLARE
    v_campaign constant text := 'cadeau-lancement-avent-2026';
    v_message constant text := '🎄 Pour fêter le lancement du calendrier de l''Avent Zenkai, nous vous offrons 1 Sceau Transcendance et 1 Sceau Duo ! Retrouvez vos deux cadeaux bonus dans vos récompenses. Joyeuses fêtes et bons tirages à tous ! 🎁';
    v_user uuid;
    p public.profiles%ROWTYPE;
    v_key text;
    v_stock bigint;
    v_new jsonb;
    v_rarity public.card_rarity;
    v_enabled timestamptz;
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

    SELECT enabled_at INTO STRICT v_enabled
    FROM zenkai_private.advent_2026_settings WHERE singleton;
    IF zenkai_private.advent_2026_available_through(clock_timestamp(), v_enabled) <= 0 THEN
        RAISE EXCEPTION 'Calendrier non actif';
    END IF;

    IF (SELECT pg_catalog.md5(pg_catalog.btrim(pg_catalog.replace(prosrc, chr(13), ''), E' \n\t'))
        FROM pg_catalog.pg_proc
        WHERE oid = pg_catalog.to_regprocedure('public.redeem_reward_seal(text,uuid)'))
        IS DISTINCT FROM 'b911488460fc3656f3106a4695f44d1f' THEN
        RAISE EXCEPTION 'Moteur des sceaux absent ou different de la migration 054';
    END IF;

    FOREACH v_rarity IN ARRAY ARRAY[
        'commune'::public.card_rarity, 'non_commune'::public.card_rarity,
        'rare'::public.card_rarity, 'epique'::public.card_rarity,
        'transcendance'::public.card_rarity, 'duo'::public.card_rarity
    ] LOOP
        IF coalesce(cardinality(zenkai_private.pack_candidates(
            CASE WHEN v_rarity = 'duo' THEN 'duo' ELSE 'shonen' END,
            v_rarity, ARRAY[]::text[])), 0) = 0 THEN
            RAISE EXCEPTION 'Catalogue insuffisant : %', v_rarity;
        END IF;
    END LOOP;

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
        v_new := p.reward_packs;
        FOREACH v_key IN ARRAY ARRAY['sceau_transcendance', 'sceau_duo'] LOOP
            IF p.reward_packs ? v_key THEN
                IF jsonb_typeof(p.reward_packs->v_key) IS DISTINCT FROM 'number'
                    OR (p.reward_packs->>v_key) !~ '^[0-9]+$' THEN
                    RAISE EXCEPTION 'Stock de sceaux invalide : %', v_key;
                END IF;
            END IF;
            v_stock := coalesce((p.reward_packs->>v_key)::bigint, 0);
            IF v_stock < 0 OR v_stock >= 9007199254740991 THEN
                RAISE EXCEPTION 'Stock hors limites : %', v_key;
            END IF;
            v_new := jsonb_set(v_new, ARRAY[v_key], to_jsonb(v_stock + 1), true);
        END LOOP;

        UPDATE public.profiles SET reward_packs = v_new WHERE id = v_user;
        IF NOT EXISTS (SELECT 1 FROM public.profiles
            WHERE id = v_user AND reward_packs = v_new) THEN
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

-- Bilan historique : ne depend pas du stock restant apres ouverture des sceaux.
SELECT c.campaign_key AS campagne,
       c.distributed_at AS date_distribution,
       c.recipient_count AS joueurs_recompenses,
       c.recipient_count AS sceaux_transcendance_distribues,
       c.recipient_count AS sceaux_duo_distribues,
       2::bigint * c.recipient_count AS total_sceaux_distribues,
       (SELECT count(*) FROM zenkai_private.community_gift_recipients r
        WHERE r.campaign_key = c.campaign_key) AS attributions_enregistrees,
       (SELECT count(*) FROM zenkai_private.notification_events n
        JOIN zenkai_private.community_gift_recipients r ON r.user_id = n.user_id
        WHERE r.campaign_key = c.campaign_key AND n.event_key = c.campaign_key
          AND n.category = 'social' AND n.destination = '/#recompenses') AS notifications_presentes,
       '/#recompenses' AS destination
FROM zenkai_private.community_gift_campaigns c
WHERE c.campaign_key = 'cadeau-lancement-avent-2026';
