BEGIN;

-- Source AniList verifiee le 6 decembre 2026.
-- Personnage : Kyoujurou Rengoku.
-- Identifiant AniList : 129133.
-- Nombre de favoris : 11508.
-- Aucune modification des raretes.

DO $$
BEGIN
    IF to_regprocedure(
        'zenkai_private.refresh_market_prices()'
    ) IS NULL THEN
        RAISE EXCEPTION 'Script 021 manquant';
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users)
       OR EXISTS (SELECT 1 FROM public.profiles)
       OR EXISTS (SELECT 1 FROM public.user_cards) THEN
        RAISE EXCEPTION 'La Beta 2 doit encore etre vierge';
    END IF;

    IF (SELECT count(*) FROM public.cards) <> 6756
       OR (
           SELECT count(*)
           FROM public.market_card_references
       ) <> 6747
       OR (
           SELECT count(*)
           FROM public.market_card_prices
       ) <> 6747 THEN
        RAISE EXCEPTION 'Etat initial incorrect';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.cards
        WHERE id = 'trans-ds-rengoku'
          AND name = 'Kyojuro Rengoku'
          AND rarity = 'mythique'
          AND popularity = 0
          AND active
    ) THEN
        RAISE EXCEPTION 'Donnees Rengoku inattendues';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.cards
        WHERE id = 'ds-akaza'
          AND rarity = 'mythique'
          AND popularity = 4256
    ) THEN
        RAISE EXCEPTION 'Donnees Akaza inattendues';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.cards
        WHERE id = 'duo-akaza-rengoku'
          AND rarity = 'duo'
          AND active
    ) THEN
        RAISE EXCEPTION 'Duo introuvable';
    END IF;

    IF (
        SELECT count(*)
        FROM zenkai_private.market_missing_references
    ) <> 1 OR NOT EXISTS (
        SELECT 1
        FROM zenkai_private.market_missing_references
        WHERE card_id = 'duo-akaza-rengoku'
          AND form = 'base'
          AND reference_price IS NULL
    ) THEN
        RAISE EXCEPTION 'References manquantes inattendues';
    END IF;

    RAISE NOTICE 'OK 01 - Etat initial confirme';
END;
$$;

-- Sauvegarde temporaire du catalogue et des cotations.

CREATE TEMP TABLE cards_before_021b
ON COMMIT DROP AS
SELECT
    id,
    CASE
        WHEN id = 'trans-ds-rengoku'
        THEN to_jsonb(c) - 'popularity' - 'updated_at'
        ELSE to_jsonb(c)
    END AS data
FROM public.cards c;

CREATE TEMP TABLE references_before_021b
ON COMMIT DROP AS
SELECT to_jsonb(r) AS data
FROM public.market_card_references r;

CREATE TEMP TABLE prices_before_021b
ON COMMIT DROP AS
SELECT to_jsonb(p) AS data
FROM public.market_card_prices p;

-- Correction unique de la popularite.

DO $$
DECLARE
    v_count bigint;
BEGIN
    UPDATE public.cards
    SET popularity = 11508
    WHERE id = 'trans-ds-rengoku'
      AND rarity = 'mythique'
      AND popularity = 0;

    GET DIAGNOSTICS v_count = ROW_COUNT;

    IF v_count <> 1 THEN
        RAISE EXCEPTION 'Correction non unique';
    END IF;

    RAISE NOTICE 'OK 02 - Popularite AniList enregistree';
END;
$$;

-- Calcul et verification de la nouvelle reference.

DO $$
DECLARE
    v_score_akaza numeric;
    v_score_rengoku numeric;
    v_score_duo numeric;
    v_reference integer;
BEGIN
    SELECT zenkai_private.market_popularity_score(
        id,name,popularity
    )
    INTO STRICT v_score_akaza
    FROM public.cards
    WHERE id = 'ds-akaza';

    SELECT zenkai_private.market_popularity_score(
        id,name,popularity
    )
    INTO STRICT v_score_rengoku
    FROM public.cards
    WHERE id = 'trans-ds-rengoku';

    IF v_score_akaza IS DISTINCT FROM 72.96::numeric
       OR v_score_rengoku IS DISTINCT FROM 16.44::numeric THEN
        RAISE EXCEPTION 'Scores de popularite inattendus';
    END IF;

    v_score_duo := (
        v_score_akaza + v_score_rengoku
    ) / 2;

    IF v_score_duo IS DISTINCT FROM 44.70::numeric THEN
        RAISE EXCEPTION 'Score Duo incorrect';
    END IF;

    v_reference :=
        zenkai_private.market_premium_price(
            'duo',v_score_duo
        );

    IF v_reference IS DISTINCT FROM 12940 THEN
        RAISE EXCEPTION 'Reference Duo incorrecte';
    END IF;

    RAISE NOTICE 'OK 03 - Scores de popularite conformes';
    RAISE NOTICE 'OK 04 - Reference de 12940 Zen confirmee';
END;
$$;

-- Creation de la reference manquante uniquement.

DO $$
DECLARE
    v_count bigint;
BEGIN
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
        round(reference_price::numeric / 4)::integer
    FROM zenkai_private.market_reference_candidates
    WHERE card_id = 'duo-akaza-rengoku'
      AND form = 'base'
      AND rarity = 'duo'
      AND reference_price = 12940;

    GET DIAGNOSTICS v_count = ROW_COUNT;

    IF v_count <> 1 THEN
        RAISE EXCEPTION 'Creation reference incorrecte';
    END IF;

    RAISE NOTICE 'OK 05 - Reference Duo creee';
