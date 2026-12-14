-- 122 : 15 Duo Pokemon, DUO-024 a DUO-038.
-- Projet cible : Beta 2 (bhrmgwfwvnlhzztyihbl).
-- MIGRATION DEFINITIVE : executer uniquement apres publication des 15 illustrations.
-- Ne declenche pas la publication Wakfu/Arcane 121 ; conserve son horaire.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '120s';
SET LOCAL standard_conforming_strings = on;

LOCK TABLE public.cards, zenkai_private.market_duo_members,
    public.market_card_references, public.market_card_prices
    IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE cards_snapshot_122 ON COMMIT DROP AS
SELECT id, to_jsonb(c) AS original FROM public.cards c;
CREATE TEMP TABLE duo_snapshot_122 ON COMMIT DROP AS
SELECT * FROM zenkai_private.market_duo_members;
CREATE TEMP TABLE refs_snapshot_122 ON COMMIT DROP AS
SELECT card_id, form, to_jsonb(r) AS original FROM public.market_card_references r;
CREATE TEMP TABLE prices_snapshot_122 ON COMMIT DROP AS
SELECT card_id, form, to_jsonb(p) AS original FROM public.market_card_prices p;
CREATE TEMP TABLE duo_candidates_snapshot_122 ON COMMIT DROP AS
SELECT v.card_id, v.form, to_jsonb(v) AS original
FROM zenkai_private.market_reference_candidates v
JOIN duo_snapshot_122 d ON d.duo_id = v.card_id;

