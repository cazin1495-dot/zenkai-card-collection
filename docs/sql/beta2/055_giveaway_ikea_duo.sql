-- Zenkai Beta 2 : giveaway Duo Ikea, attribution definitive.
BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $$
DECLARE
    v_campaign text :=
        'giveaway-ikea-duo-2026-12-07';

    p public.profiles%ROWTYPE;
    v_stock bigint;
    v_inserted integer;

BEGIN
    -- Verifier que le moteur Sceau Duo valide est bien installe.
    IF (SELECT pg_catalog.md5(pg_catalog.btrim(pg_catalog.replace(prosrc, chr(13), ''), E' \n\t'))
        FROM pg_catalog.pg_proc
        WHERE oid = pg_catalog.to_regprocedure('public.redeem_reward_seal(text,uuid)'))
        IS DISTINCT FROM 'b911488460fc3656f3106a4695f44d1f' THEN
        RAISE EXCEPTION 'Moteur Sceau Duo absent ou different de la migration 054';
    END IF;

    IF cardinality(zenkai_private.pack_candidates('duo', 'duo', ARRAY[]::text[])) = 0 THEN
        RAISE EXCEPTION 'Aucune carte Duo eligible';
    END IF;

    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE username = 'Ikea'
    FOR UPDATE;

    INSERT INTO zenkai_private.community_gift_campaigns (
        campaign_key, distributed_at, recipient_count
    )
    VALUES (v_campaign, now(), 0)
    ON CONFLICT (campaign_key) DO NOTHING;

    GET DIAGNOSTICS v_inserted = ROW_COUNT;

    IF v_inserted = 0 THEN
        RAISE NOTICE 'Cadeau deja attribue';
        RETURN;
    END IF;

    IF jsonb_typeof(p.reward_packs)
        IS DISTINCT FROM 'object' THEN
        RAISE EXCEPTION 'Inventaire invalide';
    END IF;

    IF p.reward_packs ? 'sceau_duo' THEN
        IF jsonb_typeof(
            p.reward_packs->'sceau_duo'
        ) IS DISTINCT FROM 'number'
        OR (p.reward_packs->>'sceau_duo')
            !~ '^[0-9]+$' THEN
            RAISE EXCEPTION 'Stock invalide';
        END IF;
    END IF;

    v_stock := coalesce(
        (p.reward_packs->>'sceau_duo')::bigint,
        0
    );

    IF v_stock < 0 OR v_stock >= 9007199254740991 THEN
        RAISE EXCEPTION 'Stock hors limites';
    END IF;

    INSERT INTO zenkai_private.community_gift_recipients (
        campaign_key, user_id, granted_at
    )
    VALUES (v_campaign, p.id, now());

    UPDATE public.profiles
    SET reward_packs = jsonb_set(
        reward_packs,
        '{sceau_duo}',
        to_jsonb(v_stock + 1),
        true
    )
    WHERE id = p.id;

    PERFORM zenkai_private.enqueue_notification(
        p.id,
        v_campaign,
        'social',
        '🎉 Félicitations Ikea ! Tu as remporté le giveaway Duo de Zenkai ! Tu gagnes 1 Sceau Duo ! Ton sceau contient 5 cartes garanties, dont une carte Duo en dernière position. Clique sur cette notification pour retrouver ta récompense dans tes boosters de récompense. Merci pour ta participation et bon tirage ! ❤️',
        '/#recompenses'
    );

    IF NOT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = p.id
        AND reward_packs = jsonb_set(
            p.reward_packs,
            '{sceau_duo}',
            to_jsonb(v_stock + 1),
            true
        )
    ) THEN
        RAISE EXCEPTION 'Attribution incorrecte';
    END IF;

    IF (
        SELECT count(*)
        FROM zenkai_private.notification_events
        WHERE user_id = p.id
        AND event_key = v_campaign
    ) <> 1 THEN
        RAISE EXCEPTION 'Notification incorrecte';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM zenkai_private.notification_events
        WHERE user_id = p.id
        AND event_key = v_campaign
        AND category = 'social'
        AND destination = '/#recompenses'
    ) THEN
        RAISE EXCEPTION 'Destination incorrecte';
    END IF;

    UPDATE zenkai_private.community_gift_campaigns
    SET recipient_count = 1
    WHERE campaign_key = v_campaign;

    RAISE NOTICE 'Ikea : Sceau Duo % -> %',
        v_stock, v_stock + 1;

END;
$$;

-- Verification de l attribution avant validation definitive.
SELECT p.username, c.recipient_count AS sceaux_distribues,
       p.reward_packs->>'sceau_duo' AS stock_actuel,
       e.destination
FROM zenkai_private.community_gift_campaigns c
JOIN zenkai_private.community_gift_recipients r ON r.campaign_key = c.campaign_key
JOIN public.profiles p ON p.id = r.user_id
JOIN zenkai_private.notification_events e ON e.user_id = p.id AND e.event_key = c.campaign_key
WHERE c.campaign_key = 'giveaway-ikea-duo-2026-12-07';

COMMIT;
