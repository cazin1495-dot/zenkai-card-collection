-- Zenkai Beta 2 : cadeau personnel de Loupillon.
-- Distribution definitive unique de 500000 Zen. Executer le fichier entier une seule fois.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

CREATE TEMP TABLE gift_loupillon_before (
    user_id uuid PRIMARY KEY,
    coins bigint NOT NULL,
    other_fields jsonb NOT NULL
) ON COMMIT DROP;

DO $gift$
DECLARE
    v_campaign constant text := 'cadeau-loupillon-500000-zen-2026';
    v_user constant uuid := '1a76cd3b-9a46-4626-9c8c-0d0cb9a36154';
    v_amount constant bigint := 500000;
    v_message constant text := '🎁 Félicitations Loupillon ! L''équipe Zenkai t''offre 500 000 Zen. Profite bien de ton cadeau et bonne chance pour tes prochains tirages ! 🔥';
    v_profile public.profiles%ROWTYPE;
    v_rows integer;
    v_pass integer;
BEGIN
    SELECT * INTO STRICT v_profile FROM public.profiles
    WHERE id = v_user FOR UPDATE;
    IF lower(v_profile.username) IS DISTINCT FROM 'loupillon'
       OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id = v_user) THEN
        RAISE EXCEPTION 'Identite du beneficiaire incorrecte';
    END IF;
    INSERT INTO pg_temp.gift_loupillon_before
    VALUES (v_user, v_profile.coins, to_jsonb(v_profile) - 'coins');

    IF EXISTS (SELECT 1 FROM zenkai_private.community_gift_campaigns WHERE campaign_key = v_campaign)
       OR EXISTS (SELECT 1 FROM zenkai_private.community_gift_recipients WHERE campaign_key = v_campaign)
       OR EXISTS (SELECT 1 FROM zenkai_private.notification_events WHERE event_key = v_campaign) THEN
        RAISE EXCEPTION 'Campagne deja presente ou donnees preexistantes';
    END IF;

    FOR v_pass IN 1..2 LOOP
        INSERT INTO zenkai_private.community_gift_campaigns
            (campaign_key, distributed_at, recipient_count)
        VALUES (v_campaign, now(), 0)
        ON CONFLICT (campaign_key) DO NOTHING;
        GET DIAGNOSTICS v_rows = ROW_COUNT;
        IF v_pass = 1 AND v_rows <> 1 THEN
            RAISE EXCEPTION 'Creation campagne impossible';
        ELSIF v_pass = 2 AND v_rows <> 0 THEN
            RAISE EXCEPTION 'Protection anti-double versement invalide';
        END IF;
        IF v_rows = 0 THEN CONTINUE; END IF;

        INSERT INTO zenkai_private.community_gift_recipients
            (campaign_key, user_id, granted_at)
        VALUES (v_campaign, v_user, now());
        UPDATE public.profiles SET coins = coins + v_amount WHERE id = v_user;
        GET DIAGNOSTICS v_rows = ROW_COUNT;
        IF v_rows <> 1 THEN RAISE EXCEPTION 'Versement incomplet'; END IF;
        PERFORM zenkai_private.assert_zen_capacity(v_user);
        PERFORM zenkai_private.enqueue_notification(v_user, v_campaign, 'social', v_message, '/#recompenses');
        UPDATE zenkai_private.community_gift_campaigns SET recipient_count = 1
        WHERE campaign_key = v_campaign;
    END LOOP;
END;
$gift$;

SET CONSTRAINTS ALL IMMEDIATE;

DO $verify$
DECLARE
    v_campaign constant text := 'cadeau-loupillon-500000-zen-2026';
    v_user constant uuid := '1a76cd3b-9a46-4626-9c8c-0d0cb9a36154';
    v_message constant text := '🎁 Félicitations Loupillon ! L''équipe Zenkai t''offre 500 000 Zen. Profite bien de ton cadeau et bonne chance pour tes prochains tirages ! 🔥';
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_temp.gift_loupillon_before b
        JOIN public.profiles p ON p.id = b.user_id
        WHERE p.id = v_user AND p.coins = b.coins + 500000
          AND (to_jsonb(p) - 'coins') = b.other_fields
    ) THEN RAISE EXCEPTION 'Solde incorrect ou autre champ du profil modifie'; END IF;
    IF (SELECT recipient_count FROM zenkai_private.community_gift_campaigns WHERE campaign_key = v_campaign) IS DISTINCT FROM 1
       OR (SELECT count(*) FROM zenkai_private.community_gift_recipients WHERE campaign_key = v_campaign) <> 1
       OR NOT EXISTS (SELECT 1 FROM zenkai_private.community_gift_recipients WHERE campaign_key = v_campaign AND user_id = v_user)
       OR (SELECT count(*) FROM zenkai_private.notification_events WHERE event_key = v_campaign) <> 1
       OR NOT EXISTS (SELECT 1 FROM zenkai_private.notification_events WHERE event_key = v_campaign AND user_id = v_user AND category = 'social' AND message = v_message AND destination = '/#recompenses') THEN
        RAISE EXCEPTION 'Historique ou notification incorrects';
    END IF;
    RAISE NOTICE 'DISTRIBUTION VALIDEE : 500000 Zen, 1 beneficiaire, 1 notification, protection anti-double, autres champs du profil inchanges';
END;
$verify$;

COMMIT;

-- Bilan historique, independant des depenses apres distribution.
SELECT c.campaign_key AS campagne,
       p.username,
       c.recipient_count AS beneficiaires,
       500000::bigint AS zen_distribues,
       (SELECT count(*) FROM zenkai_private.community_gift_recipients r
        WHERE r.campaign_key = c.campaign_key AND r.user_id = p.id) AS attributions,
       (SELECT count(*) FROM zenkai_private.notification_events n
        WHERE n.event_key = c.campaign_key AND n.user_id = p.id
          AND n.category = 'social' AND n.destination = '/#recompenses') AS notifications
FROM zenkai_private.community_gift_campaigns c
JOIN public.profiles p ON p.id = '1a76cd3b-9a46-4626-9c8c-0d0cb9a36154'::uuid
WHERE c.campaign_key = 'cadeau-loupillon-500000-zen-2026';
