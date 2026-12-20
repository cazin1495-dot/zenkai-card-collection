BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

LOCK TABLE public.cards IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE zenkai_private.christmas_offers IN ACCESS EXCLUSIVE MODE;

CREATE TEMP TABLE noel_before ON COMMIT DROP AS
SELECT id, to_jsonb(c) AS data FROM public.cards c;

CREATE TEMP TABLE noel_offers_before ON COMMIT DROP AS
SELECT card_id, to_jsonb(o) AS data
FROM zenkai_private.christmas_offers o;

DO $$
BEGIN
    IF (SELECT count(*) FROM public.cards) <> 6935
       OR (SELECT count(*) FROM zenkai_private.christmas_offers) <> 16
    THEN
        RAISE EXCEPTION 'Etat initial inattendu';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.cards
        WHERE id BETWEEN 'noel-017' AND 'noel-024'
           OR sort_order BETWEEN 110017 AND 110024
    ) THEN
        RAISE EXCEPTION 'Collision catalogue';
    END IF;

    IF (
        SELECT count(*)
        FROM zenkai_private.christmas_offers
        WHERE card_id BETWEEN 'noel-009' AND 'noel-016'
          AND on_sale
          AND sale_starts_at = '2026-12-13 23:00:00+00'
          AND sale_ends_at IS NULL
    ) <> 8 THEN
        RAISE EXCEPTION 'Deuxieme rotation inattendue';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM zenkai_private.christmas_shop_settings
        WHERE singleton
          AND enabled
          AND opens_at <= '2026-12-20 23:00:00+00'
          AND closes_at = '2026-12-31 23:00:00+00'
    ) THEN
        RAISE EXCEPTION 'Parametres boutique inattendus';
    END IF;
END $$;

CREATE TEMP TABLE noel_new ON COMMIT DROP AS
SELECT
    'noel-' || lpad(n::text, 3, '0') AS id,
    name,
    series,
    category,
    price,
    popularity,
    110000 + n AS sort_order,
    '/noel-' || lpad(n::text, 3, '0')
        || '-' || slug || '-hd.webp' AS image_url
FROM (VALUES
    (17,'Levi Ackerman','L''Attaque des Titans','shonen',7500,50000,'levi'),
    (18,'Meliodas','Seven Deadly Sins','shonen',7500,50000,'meliodas'),
    (19,'Kakashi Hatake','Naruto','shonen',7500,50000,'kakashi'),
    (20,'Kirua Zoldyck','Hunter x Hunter','shonen',6500,35000,'kirua'),
    (21,'Boa Hancock','One Piece','shonen',6500,35000,'boa-hancock'),
    (22,'Lady Nagant','My Hero Academia','shonen',5000,20000,'lady-nagant'),
    (23,'Shoko Nishimiya','Silent Voice','shojo',5000,20000,'shoko-nishimiya'),
    (24,'Shinobu Kocho','Demon Slayer','shonen',6500,35000,'shinobu')
) v(n,name,series,category,price,popularity,slug);

UPDATE zenkai_private.christmas_offers
SET sale_ends_at = '2026-12-20 23:00:00+00'
WHERE card_id BETWEEN 'noel-009' AND 'noel-016';

INSERT INTO public.cards (
    id,
    name,
    title,
    series,
    description,
    rarity,
    category,
    role,
    sort_order,
    pack_ids,
    draw_packs,
    image_url,
    popularity,
    active,
    is_transcendance,
    is_custom_transcendance,
    metadata
)
SELECT
    id,
    name,
    series || ' · NOËL-' || right(id,3),
    series,
    name || ' dans une édition exclusive de Noël.',
    'mythique',
    category,
    'protagoniste',
    sort_order,
    '{}',
    '{}',
    image_url,
    popularity,
    true,
    false,
    false,
    jsonb_build_object(
        'source', jsonb_build_object(
            'id', id,
            'name', name,
            'title', series || ' · NOËL-' || right(id,3),
            'series', series,
            'description', name || ' dans une édition exclusive de Noël.',
            'rarity', 'mythique',
            'category', category,
            'role', 'protagoniste',
            'sort_order', sort_order,
            'pack_ids', '[]'::jsonb,
            'image_url', image_url,
            'popularity', popularity
        ),
        'eligibility', jsonb_build_object(
            'id', id,
            'packs', '[]'::jsonb,
            'drawable', false,
            'transcendance', false
        )
    )
