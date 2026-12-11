-- Zenkai Beta 2 - Migration 090.
-- ARCHIVE HISTORIQUE NON MUTANTE.
-- Distribution confirmee le 11 decembre 2026 a 17h07m25s, heure de Paris.
-- Beneficiaires : Aquaelli, Ikea, Dai.
-- 3 Sceaux Transcendance par joueur, 9 au total.
-- 3 attributions et 3 notifications confirmees.
-- Le script original integral ne figure pas dans cette archive.

SELECT c.campaign_key, c.distributed_at, c.recipient_count,
    (SELECT count(*) FROM zenkai_private.community_gift_recipients r WHERE r.campaign_key = c.campaign_key) AS attributions,
    (SELECT count(*) FROM zenkai_private.notification_events n WHERE n.event_key = c.campaign_key) AS notifications
FROM zenkai_private.community_gift_campaigns c
WHERE c.campaign_key = 'cadeau-cible-transcendances-aquaelli-ikea-dai-2026-12-11';
