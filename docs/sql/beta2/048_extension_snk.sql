BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

LOCK TABLE public.cards
IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE catalogue_snapshot_048
ON COMMIT DROP AS
SELECT id, to_jsonb(c) AS original
FROM public.cards c;

CREATE TEMP TABLE nouvelles_cartes_048
ON COMMIT DROP AS
SELECT *
FROM jsonb_populate_recordset(
    NULL::public.cards,
    $snk$[
  {
    "id": "al-125661",
    "anilist_id": 125661,
    "name": "Zeke Jäger",
    "title": "L'Attaque des Titans • Zeke Jäger",
    "rarity": "legendaire",
    "description": "Détenteur du Titan Bestial et stratège redoutable.",
    "category": "shonen",
    "series": "L'Attaque des Titans",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "draw_packs": [
      "shonen",
      "antagoniste",
      "zenkai",
      "duo"
    ],
    "image_url": "https://s4.anilist.co/file/anilistcdn/character/large/b125661-FiqFvAtNlL0v.png",
    "popularity": 3472,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false,
    "sort_order": 120737
  },
  {
    "id": "al-125603",
    "anilist_id": 125603,
    "name": "Pieck Finger",
    "title": "L'Attaque des Titans • Pieck Finger",
    "rarity": "epique",
    "description": "Détentrice du Titan Charrette, réputée pour son intelligence tactique.",
    "category": "shonen",
    "series": "L'Attaque des Titans",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "draw_packs": [
      "shonen",
      "antagoniste",
      "zenkai",
      "duo"
    ],
    "image_url": "https://s4.anilist.co/file/anilistcdn/character/large/b125603-Z2rgiHUGbAmY.png",
    "popularity": 3294,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false,
    "sort_order": 120738
  },
  {
    "id": "al-125662",
    "anilist_id": 125662,
    "name": "Porco Galliard",
    "title": "L'Attaque des Titans • Porco Galliard",
    "rarity": "epique",
    "description": "Guerrier de Mahr et détenteur du Titan Mâchoire.",
    "category": "shonen",
    "series": "L'Attaque des Titans",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "draw_packs": [
      "shonen",
      "antagoniste",
      "zenkai",
      "duo"
    ],
    "image_url": "https://s4.anilist.co/file/anilistcdn/character/large/b125662-an9dgh4LZ016.png",
    "popularity": 433,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false,
    "sort_order": 120739
  },
  {
    "id": "al-125659",
    "anilist_id": 125659,
    "name": "Gabi Braun",
    "title": "L'Attaque des Titans • Gabi Braun",
    "rarity": "rare",
    "description": "Jeune candidate guerrière de Mahr au caractère déterminé.",
    "category": "shonen",
    "series": "L'Attaque des Titans",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "draw_packs": [
      "shonen",
      "antagoniste",
      "zenkai",
      "duo"
    ],
    "image_url": "https://s4.anilist.co/file/anilistcdn/character/large/b125659-O37MZQWibV7g.png",
    "popularity": 9602,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false,
    "sort_order": 120740
  },
  {
    "id": "al-125660",
    "anilist_id": 125660,
    "name": "Falco Grice",
    "title": "L'Attaque des Titans • Falco Grice",
    "rarity": "epique",
    "description": "Jeune guerrier courageux et profondément bienveillant.",
    "category": "shonen",
    "series": "L'Attaque des Titans",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "image_url": "https://s4.anilist.co/file/anilistcdn/character/large/b125660-mrmpOJLjJIkv.jpg",
    "popularity": 1081,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false,
    "sort_order": 120741
  },
  {
    "id": "al-133216",
    "anilist_id": 133216,
    "name": "Yelena",
    "title": "L'Attaque des Titans • Yelena",
    "rarity": "rare",
    "description": "Figure des volontaires anti-Mahr et fidèle partisane de Zeke.",
    "category": "shonen",
    "series": "L'Attaque des Titans",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "draw_packs": [
      "shonen",
      "antagoniste",
      "zenkai",
      "duo"
    ],
    "image_url": "https://s4.anilist.co/file/anilistcdn/character/large/b133216-HKl61n4F7eYv.png",
    "popularity": 872,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false,
    "sort_order": 120742
  },
  {
    "id": "al-127703",
    "anilist_id": 127703,
    "name": "Floch Forster",
    "title": "L'Attaque des Titans • Floch Forster",
    "rarity": "rare",
    "description": "Ancien soldat du Bataillon d'exploration devenu figure des pro-Jäger.",
    "category": "shonen",
    "series": "L'Attaque des Titans",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "draw_packs": [
      "shonen",
      "antagoniste",
      "zenkai",
      "duo"
    ],
    "image_url": "https://s4.anilist.co/file/anilistcdn/character/large/b127703-qNIccR0yPZKu.png",
    "popularity": 818,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false,
    "sort_order": 120743
  },
  {
    "id": "al-192909",
    "anilist_id": 192909,
    "name": "Onyankopon",
    "title": "L'Attaque des Titans • Onyankopon",
    "rarity": "non_commune",
    "description": "Pilote talentueux et allié du Bataillon d'exploration.",
    "category": "shonen",
    "series": "L'Attaque des Titans",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "image_url": "https://s4.anilist.co/file/anilistcdn/character/large/b192909-81EoCndP0uEH.png",
    "popularity": 230,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false,
    "sort_order": 120744
  },
  {
    "id": "al-127443",
    "anilist_id": 127443,
    "name": "Kenny Ackerman",
    "title": "L'Attaque des Titans • Kenny Ackerman",
    "rarity": "epique",
    "description": "Combattant redoutable issu de la famille Ackerman.",
    "category": "shonen",
    "series": "L'Attaque des Titans",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "draw_packs": [
      "shonen",
      "antagoniste",
      "zenkai",
      "duo"
    ],
    "image_url": "https://s4.anilist.co/file/anilistcdn/character/large/127443-aVMXGOchpsvj.png",
    "popularity": 667,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false,
    "sort_order": 120745
  },
  {
    "id": "al-87929",
    "anilist_id": 87929,
    "name": "Isabel Magnolia",
    "title": "L'Attaque des Titans • Isabel Magnolia",
    "rarity": "non_commune",
    "description": "Amie de Levi originaire de la cité souterraine.",
    "category": "shonen",
    "series": "L'Attaque des Titans",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "image_url": "https://s4.anilist.co/file/anilistcdn/character/large/n87929-FobmgcjvYLJI.jpg",
    "popularity": 162,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false,
    "sort_order": 120746
  },
  {
    "id": "al-87928",
    "anilist_id": 87928,
    "name": "Furlan Church",
    "title": "L'Attaque des Titans • Furlan Church",
    "rarity": "non_commune",
    "description": "Compagnon de Levi et Isabel dans la cité souterraine.",
    "category": "shonen",
    "series": "L'Attaque des Titans",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "image_url": "https://s4.anilist.co/file/anilistcdn/character/large/n87928-Dfg1T9uJBZ4s.jpg",
    "popularity": 106,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false,
    "sort_order": 120747
  },
  {
    "id": "al-127360",
    "anilist_id": 127360,
    "name": "Rod Reiss",
    "title": "L'Attaque des Titans • Rod Reiss",
    "rarity": "rare",
    "description": "Membre de la véritable famille royale des murs.",
    "category": "shonen",
    "series": "L'Attaque des Titans",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "draw_packs": [
      "shonen",
      "antagoniste",
      "zenkai",
      "duo"
    ],
    "image_url": "https://s4.anilist.co/file/anilistcdn/character/large/127360-UgSpq6e0DAYz.jpg",
    "popularity": 10,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false,
    "sort_order": 120748
  },
  {
    "id": "al-127624",
    "anilist_id": 127624,
    "name": "Frieda Reiss",
    "title": "L'Attaque des Titans • Frieda Reiss",
    "rarity": "epique",
    "description": "Héritière de la famille Reiss et détentrice du Titan Originel.",
    "category": "shonen",
    "series": "L'Attaque des Titans",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "image_url": "https://s4.anilist.co/file/anilistcdn/character/large/n127624-mmQqGCYRW69r.jpg",
    "popularity": 92,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false,
    "sort_order": 120749
  },
  {
    "id": "al-127570",
    "anilist_id": 127570,
    "name": "Uri Reiss",
    "title": "L'Attaque des Titans • Uri Reiss",
    "rarity": "epique",
    "description": "Ancien détenteur du Titan Originel et frère de Rod Reiss.",
    "category": "shonen",
    "series": "L'Attaque des Titans",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "image_url": "https://s4.anilist.co/file/anilistcdn/character/large/127570-b7zpa6DSq2iA.png",
    "popularity": 21,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false,
    "sort_order": 120750
  },
  {
    "id": "al-199551",
    "anilist_id": 199551,
    "name": "Ymir Fritz",
    "title": "L'Attaque des Titans • Ymir Fritz",
    "rarity": "mythique",
    "description": "Première détentrice du pouvoir des Titans, à l'origine de leur histoire.",
    "category": "shonen",
    "series": "L'Attaque des Titans",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "image_url": "https://s4.anilist.co/file/anilistcdn/character/large/b199551-UNzb9vgcbOIx.png",
    "popularity": 222,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false,
    "sort_order": 120751
  }
]$snk$::jsonb
);