CREATE TEMP TABLE cards_new_122 ON COMMIT DROP AS
SELECT * FROM jsonb_populate_recordset(NULL::public.cards,
$cards122$
[
  {
    "id": "duo-ho-oh-lugia",
    "name": "Ho-Oh & Lugia",
    "title": "Pokémon · DUO-024",
    "series": "Pokémon",
    "description": "Duo Pokémon réunissant Ho-Oh & Lugia.",
    "rarity": "duo",
    "sort_order": 100024,
    "category": "shonen",
    "role": null,
    "pack_ids": [
      "duo"
    ],
    "draw_packs": [
      "duo"
    ],
    "image_url": "/duo-ho-oh-lugia.webp",
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-mew-mewtwo",
    "name": "Mew & Mewtwo",
    "title": "Pokémon · DUO-025",
    "series": "Pokémon",
    "description": "Duo Pokémon réunissant Mew & Mewtwo.",
    "rarity": "duo",
    "sort_order": 100025,
    "category": "shonen",
    "role": null,
    "pack_ids": [
      "duo"
    ],
    "draw_packs": [
      "duo"
    ],
    "image_url": "/duo-mew-mewtwo.webp",
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-koraidon-miraidon",
    "name": "Koraidon & Miraidon",
    "title": "Pokémon · DUO-026",
    "series": "Pokémon",
    "description": "Duo Pokémon réunissant Koraidon & Miraidon.",
    "rarity": "duo",
    "sort_order": 100026,
    "category": "shonen",
    "role": null,
    "pack_ids": [
      "duo"
    ],
    "draw_packs": [
      "duo"
    ],
    "image_url": "/duo-koraidon-miraidon.webp",
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-zacian-zamazenta",
    "name": "Zacian & Zamazenta",
    "title": "Pokémon · DUO-027",
    "series": "Pokémon",
    "description": "Duo Pokémon réunissant Zacian & Zamazenta.",
    "rarity": "duo",
    "sort_order": 100027,
    "category": "shonen",
    "role": null,
    "pack_ids": [
      "duo"
    ],
    "draw_packs": [
      "duo"
    ],
    "image_url": "/duo-zacian-zamazenta.webp",
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-solgaleo-lunala",
    "name": "Solgaleo & Lunala",
    "title": "Pokémon · DUO-028",
    "series": "Pokémon",
    "description": "Duo Pokémon réunissant Solgaleo & Lunala.",
    "rarity": "duo",
    "sort_order": 100028,
    "category": "shonen",
    "role": null,
    "pack_ids": [
      "duo"
    ],
    "draw_packs": [
      "duo"
    ],
    "image_url": "/duo-solgaleo-lunala.webp",
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-groudon-kyogre",
    "name": "Groudon & Kyogre",
    "title": "Pokémon · DUO-029",
    "series": "Pokémon",
    "description": "Duo Pokémon réunissant Groudon & Kyogre.",
    "rarity": "duo",
    "sort_order": 100029,
    "category": "shonen",
    "role": null,
    "pack_ids": [
      "duo"
    ],
    "draw_packs": [
      "duo"
    ],
    "image_url": "/duo-groudon-kyogre.webp",
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-reshiram-zekrom",
    "name": "Reshiram & Zekrom",
    "title": "Pokémon · DUO-030",
    "series": "Pokémon",
    "description": "Duo Pokémon réunissant Reshiram & Zekrom.",
    "rarity": "duo",
    "sort_order": 100030,
    "category": "shonen",
    "role": null,
    "pack_ids": [
      "duo"
    ],
    "draw_packs": [
      "duo"
    ],
    "image_url": "/duo-reshiram-zekrom.webp",
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-xerneas-yveltal",
    "name": "Xerneas & Yveltal",
    "title": "Pokémon · DUO-031",
    "series": "Pokémon",
    "description": "Duo Pokémon réunissant Xerneas & Yveltal.",
    "rarity": "duo",
    "sort_order": 100031,
    "category": "shonen",
    "role": null,
    "pack_ids": [
      "duo"
    ],
    "draw_packs": [
      "duo"
    ],
    "image_url": "/duo-xerneas-yveltal.webp",
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-gladio-silvallie",
    "name": "Gladio & Silvallié",
    "title": "Pokémon · DUO-032",
    "series": "Pokémon",
    "description": "Duo Pokémon réunissant Gladio & Silvallié.",
    "rarity": "duo",
    "sort_order": 100032,
    "category": "shonen",
    "role": "protagoniste",
    "pack_ids": [
      "duo"
    ],
    "draw_packs": [
      "duo"
    ],
    "image_url": "/duo-gladio-silvallie.webp",
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-cynthia-carchacrok",
    "name": "Cynthia & Carchacrok",
    "title": "Pokémon · DUO-033",
    "series": "Pokémon",
    "description": "Duo Pokémon réunissant Cynthia & Carchacrok.",
    "rarity": "duo",
    "sort_order": 100033,
    "category": "shonen",
    "role": "protagoniste",
    "pack_ids": [
      "duo"
    ],
    "draw_packs": [
      "duo"
    ],
    "image_url": "/duo-cynthia-carchacrok.webp",
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-sacha-pikachu",
    "name": "Sacha & Pikachu",
    "title": "Pokémon · DUO-034",
    "series": "Pokémon",
    "description": "Duo Pokémon réunissant Sacha & Pikachu.",
    "rarity": "duo",
    "sort_order": 100034,
    "category": "shonen",
    "role": "protagoniste",
    "pack_ids": [
      "duo"
    ],
    "draw_packs": [
      "duo"
    ],
    "image_url": "/duo-sacha-pikachu.webp",
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-aurore-tiplouf",
    "name": "Aurore & Tiplouf",
    "title": "Pokémon · DUO-035",
    "series": "Pokémon",
    "description": "Duo Pokémon réunissant Aurore & Tiplouf.",
    "rarity": "duo",
    "sort_order": 100035,
    "category": "shonen",
    "role": "protagoniste",
    "pack_ids": [
      "duo"
    ],
    "draw_packs": [
      "duo"
    ],
    "image_url": "/duo-aurore-tiplouf.webp",
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-ondine-togepi",
    "name": "Ondine & Togepi",
    "title": "Pokémon · DUO-036",
    "series": "Pokémon",
    "description": "Duo Pokémon réunissant Ondine & Togepi.",
    "rarity": "duo",
    "sort_order": 100036,
    "category": "shonen",
    "role": "protagoniste",
    "pack_ids": [
      "duo"
    ],
    "draw_packs": [
      "duo"
    ],
    "image_url": "/duo-ondine-togepi.webp",
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-lilie-goupix-alola",
    "name": "Lilie & Goupix d'Alola",
    "title": "Pokémon · DUO-037",
    "series": "Pokémon",
    "description": "Duo Pokémon réunissant Lilie & Goupix d'Alola.",
    "rarity": "duo",
    "sort_order": 100037,
    "category": "shonen",
    "role": "protagoniste",
    "pack_ids": [
      "duo"
    ],
    "draw_packs": [
      "duo"
    ],
    "image_url": "/duo-lilie-goupix-alola.webp",
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-cornelia-lucario",
    "name": "Cornélia & Lucario",
    "title": "Pokémon · DUO-038",
    "series": "Pokémon",
    "description": "Duo Pokémon réunissant Cornélia & Lucario.",
    "rarity": "duo",
    "sort_order": 100038,
    "category": "shonen",
    "role": "protagoniste",
    "pack_ids": [
      "duo"
    ],
    "draw_packs": [
      "duo"
    ],
    "image_url": "/duo-cornelia-lucario.webp",
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  }
]
$cards122$::jsonb);

