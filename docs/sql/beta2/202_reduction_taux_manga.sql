BEGIN;

DO $migration$
DECLARE
  target regprocedure := 'zenkai_private.manga_chance_v6(integer,text,text,boolean)'::regprocedure;
  old_body text;
  old_def text;
  new_def text;
  old_meta jsonb;
  new_meta jsonb;
  r record;
  expected numeric;
  actual numeric;
  checked integer := 0;
  expected_body constant text := $body$
 SELECT CASE
 WHEN _rank BETWEEN 1 AND 5 AND _bonus IS NOT NULL
 AND _pack IN ('shonen','seinen','shojo','sport','protagoniste','antagoniste','zenkai')
 AND (_reward IS NULL OR (_reward='classique' AND _pack='shonen' AND NOT _bonus))
 AND NOT (_bonus AND _pack='zenkai')
 THEN _rank * CASE WHEN _pack='zenkai' THEN 0.002::numeric ELSE 0.001::numeric END
 ELSE 0::numeric END
$body$;
BEGIN
  SELECT p.prosrc, pg_get_functiondef(p.oid), to_jsonb(p)-'prosrc'
    INTO STRICT old_body, old_def, old_meta FROM pg_proc p WHERE p.oid=target;
  IF regexp_replace(old_body, '[[:space:]]+', '', 'g') <> regexp_replace(expected_body, '[[:space:]]+', '', 'g') THEN
    RAISE EXCEPTION 'Definition initiale inattendue : migration annulee';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_proc p WHERE p.oid=target AND p.provolatile='i' AND NOT p.prosecdef AND p.proconfig=ARRAY['search_path=""'] AND p.proacl::text='{postgres=X/postgres}') THEN
    RAISE EXCEPTION 'Configuration ou permissions inattendues';
  END IF;
  new_def := replace(replace(old_def,'0.002::numeric','0.0002::numeric'),'0.001::numeric','0.0001::numeric');
  EXECUTE new_def;
  SELECT to_jsonb(p)-'prosrc' INTO STRICT new_meta FROM pg_proc p WHERE p.oid=target;
  IF new_meta IS DISTINCT FROM old_meta THEN RAISE EXCEPTION 'Metadonnees modifiees'; END IF;
  FOR r IN SELECT a.rk,b.pack,c.reward,d.bonus
    FROM unnest(ARRAY[NULL,-1,0,1,2,3,4,5,6]::integer[]) a(rk)
    CROSS JOIN unnest(ARRAY[NULL,'shonen','seinen','shojo','sport','protagoniste','antagoniste','zenkai','duo','ghost','unknown']::text[]) b(pack)
    CROSS JOIN unnest(ARRAY[NULL,'classique','rare','divin_ultime','sceau_secret','unknown']::text[]) c(reward)
    CROSS JOIN unnest(ARRAY[NULL,false,true]::boolean[]) d(bonus)
  LOOP
    expected := CASE WHEN r.rk BETWEEN 1 AND 5 AND r.bonus IS NOT NULL
      AND r.pack IN ('shonen','seinen','shojo','sport','protagoniste','antagoniste','zenkai')
      AND (r.reward IS NULL OR (r.reward='classique' AND r.pack='shonen' AND NOT r.bonus))
      AND NOT (r.bonus AND r.pack='zenkai')
      THEN r.rk * CASE WHEN r.pack='zenkai' THEN 0.0002::numeric ELSE 0.0001::numeric END ELSE 0::numeric END;
    actual := zenkai_private.manga_chance_v6(r.rk,r.pack,r.reward,r.bonus);
    IF actual IS DISTINCT FROM expected THEN RAISE EXCEPTION 'Taux incorrect : %',r; END IF;
    checked := checked+1;
  END LOOP;
  RAISE NOTICE 'Migration 202 : % cas valides, metadonnees conservees', checked;
END;
$migration$;

COMMIT;

SELECT rang, zenkai_private.manga_chance_v6(rang,'shonen',NULL,false)*100 AS gratuit_pct,
 zenkai_private.manga_chance_v6(rang,'zenkai',NULL,false)*100 AS zenkai_pct
FROM generate_series(0,5) AS t(rang);
