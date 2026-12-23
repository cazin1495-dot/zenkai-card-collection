-- Zenkai Beta 2 : compensation exceptionnelle et lancement Vegetto Blue.
-- Distribution definitive unique : 200000 Zen a chacun des 51 comptes audites.
-- Executer le fichier entier une seule fois. Nouvelle execution refusee sans versement.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

CREATE TEMP TABLE gift_compensation_vegetto_before (
    user_id uuid PRIMARY KEY,
    coins bigint NOT NULL,
    other_fields jsonb NOT NULL
) ON COMMIT DROP;

DO $gift$
DECLARE
    v_campaign constant text := 'compensation-vegetto-200000-zen-2026';
    v_amount constant bigint := 200000;
    v_message constant text := '🎁 Cadeau exceptionnel Zenkai ! Pour nous excuser des récents problèmes d’accès au site et célébrer l’arrivée de notre cinquième carte secrète, nous vous offrons 200 000 Zen ! Merci pour votre patience et votre fidélité. Bonne chance à tous pour vos prochains tirages ! 🔥';
    v_profile public.profiles%ROWTYPE;
    v_expected integer;
    v_inserted integer;
    v_updated integer;
    v_pass integer;
    v_user uuid;
BEGIN
    FOR v_profile IN SELECT p.* FROM public.profiles p ORDER BY p.id FOR UPDATE OF p LOOP
        INSERT INTO pg_temp.gift_compensation_vegetto_before
        VALUES (v_profile.id, v_profile.coins, to_jsonb(v_profile) - 'coins');
    END LOOP;
    SELECT count(*) INTO v_expected FROM pg_temp.gift_compensation_vegetto_before;
    IF v_expected <> 51 OR (SELECT count(*) FROM auth.users) <> v_expected
       OR EXISTS (SELECT 1 FROM auth.users u WHERE NOT EXISTS (
           SELECT 1 FROM pg_temp.gift_compensation_vegetto_before b WHERE b.user_id = u.id)) THEN
        RAISE EXCEPTION 'Nombre de comptes modifie depuis audit : % profils', v_expected;
    END IF;
    IF EXISTS (SELECT 1 FROM zenkai_private.community_gift_campaigns WHERE campaign_key = v_campaign)
       OR EXISTS (SELECT 1 FROM zenkai_private.community_gift_recipients WHERE campaign_key = v_campaign)
       OR EXISTS (SELECT 1 FROM zenkai_private.notification_events WHERE event_key = v_campaign) THEN
        RAISE EXCEPTION 'Campagne deja presente ou donnees preexistantes';
    END IF;

    -- Deux passages : le second ne doit produire aucun versement.
    FOR v_pass IN 1..2 LOOP
        INSERT INTO zenkai_private.community_gift_campaigns
            (campaign_key, distributed_at, recipient_count)
        VALUES (v_campaign, now(), 0)
        ON CONFLICT (campaign_key) DO NOTHING;
        GET DIAGNOSTICS v_inserted = ROW_COUNT;
        IF v_pass = 1 AND v_inserted <> 1 THEN
            RAISE EXCEPTION 'Creation campagne impossible';
        ELSIF v_pass = 2 AND v_inserted <> 0 THEN
            RAISE EXCEPTION 'Protection anti-double versement invalide';
        END IF;
        IF v_inserted = 0 THEN
            CONTINUE;
        END IF;

        INSERT INTO zenkai_private.community_gift_recipients
            (campaign_key, user_id, granted_at)
        SELECT v_campaign, user_id, now() FROM pg_temp.gift_compensation_vegetto_before;
        GET DIAGNOSTICS v_inserted = ROW_COUNT;
        IF v_inserted <> v_expected THEN
            RAISE EXCEPTION 'Nombre de beneficiaires incorrect';
        END IF;

        FOR v_user IN SELECT user_id FROM pg_temp.gift_compensation_vegetto_before ORDER BY user_id LOOP
            UPDATE public.profiles SET coins = coins + v_amount WHERE id = v_user;
            GET DIAGNOSTICS v_updated = ROW_COUNT;
            IF v_updated <> 1 THEN
                RAISE EXCEPTION 'Versement incomplet';
            END IF;
            PERFORM zenkai_private.assert_zen_capacity(v_user);
            PERFORM zenkai_private.enqueue_notification(v_user, v_campaign, 'social', v_message, '/#recompenses');
        END LOOP;

        UPDATE zenkai_private.community_gift_campaigns SET recipient_count = v_expected
        WHERE campaign_key = v_campaign;
    END LOOP;
END;
$gift$;

SET CONSTRAINTS ALL IMMEDIATE;

DO $verify$
DECLARE
    v_campaign constant text := 'compensation-vegetto-200000-zen-2026';
    v_message constant text := '🎁 Cadeau exceptionnel Zenkai ! Pour nous excuser des récents problèmes d’accès au site et célébrer l’arrivée de notre cinquième carte secrète, nous vous offrons 200 000 Zen ! Merci pour votre patience et votre fidélité. Bonne chance à tous pour vos prochains tirages ! 🔥';
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_temp.gift_compensation_vegetto_before b
        LEFT JOIN public.profiles p ON p.id = b.user_id
        WHERE p.id IS NULL OR p.coins IS DISTINCT FROM b.coins + 200000
           OR (to_jsonb(p) - 'coins') IS DISTINCT FROM b.other_fields
    ) THEN
        RAISE EXCEPTION 'Solde incorrect ou autre champ du profil modifie';
    END IF;
    IF (SELECT count(*) FROM zenkai_private.community_gift_recipients WHERE campaign_key = v_campaign) <> 51
       OR (SELECT recipient_count FROM zenkai_private.community_gift_campaigns WHERE campaign_key = v_campaign) IS DISTINCT FROM 51
       OR (SELECT count(*) FROM zenkai_private.notification_events WHERE event_key = v_campaign) <> 51
       OR EXISTS (
           SELECT 1 FROM pg_temp.gift_compensation_vegetto_before b
           WHERE NOT EXISTS (SELECT 1 FROM zenkai_private.community_gift_recipients r
                             WHERE r.campaign_key = v_campaign AND r.user_id = b.user_id)
              OR NOT EXISTS (SELECT 1 FROM zenkai_private.notification_events n
                             WHERE n.event_key = v_campaign AND n.user_id = b.user_id
                               AND n.category = 'social' AND n.message = v_message AND n.destination = '/#recompenses')
       ) THEN
        RAISE EXCEPTION 'Historique ou notifications incorrects';
    END IF;
    RAISE NOTICE 'DISTRIBUTION VALIDEE : 51 versements uniques, 10200000 Zen, 51 notifications, autres champs profils inchanges, contraintes verifiees';
END;
$verify$;

COMMIT;

-- Bilan historique, independant des depenses apres distribution.
SELECT c.campaign_key AS campagne,
       c.recipient_count AS joueurs_recompenses,
       200000::bigint AS zen_par_joueur,
       c.recipient_count * 200000::bigint AS zen_distribues,
       (SELECT count(*) FROM zenkai_private.community_gift_recipients r
        WHERE r.campaign_key = c.campaign_key) AS attributions,
       (SELECT count(*) FROM zenkai_private.notification_events n
        WHERE n.event_key = c.campaign_key AND n.category = 'social'
          AND n.destination = '/#recompenses') AS notifications
FROM zenkai_private.community_gift_campaigns c
WHERE c.campaign_key = 'compensation-vegetto-200000-zen-2026';
