BEGIN;

DO $$
BEGIN
    IF to_regprocedure('public.achievement_state()') IS NULL THEN
        RAISE EXCEPTION 'Script 012 manquant';
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users) THEN
        RAISE EXCEPTION 'Des comptes existent deja';
    END IF;
END;
$$;

-- Historique permanent des albums recompenses.
CREATE TABLE zenkai_private.album_claims (
    user_id uuid NOT NULL
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    series text NOT NULL CHECK (
        series <> '' AND series = btrim(series)
    ),
    claimed_at timestamptz NOT NULL DEFAULT now(),
    cards_at_completion integer NOT NULL
        CHECK (cards_at_completion > 0),
    PRIMARY KEY (user_id, series)
);

REVOKE ALL ON zenkai_private.album_claims
FROM PUBLIC, anon, authenticated;

-- Calcul officiel de la progression des albums.
CREATE FUNCTION zenkai_private.album_progress(
    _user_id uuid,
    _series text DEFAULT NULL
)
RETURNS TABLE (
    series text,
    total_cards integer,
    owned_cards integer,
    claimed boolean
)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
    WITH owned AS (
        SELECT DISTINCT uc.card_id
        FROM public.user_cards uc
        WHERE uc.user_id = _user_id
    ),
    totals AS (
        SELECT
            btrim(c.series) AS album,
            count(*)::integer AS total_cards,
            count(o.card_id)::integer AS owned_cards
        FROM public.cards c
        LEFT JOIN owned o ON o.card_id = c.id
        WHERE c.active
          AND NULLIF(btrim(c.series), '') IS NOT NULL
          AND (
              _series IS NULL
              OR btrim(c.series) = _series
          )
        GROUP BY btrim(c.series)
    ),
    claims AS (
        SELECT ac.series AS album
        FROM zenkai_private.album_claims ac
        WHERE ac.user_id = _user_id
          AND (
              _series IS NULL
              OR ac.series = _series
          )
    )
    SELECT
        COALESCE(t.album, a.album),
        COALESCE(t.total_cards, 0),
        COALESCE(t.owned_cards, 0),
        a.album IS NOT NULL
    FROM totals t
    FULL JOIN claims a ON a.album = t.album;
$$;

REVOKE ALL ON FUNCTION
    zenkai_private.album_progress(uuid,text)
FROM PUBLIC, anon, authenticated;

-- Consultation des albums du compte connecte.
CREATE FUNCTION public.album_state()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    RETURN (
        SELECT COALESCE(
            jsonb_agg(
                jsonb_build_object(
                    'series', a.series,
                    'total_cards', a.total_cards,
                    'owned_cards', a.owned_cards,
                    'completed',
                        a.total_cards > 0
                        AND a.owned_cards = a.total_cards,
                    'claimed', a.claimed,
                    'zen', 500,
                    'xp', 1000,
                    'title', 'Maître ' || a.series,
                    'title_unlocked', a.claimed
                )
                ORDER BY a.series
            ),
            '[]'::jsonb
        )
        FROM zenkai_private.album_progress(auth.uid()) a
    );
END;
$$;

