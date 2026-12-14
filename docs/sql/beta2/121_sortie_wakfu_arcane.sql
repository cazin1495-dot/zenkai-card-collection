BEGIN;

CREATE FUNCTION zenkai_private.release_wakfu_arcane_121()
RETURNS void
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $publication$
BEGIN
    IF clock_timestamp() < TIMESTAMPTZ '2026-12-14 23:00:00+00' THEN
        RETURN;
    END IF;

LOCK TABLE public.cards
IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE catalogue_snapshot_121
ON COMMIT DROP AS
SELECT id, to_jsonb(c) AS original
FROM public.cards c;

CREATE TEMP TABLE nouvelles_cartes_121
ON COMMIT DROP AS
SELECT *
FROM jsonb_populate_recordset(
    NULL::public.cards,
    $release$[
  {
    "id": "wakfu-yugo",
    "name": "Yugo",
    "title": "Wakfu • Yugo",
    "rarity": "mythique",
    "description": "Personnage de Wakfu.",
    "sort_order": 120782,
    "category": "shonen",
    "series": "Wakfu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/wakfu/yugo.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "wakfu-tristepin",
    "name": "Tristepin",
    "title": "Wakfu • Tristepin",
    "rarity": "mythique",
    "description": "Personnage de Wakfu.",
    "sort_order": 120783,
    "category": "shonen",
    "series": "Wakfu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/wakfu/tristepin.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "wakfu-nox",
    "name": "Nox",
    "title": "Wakfu • Nox",
    "rarity": "mythique",
    "description": "Personnage de Wakfu.",
    "sort_order": 120784,
    "category": "shonen",
    "series": "Wakfu",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/wakfu/nox.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "antagoniste",
      "zenkai"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "wakfu-qilby",
    "name": "Qilby",
    "title": "Wakfu • Qilby",
    "rarity": "mythique",
    "description": "Personnage de Wakfu.",
    "sort_order": 120785,
    "category": "shonen",
    "series": "Wakfu",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/wakfu/qilby.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "antagoniste",
      "zenkai"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "wakfu-adamai",
    "name": "Adamaï",
    "title": "Wakfu • Adamaï",
    "rarity": "legendaire",
    "description": "Personnage de Wakfu.",
    "sort_order": 120786,
    "category": "shonen",
    "series": "Wakfu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/wakfu/adamai.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "wakfu-amalia",
    "name": "Amalia",
    "title": "Wakfu • Amalia",
    "rarity": "epique",
    "description": "Personnage de Wakfu.",
    "sort_order": 120787,
    "category": "shonen",
    "series": "Wakfu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/wakfu/amalia.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "wakfu-evangelyne",
    "name": "Évangelyne",
    "title": "Wakfu • Évangelyne",
    "rarity": "epique",
    "description": "Personnage de Wakfu.",
    "sort_order": 120788,
    "category": "shonen",
    "series": "Wakfu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/wakfu/evangelyne.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "wakfu-ruel",
    "name": "Ruel Stroud",
    "title": "Wakfu • Ruel Stroud",
    "rarity": "rare",
    "description": "Personnage de Wakfu.",
    "sort_order": 120789,
    "category": "shonen",
    "series": "Wakfu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/wakfu/ruel.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "al-318488",
    "name": "Jinx",
    "title": "Arcane • Jinx",
    "rarity": "mythique",
    "description": "Personnage de Arcane.",
    "sort_order": 120790,
    "category": "shonen",
    "series": "Arcane",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "https://s4.anilist.co/file/anilistcdn/character/large/b318488-nDSqz6AlFCT9.png",
    "popularity": 0,
    "anilist_id": 318488,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "arcane-vi",
    "name": "Vi",
    "title": "Arcane • Vi",
    "rarity": "mythique",
    "description": "Personnage de Arcane.",
    "sort_order": 120791,
    "category": "shonen",
    "series": "Arcane",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/arcane/vi.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "al-200025",
    "name": "Ekko",
    "title": "Arcane • Ekko",
    "rarity": "mythique",
    "description": "Personnage de Arcane.",
    "sort_order": 120792,
    "category": "shonen",
    "series": "Arcane",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "https://s4.anilist.co/file/anilistcdn/character/large/b200025-FOWSyCprydae.png",
    "popularity": 0,
    "anilist_id": 200025,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "al-200022",
    "name": "Caitlyn Kiramman",
    "title": "Arcane • Caitlyn Kiramman",
    "rarity": "legendaire",
    "description": "Personnage de Arcane.",
    "sort_order": 120793,
    "category": "shonen",
    "series": "Arcane",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "https://s4.anilist.co/file/anilistcdn/character/large/b200022-IroSA35DKvdW.png",
    "popularity": 0,
    "anilist_id": 200022,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "arcane-silco",
    "name": "Silco",
    "title": "Arcane • Silco",
    "rarity": "legendaire",
    "description": "Personnage de Arcane.",
    "sort_order": 120794,
    "category": "shonen",
    "series": "Arcane",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/arcane/silco.jpeg",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "antagoniste",
      "zenkai"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "arcane-sevika",
    "name": "Sevika",
    "title": "Arcane • Sevika",
    "rarity": "legendaire",
    "description": "Personnage de Arcane.",
    "sort_order": 120795,
    "category": "shonen",
    "series": "Arcane",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/arcane/sevika.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "antagoniste",
      "zenkai"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "arcane-viktor",
    "name": "Viktor",
    "title": "Arcane • Viktor",
    "rarity": "epique",
    "description": "Personnage de Arcane.",
    "sort_order": 120796,
    "category": "shonen",
    "series": "Arcane",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/arcane/viktor.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "antagoniste",
      "zenkai"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "arcane-jayce",
    "name": "Jayce Talis",
    "title": "Arcane • Jayce Talis",
    "rarity": "epique",
    "description": "Personnage de Arcane.",
    "sort_order": 120797,
    "category": "shonen",
    "series": "Arcane",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/arcane/jayce.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "arcane-vander",
    "name": "Vander",
    "title": "Arcane • Vander",
    "rarity": "epique",
    "description": "Personnage de Arcane.",
    "sort_order": 120798,
    "category": "shonen",
    "series": "Arcane",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/arcane/vander.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "arcane-isha",
    "name": "Isha",
    "title": "Arcane • Isha",
    "rarity": "epique",
    "description": "Personnage de Arcane.",
    "sort_order": 120799,
    "category": "shonen",
    "series": "Arcane",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/arcane/isha.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "arcane-mel",
    "name": "Mel Medarda",
    "title": "Arcane • Mel Medarda",
    "rarity": "rare",
    "description": "Personnage de Arcane.",
    "sort_order": 120800,
    "category": "shonen",
    "series": "Arcane",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/arcane/mel.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "arcane-heimerdinger",
    "name": "Heimerdinger",
    "title": "Arcane • Heimerdinger",
    "rarity": "rare",
    "description": "Personnage de Arcane.",
    "sort_order": 120801,
    "category": "shonen",
    "series": "Arcane",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/arcane/heimerdinger.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  }
]$release$::jsonb
);

    IF (SELECT count(*) FROM public.cards) <> 6809
       OR (SELECT count(*) FROM nouvelles_cartes_121) <> 20
    THEN
        RAISE EXCEPTION 'Catalogue initial inattendu';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.cards c
        JOIN nouvelles_cartes_121 n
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
FROM nouvelles_cartes_121;

    IF EXISTS (
        SELECT 1
        FROM catalogue_snapshot_121 s
        LEFT JOIN public.cards c ON c.id = s.id
        WHERE c.id IS NULL
           OR to_jsonb(c) IS DISTINCT FROM s.original
    ) THEN
        RAISE EXCEPTION 'Carte historique modifiee';
    END IF;

    IF (SELECT count(*) FROM public.cards) <> 6829
    THEN
        RAISE EXCEPTION 'Totaux incorrects';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM nouvelles_cartes_121 n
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
        FROM nouvelles_cartes_121 n
        CROSS JOIN LATERAL
            unnest(n.draw_packs) AS p(pack)
        WHERE NOT COALESCE(
            n.id = ANY(
                zenkai_private.pack_candidates(
                    p.pack,
                    n.rarity,
                    ARRAY[]::text[]
                )
            ), false
        )
    ) THEN
        RAISE EXCEPTION 'Nouvelle carte absente des tirages';
    END IF;

    RAISE NOTICE 'OK - 6809 cartes historiques intactes';
    RAISE NOTICE 'OK - 20 nouvelles cartes conformes';
    RAISE NOTICE 'OK - 60 compatibilites de tirage verifiees';
    RAISE NOTICE 'OK - Albums Wakfu et Arcane';
    RAISE NOTICE 'OK - Catalogue de 6829 cartes';
    RAISE NOTICE 'OK - Aucune rarete historique modifiee';



    PERFORM cron.unschedule('zenkai-wakfu-arcane-121');
END;
$publication$;

REVOKE ALL ON FUNCTION zenkai_private.release_wakfu_arcane_121() FROM PUBLIC, anon, authenticated, service_role;

SELECT cron.schedule('zenkai-wakfu-arcane-121', '* * * * *', 'SELECT zenkai_private.release_wakfu_arcane_121();');

COMMIT;