CREATE TEMP TABLE members_new_122 ON COMMIT DROP AS
SELECT * FROM (VALUES
    ('duo-ho-oh-lugia', 'pk-250', 'pk-249'),
    ('duo-mew-mewtwo', 'pk-151', 'pk-150'),
    ('duo-koraidon-miraidon', 'pk-1007', 'pk-1008'),
    ('duo-zacian-zamazenta', 'pk-888', 'pk-889'),
    ('duo-solgaleo-lunala', 'pk-791', 'pk-792'),
    ('duo-groudon-kyogre', 'pk-383', 'pk-382'),
    ('duo-reshiram-zekrom', 'pk-643', 'pk-644'),
    ('duo-xerneas-yveltal', 'pk-716', 'pk-717'),
    ('duo-gladio-silvallie', 'al-131545', 'pk-773'),
    ('duo-cynthia-carchacrok', 'al-17947', 'pk-445'),
    ('duo-sacha-pikachu', 'al-2473', 'pk-25'),
    ('duo-aurore-tiplouf', 'al-3966', 'pk-393'),
    ('duo-ondine-togepi', 'al-2909', 'pk-175'),
    ('duo-lilie-goupix-alola', 'al-125925', 'pk-37'),
    ('duo-cornelia-lucario', 'al-146598', 'pk-448')
) AS v(duo_id, first_id, second_id);

-- Etat initial : avant OU apres la publication Wakfu/Arcane.
-- La migration doit rester atomique, y compris le changement de garde 121.
DO $check122$
DECLARE
    n bigint;
    published bigint;
    old_def text;
    new_def text;
    missing text;
