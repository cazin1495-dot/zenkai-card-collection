BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $$
DECLARE
    v_campaign text :=
        'giveaway-aquaelli-transcendance-2026-12-07';

    p public.profiles%ROWTYPE;
    v_stock bigint;
    v_inserted integer;

BEGIN
    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE username = 'Aquaelli'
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

    INSERT INTO zenkai_private.community_gift_recipients (
        campaign_key, user_id, granted_at
    )
    VALUES (v_campaign, p.id, now());

    UPDATE public.profiles
    SET reward_packs = jsonb_set(
        reward_packs,
        '{sceau_transcendance}',
        to_jsonb(v_stock + 1),
        true
    )
    WHERE id = p.id;

    PERFORM zenkai_private.enqueue_notification(
        p.id,
        v_campaign,
        'social',
        '🎉 Félicitations Aquaelli ! Tu as remporté le giveaway Zenkai et tu gagnes 1 Sceau Transcendance ! Ton sceau contient 5 cartes garanties, dont une Transcendance en dernière carte. Retrouve ta récompense dans tes boosters de récompense. Merci pour ta participation et bon tirage ! ❤️',
        NULL
    );

    IF NOT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = p.id
        AND reward_packs = jsonb_set(
            p.reward_packs,
            '{sceau_transcendance}',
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

    UPDATE zenkai_private.community_gift_campaigns
    SET recipient_count = 1
    WHERE campaign_key = v_campaign;

    RAISE NOTICE 'Aquaelli : Sceau Transcendance % -> %',
        v_stock, v_stock + 1;

END;
$$;

COMMIT;
