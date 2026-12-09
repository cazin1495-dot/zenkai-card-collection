BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $gift$
DECLARE
    v_campaign constant text :=
        'cadeau-compensation-ralentissements-beta2-2026-12-10';

    v_message constant text :=
        '🎁 Cadeau de compensation Zenkai ! Nous avons rencontré des problèmes de ralentissement et de chargement sur Zenkai Beta 2. Pour nous excuser et vous remercier de votre patience, nous vous offrons 15 000 Zen, 1 Sceau Transcendance et 1 Sceau Duo. Merci de votre fidélité et de votre soutien. Nous continuons à améliorer Zenkai pour vous offrir la meilleure expérience possible ! ❤️';

    p public.profiles%ROWTYPE;
    v_zen bigint;
    v_trans bigint;
    v_duo bigint;
    v_new jsonb;
    v_inserted integer;
    v_count integer := 0;

BEGIN
    -- Verrouiller les profils pendant toute la distribution.
    LOCK TABLE public.profiles
        IN SHARE ROW EXCLUSIVE MODE;

    -- Protection contre une double distribution.
    INSERT INTO zenkai_private.community_gift_campaigns
        (campaign_key, distributed_at, recipient_count)
    VALUES (v_campaign, now(), 0)
    ON CONFLICT (campaign_key) DO NOTHING;

    GET DIAGNOSTICS v_inserted = ROW_COUNT;

    IF v_inserted = 0 THEN
        RAISE EXCEPTION
            'Cette campagne a deja ete distribuee.';
    END IF;

    -- Les 21 comptes doivent toujours etre presents.
    IF (SELECT count(*) FROM public.profiles) <> 21 THEN
        RAISE EXCEPTION
            'Nombre de profils inattendu : %',
            (SELECT count(*) FROM public.profiles);
    END IF;

    -- Distribuer a tous les profils, sans exclusion.
    FOR p IN
        SELECT *
        FROM public.profiles
        ORDER BY id
        FOR UPDATE
    LOOP
        -- Verification du solde existant.
        IF p.coins IS NULL
           OR p.coins < 0
           OR p.coins > 9007199254725991 THEN
            RAISE EXCEPTION
                'Solde Zen invalide pour %',
                p.username;
        END IF;

        -- Verification de l'inventaire.
        IF jsonb_typeof(p.reward_packs)
            IS DISTINCT FROM 'object' THEN
            RAISE EXCEPTION
                'Inventaire invalide pour %',
                p.username;
        END IF;

        -- Verification des stocks Transcendance.
        IF p.reward_packs ? 'sceau_transcendance' THEN
            IF jsonb_typeof(
                p.reward_packs->'sceau_transcendance'
            ) IS DISTINCT FROM 'number'
            OR (p.reward_packs->>'sceau_transcendance')
                !~ '^[0-9]+$' THEN
                RAISE EXCEPTION
                    'Stock Transcendance invalide pour %',
                    p.username;
            END IF;
        END IF;

        -- Verification des stocks Duo.
        IF p.reward_packs ? 'sceau_duo' THEN
            IF jsonb_typeof(
                p.reward_packs->'sceau_duo'
            ) IS DISTINCT FROM 'number'
            OR (p.reward_packs->>'sceau_duo')
                !~ '^[0-9]+$' THEN
                RAISE EXCEPTION
                    'Stock Duo invalide pour %',
                    p.username;
            END IF;
        END IF;

        v_trans := coalesce(
            (p.reward_packs->>'sceau_transcendance')::bigint,
            0
        );

        v_duo := coalesce(
            (p.reward_packs->>'sceau_duo')::bigint,
            0
        );

        IF v_trans < 0
           OR v_trans >= 9007199254740991
           OR v_duo < 0
           OR v_duo >= 9007199254740991 THEN
            RAISE EXCEPTION
                'Stock hors limites pour %',
                p.username;
        END IF;

        -- Calcul des nouvelles ressources.
        v_zen := p.coins::bigint + 15000;

        v_new := jsonb_set(
            jsonb_set(
                p.reward_packs,
                ARRAY['sceau_transcendance'],
                to_jsonb(v_trans + 1),
                true
            ),
            ARRAY['sceau_duo'],
            to_jsonb(v_duo + 1),
            true
        );

        -- Enregistrer le beneficiaire.
        INSERT INTO zenkai_private.community_gift_recipients
            (campaign_key, user_id, granted_at)
        VALUES (v_campaign, p.id, now());

        -- Ajouter les recompenses.
        UPDATE public.profiles
        SET coins = v_zen,
            reward_packs = v_new
        WHERE id = p.id;

        -- Verifier les nouvelles valeurs.
        IF NOT EXISTS (
            SELECT 1
            FROM public.profiles
            WHERE id = p.id
              AND coins = v_zen
              AND reward_packs = v_new
        ) THEN
            RAISE EXCEPTION
                'Attribution incorrecte pour %',
                p.username;
        END IF;

        -- Notification individuelle.
        PERFORM zenkai_private.enqueue_notification(
            p.id,
            v_campaign,
            'social',
            v_message,
            '/#recompenses'
        );

        -- Verifier la notification.
        IF (
            SELECT count(*)
            FROM zenkai_private.notification_events
            WHERE user_id = p.id
              AND event_key = v_campaign
        ) <> 1 THEN
            RAISE EXCEPTION
                'Notification incorrecte pour %',
                p.username;
        END IF;

        v_count := v_count + 1;
    END LOOP;

    IF v_count <> 21 THEN
        RAISE EXCEPTION
            'Distribution incomplete : % beneficiaires',
            v_count;
    END IF;

    UPDATE zenkai_private.community_gift_campaigns
    SET recipient_count = v_count
    WHERE campaign_key = v_campaign;

    RAISE NOTICE
        'CADEAU DE COMPENSATION DISTRIBUE : % beneficiaires',
        v_count;
END;
$gift$;

COMMIT;

-- Verification finale.
SELECT
    c.campaign_key AS campagne,
    c.recipient_count AS beneficiaires,
    15000 AS zen_par_joueur,
    1 AS sceau_transcendance_par_joueur,
    1 AS sceau_duo_par_joueur,
    c.recipient_count * 15000 AS total_zen,
    c.recipient_count AS total_sceaux_transcendance,
    c.recipient_count AS total_sceaux_duo,
    (
        SELECT count(*)
        FROM zenkai_private.notification_events n
        JOIN zenkai_private.community_gift_recipients r
          ON r.user_id = n.user_id
         AND r.campaign_key = c.campaign_key
        WHERE n.event_key = c.campaign_key
    ) AS notifications,
    c.distributed_at AT TIME ZONE 'Europe/Paris'
        AS date_distribution
FROM zenkai_private.community_gift_campaigns c
WHERE c.campaign_key =
    'cadeau-compensation-ralentissements-beta2-2026-12-10';