END;
$$;

-- Initialisation de la cotation.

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
    card_id,
    form,
    reference_price,
    reference_price,
    0,
    0,
    clock_timestamp()
FROM public.market_card_references
WHERE card_id = 'duo-akaza-rengoku'
  AND form = 'base';

-- Verification de la cotation.

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.market_card_references r
        JOIN public.market_card_prices p
            USING (card_id,form)
        WHERE r.card_id = 'duo-akaza-rengoku'
          AND r.form = 'base'
          AND r.rarity = 'duo'
          AND r.reference_price = 12940
          AND r.floor_price = 3235
          AND p.current_price = 12940
          AND p.previous_price = 12940
          AND p.unique_owners = 0
          AND p.circulating_copies = 0
    ) THEN
        RAISE EXCEPTION 'Cotation finale incorrecte';
    END IF;

    RAISE NOTICE 'OK 06 - Cotation et plancher conformes';
END;
$$;

-- Verification integrale du catalogue historique.

DO $$
BEGIN
    IF (SELECT count(*) FROM public.cards) <> 6756 THEN
        RAISE EXCEPTION 'Nombre de cartes modifie';
    END IF;

    IF EXISTS (
        SELECT id,data
        FROM pg_temp.cards_before_021b

        EXCEPT

        SELECT
            id,
            CASE
                WHEN id = 'trans-ds-rengoku'
                THEN to_jsonb(c) - 'popularity' - 'updated_at'
                ELSE to_jsonb(c)
            END
        FROM public.cards c
    ) THEN
        RAISE EXCEPTION 'Catalogue historique modifie';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.cards
        WHERE id = 'trans-ds-rengoku'
          AND popularity = 11508
          AND rarity = 'mythique'
    ) THEN
        RAISE EXCEPTION 'Correction Rengoku non conforme';
    END IF;

    RAISE NOTICE 'OK 07 - Catalogue et raretes preserves';

    IF EXISTS (
        SELECT data
        FROM pg_temp.references_before_021b

        EXCEPT

        SELECT to_jsonb(r)
        FROM public.market_card_references r
    ) OR EXISTS (
        SELECT data
        FROM pg_temp.prices_before_021b

        EXCEPT

        SELECT to_jsonb(p)
        FROM public.market_card_prices p
    ) THEN
        RAISE EXCEPTION 'Anciennes cotations modifiees';
    END IF;

    RAISE NOTICE 'OK 08 - Les 6747 anciennes cotations sont intactes';

    IF (
        SELECT count(*)
        FROM public.market_card_references
    ) <> 6748 OR (
        SELECT count(*)
        FROM public.market_card_prices
    ) <> 6748 OR EXISTS (
        SELECT 1
        FROM zenkai_private.market_missing_references
    ) THEN
        RAISE EXCEPTION 'Couverture incomplete';
    END IF;

    RAISE NOTICE 'OK 09 - Couverture Bourse de 100 pour cent';

    IF (
        SELECT count(*)
        FROM public.market_card_references
        WHERE rarity = 'duo'
    ) <> 23 THEN
        RAISE EXCEPTION 'Nombre de Duo incorrect';
    END IF;

    RAISE NOTICE 'OK 10 - Les 23 Duo sont cotes';

    IF EXISTS (
        SELECT 1
        FROM public.market_card_references
        WHERE lower(card_id) LIKE 'noel-%'
    ) THEN
        RAISE EXCEPTION 'Carte Noel cotee';
    END IF;

    RAISE NOTICE 'OK 11 - Cartes evenementielles protegees';

    IF EXISTS (SELECT 1 FROM auth.users)
       OR EXISTS (SELECT 1 FROM public.profiles)
       OR EXISTS (SELECT 1 FROM public.user_cards)
       OR EXISTS (SELECT 1 FROM public.market_listings)
       OR EXISTS (
           SELECT 1
           FROM public.market_card_prices
           WHERE unique_owners <> 0
              OR circulating_copies <> 0
       ) THEN
        RAISE EXCEPTION 'Donnees joueurs inattendues';
    END IF;

    RAISE NOTICE 'OK 12 - Base Beta 2 intacte';
END;
$$;

COMMIT;

SELECT
    r.card_id,
    r.name,
    r.rarity,
    r.reference_price,
    r.floor_price,
    p.current_price,
    p.unique_owners,
    p.circulating_copies
FROM public.market_card_references r
JOIN public.market_card_prices p
    USING (card_id,form)
WHERE r.card_id = 'duo-akaza-rengoku';

SELECT
    (SELECT count(*) FROM auth.users)
        AS comptes,
    (SELECT count(*) FROM public.profiles)
        AS profils,
    (SELECT count(*) FROM public.user_cards)
        AS collections,
    (SELECT count(*) FROM public.cards)
        AS cartes,
    (SELECT count(*)
     FROM public.market_card_references)
        AS references_bourse,
    (SELECT count(*)
     FROM public.market_card_prices)
        AS cotations,
    (SELECT count(*)
     FROM public.market_card_references
     WHERE rarity = 'duo')
        AS duo_cotes,
    (SELECT count(*)
     FROM zenkai_private.market_missing_references)
        AS references_manquantes;

SELECT rarity,count(*) AS cartes
FROM public.cards
GROUP BY rarity
ORDER BY rarity;