DO $$
BEGIN
    IF (SELECT count(*) FROM public.cards) <> 6756
       OR (SELECT max(sort_order) FROM public.cards) <> 120736
       OR (SELECT count(*) FROM nouvelles_cartes_048) <> 15
    THEN
        RAISE EXCEPTION 'Catalogue initial inattendu';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.cards c
        JOIN nouvelles_cartes_048 n
          ON c.id = n.id
          OR c.anilist_id = n.anilist_id
          OR c.sort_order = n.sort_order
          OR (
              c.series = n.series
              AND lower(c.name) = lower(n.name)
          )
    ) THEN
        RAISE EXCEPTION 'Collision dans le catalogue';
    END IF;

    IF (
        SELECT count(*)
        FROM pg_trigger
        WHERE tgrelid = 'public.cards'::regclass
          AND tgenabled = 'A'
          AND tgname IN (
              'protect_catalogue_rows',
              'protect_catalogue_truncate',
              'protect_album_series_047'
          )
    ) <> 3 THEN
        RAISE EXCEPTION 'Protections incompletes';
    END IF;

    RAISE NOTICE 'OK - Aucun conflit historique';
END;
$$;

INSERT INTO public.cards (
    id, anilist_id, name, title, rarity,
    description, sort_order, category, series,
    role, pack_ids, draw_packs, image_url,
    popularity, active,
    is_transcendance, is_custom_transcendance
)
SELECT
    id, anilist_id, name, title, rarity,
    description, sort_order, category, series,
    role, pack_ids, draw_packs, image_url,
    popularity, active,
    is_transcendance, is_custom_transcendance
