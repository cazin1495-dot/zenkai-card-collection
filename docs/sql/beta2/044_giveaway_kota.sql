BEGIN;

SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
    v_user uuid :=
        'd182c852-fa56-479c-a86a-4ffe8173f43f';

    v_campaign text :=
        'giveaway-kota-sceau-transcendance-001';

    p public.profiles%ROWTYPE;
    v_stock bigint;

BEGIN
    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE id = v_user
    FOR UPDATE;

    IF lower(trim(p.username)) <> 'kota' THEN
        RAISE EXCEPTION 'Compte incorrect';
    END IF;

    IF to_regprocedure(
        'public.redeem_reward_seal(text,uuid)'
    ) IS NULL THEN
        RAISE EXCEPTION 'Moteur des sceaux absent';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM zenkai_private.community_gift_campaigns
        WHERE campaign_key = v_campaign
    ) THEN
        IF NOT EXISTS (
            SELECT 1
            FROM zenkai_private.community_gift_recipients
            WHERE campaign_key = v_campaign
              AND user_id = v_user
        ) THEN
            RAISE EXCEPTION 'Historique incoherent';
        END IF;

        RAISE NOTICE 'Gain deja attribue : aucun doublon';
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

    INSERT INTO zenkai_private.community_gift_campaigns (
        campaign_key,
        distributed_at,
        recipient_count
    )
    VALUES (v_campaign, now(), 1);

    INSERT INTO zenkai_private.community_gift_recipients (
        campaign_key,
        user_id,
        granted_at
    )
    VALUES (v_campaign, v_user, now());

    UPDATE public.profiles
    SET reward_packs = jsonb_set(
        reward_packs,
        '{sceau_transcendance}',
        to_jsonb(v_stock + 1),
        true
    )
    WHERE id = v_user;

    PERFORM zenkai_private.enqueue_notification(
        v_user,
        v_campaign,
        'social',
        '🎉 Félicitations Kota ! Tu as remporté le giveaway Zenkai ! Ton Sceau Transcendance a été ajouté à tes boosters de récompense. Profite de tes 5 cartes, dont une Transcendance garantie !',
        NULL
    );

    IF NOT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = v_user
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
        WHERE user_id = v_user
          AND event_key = v_campaign
    ) <> 1 THEN
        RAISE EXCEPTION 'Notification absente';
    END IF;

    RAISE NOTICE 'KOTA : SCEAU TRANSCENDANCE ATTRIBUE';
    RAISE NOTICE 'Ancien stock : %', v_stock;
    RAISE NOTICE 'Nouveau stock : %', v_stock + 1;
    RAISE NOTICE 'Notification enregistree';
END;
$$;

COMMIT;
