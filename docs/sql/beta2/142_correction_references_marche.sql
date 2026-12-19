BEGIN;

SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '60s';

SELECT pg_advisory_xact_lock(6756, 21);

-- Sauvegarde temporaire de l'historique de Chifuyu.

CREATE TEMP TABLE migration_142_history
ON COMMIT DROP AS
SELECT *
FROM public.market_price_history
WHERE card_id = 'tr-chifuyu';

-- Verification de l'etat initial.

DO $$
BEGIN
    IF (
        SELECT count(*)
        FROM zenkai_private.market_reference_candidates
        WHERE card_id IN (
            'gogeta-film-z-transcendance',
            'vegetto-blue-transcendance'
        )
        AND form = 'exclusive'
        AND rarity = 'transcendance'
        AND reference_price IS NULL
    ) <> 2 THEN
        RAISE EXCEPTION 'Etat initial des Transcendances inattendu';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.market_card_references
        WHERE card_id IN (
            'gogeta-film-z-transcendance',
            'vegetto-blue-transcendance'
        )
    ) THEN
        RAISE EXCEPTION 'References deja presentes';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.market_card_references r
        JOIN public.market_card_prices p
            USING (card_id, form)
        JOIN zenkai_private.market_reference_candidates c
            USING (card_id, form)
        WHERE r.card_id = 'tr-chifuyu'
        AND r.form = 'base'
        AND r.rarity = 'legendaire'
        AND r.reference_price = 470
        AND r.floor_price = 118
        AND c.rarity = 'mythique'
        AND c.reference_price = 1405
        AND p.current_price >= 351
    ) THEN
        RAISE EXCEPTION 'Etat initial de Chifuyu inattendu';
    END IF;
END;
$$;

-- Correction ciblee de la vue existante.

DO $$
DECLARE
    v_definition text;
    v_old text :=
        'WHEN form = ''exclusive''::text THEN zenkai_private.market_premium_price(''transcendance''::text, exclusive_score)';
    v_new text :=
        'WHEN form = ''exclusive''::text THEN CASE id
            WHEN ''gogeta-film-z-transcendance''::text THEN 25000
            WHEN ''vegetto-blue-transcendance''::text THEN 25000
            ELSE zenkai_private.market_premium_price(''transcendance''::text, exclusive_score)
        END';
BEGIN
    v_definition := pg_get_viewdef(
        'zenkai_private.market_reference_candidates'::regclass,
        true
    );

    IF (
        length(v_definition)
        - length(replace(v_definition, v_old, ''))
    ) <> length(v_old) THEN
        RAISE EXCEPTION 'Structure de la vue inattendue';
    END IF;

    EXECUTE
        'CREATE OR REPLACE VIEW zenkai_private.market_reference_candidates AS '
        || replace(v_definition, v_old, v_new);
END;
$$;

-- Creation des deux references manquantes.

INSERT INTO public.market_card_references (
    card_id,
    form,
    name,
    rarity,
    reference_price,
    floor_price
)
SELECT
    card_id,
    form,
    name,
    rarity,
    reference_price,
    6250
FROM zenkai_private.market_reference_candidates
WHERE card_id IN (
    'gogeta-film-z-transcendance',
    'vegetto-blue-transcendance'
)
AND form = 'exclusive'
AND rarity = 'transcendance'
AND reference_price = 25000;

-- Initialisation des cotations et de leur historique.

INSERT INTO public.market_card_prices (
    card_id,
    form,
    current_price,
    previous_price,
    unique_owners,
    circulating_copies,
    calculated_at
)
SELECT
    r.card_id,
    r.form,
    r.reference_price,
    r.reference_price,
    coalesce(o.unique_owners, 0),
    coalesce(o.circulating_copies, 0),
    clock_timestamp()
FROM public.market_card_references r
LEFT JOIN zenkai_private.market_ownership o
    ON o.card_id = r.card_id
    AND o.form = r.form
WHERE r.card_id IN (
    'gogeta-film-z-transcendance',
    'vegetto-blue-transcendance'
)
AND r.form = 'exclusive';

-- Regularisation de Chifuyu sans toucher a son prix courant.

UPDATE public.market_card_references
SET
    rarity = 'mythique',
    reference_price = 1405,
    floor_price = 351
WHERE card_id = 'tr-chifuyu'
AND form = 'base'
AND rarity = 'legendaire'
AND reference_price = 470;

-- Verification des corrections.

DO $$
BEGIN
    IF (
        SELECT count(*)
        FROM public.market_card_references r
        JOIN public.market_card_prices p
            USING (card_id, form)
        WHERE r.card_id IN (
            'gogeta-film-z-transcendance',
            'vegetto-blue-transcendance'
        )
        AND r.form = 'exclusive'
        AND r.rarity = 'transcendance'
        AND r.reference_price = 25000
        AND r.floor_price = 6250
        AND p.current_price = 25000
        AND p.previous_price = 25000
    ) <> 2 THEN
        RAISE EXCEPTION 'Correction des Transcendances incomplete';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.market_card_references
        WHERE card_id = 'tr-chifuyu'
        AND form = 'base'
        AND rarity = 'mythique'
        AND reference_price = 1405
        AND floor_price = 351
    ) THEN
        RAISE EXCEPTION 'Correction de Chifuyu incomplete';
    END IF;

    IF EXISTS (
        SELECT *
        FROM migration_142_history
        EXCEPT
        SELECT *
        FROM public.market_price_history
        WHERE card_id = 'tr-chifuyu'
    ) OR EXISTS (
        SELECT *
        FROM public.market_price_history
        WHERE card_id = 'tr-chifuyu'
        EXCEPT
        SELECT *
        FROM migration_142_history
    ) THEN
        RAISE EXCEPTION 'Historique de Chifuyu modifie';
    END IF;
END;
$$;

-- Bilan de la correction definitive.

SELECT
    r.card_id,
    r.name,
    r.rarity,
    r.form,
    r.reference_price,
    r.floor_price,
    p.current_price,
    p.previous_price,
    p.unique_owners,
    p.circulating_copies,
    (
        SELECT count(*)
        FROM public.market_price_history h
        WHERE h.card_id = r.card_id
        AND h.form = r.form
    ) AS lignes_historique,
    'COMMIT - CORRECTION DEFINITIVE' AS mode
FROM public.market_card_references r
JOIN public.market_card_prices p
    USING (card_id, form)
WHERE r.card_id IN (
    'gogeta-film-z-transcendance',
    'vegetto-blue-transcendance',
    'tr-chifuyu'
)
ORDER BY r.card_id;

COMMIT;