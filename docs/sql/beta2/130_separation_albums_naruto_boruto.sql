BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
LOCK TABLE public.profiles IN EXCLUSIVE MODE;
LOCK TABLE public.cards,zenkai_private.album_claims IN SHARE ROW EXCLUSIVE MODE;
CREATE TEMP TABLE cards_before_130 AS SELECT id,series,to_jsonb(c)-'series' AS protected_data FROM public.cards c;
CREATE TEMP TABLE claims_before_130 AS SELECT * FROM zenkai_private.album_claims;
DO $$ BEGIN
IF (SELECT count(*) FROM public.cards)<>6872 THEN RAISE EXCEPTION 'Catalogue inattendu'; END IF;
IF (SELECT count(*) FROM public.cards WHERE active AND series IN ('Naruto','Naruto Shippuden','Boruto','Boruto: Two Blue Vortex'))<>89 THEN RAISE EXCEPTION 'Nombre de cartes inattendu'; END IF;
IF (SELECT count(*) FROM public.cards WHERE active AND series='Naruto' AND id IN ('al-121439','al-130426','al-121440','al-121444'))<>4 THEN RAISE EXCEPTION 'Cartes Boruto inattendues'; END IF;
IF NOT EXISTS(SELECT 1 FROM public.cards WHERE id='naruto-baryon-transcendance' AND active AND series='Naruto Shippuden') THEN RAISE EXCEPTION 'Carte Baryon introuvable'; END IF;
END $$;
UPDATE public.cards SET series='Boruto' WHERE id IN ('al-121439','al-130426','al-121440','al-121444','naruto-baryon-transcendance');
UPDATE public.cards SET series='Naruto' WHERE series='Naruto Shippuden';
UPDATE public.cards SET series='Boruto' WHERE series='Boruto: Two Blue Vortex';
CREATE OR REPLACE FUNCTION zenkai_private.album_progress(_user_id uuid,_series text DEFAULT NULL::text)
RETURNS TABLE(series text,total_cards integer,owned_cards integer,claimed boolean)
LANGUAGE sql STABLE SET search_path TO ''
AS $function$
WITH owned AS (SELECT DISTINCT uc.card_id FROM public.user_cards uc WHERE uc.user_id=_user_id),
totals AS (SELECT btrim(c.series) AS album,count(*)::integer AS total_cards,count(o.card_id)::integer AS owned_cards FROM public.cards c LEFT JOIN owned o ON o.card_id=c.id WHERE c.active AND NULLIF(btrim(c.series),'') IS NOT NULL AND (_series IS NULL OR btrim(c.series)=_series) GROUP BY btrim(c.series)),
historical_claims AS (SELECT ac.series AS album FROM zenkai_private.album_claims ac WHERE ac.user_id=_user_id),
claims AS (SELECT h.album FROM historical_claims h UNION SELECT CASE h.album WHEN 'Naruto Shippuden' THEN 'Naruto' WHEN 'Boruto: Two Blue Vortex' THEN 'Boruto' END FROM historical_claims h WHERE h.album IN ('Naruto Shippuden','Boruto: Two Blue Vortex'))
SELECT COALESCE(t.album,a.album),COALESCE(t.total_cards,0),COALESCE(t.owned_cards,0),a.album IS NOT NULL FROM totals t FULL JOIN claims a ON a.album=t.album WHERE _series IS NULL OR COALESCE(t.album,a.album)=_series;
$function$;
DO $$ BEGIN
IF EXISTS(SELECT 1 FROM cards_before_130 b FULL JOIN public.cards c ON c.id=b.id WHERE b.id IS NULL OR c.id IS NULL OR b.protected_data IS DISTINCT FROM (to_jsonb(c)-'series')) THEN RAISE EXCEPTION 'Donnees protegees modifiees'; END IF;
IF EXISTS(SELECT 1 FROM cards_before_130 b JOIN public.cards c ON c.id=b.id WHERE c.series IS DISTINCT FROM (CASE WHEN b.id IN ('al-121439','al-130426','al-121440','al-121444','naruto-baryon-transcendance') THEN 'Boruto' WHEN b.series='Naruto Shippuden' THEN 'Naruto' WHEN b.series='Boruto: Two Blue Vortex' THEN 'Boruto' ELSE b.series END)) THEN RAISE EXCEPTION 'Reclassement incorrect'; END IF;
IF (SELECT count(*) FROM public.cards WHERE active AND series='Naruto')<>82 THEN RAISE EXCEPTION 'Total Naruto incorrect'; END IF;
IF (SELECT count(*) FROM public.cards WHERE active AND series='Boruto')<>7 THEN RAISE EXCEPTION 'Total Boruto incorrect'; END IF;
IF EXISTS(SELECT 1 FROM public.cards WHERE series IN ('Naruto Shippuden','Boruto: Two Blue Vortex')) THEN RAISE EXCEPTION 'Ancienne serie restante'; END IF;
IF EXISTS(SELECT * FROM claims_before_130 EXCEPT ALL SELECT * FROM zenkai_private.album_claims) OR EXISTS(SELECT * FROM zenkai_private.album_claims EXCEPT ALL SELECT * FROM claims_before_130) THEN RAISE EXCEPTION 'Historiques modifies'; END IF;
IF EXISTS(SELECT 1 FROM claims_before_130 h WHERE NOT EXISTS(SELECT 1 FROM zenkai_private.album_progress(h.user_id,h.series) a WHERE a.claimed)) THEN RAISE EXCEPTION 'Titre historique perdu'; END IF;
IF EXISTS(SELECT 1 FROM claims_before_130 h WHERE h.series IN ('Boruto','Boruto: Two Blue Vortex') AND NOT EXISTS(SELECT 1 FROM zenkai_private.album_progress(h.user_id,'Boruto') a WHERE a.claimed AND a.total_cards=7)) THEN RAISE EXCEPTION 'Double recompense possible'; END IF;
IF EXISTS(SELECT 1 FROM public.profiles p WHERE NOT EXISTS(SELECT 1 FROM claims_before_130 h WHERE h.user_id=p.id AND h.series IN ('Boruto','Boruto: Two Blue Vortex')) AND NOT EXISTS(SELECT 1 FROM zenkai_private.album_progress(p.id,'Boruto') a WHERE NOT a.claimed AND a.total_cards=7)) THEN RAISE EXCEPTION 'Recompense Boruto incorrectement verrouillee'; END IF;
END $$;
SELECT (SELECT count(*) FROM public.cards) AS total_catalogue,(SELECT count(*) FROM public.cards WHERE active AND series='Naruto') AS cartes_naruto,(SELECT count(*) FROM public.cards WHERE active AND series='Boruto') AS cartes_boruto,(SELECT count(*) FROM cards_before_130 b JOIN public.cards c ON c.id=b.id WHERE c.series IS DISTINCT FROM b.series) AS cartes_reclassees,(SELECT count(*) FROM zenkai_private.album_claims WHERE series IN ('Boruto','Boruto: Two Blue Vortex')) AS historiques_boruto_conserves,(SELECT count(DISTINCT user_id) FROM zenkai_private.album_claims WHERE series IN ('Boruto','Boruto: Two Blue Vortex')) AS joueurs_proteges,true AS controles_valides,'APPLICATION DEFINITIVE COMMIT' AS statut;
COMMIT;
