BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $$
DECLARE
    v_campaign text :=
        'cadeau-tizenix-sceau-transcendance-001';

    p public.profiles%ROWTYPE;
    v_stock bigint;

BEGIN
    SELECT * INTO STRICT p
    FROM public.profiles
    WHERE lower(trim(username)) = 'tizenix'
    FOR UPDATE;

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
            AND user_id = p.id
        ) THEN
            RAISE EXCEPTION 'Historique incoherent';
        END IF;

        RAISE NOTICE 'Cadeau deja attribue : aucun doublon';
        RETURN;
    END IF;

    IF cardinality(
        zenkai_private.pack_candidates(
            'shonen',
            'transcendance',
            ARRAY[]::text[]
        )
    ) = 0 THEN
        RAISE EXCEPTION 'Aucune Transcendance disponible';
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
        '🎁 Surprise Tizenix ! L’équipe Zenkai t’offre un Sceau Transcendance pour te remercier de ton soutien ! Découvre 5 cartes, dont une Transcendance garantie, et profite de la nouvelle animation de révélation. Bon tirage à toi !',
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
        RAISE EXCEPTION 'Notification absente';
    END IF;

    RAISE NOTICE 'TIZENIX : SCEAU TRANSCENDANCE ATTRIBUE';
    RAISE NOTICE 'Ancien stock : %', v_stock;
    RAISE NOTICE 'Nouveau stock : %', v_stock + 1;
    RAISE NOTICE 'Notification enregistree';
END;
$$;

COMMIT;
