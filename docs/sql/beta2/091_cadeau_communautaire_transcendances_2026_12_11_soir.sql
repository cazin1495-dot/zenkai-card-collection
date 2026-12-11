-- Archive reconstituee depuis la migration 089.
-- Zenkai Beta 2 - Migration 091.
-- Cadeau communautaire du 11 decembre 2026.
-- Distribution validee a 19h10, heure de Paris.
-- 39 beneficiaires, 78 Sceaux Transcendance, 39 notifications.
-- ARCHIVE HISTORIQUE : DEJA EXECUTEE EN PRODUCTION.

BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $gift$
DECLARE
    v_campaign constant text :=
        'cadeau-communautaire-transcendances-2026-12-11-soir';

    v_message constant text :=
        '🎁 Zenkai vous offre 2 Sceaux Transcendance supplémentaires ! Retrouvez vos cadeaux dans vos récompenses. Bons tirages à toutes et à tous ! 🔥';

    v_profile public.profiles%ROWTYPE;
    v_trans bigint;
    v_new jsonb;
    v_inserted integer;
    v_count integer := 0;
    v_expected integer;

BEGIN
    LOCK TABLE public.profiles
        IN SHARE ROW EXCLUSIVE MODE;

    -- Protection contre une double distribution.
    INSERT INTO zenkai_private.community_gift_campaigns
        (campaign_key, distributed_at, recipient_count)
    VALUES (v_campaign, now(), 0)
    ON CONFLICT (campaign_key) DO NOTHING;

    GET DIAGNOSTICS v_inserted = ROW_COUNT;

    IF v_inserted <> 1 THEN
        RAISE EXCEPTION 'Campagne deja distribuee';
    END IF;

    -- Verification du moteur des sceaux.
    IF (
        SELECT md5(btrim(replace(prosrc, chr(13), ''), E' \n\t'))
        FROM pg_proc
        WHERE oid = to_regprocedure(
            'public.redeem_reward_seal(text,uuid)'
        )
    ) IS DISTINCT FROM
        'b911488460fc3656f3106a4695f44d1f'
    THEN
        RAISE EXCEPTION 'Moteur des sceaux non conforme';
    END IF;

    -- Verification des 35 Transcendances.
    IF cardinality(
        zenkai_private.pack_candidates(
            'shonen',
            'transcendance',
            ARRAY[]::text[]
        )
    ) IS DISTINCT FROM 35 THEN
        RAISE EXCEPTION 'Catalogue Transcendance inattendu';
    END IF;

    SELECT count(*) INTO v_expected
    FROM public.profiles;

    IF v_expected = 0 THEN
        RAISE EXCEPTION 'Aucun joueur a recompenser';
    END IF;

    -- Verification des comptes et profils.
    IF EXISTS (
        SELECT 1 FROM auth.users u
        WHERE NOT EXISTS (
            SELECT 1 FROM public.profiles pr
            WHERE pr.id = u.id
        )
    ) THEN
        RAISE EXCEPTION 'Compte sans profil';
    END IF;

    -- Distribution a tous les joueurs.
    FOR v_profile IN
        SELECT pr.*
        FROM public.profiles pr
        ORDER BY pr.id
        FOR UPDATE
    LOOP
        IF jsonb_typeof(v_profile.reward_packs)
            IS DISTINCT FROM 'object' THEN
            RAISE EXCEPTION 'Inventaire invalide';
        END IF;

        IF v_profile.reward_packs ? 'sceau_transcendance' THEN
            IF jsonb_typeof(
                v_profile.reward_packs->'sceau_transcendance'
            ) IS DISTINCT FROM 'number'
            OR (v_profile.reward_packs->>'sceau_transcendance')
                !~ '^[0-9]+$' THEN
                RAISE EXCEPTION 'Stock Transcendance invalide';
            END IF;
        END IF;

        v_trans := coalesce(
            (v_profile.reward_packs->>'sceau_transcendance')::bigint,
            0
        );

        IF v_trans < 0
           OR v_trans > 9007199254740989 THEN
            RAISE EXCEPTION 'Stock hors limites';
        END IF;

        -- Ajouter exactement 2 Sceaux Transcendance.
        v_new := jsonb_set(
            v_profile.reward_packs,
            ARRAY['sceau_transcendance'],
            to_jsonb(v_trans + 2),
            true
        );

        INSERT INTO zenkai_private.community_gift_recipients
            (campaign_key, user_id, granted_at)
        VALUES (v_campaign, v_profile.id, now());

        UPDATE public.profiles
        SET reward_packs = v_new
        WHERE id = v_profile.id;

        -- Verification de l'attribution.
        IF NOT EXISTS (
            SELECT 1
            FROM public.profiles pr
            WHERE pr.id = v_profile.id
              AND pr.reward_packs = v_new
              AND pr.coins IS NOT DISTINCT FROM v_profile.coins
        ) THEN
            RAISE EXCEPTION 'Attribution incorrecte';
        END IF;

        -- Notification individuelle.
        PERFORM zenkai_private.enqueue_notification(
            v_profile.id,
            v_campaign,
            'social',
            v_message,
            '/#recompenses'
        );

        -- Verification de la notification.
        IF (
            SELECT count(*)
            FROM zenkai_private.notification_events n
            WHERE n.user_id = v_profile.id
              AND n.event_key = v_campaign
        ) <> 1 OR NOT EXISTS (
            SELECT 1
            FROM zenkai_private.notification_events n
            WHERE n.user_id = v_profile.id
              AND n.event_key = v_campaign
              AND n.category::text = 'social'
              AND n.message = v_message
              AND n.destination = '/#recompenses'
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
END;
$gift$;

-- Bilan de la distribution.
SELECT
    c.campaign_key AS campagne,
    c.recipient_count AS beneficiaires,
    2 AS sceaux_par_joueur,
    c.recipient_count * 2 AS total_sceaux_transcendance,
    0 AS zen_distribues,
    0 AS sceaux_duo_distribues,
    (
        SELECT count(*)
        FROM zenkai_private.community_gift_recipients r
        WHERE r.campaign_key = c.campaign_key
    ) AS attributions,
    (
        SELECT count(*)
        FROM zenkai_private.notification_events n
        JOIN zenkai_private.community_gift_recipients r
          ON r.user_id = n.user_id
         AND r.campaign_key = c.campaign_key
        WHERE n.event_key = c.campaign_key
    ) AS notifications
FROM zenkai_private.community_gift_campaigns c
WHERE c.campaign_key =
    'cadeau-communautaire-transcendances-2026-12-11-soir';

COMMIT;