BEGIN
    SELECT count(*) INTO n FROM cards_snapshot_122;
    SELECT count(*) INTO published FROM public.cards WHERE id IN ('wakfu-yugo', 'wakfu-tristepin', 'wakfu-nox', 'wakfu-qilby', 'wakfu-adamai', 'wakfu-amalia', 'wakfu-evangelyne', 'wakfu-ruel', 'al-318488', 'arcane-vi', 'al-200025', 'al-200022', 'arcane-silco', 'arcane-sevika', 'arcane-viktor', 'arcane-jayce', 'arcane-vander', 'arcane-isha', 'arcane-mel', 'arcane-heimerdinger');
    IF NOT ((n = 6809 AND published = 0) OR (n = 6829 AND published = 20)) THEN
        RAISE EXCEPTION 'Etat initial inattendu : % cartes, % Wakfu/Arcane', n, published;
    END IF;
    IF (SELECT count(*) FROM public.cards WHERE rarity = 'duo') <> 23
       OR (SELECT count(*) FROM duo_snapshot_122) <> 23
       OR (SELECT count(*) FROM cards_new_122) <> 15
       OR (SELECT count(*) FROM members_new_122) <> 15 THEN
        RAISE EXCEPTION 'Totaux Duo initiaux incorrects';
    END IF;
    IF (SELECT count(*) FROM pg_trigger
        WHERE tgrelid = 'public.cards'::regclass AND tgenabled = 'A'
        AND tgname IN ('protect_catalogue_rows','protect_catalogue_truncate','protect_album_series_047')) <> 3 THEN
        RAISE EXCEPTION 'Protections historiques manquantes';
    END IF;
    IF EXISTS (SELECT 1 FROM cards_new_122 a JOIN public.cards c
        ON c.id = a.id OR c.sort_order = a.sort_order
        OR (c.series = a.series AND lower(c.name) = lower(a.name))) THEN
        RAISE EXCEPTION 'Collision catalogue Duo';
    END IF;
    IF EXISTS (SELECT 1 FROM members_new_122 m JOIN duo_snapshot_122 d ON d.duo_id = m.duo_id) THEN
        RAISE EXCEPTION 'Collision associations Bourse';
    END IF;
    SELECT string_agg(m.duo_id, ', ' ORDER BY m.duo_id) INTO missing
      FROM members_new_122 m
      LEFT JOIN public.cards a ON a.id = m.first_id AND a.active AND a.rarity <> 'duo'
      LEFT JOIN public.cards b ON b.id = m.second_id AND b.active AND b.rarity <> 'duo'
      WHERE a.id IS NULL OR b.id IS NULL;
    IF missing IS NOT NULL THEN
        RAISE EXCEPTION 'Membres Bourse invalides : %', missing;
    END IF;

    IF published = 0 THEN
        IF (SELECT count(*) FROM cron.job WHERE jobname = 'zenkai-wakfu-arcane-121'
            AND active AND schedule = '* * * * *'
            AND command = 'SELECT zenkai_private.release_wakfu_arcane_121();') <> 1 THEN
            RAISE EXCEPTION 'Tache de minuit absente ou modifiee';
        END IF;
        SELECT pg_get_functiondef('zenkai_private.release_wakfu_arcane_121()'::regprocedure) INTO old_def;
        IF position('2026-12-14 23:00:00+00' IN old_def) = 0
           OR position('PERFORM cron.unschedule(''zenkai-wakfu-arcane-121'');' IN old_def) = 0
           OR (length(old_def)-length(replace(old_def, 'IF (SELECT count(*) FROM public.cards) <> 6809', '')))
               <> length('IF (SELECT count(*) FROM public.cards) <> 6809')
           OR (length(old_def)-length(replace(old_def, 'IF (SELECT count(*) FROM public.cards) <> 6829', '')))
               <> length('IF (SELECT count(*) FROM public.cards) <> 6829') THEN
            RAISE EXCEPTION 'Fonction 121 differente de la version attendue';
        END IF;
        new_def := replace(old_def,
            'IF (SELECT count(*) FROM public.cards) <> 6809',
            $guard122$IF (SELECT count(*) FROM public.cards) <> 6824
       OR (SELECT count(*) FROM public.cards WHERE id IN ('duo-ho-oh-lugia', 'duo-mew-mewtwo', 'duo-koraidon-miraidon', 'duo-zacian-zamazenta', 'duo-solgaleo-lunala', 'duo-groudon-kyogre', 'duo-reshiram-zekrom', 'duo-xerneas-yveltal', 'duo-gladio-silvallie', 'duo-cynthia-carchacrok', 'duo-sacha-pikachu', 'duo-aurore-tiplouf', 'duo-ondine-togepi', 'duo-lilie-goupix-alola', 'duo-cornelia-lucario') AND active AND rarity = 'duo') <> 15$guard122$);
        new_def := replace(new_def, 'IF (SELECT count(*) FROM public.cards) <> 6829',
            'IF (SELECT count(*) FROM public.cards) <> 6844');
        new_def := replace(new_def, 'OK - 6809 cartes historiques intactes', 'OK - 6824 cartes historiques intactes');
        new_def := replace(new_def, 'OK - Catalogue de 6829 cartes', 'OK - Catalogue de 6844 cartes');
        EXECUTE new_def;
        RAISE NOTICE 'OK - Publication 121 conservee : memes 20 cartes, meme heure, garde adaptee aux 15 Duo';
    ELSE
        IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'zenkai-wakfu-arcane-121' AND active) THEN
            RAISE EXCEPTION 'Wakfu/Arcane publies mais tache encore active';
        END IF;
        RAISE NOTICE 'OK - Publication 121 deja effectuee, aucune modification de sa fonction';
    END IF;
