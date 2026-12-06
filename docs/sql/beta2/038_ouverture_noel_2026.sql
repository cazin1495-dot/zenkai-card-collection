
BEGIN;

SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '60s';
SET LOCAL TIME ZONE 'Europe/Paris';

LOCK TABLE zenkai_private.christmas_shop_settings
IN SHARE ROW EXCLUSIVE MODE;

LOCK TABLE zenkai_private.christmas_offers
IN SHARE MODE;

-- Configuration initiale.

SELECT *
FROM zenkai_private.christmas_shop_settings;

-- Verification des huit offres officielles.

DO $$
BEGIN
    IF (
        SELECT count(*)
        FROM zenkai_private.christmas_shop_settings
        WHERE singleton
    ) <> 1 THEN
        RAISE EXCEPTION 'Configuration Noel incorrecte';
    END IF;

    IF (
        SELECT count(*)
        FROM zenkai_private.christmas_offers
    ) <> 8 THEN
        RAISE EXCEPTION 'Nombre incorrect d offres Noel';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM (
            VALUES
                ('noel-001',6000),
                ('noel-002',7500),
                ('noel-003',5000),
                ('noel-004',7500),
                ('noel-005',6500),
                ('noel-006',5000),
                ('noel-007',6000),
                ('noel-008',6500)
        ) AS expected(card_id,price)
        LEFT JOIN zenkai_private.christmas_offers o
            ON o.card_id = expected.card_id
        LEFT JOIN public.cards c
            ON c.id = expected.card_id
        WHERE o.price_zen IS DISTINCT FROM expected.price
           OR o.on_sale IS DISTINCT FROM true
           OR c.rarity::text IS DISTINCT FROM 'mythique'
           OR c.active IS DISTINCT FROM true
    ) THEN
        RAISE EXCEPTION 'Offres ou cartes Noel non conformes';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM zenkai_private.christmas_shop_settings
        WHERE closes_at <= now()
    ) THEN
        RAISE EXCEPTION 'Date de fermeture deja depassee';
    END IF;

    RAISE NOTICE 'OK - Huit cartes Mythiques conformes';
    RAISE NOTICE 'OK - Tarifs historiques conserves';
END;
$$;

-- Ouverture immediate.
-- Conservation de la fermeture existante.
-- Si aucune fermeture prevue : fin decembre 2026.

UPDATE zenkai_private.christmas_shop_settings
SET
    enabled = true,
    opens_at = LEAST(COALESCE(opens_at, now()), now()),
    closes_at = COALESCE(
        closes_at,
        TIMESTAMPTZ '2027-01-01 00:00:00 Europe/Paris'
    )
WHERE singleton;

-- Verification effective de l'ouverture.

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM zenkai_private.christmas_shop_settings s
        WHERE singleton
          AND zenkai_private.christmas_is_open(s, now())
    ) THEN
        RAISE EXCEPTION 'Echec ouverture boutique Noel';
    END IF;

    RAISE NOTICE 'OK - Boutique Noel ouverte';
END;
$$;

SELECT
    enabled AS active,
    opens_at AS ouverture,
    closes_at AS fermeture,
    zenkai_private.christmas_is_open(s,now()) AS ouverte
FROM zenkai_private.christmas_shop_settings s;

SELECT
    c.name AS personnage,
    c.rarity AS rarete,
    o.price_zen AS prix_zen,
    o.on_sale AS en_vente
FROM zenkai_private.christmas_offers o
JOIN public.cards c ON c.id = o.card_id
ORDER BY o.card_id;

SELECT
    count(*) AS cartes_exclusives,
    sum(price_zen) AS prix_collection_complete
FROM zenkai_private.christmas_offers;

COMMIT;