FROM nouvelles_cartes_048;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM catalogue_snapshot_048 s
        LEFT JOIN public.cards c ON c.id = s.id
        WHERE c.id IS NULL
           OR to_jsonb(c) IS DISTINCT FROM s.original
    ) THEN
        RAISE EXCEPTION 'Carte historique modifiee';
    END IF;

    IF (SELECT count(*) FROM public.cards) <> 6771
       OR (
           SELECT count(*) FROM public.cards
           WHERE active
       ) <> 6770
       OR (
           SELECT count(*) FROM public.cards
           WHERE active
             AND series = 'L''Attaque des Titans'
       ) <> 43
    THEN
        RAISE EXCEPTION 'Totaux incorrects';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM nouvelles_cartes_048 n
        LEFT JOIN public.cards c ON c.id = n.id
        WHERE c.id IS NULL
           OR ROW(
               c.name, c.rarity, c.series, c.role,
               c.image_url, c.draw_packs, c.pack_ids,
               c.sort_order, c.anilist_id, c.popularity,
               c.description, c.title, c.category,
               c.active, c.is_transcendance,
               c.is_custom_transcendance
           ) IS DISTINCT FROM ROW(
               n.name, n.rarity, n.series, n.role,
               n.image_url, n.draw_packs, n.pack_ids,
               n.sort_order, n.anilist_id, n.popularity,
               n.description, n.title, n.category,
               n.active, n.is_transcendance,
               n.is_custom_transcendance
           )
    ) THEN
        RAISE EXCEPTION 'Nouvelle carte incorrecte';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM nouvelles_cartes_048 n
        CROSS JOIN LATERAL
            unnest(n.draw_packs) AS p(pack)
        WHERE NOT (
            n.id = ANY(
                zenkai_private.pack_candidates(
                    p.pack,
                    n.rarity,
                    ARRAY[]::text[]
                )
            )
        )
    ) THEN
        RAISE EXCEPTION 'Nouvelle carte absente des tirages';
    END IF;

    RAISE NOTICE 'OK - 6756 cartes historiques intactes';
    RAISE NOTICE 'OK - 15 nouvelles cartes conformes';
    RAISE NOTICE 'OK - 60 compatibilites de tirage verifiees';
    RAISE NOTICE 'OK - Album SNK de 43 cartes';
    RAISE NOTICE 'OK - Catalogue de 6771 cartes';
    RAISE NOTICE 'OK - Aucune rarete historique modifiee';
END;
$$;

SELECT rarity, count(*) AS nouvelles_cartes
FROM nouvelles_cartes_048
GROUP BY rarity
ORDER BY rarity;

COMMIT;