END;
$check122$;

INSERT INTO public.cards (
    id, anilist_id, name, title, rarity, description, sort_order,
    category, series, role, pack_ids, draw_packs, image_url,
    popularity, active, is_transcendance, is_custom_transcendance
)
SELECT id, anilist_id, name, title, rarity, description, sort_order,
    category, series, role, pack_ids, draw_packs, image_url,
    popularity, active, is_transcendance, is_custom_transcendance
FROM cards_new_122;

INSERT INTO zenkai_private.market_duo_members (duo_id, first_id, second_id)
SELECT duo_id, first_id, second_id FROM members_new_122;

-- Correction ciblee des scores manquants pour DUO-024 a DUO-038.
-- La formule premium officielle, les scores reels et les autres cartes restent inchanges.
-- Bareme de secours : commune 0, non_commune 20, rare 40,
-- epique 60, legendaire 80, mythique 100.
-- Modification transactionnelle de la vue, sans toucher a ses droits ni a ses colonnes.
DO $duo_fallback122$
DECLARE
    old_def text;
    new_def text;
    ids text;
    old_expr constant text := '(zenkai_private.market_popularity_score(a.id, a.name, a.popularity) + zenkai_private.market_popularity_score(b.id, b.name, b.popularity)) / 2::numeric';
    replacement text;
BEGIN
    SELECT pg_get_viewdef('zenkai_private.market_reference_candidates'::regclass, true)
        INTO old_def;
    SELECT string_agg(quote_literal(id), ', ' ORDER BY id)
        INTO ids FROM cards_new_122;
    IF ids IS NULL OR (SELECT count(DISTINCT id) FROM cards_new_122) <> 15 THEN
        RAISE EXCEPTION 'Liste de Duo pour le correctif invalide';
    END IF;
    IF old_def IS NULL OR
       length(old_def) - length(replace(old_def, old_expr, '')) <> length(old_expr) THEN
        RAISE EXCEPTION 'Vue Bourse differente de la version verifiee : aucun remplacement';
    END IF;
    replacement := format($expr122$
        CASE WHEN f.id IN (%s) THEN
            (
                coalesce(zenkai_private.market_popularity_score(a.id, a.name, a.popularity),
                    CASE a.rarity::text
                        WHEN 'commune' THEN 0::numeric
                        WHEN 'non_commune' THEN 20::numeric
                        WHEN 'rare' THEN 40::numeric
                        WHEN 'epique' THEN 60::numeric
                        WHEN 'legendaire' THEN 80::numeric
                        WHEN 'mythique' THEN 100::numeric
                    END)
                + coalesce(zenkai_private.market_popularity_score(b.id, b.name, b.popularity),
                    CASE b.rarity::text
                        WHEN 'commune' THEN 0::numeric
                        WHEN 'non_commune' THEN 20::numeric
                        WHEN 'rare' THEN 40::numeric
                        WHEN 'epique' THEN 60::numeric
                        WHEN 'legendaire' THEN 80::numeric
                        WHEN 'mythique' THEN 100::numeric
                    END)
            ) / 2::numeric
        ELSE %s END
    $expr122$, ids, old_expr);
    new_def := replace(old_def, old_expr, replacement);
    EXECUTE 'CREATE OR REPLACE VIEW zenkai_private.market_reference_candidates AS ' || new_def;
    RAISE NOTICE 'OK - Score de secours limite aux 15 nouvelles Duo';
