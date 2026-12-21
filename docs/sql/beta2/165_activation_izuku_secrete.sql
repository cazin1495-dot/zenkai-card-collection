-- 165: Activation officielle Izuku Overdrive.
-- Deja applique en production le 21/12/2026. Ne pas reexecuter.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
DO $activation$
DECLARE
    v_count integer;
BEGIN
    IF (SELECT md5(prosrc) FROM pg_proc WHERE oid = to_regprocedure('zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)')) IS DISTINCT FROM '0f792453e33781f8082b7cb0f1427d4d' THEN
        RAISE EXCEPTION 'Moteur de tirage inattendu';
    END IF;
    IF md5(pg_get_functiondef('public.open_boosters(text,integer,uuid,text,boolean)'::regprocedure)) IS DISTINCT FROM 'f73d0bc45d0bd0259f9ba5be8f295e56' THEN
        RAISE EXCEPTION 'Protection des garanties individuelles';
    END IF;
    IF (SELECT count(*) FROM public.cards WHERE id IN ('sukuna-secret','luffy-secret') AND active AND rarity = 'secrete') <> 2 THEN
        RAISE EXCEPTION 'Protection Sukuna et Luffy';
    END IF;
    UPDATE public.cards
    SET active = true
    WHERE id = 'izuku-secret'
      AND name = 'Izuku Midoriya'
      AND title = 'Overdrive'
      AND rarity = 'secrete'
      AND NOT active
      AND cardinality(pack_ids) = 0
      AND cardinality(draw_packs) = 0
      AND NOT is_transcendance
      AND NOT is_custom_transcendance;
    GET DIAGNOSTICS v_count = ROW_COUNT;
    IF v_count <> 1 THEN
        RAISE EXCEPTION 'Activation Izuku impossible';
    END IF;
END;
$activation$;
SET CONSTRAINTS ALL IMMEDIATE;
COMMIT;
