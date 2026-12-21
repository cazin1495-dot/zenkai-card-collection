-- 164: Izuku Overdrive. Installation inactive.
-- Deja applique en production le 21/12/2026. Ne pas reexecuter.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
DO $install$
DECLARE
    v_oid regprocedure := 'zenkai_private.draw_pack_cards_with_secret(text,integer,integer,text,text,double precision[],boolean)'::regprocedure;
    v_old text;
    v_new text;
    v_block text;
    v_needle text;
    v_replacement text;
BEGIN
    SELECT pg_get_functiondef(v_oid) INTO STRICT v_old;
    IF (SELECT md5(prosrc) FROM pg_proc WHERE oid = v_oid) IS DISTINCT FROM 'f2f5952a80ffc796d70b05094d2efa00' THEN RAISE EXCEPTION 'Moteur source inattendu'; END IF;
    IF md5(pg_get_functiondef('public.open_boosters(text,integer,uuid,text,boolean)'::regprocedure)) IS DISTINCT FROM 'f73d0bc45d0bd0259f9ba5be8f295e56' THEN RAISE EXCEPTION 'Fonction ouverture inattendue'; END IF;
    IF (SELECT count(*) FROM public.cards WHERE id IN ('sukuna-secret','luffy-secret') AND active AND rarity = 'secrete') <> 2 THEN RAISE EXCEPTION 'Protection Sukuna et Luffy'; END IF;
    IF EXISTS (SELECT 1 FROM public.cards WHERE id = 'izuku-secret') THEN RAISE EXCEPTION 'Izuku existe deja'; END IF;
    INSERT INTO public.cards (id,name,title,rarity,description,sort_order,series,image_url,voice_audio_url,subtitle_text,active,popularity,pack_ids,draw_packs,is_transcendance,is_custom_transcendance)
    VALUES ('izuku-secret','Izuku Midoriya','Overdrive','secrete','Carte secrete de Izuku Midoriya Overdrive.',1000001,'My Hero Academia','/secrets/izuku/card-static.png','/secrets/izuku/voice.m4a','Je vais en finir une bonne fois pour toutes. Transmission ! Changement de vitesse… OVERDRIVE!',false,0,ARRAY[]::text[],ARRAY[]::text[],false,false);
    v_new := replace(v_old,'v_luffy_rate double precision;','v_luffy_rate double precision;' || chr(10) || '    v_izuku_rate double precision;');
    IF v_new = v_old THEN RAISE EXCEPTION 'Declaration introuvable'; END IF;
    v_new := replace(v_new,'v_luffy_rate := 0;','v_luffy_rate := 0;' || chr(10) || '            v_izuku_rate := 0;');
    v_block := $block$
            IF _pack IN ('shonen','protagoniste','zenkai')
               AND EXISTS (
                   SELECT 1 FROM public.cards c
                   WHERE c.id = 'izuku-secret'
                   AND c.active AND c.rarity = 'secrete'
               ) THEN
                v_izuku_rate := CASE
                    WHEN _pack = 'zenkai' THEN 0.00002
                    ELSE 0.00001
                END;
            END IF;

$block$;
    v_needle := 'IF v_sukuna_rate + v_luffy_rate > 0 THEN';
    IF strpos(v_new, v_needle) = 0 THEN RAISE EXCEPTION 'Bloc probabilites introuvable'; END IF;
    v_new := replace(v_new,v_needle,v_block || '            IF v_sukuna_rate + v_luffy_rate + v_izuku_rate > 0 THEN');
    v_needle := $needle$v_secret_id := 'luffy-secret';$needle$;
    v_replacement := $replacement$v_secret_id := 'luffy-secret';
                        ELSIF v_secret_random <
                              v_sukuna_rate + v_luffy_rate + v_izuku_rate THEN
                            v_secret_id := 'izuku-secret';$replacement$;
    IF strpos(v_new, v_needle) = 0 THEN RAISE EXCEPTION 'Selection exclusive introuvable'; END IF;
    v_new := replace(v_new,v_needle,v_replacement);
    EXECUTE v_new;
    IF pg_get_functiondef(v_oid) IS DISTINCT FROM v_new THEN RAISE EXCEPTION 'Verification moteur echouee'; END IF;
    IF (SELECT md5(prosrc) FROM pg_proc WHERE oid = v_oid) IS DISTINCT FROM '0f792453e33781f8082b7cb0f1427d4d' THEN RAISE EXCEPTION 'Empreinte differente de la simulation validee'; END IF;
    IF md5(pg_get_functiondef('public.open_boosters(text,integer,uuid,text,boolean)'::regprocedure)) IS DISTINCT FROM 'f73d0bc45d0bd0259f9ba5be8f295e56' THEN RAISE EXCEPTION 'Protection des garanties individuelles'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.cards WHERE id='izuku-secret' AND NOT active AND rarity='secrete' AND cardinality(pack_ids)=0 AND cardinality(draw_packs)=0 AND NOT is_transcendance AND NOT is_custom_transcendance) THEN RAISE EXCEPTION 'Protection Izuku echouee'; END IF;
END;
$install$;
SET CONSTRAINTS ALL IMMEDIATE;
COMMIT;