END;
$duo_fallback122$;

-- Prix calcules par la vue corrigee et la formule premium officielle.
CREATE TEMP TABLE candidates_122 ON COMMIT DROP AS
SELECT v.* FROM zenkai_private.market_reference_candidates v
JOIN cards_new_122 n ON n.id = v.card_id
WHERE v.form = 'base' AND v.rarity = 'duo';
DO $scores122$
DECLARE missing text;
BEGIN
    SELECT string_agg(n.id, ', ' ORDER BY n.id) INTO missing
    FROM cards_new_122 n LEFT JOIN candidates_122 c ON c.card_id = n.id
    WHERE c.card_id IS NULL OR c.reference_price IS NULL OR c.reference_price <= 0;
    IF missing IS NOT NULL THEN
        RAISE EXCEPTION 'Cote officielle indisponible : %', missing;
    END IF;
    IF (SELECT count(*) FROM candidates_122) <> 15 THEN
        RAISE EXCEPTION 'Nombre de cotes incorrect';
    END IF;
END;
$scores122$;

-- Meme formule de plancher que market_sync_references, limitee aux 15 Duo.
INSERT INTO public.market_card_references (card_id, form, name, rarity, reference_price, floor_price)
SELECT card_id, form, name, rarity, reference_price,
    greatest(1, round(reference_price::numeric / 4)::integer)
FROM candidates_122;

-- Initialisation des nouvelles cotes seulement, sans rafraichissement global.
INSERT INTO public.market_card_prices
(card_id, form, current_price, previous_price, unique_owners, circulating_copies)
SELECT card_id, form, reference_price, reference_price, 0, 0
FROM candidates_122;

