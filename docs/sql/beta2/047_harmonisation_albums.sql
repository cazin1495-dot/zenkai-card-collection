BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

LOCK TABLE public.profiles IN EXCLUSIVE MODE;

LOCK TABLE public.cards
IN SHARE ROW EXCLUSIVE MODE;

LOCK TABLE zenkai_private.album_claims
IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE album_aliases_047 (
    normalized text PRIMARY KEY,
    canonical text NOT NULL,
    expected_cards integer NOT NULL
) ON COMMIT DROP;

INSERT INTO album_aliases_047
VALUES
    ('l''attaque des titans', 'L''Attaque des Titans', 28),
    ('nana', 'NANA', 25),
    ('hell''s paradise', 'Hell’s Paradise', 15);

-- Protection des recompenses deja acquises.

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM zenkai_private.album_claims a
        JOIN album_aliases_047 m
          ON lower(replace(btrim(a.series), chr(8217), chr(39)))
             = m.normalized
    ) THEN
        RAISE EXCEPTION
            'Des recompenses existent : migration a adapter';
    END IF;
END;
$$;

-- Sauvegarde temporaire de toutes les cartes.

CREATE TEMP TABLE catalogue_snapshot_047
ON COMMIT DROP AS
SELECT
    id,
    series,
    to_jsonb(c) - 'series' AS protected_data
FROM public.cards c;

-- Harmonisation des noms uniquement.

UPDATE public.cards c
SET series = m.canonical
FROM album_aliases_047 m
WHERE lower(replace(btrim(c.series), chr(8217), chr(39)))
      = m.normalized
AND c.series IS DISTINCT FROM m.canonical;

-- Verification de l integrite complete du catalogue.

DO $$
DECLARE
    v_album record;
    v_total integer;
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.cards c
        FULL JOIN catalogue_snapshot_047 s
          ON s.id = c.id
        WHERE c.id IS NULL
           OR s.id IS NULL
           OR (to_jsonb(c) - 'series')
              IS DISTINCT FROM s.protected_data
    ) THEN
        RAISE EXCEPTION
            'Une donnee protegee du catalogue a change';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.cards c
        JOIN catalogue_snapshot_047 s ON s.id = c.id
        LEFT JOIN album_aliases_047 m
          ON lower(replace(btrim(s.series), chr(8217), chr(39)))
             = m.normalized
        WHERE c.series IS DISTINCT FROM
              coalesce(m.canonical, s.series)
    ) THEN
        RAISE EXCEPTION 'Modification de serie inattendue';
    END IF;

    FOR v_album IN SELECT * FROM album_aliases_047
    LOOP
        SELECT count(*) INTO v_total
        FROM public.cards
        WHERE active AND series = v_album.canonical;

        IF v_total <> v_album.expected_cards THEN
            RAISE EXCEPTION
                'Nombre incorrect pour % : %',
                v_album.canonical, v_total;
        END IF;

        IF EXISTS (
            SELECT 1
            FROM public.cards c
            WHERE lower(replace(btrim(c.series), chr(8217), chr(39)))
                  = v_album.normalized
              AND c.series IS DISTINCT FROM v_album.canonical
        ) THEN
            RAISE EXCEPTION
                'Variante residuelle : %', v_album.canonical;
        END IF;

        RAISE NOTICE 'OK - % : % cartes',
            v_album.canonical, v_total;
    END LOOP;

    IF EXISTS (
        SELECT 1
        FROM public.profiles p
        CROSS JOIN album_aliases_047 m
        LEFT JOIN LATERAL
            zenkai_private.album_progress(p.id, m.canonical) a
            ON true
        WHERE a.total_cards IS DISTINCT FROM m.expected_cards
           OR a.owned_cards IS NULL
           OR a.owned_cards > a.total_cards
           OR a.claimed IS DISTINCT FROM false
    ) THEN
        RAISE EXCEPTION 'Progression album incorrecte';
    END IF;

    RAISE NOTICE 'OK - Progression des joueurs preservee';
    RAISE NOTICE 'OK - Identifiants intacts';
    RAISE NOTICE 'OK - Raretes intactes';
    RAISE NOTICE 'OK - Illustrations intactes';
    RAISE NOTICE 'OK - Conditions de tirage intactes';
    RAISE NOTICE 'OK - Aucune carte supprimee';
END;
$$;

SELECT series, count(*) AS cartes_actives
FROM public.cards
WHERE active AND series IN (
    'L''Attaque des Titans',
    'NANA',
    'Hell’s Paradise'
)
GROUP BY series
ORDER BY series;


-- Protection des futurs rattachements aux albums.

CREATE FUNCTION zenkai_private.protect_album_series_047()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
DECLARE
    v_key text;
    v_existing text;
BEGIN
    IF NEW.series IS NULL
       OR btrim(NEW.series) = '' THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF NEW.series IS NOT DISTINCT FROM OLD.series THEN
            RETURN NEW;
        END IF;
    END IF;

    v_key := lower(
        replace(btrim(NEW.series), chr(8217), chr(39))
    );

    NEW.series := CASE v_key
        WHEN 'l''attaque des titans'
            THEN 'L''Attaque des Titans'
        WHEN 'nana'
            THEN 'NANA'
        WHEN 'hell''s paradise'
            THEN 'Hell’s Paradise'
        ELSE btrim(NEW.series)
    END;

    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended(v_key, 0)
    );

    SELECT btrim(c.series)
    INTO v_existing
    FROM public.cards c
    WHERE lower(
        replace(btrim(c.series), chr(8217), chr(39))
    ) = v_key
    AND btrim(c.series) IS DISTINCT FROM NEW.series
    LIMIT 1;

    IF FOUND THEN
        RAISE EXCEPTION
            'Variante de serie interdite : utiliser %',
            v_existing
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION
zenkai_private.protect_album_series_047()
FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER protect_album_series_047
BEFORE INSERT OR UPDATE OF series
ON public.cards
FOR EACH ROW
EXECUTE FUNCTION
zenkai_private.protect_album_series_047();

ALTER TABLE public.cards
ENABLE ALWAYS TRIGGER protect_album_series_047;

COMMIT;
