BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $$
DECLARE
    v_campaign constant text := 'cadeau-compensation-sceau-mythique-2026-12-07';
    v_user uuid;
    p public.profiles%ROWTYPE;
    v_stock bigint;
    v_count integer := 0;
    v_expected integer;
    v_inserted integer;
    v_message constant text := '🎁 Cadeau de compensation ! Pour vous remercier de votre patience durant les derniers correctifs, Zenkai vous offre 1 Sceau Mythique : 5 cartes dont une Mythique garantie. Retrouvez votre cadeau dans vos récompenses. Merci pour votre soutien et bon tirage ! ❤️';
BEGIN
    INSERT INTO zenkai_private.community_gift_campaigns (
        campaign_key, distributed_at, recipient_count
    ) VALUES (v_campaign, now(), 0)
    ON CONFLICT (campaign_key) DO NOTHING;

    GET DIAGNOSTICS v_inserted = ROW_COUNT;
    IF v_inserted = 0 THEN
        RAISE NOTICE 'Campagne deja distribuee : aucun nouveau cadeau';
        RETURN;
    END IF;

    INSERT INTO zenkai_private.community_gift_recipients (
        campaign_key, user_id, granted_at
    )
    SELECT v_campaign, id, now()
    FROM auth.users;

    GET DIAGNOSTICS v_expected = ROW_COUNT;
    IF v_expected = 0 THEN
        RAISE EXCEPTION 'Aucun compte disponible';
    END IF;

    FOR v_user IN
        SELECT user_id
        FROM zenkai_private.community_gift_recipients
        WHERE campaign_key = v_campaign
        ORDER BY user_id
    LOOP
        SELECT * INTO STRICT p
        FROM public.profiles
        WHERE id = v_user
        FOR UPDATE;

        IF jsonb_typeof(p.reward_packs) IS DISTINCT FROM 'object' THEN
            RAISE EXCEPTION 'Inventaire invalide';
        END IF;

        IF p.reward_packs ? 'sceau_mythique' THEN
            IF jsonb_typeof(p.reward_packs->'sceau_mythique') IS DISTINCT FROM 'number'
                OR (p.reward_packs->>'sceau_mythique') !~ '^[0-9]+$' THEN
                RAISE EXCEPTION 'Stock de sceaux invalide';
            END IF;
        END IF;

        v_stock := coalesce((p.reward_packs->>'sceau_mythique')::bigint, 0);
        IF v_stock < 0 OR v_stock >= 9007199254740991 THEN
            RAISE EXCEPTION 'Stock hors limites';
        END IF;

        UPDATE public.profiles
        SET reward_packs = jsonb_set(
            reward_packs, '{sceau_mythique}', to_jsonb(v_stock + 1), true
        )
        WHERE id = v_user;

        PERFORM zenkai_private.enqueue_notification(
            v_user, v_campaign, 'social', v_message, '/#recompenses'
        );

        IF NOT EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = v_user
              AND reward_packs = jsonb_set(
                  p.reward_packs, '{sceau_mythique}', to_jsonb(v_stock + 1), true
              )
        ) THEN
            RAISE EXCEPTION 'Attribution incorrecte';
        END IF;

        IF (SELECT count(*) FROM zenkai_private.notification_events
            WHERE user_id = v_user AND event_key = v_campaign) <> 1
            OR NOT EXISTS (
                SELECT 1 FROM zenkai_private.notification_events
                WHERE user_id = v_user AND event_key = v_campaign
                  AND category = 'social' AND destination = '/#recompenses'
                  AND message = v_message
            ) THEN
            RAISE EXCEPTION 'Notification incorrecte';
        END IF;

        v_count := v_count + 1;
    END LOOP;

    IF v_count <> v_expected THEN
        RAISE EXCEPTION 'Distribution incomplete';
    END IF;

    UPDATE zenkai_private.community_gift_campaigns
    SET recipient_count = v_count
    WHERE campaign_key = v_campaign;

    RAISE NOTICE 'JOUEURS RECOMPENSES : %', v_count;
    RAISE NOTICE 'SCEAUX MYTHIQUES DISTRIBUES : %', v_count;
    RAISE NOTICE 'NOTIFICATIONS ENREGISTREES : %', v_count;
END;
$$;

COMMIT;

-- Bilan historique de la campagne, meme si les sceaux ont deja ete ouverts.
SELECT
    c.campaign_key AS campagne,
    c.distributed_at AS date_distribution,
    c.recipient_count AS joueurs_recompenses,
    c.recipient_count AS sceaux_mythiques_distribues,
    (SELECT count(*) FROM zenkai_private.community_gift_recipients r
     WHERE r.campaign_key = c.campaign_key) AS attributions_enregistrees,
    (SELECT count(*) FROM zenkai_private.notification_events n
     JOIN zenkai_private.community_gift_recipients r ON r.user_id = n.user_id
     WHERE r.campaign_key = c.campaign_key
       AND n.event_key = c.campaign_key
       AND n.category = 'social'
       AND n.destination = '/#recompenses') AS notifications_presentes,
    '/#recompenses' AS destination
FROM zenkai_private.community_gift_campaigns c
WHERE c.campaign_key = 'cadeau-compensation-sceau-mythique-2026-12-07';
