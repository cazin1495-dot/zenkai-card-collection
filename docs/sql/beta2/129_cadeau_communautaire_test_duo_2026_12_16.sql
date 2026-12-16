-- Zenkai Beta 2 : DISTRIBUTION DEFINITIVE cadeau communautaire du 16 decembre 2026.
-- 5 Sceaux Duo et 10 000 Zen par compte existant. Aucune carte attribuee.
-- Executer le fichier entier. COMMIT definitif, campagne unique.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $gift$
DECLARE
    v_campaign constant text := 'cadeau-communautaire-test-duo-2026-12-16';
    v_message constant text := '🎁 Cadeau communautaire Zenkai ! Pour tester les ouvertures après la dernière mise à jour, nous vous offrons 5 Sceaux Duo et 10 000 Zen ! Vos sceaux sont disponibles dans vos récompenses et vos Zen ont été crédités directement sur votre solde. Bons tirages à tous !';
    v_expected integer;
    v_duo constant integer := 5;
    v_zen constant bigint := 10000;
    v_user uuid;
    p public.profiles%ROWTYPE;
    v_stock bigint;
    v_new jsonb;
    v_inserted integer;
    v_count integer := 0;
BEGIN
    INSERT INTO zenkai_private.community_gift_campaigns
        (campaign_key, distributed_at, recipient_count)
    VALUES (v_campaign, now(), 0)
    ON CONFLICT (campaign_key) DO NOTHING;
    GET DIAGNOSTICS v_inserted = ROW_COUNT;
    IF v_inserted <> 1 THEN
        RAISE EXCEPTION 'Campagne deja enregistree : aucun nouveau cadeau';
    END IF;

    SELECT count(*) INTO v_expected FROM auth.users;
    IF v_expected <= 0
        OR (SELECT count(*) FROM public.profiles) <> v_expected
        OR EXISTS (SELECT 1 FROM auth.users u WHERE NOT EXISTS
            (SELECT 1 FROM public.profiles p2 WHERE p2.id = u.id)) THEN
        RAISE EXCEPTION 'Comptes ou profils incoherents : refaire les controles';
    END IF;

    IF (SELECT pg_catalog.md5(pg_catalog.btrim(pg_catalog.replace(prosrc, chr(13), ''), E' \n\t'))
        FROM pg_catalog.pg_proc
        WHERE oid = pg_catalog.to_regprocedure('public.redeem_reward_seal(text,uuid)'))
        IS DISTINCT FROM 'd4b13b438b31eda64ef234e5e8e645d4' THEN
        RAISE EXCEPTION 'Moteur des sceaux absent ou different de la migration 119';
    END IF;

    IF (SELECT count(*) FROM public.cards WHERE rarity = 'duo' AND active) <> 66
        OR coalesce(cardinality(zenkai_private.pack_candidates(
            'duo', 'duo'::public.card_rarity, ARRAY[]::text[])), 0) <> 66 THEN
        RAISE EXCEPTION 'Catalogue Duo different des 66 cartes attendues';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_trigger
        WHERE tgrelid = 'public.profiles'::regclass
        AND tgname = 'zen_capacity_profile'
        AND tgenabled IN ('O', 'A')
        AND NOT tgisinternal
        AND tgfoid = to_regprocedure('zenkai_private.check_profile_zen_capacity()')) THEN
        RAISE EXCEPTION 'Protection de capacite Zen absente ou inactive';
    END IF;

    INSERT INTO zenkai_private.community_gift_recipients
        (campaign_key, user_id, granted_at)
    SELECT v_campaign, id, now() FROM auth.users;
    GET DIAGNOSTICS v_inserted = ROW_COUNT;
    IF v_inserted <> v_expected THEN
        RAISE EXCEPTION 'Nombre de destinataires inattendu : %', v_inserted;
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
        IF p.reward_packs ? 'sceau_duo' THEN
            IF jsonb_typeof(p.reward_packs->'sceau_duo') IS DISTINCT FROM 'number'
                OR (p.reward_packs->>'sceau_duo') !~ '^[0-9]+$' THEN
                RAISE EXCEPTION 'Stock de sceaux Duo invalide';
            END IF;
        END IF;
        v_stock := coalesce((p.reward_packs->>'sceau_duo')::bigint, 0);
        IF v_stock < 0 OR v_stock > 9007199254740991 - v_duo THEN
            RAISE EXCEPTION 'Stock de sceaux Duo hors limites';
        END IF;
        IF p.coins IS NULL OR p.coins < 0 OR p.coins > 9007199254740991 - v_zen THEN
            RAISE EXCEPTION 'Solde Zen hors limites';
        END IF;
        v_new := jsonb_set(p.reward_packs, ARRAY['sceau_duo'], to_jsonb(v_stock + v_duo), true);

        UPDATE public.profiles SET reward_packs = v_new, coins = p.coins + v_zen
        WHERE id = v_user;
        GET DIAGNOSTICS v_inserted = ROW_COUNT;
        IF v_inserted <> 1 OR NOT EXISTS (
            SELECT 1 FROM public.profiles p2 WHERE p2.id = v_user
            AND p2.reward_packs = v_new
            AND p2.coins = p.coins + v_zen
            AND (p2.reward_packs - 'sceau_duo') = (p.reward_packs - 'sceau_duo')
            AND (p2.reward_packs->>'sceau_duo')::bigint = v_stock + v_duo
            AND (to_jsonb(p2) - 'coins' - 'reward_packs') = (to_jsonb(p) - 'coins' - 'reward_packs')
        ) THEN
            RAISE EXCEPTION 'Attribution incorrecte ou autre donnee du profil modifiee';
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

    IF v_count <> v_expected
        OR (SELECT count(*) FROM auth.users) <> v_expected
        OR (SELECT count(*) FROM public.profiles) <> v_expected
        OR EXISTS (SELECT 1 FROM auth.users u WHERE NOT EXISTS
            (SELECT 1 FROM zenkai_private.community_gift_recipients r
             WHERE r.campaign_key = v_campaign AND r.user_id = u.id)) THEN
        RAISE EXCEPTION 'Distribution incomplete ou liste des comptes modifiee';
    END IF;
    UPDATE zenkai_private.community_gift_campaigns
    SET recipient_count = v_count WHERE campaign_key = v_campaign;
END;
$gift$;

-- Executer les contraintes differees avant le COMMIT.
SET CONSTRAINTS ALL IMMEDIATE;

SELECT c.campaign_key AS campagne,
       c.recipient_count AS joueurs_beneficiaires,
       5::bigint * c.recipient_count AS sceaux_duo_distribues,
       10000::bigint * c.recipient_count AS zen_distribues,
       (SELECT count(*) FROM zenkai_private.community_gift_recipients r
        WHERE r.campaign_key = c.campaign_key) AS attributions_enregistrees,
       (SELECT count(*) FROM zenkai_private.notification_events n
        JOIN zenkai_private.community_gift_recipients r ON r.user_id = n.user_id
        WHERE r.campaign_key = c.campaign_key AND n.event_key = c.campaign_key
          AND n.category = 'social' AND n.destination = '/#recompenses') AS notifications_enregistrees,
       true AS contraintes_differees_validees,
       'COMMIT - distribution definitive' AS mode
FROM zenkai_private.community_gift_campaigns c
WHERE c.campaign_key = 'cadeau-communautaire-test-duo-2026-12-16';

COMMIT;