DO $verify122$
BEGIN
    IF EXISTS (SELECT 1 FROM cards_snapshot_122 s LEFT JOIN public.cards c ON c.id=s.id
        WHERE c.id IS NULL OR to_jsonb(c) IS DISTINCT FROM s.original) THEN
        RAISE EXCEPTION 'Carte historique modifiee';
    END IF;
    IF EXISTS (SELECT * FROM duo_snapshot_122 EXCEPT SELECT * FROM zenkai_private.market_duo_members) THEN
        RAISE EXCEPTION 'Association historique modifiee';
    END IF;
    IF EXISTS (
        SELECT card_id, form, original FROM duo_candidates_snapshot_122
        EXCEPT
        SELECT v.card_id, v.form, to_jsonb(v)
        FROM zenkai_private.market_reference_candidates v
        JOIN duo_snapshot_122 d ON d.duo_id = v.card_id
    ) OR EXISTS (
        SELECT v.card_id, v.form, to_jsonb(v)
        FROM zenkai_private.market_reference_candidates v
        JOIN duo_snapshot_122 d ON d.duo_id = v.card_id
        EXCEPT
        SELECT card_id, form, original FROM duo_candidates_snapshot_122
    ) THEN
        RAISE EXCEPTION 'Calcul historique Duo modifie';
    END IF;
    IF EXISTS (SELECT 1 FROM refs_snapshot_122 s LEFT JOIN public.market_card_references r USING(card_id,form)
        WHERE r.card_id IS NULL OR to_jsonb(r) IS DISTINCT FROM s.original)
       OR EXISTS (SELECT 1 FROM prices_snapshot_122 s LEFT JOIN public.market_card_prices p USING(card_id,form)
        WHERE p.card_id IS NULL OR to_jsonb(p) IS DISTINCT FROM s.original) THEN
        RAISE EXCEPTION 'Cote historique modifiee';
    END IF;
    IF (SELECT count(*) FROM public.cards) <> (SELECT count(*) + 15 FROM cards_snapshot_122)
       OR (SELECT count(*) FROM public.cards WHERE rarity = 'duo' AND active) <> 38
       OR (SELECT count(*) FROM zenkai_private.market_duo_members) <> 38
       OR (SELECT count(*) FROM public.market_card_references) <> (SELECT count(*) + 15 FROM refs_snapshot_122)
       OR (SELECT count(*) FROM public.market_card_prices) <> (SELECT count(*) + 15 FROM prices_snapshot_122) THEN
        RAISE EXCEPTION 'Totaux finaux incorrects';
    END IF;
    IF EXISTS (SELECT 1 FROM cards_new_122 n LEFT JOIN public.cards c ON c.id = n.id
        WHERE c.id IS NULL OR ROW(c.name,c.title,c.description,c.series,c.rarity,c.sort_order,c.category,
            c.role,c.pack_ids,c.draw_packs,c.image_url,c.popularity,c.anilist_id,c.active,c.is_transcendance,c.is_custom_transcendance)
        IS DISTINCT FROM ROW(n.name,n.title,n.description,n.series,n.rarity,n.sort_order,n.category,
            n.role,n.pack_ids,n.draw_packs,n.image_url,n.popularity,n.anilist_id,n.active,n.is_transcendance,n.is_custom_transcendance)) THEN
        RAISE EXCEPTION 'Nouvelle carte incorrecte';
    END IF;
    IF EXISTS (SELECT 1 FROM members_new_122 n LEFT JOIN zenkai_private.market_duo_members d USING(duo_id)
        WHERE d.duo_id IS NULL OR ROW(d.first_id,d.second_id) IS DISTINCT FROM ROW(n.first_id,n.second_id)) THEN
        RAISE EXCEPTION 'Nouvelle association incorrecte';
    END IF;
    IF EXISTS (SELECT 1 FROM cards_new_122 n CROSS JOIN unnest(ARRAY['shonen','seinen','shojo','sport','protagoniste','antagoniste','zenkai','duo']) AS p(pack)
        WHERE coalesce(n.id = ANY(zenkai_private.pack_candidates(p.pack,'duo',ARRAY[]::text[])),false)
          IS DISTINCT FROM (p.pack = 'duo')) THEN
        RAISE EXCEPTION 'Eligibilite tirage Duo incorrecte';
    END IF;
    IF EXISTS (SELECT 1 FROM candidates_122 c LEFT JOIN public.market_card_references r USING(card_id,form)
        LEFT JOIN public.market_card_prices p USING(card_id,form)
        WHERE r.card_id IS NULL OR p.card_id IS NULL
          OR r.reference_price IS DISTINCT FROM c.reference_price
          OR r.floor_price IS DISTINCT FROM greatest(1,round(c.reference_price::numeric / 4)::integer)
          OR p.current_price IS DISTINCT FROM c.reference_price
          OR p.previous_price IS DISTINCT FROM c.reference_price
          OR p.unique_owners <> 0 OR p.circulating_copies <> 0) THEN
        RAISE EXCEPTION 'Nouvelle cote incorrecte';
    END IF;
    RAISE NOTICE 'OK - 15 nouvelles Duo, 38 Duo actives, aucune carte ni cote historique modifiee';
    RAISE NOTICE 'OK - 120 controles eligibilite (15 Duo x 8 packs)';
END;
$verify122$;

SELECT c.id,c.name,c.title,c.draw_packs,m.first_id,m.second_id,r.reference_price,r.floor_price,p.current_price,
    (SELECT count(*) FROM public.cards) AS total_cartes_apres_duo,
    (SELECT count(*) FROM public.cards WHERE rarity = 'duo' AND active) AS total_duo_actives
FROM cards_new_122 n JOIN public.cards c ON c.id = n.id
JOIN zenkai_private.market_duo_members m ON m.duo_id = c.id
JOIN public.market_card_references r ON r.card_id = c.id AND r.form = 'base'
JOIN public.market_card_prices p ON p.card_id = c.id AND p.form = 'base'
ORDER BY c.sort_order;

COMMIT;