-- Attribution securisee de la recompense.
CREATE FUNCTION public.claim_album(
    _series text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    u uuid := auth.uid();
    v_series text;
    album record;
BEGIN
    IF u IS NULL THEN
        RAISE EXCEPTION 'Authentification requise'
            USING ERRCODE = '42501';
    END IF;

    v_series := btrim(_series);

    IF v_series IS NULL OR v_series = '' THEN
        RAISE EXCEPTION 'Album invalide'
            USING ERRCODE = '22023';
    END IF;

    -- Verrou commun aux operations du joueur.
    PERFORM 1
    FROM public.profiles
    WHERE id = u
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Profil introuvable';
    END IF;

    SELECT * INTO album
    FROM zenkai_private.album_progress(u, v_series);

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Album inconnu'
            USING ERRCODE = '22023';
    END IF;

    IF album.claimed THEN
        RAISE EXCEPTION 'Album deja recompense';
    END IF;

    IF album.total_cards = 0
       OR album.owned_cards <> album.total_cards THEN
        RAISE EXCEPTION 'Album incomplet';
    END IF;

    INSERT INTO zenkai_private.album_claims (
        user_id,
        series,
        cards_at_completion
    )
    VALUES (
        u,
        v_series,
        album.total_cards
    );

    UPDATE public.profiles
    SET coins = coins + 500
    WHERE id = u;

    PERFORM zenkai_private.award_xp(u, 1000);

    RETURN jsonb_build_object(
        'series', v_series,
        'zen', 500,
        'xp', 1000,
        'title', 'Maître ' || v_series,
        'claimed', true,
        'cards_at_completion', album.total_cards
    );
END;
$$;

REVOKE ALL ON FUNCTION
    public.album_state(),
    public.claim_album(text)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
    public.album_state(),
    public.claim_album(text)
TO authenticated;

-- TESTS TEMPORAIRES.
SAVEPOINT tests_albums;

INSERT INTO auth.users (id,email)
VALUES
('00000000-0000-4000-8000-000000000001',
 'album-a@example.invalid'),
('00000000-0000-4000-8000-000000000002',
 'album-b@example.invalid');

-- Album fictif pour des tests reproductibles.
INSERT INTO public.cards (
    id, name, title, rarity, series, active
)
VALUES
(
    'test-beta2-album-013-a',
    'Test A', 'Test A', 'commune',
    '__Test Album Beta2 013__', true
),
(
    'test-beta2-album-013-b',
    'Test B', 'Test B', 'mythique',
    '__Test Album Beta2 013__', true
),
(
    'test-beta2-album-013-inactive',
    'Test Inactif', 'Test Inactif', 'rare',
    '__Test Album Beta2 013__', false
);

-- Deux exemplaires de la meme carte.
INSERT INTO public.user_cards (user_id,card_id)
VALUES
(
    '00000000-0000-4000-8000-000000000001',
    'test-beta2-album-013-a'
),
(
    '00000000-0000-4000-8000-000000000001',
    'test-beta2-album-013-a'
);

SET LOCAL ROLE authenticated;

DO $$
DECLARE
    u uuid := '00000000-0000-4000-8000-000000000001';
    s text := '__Test Album Beta2 013__';
    r jsonb;
BEGIN
    PERFORM set_config(
        'request.jwt.claim.sub', u::text, true
    );

    SELECT item INTO STRICT r
    FROM jsonb_array_elements(public.album_state()) item
    WHERE item ->> 'series' = s;

    IF (r ->> 'total_cards')::integer <> 2
       OR (r ->> 'owned_cards')::integer <> 1
       OR (r ->> 'completed')::boolean THEN
        RAISE EXCEPTION 'Progression album incorrecte';
    END IF;

    RAISE NOTICE 'OK 01 - Doublons comptes une seule fois';
    RAISE NOTICE 'OK 02 - Cartes inactives exclues';

    BEGIN
        PERFORM public.claim_album(s);
        RAISE EXCEPTION 'Album incomplet recompense';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Album incomplet' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 03 - Album incomplet bloque';

    BEGIN
        PERFORM public.claim_album(
            '__Album Inexistant Beta2 013__'
        );
        RAISE EXCEPTION 'Album inconnu accepte';
    EXCEPTION WHEN invalid_parameter_value THEN
        NULL;
    END;

    RAISE NOTICE 'OK 04 - Album inconnu bloque';

    IF (SELECT coins FROM public.profiles
        WHERE id = u) <> 500
       OR (SELECT xp FROM public.profiles
           WHERE id = u) <> 0 THEN
        RAISE EXCEPTION 'Recompense prematuree';
    END IF;

    RAISE NOTICE 'OK 05 - Aucun gain frauduleux';
END;
$$;

RESET ROLE;

-- Acquisition de la derniere carte manquante.
INSERT INTO public.user_cards (user_id,card_id)
VALUES (
    '00000000-0000-4000-8000-000000000001',
    'test-beta2-album-013-b'
);

SET LOCAL ROLE authenticated;

DO $$
DECLARE
    u uuid := '00000000-0000-4000-8000-000000000001';
    s text := '__Test Album Beta2 013__';
    r jsonb;
    p public.profiles%ROWTYPE;
BEGIN
    PERFORM set_config(
        'request.jwt.claim.sub', u::text, true
    );

    r := public.claim_album(s);

    SELECT * INTO STRICT p
    FROM public.profiles WHERE id = u;

    IF (r ->> 'zen')::integer <> 500
       OR (r ->> 'xp')::integer <> 1000
       OR (r ->> 'cards_at_completion')::integer <> 2
       OR p.coins <> 1100
       OR p.xp <> 1000
       OR p.level <> 2 THEN
        RAISE EXCEPTION 'Recompense album incorrecte';
    END IF;

    RAISE NOTICE 'OK 06 - 500 Zen et 1000 XP conformes';

    SELECT item INTO STRICT r
    FROM jsonb_array_elements(public.album_state()) item
    WHERE item ->> 'series' = s;

    IF (r ->> 'title_unlocked')::boolean IS DISTINCT FROM true
       OR r ->> 'title' IS DISTINCT FROM 'Maître ' || s
       OR (r ->> 'claimed')::boolean IS DISTINCT FROM true
       OR (r ->> 'completed')::boolean IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'Titre non debloque';
    END IF;

    RAISE NOTICE 'OK 07 - Titre Maître debloque';

    BEGIN
        PERFORM public.claim_album(s);
        RAISE EXCEPTION 'Double recompense autorisee';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Album deja recompense' THEN
            RAISE;
        END IF;
    END;

    RAISE NOTICE 'OK 08 - Double recompense bloquee';
END;
$$;

RESET ROLE;

-- Simulation d'un futur ajout au catalogue.
INSERT INTO public.cards (
    id,name,title,rarity,series,active
)
VALUES (
    'test-beta2-album-013-future',
    'Test Futur','Test Futur','epique',
    '__Test Album Beta2 013__',true
);

SET LOCAL ROLE authenticated;

DO $$
DECLARE
    a uuid := '00000000-0000-4000-8000-000000000001';
    b uuid := '00000000-0000-4000-8000-000000000002';
    s text := '__Test Album Beta2 013__';
    r jsonb;
BEGIN
    PERFORM set_config(
        'request.jwt.claim.sub', a::text, true
    );

    SELECT item INTO STRICT r
    FROM jsonb_array_elements(public.album_state()) item
    WHERE item ->> 'series' = s;

    IF (r ->> 'total_cards')::integer <> 3
       OR (r ->> 'owned_cards')::integer <> 2
       OR (r ->> 'completed')::boolean
       OR NOT (r ->> 'claimed')::boolean
       OR NOT (r ->> 'title_unlocked')::boolean THEN
        RAISE EXCEPTION 'Ajout futur mal gere';
    END IF;

    RAISE NOTICE 'OK 09 - Ajouts futurs pris en compte';

    PERFORM set_config(
        'request.jwt.claim.sub', b::text, true
    );

    SELECT item INTO STRICT r
    FROM jsonb_array_elements(public.album_state()) item
    WHERE item ->> 'series' = s;

    IF (r ->> 'claimed')::boolean
       OR (r ->> 'owned_cards')::integer <> 0
       OR (r ->> 'title_unlocked')::boolean THEN
        RAISE EXCEPTION 'Albums non isoles';
    END IF;

    RAISE NOTICE 'OK 10 - Albums isoles par compte';
END;
$$;

RESET ROLE;

-- Simulation de cartes quittant la collection.
DELETE FROM public.user_cards
WHERE user_id = '00000000-0000-4000-8000-000000000001';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM zenkai_private.album_progress(
            '00000000-0000-4000-8000-000000000001',
            '__Test Album Beta2 013__'
        )
        WHERE claimed
          AND owned_cards = 0
          AND total_cards = 3
    ) THEN
        RAISE EXCEPTION 'Titre acquis perdu';
    END IF;

    RAISE NOTICE 'OK 11 - Titre et recompense conserves';

    IF has_function_privilege(
        'anon','public.album_state()','EXECUTE'
    ) OR has_function_privilege(
        'anon','public.claim_album(text)','EXECUTE'
    ) OR has_function_privilege(
        'authenticated',
        'zenkai_private.album_progress(uuid,text)',
        'EXECUTE'
    ) OR has_table_privilege(
        'authenticated',
        'zenkai_private.album_claims','INSERT'
    ) OR has_table_privilege(
        'authenticated',
        'zenkai_private.album_claims','UPDATE'
    ) OR has_table_privilege(
        'authenticated',
        'zenkai_private.album_claims','DELETE'
    ) THEN
        RAISE EXCEPTION 'Permissions dangereuses';
    END IF;

    RAISE NOTICE 'OK 12 - Permissions securisees';
