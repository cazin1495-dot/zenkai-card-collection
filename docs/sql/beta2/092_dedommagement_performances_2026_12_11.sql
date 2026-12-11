-- Zenkai Beta 2 - Migration 092.
-- ARCHIVE HISTORIQUE NON MUTANTE.
-- Distribution confirmee le 11 decembre 2026 a 19h45m45s, heure de Paris.
-- Dedommagement des ralentissements de Zenkai.
-- 39 beneficiaires.
-- Par joueur : 10000 Zen, 1 Sceau Duo, 1 Sceau Transcendance.
-- Total : 390000 Zen, 39 Sceaux Duo, 39 Sceaux Transcendance.
-- 39 attributions et 39 notifications confirmees.
-- Simulation ROLLBACK validee avant distribution COMMIT.
-- Cette archive contient le bilan et la requete de verification, pas le script original de distribution.

SELECT c.campaign_key, c.distributed_at, c.recipient_count,
    c.recipient_count::bigint * 10000 AS total_zen,
    c.recipient_count AS total_sceaux_duo,
    c.recipient_count AS total_sceaux_transcendance,
    (SELECT count(*) FROM zenkai_private.community_gift_recipients r WHERE r.campaign_key = c.campaign_key) AS attributions,
    (SELECT count(*) FROM zenkai_private.notification_events n WHERE n.event_key = c.campaign_key) AS notifications
FROM zenkai_private.community_gift_campaigns c
WHERE c.campaign_key = 'dedommagement-performances-2026-12-11';