FROM noel_new;

INSERT INTO zenkai_private.christmas_offers (
    card_id,
    price_zen,
    on_sale,
    sale_starts_at
)
SELECT
    id,
    price,
    true,
    '2026-12-20 23:00:00+00'
FROM noel_new;

DO $$
DECLARE
    t timestamptz;
    actual text[];
    expected text[];
    first_id integer;
BEGIN
    IF (SELECT count(*) FROM public.cards) <> 6943 THEN
        RAISE EXCEPTION 'Nombre de cartes incorrect';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM noel_before b
        LEFT JOIN public.cards c ON c.id = b.id
        WHERE to_jsonb(c) IS DISTINCT FROM b.data
    ) THEN
        RAISE EXCEPTION 'Catalogue historique modifie';
    END IF;

    IF (
        SELECT count(*)
        FROM zenkai_private.christmas_offers
    ) <> 24 THEN
        RAISE EXCEPTION 'Nombre offres incorrect';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM noel_offers_before b
        LEFT JOIN zenkai_private.christmas_offers o
            ON o.card_id = b.card_id
        WHERE to_jsonb(o) IS DISTINCT FROM
            CASE
                WHEN b.card_id BETWEEN 'noel-009' AND 'noel-016'
                THEN jsonb_set(
                    b.data,
                    '{sale_ends_at}',
                    to_jsonb('2026-12-20 23:00:00+00'::timestamptz)
                )
                ELSE b.data
            END
    ) THEN
        RAISE EXCEPTION 'Offres historiques modifiees';
    END IF;

    IF (
        SELECT sum(price_zen)
        FROM zenkai_private.christmas_offers
        WHERE card_id BETWEEN 'noel-017' AND 'noel-024'
    ) <> 52000 THEN
        RAISE EXCEPTION 'Prix incorrects';
    END IF;

    IF (
        SELECT count(*)
        FROM public.cards c
        JOIN noel_new n ON n.id = c.id
        WHERE c.rarity = 'mythique'
          AND c.active
          AND cardinality(c.pack_ids) = 0
          AND cardinality(c.draw_packs) = 0
          AND NOT c.is_transcendance
          AND NOT c.is_custom_transcendance
          AND c.image_url = n.image_url
    ) <> 8 THEN
        RAISE EXCEPTION 'Protection des nouvelles cartes invalide';
    END IF;

    FOREACH t IN ARRAY ARRAY[
        '2026-12-13 22:59:59.999999+00'::timestamptz,
        '2026-12-13 23:00:00+00'::timestamptz,
        '2026-12-20 22:59:59.999999+00'::timestamptz,
        '2026-12-20 23:00:00+00'::timestamptz,
        '2026-12-31 22:59:59+00'::timestamptz
    ]
    LOOP
        first_id := CASE
            WHEN t < '2026-12-13 23:00:00+00' THEN 1
            WHEN t < '2026-12-20 23:00:00+00' THEN 9
            ELSE 17
        END;

        SELECT array_agg(card_id ORDER BY card_id)
        INTO actual
        FROM zenkai_private.christmas_offers
        WHERE on_sale
          AND (sale_starts_at IS NULL OR t >= sale_starts_at)
          AND (sale_ends_at IS NULL OR t < sale_ends_at);

        SELECT array_agg(
            'noel-' || lpad(i::text,3,'0') ORDER BY i
        )
        INTO expected
        FROM generate_series(first_id, first_id + 7) i;

        IF actual IS DISTINCT FROM expected THEN
            RAISE EXCEPTION 'Rotation invalide a %', t;
        END IF;
    END LOOP;
END $$;

SET CONSTRAINTS ALL IMMEDIATE;

COMMIT;

SELECT
    'TROISIEME ROTATION INSTALLEE' AS resultat,
    (SELECT count(*) FROM public.cards) AS catalogue_reel,
    (
        SELECT count(*)
        FROM zenkai_private.christmas_offers
    ) AS offres_reelles,
    (
        SELECT count(*)
        FROM public.cards
        WHERE id BETWEEN 'noel-017' AND 'noel-024'
    ) AS nouvelles_cartes_en_base;