END;
$$;

ROLLBACK TO SAVEPOINT tests_albums;

DO $$
BEGIN
    IF (SELECT count(*) FROM public.cards) <> 6756
       OR EXISTS (SELECT 1 FROM auth.users)
       OR EXISTS (SELECT 1 FROM public.user_cards)
       OR EXISTS (
           SELECT 1 FROM zenkai_private.album_claims
       ) THEN
        RAISE EXCEPTION 'Donnees de test residuelles';
    END IF;
END;
$$;

COMMIT;

SELECT
    (SELECT count(*) FROM auth.users) AS comptes,
    (SELECT count(*) FROM public.profiles) AS profils,
    (SELECT count(*) FROM public.user_cards) AS collections,
    (SELECT count(*) FROM zenkai_private.album_claims)
        AS albums_reclames,
    (SELECT count(*) FROM public.cards) AS cartes;

-- Inventaire des albums reels.
SELECT
    count(DISTINCT btrim(series)) AS albums_disponibles,
    count(*) AS cartes_dans_albums,
    count(*) FILTER (
        WHERE lower(id) LIKE 'noel-%'
    ) AS cartes_noel_dans_albums,
    count(*) FILTER (
        WHERE rarity = 'duo'
    ) AS cartes_duo_dans_albums,
    count(*) FILTER (
        WHERE is_transcendance OR is_custom_transcendance
    ) AS transcendances_dans_albums
FROM public.cards
WHERE active
  AND NULLIF(btrim(series),'') IS NOT NULL;
