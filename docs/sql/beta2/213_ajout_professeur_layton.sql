-- SIMULATION ROLLBACK PROFESSEUR LAYTON. Transaction protegee avec ROLLBACK.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '120s';
LOCK TABLE public.cards, public.market_card_references, public.market_card_prices, zenkai_private.album_claims IN SHARE ROW EXCLUSIVE MODE;
CREATE TEMP TABLE old_cards ON COMMIT DROP AS SELECT id,to_jsonb(c) AS data FROM public.cards c;
CREATE TEMP TABLE old_refs ON COMMIT DROP AS SELECT card_id,form,to_jsonb(c) AS data FROM public.market_card_references c;
CREATE TEMP TABLE old_prices ON COMMIT DROP AS SELECT card_id,form,to_jsonb(c) AS data FROM public.market_card_prices c;
CREATE TEMP TABLE old_claims ON COMMIT DROP AS SELECT to_jsonb(c) AS data FROM zenkai_private.album_claims c;
CREATE TEMP TABLE new_cards ON COMMIT DROP AS SELECT * FROM jsonb_populate_recordset(NULL::public.cards,$cards$
[
  {
    "id": "layton-luke-triton",
    "name": "Luke Triton",
    "title": "Professeur Layton • Luke Triton",
    "rarity": "mythique",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160000,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-luke-triton.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-don-paolo",
    "name": "Don Paolo",
    "title": "Professeur Layton • Don Paolo",
    "rarity": "mythique",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160001,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/professeur-layton/layton-don-paolo.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "antagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-hershel-layton",
    "name": "Hershel Layton",
    "title": "Professeur Layton • Hershel Layton",
    "rarity": "mythique",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160002,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-hershel-layton.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-jean-descole",
    "name": "Jean Descole",
    "title": "Professeur Layton • Jean Descole",
    "rarity": "mythique",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160003,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/professeur-layton/layton-jean-descole.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "antagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-phoenix-wright",
    "name": "Phoenix Wright",
    "title": "Professeur Layton • Phoenix Wright",
    "rarity": "mythique",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160004,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-phoenix-wright.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-katrielle-layton",
    "name": "Katrielle Layton",
    "title": "Professeur Layton • Katrielle Layton",
    "rarity": "mythique",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160005,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-katrielle-layton.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-emmy-altava",
    "name": "Emmy Altava",
    "title": "Professeur Layton • Emmy Altava",
    "rarity": "legendaire",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160006,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-emmy-altava.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-flora-reinhold",
    "name": "Flora Reinhold",
    "title": "Professeur Layton • Flora Reinhold",
    "rarity": "legendaire",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160007,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-flora-reinhold.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-dimitri-allen",
    "name": "Dimitri Allen",
    "title": "Professeur Layton • Dimitri Allen",
    "rarity": "legendaire",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160008,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/professeur-layton/layton-dimitri-allen.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "antagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-aurora",
    "name": "Aurora",
    "title": "Professeur Layton • Aurora",
    "rarity": "legendaire",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160009,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-aurora.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-leon-bronev",
    "name": "Leon Bronev",
    "title": "Professeur Layton • Leon Bronev",
    "rarity": "legendaire",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160010,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/professeur-layton/layton-leon-bronev.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "antagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-maya-fey",
    "name": "Maya Fey",
    "title": "Professeur Layton • Maya Fey",
    "rarity": "legendaire",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160011,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-maya-fey.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-anthony-herzen",
    "name": "Anthony Herzen",
    "title": "Professeur Layton • Anthony Herzen",
    "rarity": "legendaire",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160012,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/professeur-layton/layton-anthony-herzen.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "antagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-arianna-barde",
    "name": "Arianna Barde",
    "title": "Professeur Layton • Arianna Barde",
    "rarity": "epique",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160013,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-arianna-barde.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-darklaw",
    "name": "Darklaw",
    "title": "Professeur Layton • Darklaw",
    "rarity": "epique",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160014,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/professeur-layton/layton-darklaw.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "antagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-espella-cantabella",
    "name": "Espella Cantabella",
    "title": "Professeur Layton • Espella Cantabella",
    "rarity": "epique",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160015,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-espella-cantabella.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-sherl",
    "name": "Sherl",
    "title": "Professeur Layton • Sherl",
    "rarity": "epique",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160016,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-sherl.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-ernest-greeves",
    "name": "Ernest Greeves",
    "title": "Professeur Layton • Ernest Greeves",
    "rarity": "epique",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160017,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-ernest-greeves.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-inspector-chelmey",
    "name": "Inspector Chelmey",
    "title": "Professeur Layton • Inspector Chelmey",
    "rarity": "epique",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160018,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-inspector-chelmey.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-inspector-grosky",
    "name": "Inspector Grosky",
    "title": "Professeur Layton • Inspector Grosky",
    "rarity": "epique",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160019,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-inspector-grosky.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-sophia",
    "name": "Sophia",
    "title": "Professeur Layton • Sophia",
    "rarity": "epique",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160020,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-sophia.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-bill-hawks",
    "name": "Bill Hawks",
    "title": "Professeur Layton • Bill Hawks",
    "rarity": "epique",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160021,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/professeur-layton/layton-bill-hawks.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "antagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-zacharias-barnham",
    "name": "Zacharias Barnham",
    "title": "Professeur Layton • Zacharias Barnham",
    "rarity": "epique",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160022,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-zacharias-barnham.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-barton",
    "name": "Barton",
    "title": "Professeur Layton • Barton",
    "rarity": "rare",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160023,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-barton.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-andrew-schrader",
    "name": "Andrew Schrader",
    "title": "Professeur Layton • Andrew Schrader",
    "rarity": "rare",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160024,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-andrew-schrader.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-alphonse-dalston",
    "name": "Alphonse Dalston",
    "title": "Professeur Layton • Alphonse Dalston",
    "rarity": "rare",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160025,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-alphonse-dalston.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-brenda-triton",
    "name": "Brenda Triton",
    "title": "Professeur Layton • Brenda Triton",
    "rarity": "rare",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160026,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-brenda-triton.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-lucille-layton",
    "name": "Lucille Layton",
    "title": "Professeur Layton • Lucille Layton",
    "rarity": "rare",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160027,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-lucille-layton.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-roland-layton",
    "name": "Roland Layton",
    "title": "Professeur Layton • Roland Layton",
    "rarity": "rare",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160028,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-roland-layton.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-raymond",
    "name": "Raymond",
    "title": "Professeur Layton • Raymond",
    "rarity": "rare",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160029,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-raymond.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-inspector-hastings",
    "name": "Inspector Hastings",
    "title": "Professeur Layton • Inspector Hastings",
    "rarity": "rare",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160030,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-inspector-hastings.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-stachenscarfen",
    "name": "Stachenscarfen",
    "title": "Professeur Layton • Stachenscarfen",
    "rarity": "non_commune",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160031,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-stachenscarfen.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-dean-delmona",
    "name": "Dean Delmona",
    "title": "Professeur Layton • Dean Delmona",
    "rarity": "rare",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160032,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-dean-delmona.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-emiliana-perfetti",
    "name": "Emiliana Perfetti",
    "title": "Professeur Layton • Emiliana Perfetti",
    "rarity": "rare",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160033,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-emiliana-perfetti.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-granny-riddleton",
    "name": "Granny Riddleton",
    "title": "Professeur Layton • Granny Riddleton",
    "rarity": "non_commune",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160034,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-granny-riddleton.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-hanna",
    "name": "Hanna",
    "title": "Professeur Layton • Hanna",
    "rarity": "non_commune",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160035,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-hanna.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-matthew",
    "name": "Matthew",
    "title": "Professeur Layton • Matthew",
    "rarity": "non_commune",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160036,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-matthew.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-ramon",
    "name": "Ramon",
    "title": "Professeur Layton • Ramon",
    "rarity": "non_commune",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160037,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-ramon.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-baron-augustus-reinhold",
    "name": "Baron Augustus Reinhold",
    "title": "Professeur Layton • Baron Augustus Reinhold",
    "rarity": "non_commune",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160038,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-baron-augustus-reinhold.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-simon-reinhold",
    "name": "Simon Reinhold",
    "title": "Professeur Layton • Simon Reinhold",
    "rarity": "non_commune",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160039,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-simon-reinhold.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-lady-dahlia-reinhold",
    "name": "Lady Dahlia Reinhold",
    "title": "Professeur Layton • Lady Dahlia Reinhold",
    "rarity": "non_commune",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160040,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-lady-dahlia-reinhold.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-beluga",
    "name": "Beluga",
    "title": "Professeur Layton • Beluga",
    "rarity": "non_commune",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160041,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-beluga.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-bruno",
    "name": "Bruno",
    "title": "Professeur Layton • Bruno",
    "rarity": "non_commune",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160042,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-bruno.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-newton-belduke",
    "name": "Newton Belduke",
    "title": "Professeur Layton • Newton Belduke",
    "rarity": "non_commune",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160043,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-newton-belduke.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-deke",
    "name": "Deke",
    "title": "Professeur Layton • Deke",
    "rarity": "commune",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160044,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-deke.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-archibald",
    "name": "Archibald",
    "title": "Professeur Layton • Archibald",
    "rarity": "commune",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160045,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-archibald.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-boris",
    "name": "Boris",
    "title": "Professeur Layton • Boris",
    "rarity": "commune",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160046,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-boris.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-rodney",
    "name": "Rodney",
    "title": "Professeur Layton • Rodney",
    "rarity": "commune",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160047,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-rodney.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-amelie-chelmey",
    "name": "Amelie Chelmey",
    "title": "Professeur Layton • Amelie Chelmey",
    "rarity": "commune",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160048,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-amelie-chelmey.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-sheriff-bobsley",
    "name": "Sheriff Bobsley",
    "title": "Professeur Layton • Sheriff Bobsley",
    "rarity": "commune",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160049,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-sheriff-bobsley.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "layton-bolt-allinston",
    "name": "Bolt Allinston",
    "title": "Professeur Layton • Bolt Allinston",
    "rarity": "commune",
    "description": "Personnage de la série de jeux Professeur Layton.",
    "sort_order": 160050,
    "category": "shonen",
    "series": "Professeur Layton",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/professeur-layton/layton-bolt-allinston.webp",
    "popularity": 0,
    "anilist_id": null,
    "draw_packs": [
      "shonen",
      "protagoniste",
      "zenkai",
      "duo"
    ],
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  }
]
$cards$::jsonb);
DO $$ BEGIN
 IF (SELECT count(*) FROM public.cards) <> 7296 OR EXISTS (SELECT 1 FROM public.cards WHERE series ILIKE '%layton%' OR series ILIKE '%ace attorney%' OR series ILIKE '%phoenix wright%' OR id ILIKE 'layton-%' OR sort_order BETWEEN 160000 AND 160999) OR (SELECT count(*) FROM public.cards WHERE series='Touken Ranbu' AND active) <> 132 OR (SELECT count(*) FROM public.cards WHERE series='Black Butler' AND active) <> 135 OR (SELECT count(*) FROM public.cards WHERE series='Kingdom Hearts' AND active) <> 90 THEN RAISE EXCEPTION 'Catalogue historique inattendu'; END IF;
 IF (SELECT count(*) FROM new_cards) <> 51 OR (SELECT count(DISTINCT id) FROM new_cards) <> 51 OR (SELECT count(DISTINCT sort_order) FROM new_cards) <> 51 THEN RAISE EXCEPTION 'Lot invalide'; END IF;
 IF EXISTS (SELECT 1 FROM public.cards c JOIN new_cards n ON c.id=n.id OR c.anilist_id=n.anilist_id OR c.sort_order=n.sort_order OR (c.series=n.series AND lower(btrim(c.name))=lower(btrim(n.name)))) THEN RAISE EXCEPTION 'Collision catalogue'; END IF;
 IF (SELECT count(*) FROM pg_trigger WHERE tgrelid='public.cards'::regclass AND tgname IN ('protect_album_series_047','protect_catalogue_rows','protect_catalogue_truncate') AND tgenabled='A') <> 3 THEN RAISE EXCEPTION 'Protections absentes'; END IF;
END $$;
INSERT INTO public.cards(id,name,title,rarity,description,sort_order,category,series,role,pack_ids,image_url,popularity,anilist_id,draw_packs,active,is_transcendance,is_custom_transcendance)
SELECT id,name,title,rarity,description,sort_order,category,series,role,pack_ids,image_url,popularity,anilist_id,draw_packs,active,is_transcendance,is_custom_transcendance FROM new_cards;
CREATE TEMP TABLE new_refs ON COMMIT DROP AS SELECT v.card_id,v.form,v.name,v.rarity,v.reference_price,greatest(1,round(v.reference_price::numeric/4)::integer) AS floor_price FROM zenkai_private.market_reference_candidates v JOIN new_cards n ON n.id=v.card_id;
DO $$ BEGIN
 IF (SELECT count(*) FROM new_refs) <> 51 OR (SELECT count(DISTINCT card_id) FROM new_refs) <> 51 OR EXISTS (SELECT 1 FROM new_refs r JOIN new_cards n ON n.id=r.card_id WHERE r.form IS DISTINCT FROM 'base' OR r.name IS DISTINCT FROM n.name OR r.rarity::text IS DISTINCT FROM n.rarity::text OR r.reference_price IS NULL OR r.reference_price<=0 OR r.reference_price IS DISTINCT FROM zenkai_private.card_market_price(n.rarity,n.name,n.popularity)) THEN RAISE EXCEPTION 'References Bourse invalides'; END IF;
END $$;
INSERT INTO public.market_card_references(card_id,form,name,rarity,reference_price,floor_price) SELECT card_id,form,name,rarity::text,reference_price,floor_price FROM new_refs;
INSERT INTO public.market_card_prices(card_id,form,current_price,previous_price,unique_owners,circulating_copies) SELECT card_id,form,reference_price,reference_price,0,0 FROM new_refs;
CREATE TEMP TABLE layton_pack_checks ON COMMIT DROP AS
 SELECT x.pack,x.rarity,zenkai_private.pack_candidates(x.pack,x.rarity,ARRAY[]::text[]) AS ids
 FROM (SELECT DISTINCT p.pack,n.rarity FROM new_cards n CROSS JOIN LATERAL unnest(n.draw_packs) p(pack)) x;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.cards) <> (SELECT count(*)+51 FROM old_cards) OR (SELECT count(*) FROM public.cards WHERE active AND series='Professeur Layton') <> 51 THEN RAISE EXCEPTION 'Totaux catalogue incorrects'; END IF;
 IF EXISTS (SELECT 1 FROM old_cards o LEFT JOIN public.cards c USING(id) WHERE o.data IS DISTINCT FROM to_jsonb(c)) OR EXISTS (SELECT 1 FROM old_refs o LEFT JOIN public.market_card_references c USING(card_id,form) WHERE o.data IS DISTINCT FROM to_jsonb(c)) OR EXISTS (SELECT 1 FROM old_prices o LEFT JOIN public.market_card_prices c USING(card_id,form) WHERE o.data IS DISTINCT FROM to_jsonb(c)) THEN RAISE EXCEPTION 'Historique modifie'; END IF;
 IF EXISTS (SELECT data FROM old_claims EXCEPT ALL SELECT to_jsonb(c) FROM zenkai_private.album_claims c) OR EXISTS (SELECT to_jsonb(c) FROM zenkai_private.album_claims c EXCEPT ALL SELECT data FROM old_claims) THEN RAISE EXCEPTION 'Recompenses modifiees'; END IF;
 IF EXISTS (SELECT 1 FROM new_cards n LEFT JOIN public.cards c USING(id) WHERE c.id IS NULL OR ROW(c.id,c.name,c.title,c.rarity,c.description,c.sort_order,c.category,c.series,c.role,c.pack_ids,c.image_url,c.popularity,c.anilist_id,c.draw_packs,c.active,c.is_transcendance,c.is_custom_transcendance) IS DISTINCT FROM ROW(n.id,n.name,n.title,n.rarity,n.description,n.sort_order,n.category,n.series,n.role,n.pack_ids,n.image_url,n.popularity,n.anilist_id,n.draw_packs,n.active,n.is_transcendance,n.is_custom_transcendance)) THEN RAISE EXCEPTION 'Donnees nouvelles divergentes'; END IF;
 IF (SELECT count(*) FROM new_cards n CROSS JOIN LATERAL unnest(n.draw_packs) p(pack)) <> 204 THEN RAISE EXCEPTION 'Nombre associations invalide'; END IF;
 IF (SELECT count(*) FROM new_cards n CROSS JOIN LATERAL unnest(n.draw_packs) p(pack) JOIN layton_pack_checks e ON e.pack=p.pack AND e.rarity=n.rarity WHERE n.id=ANY(e.ids)) <> 204 THEN RAISE EXCEPTION 'Eligibilites boosters incorrectes'; END IF;
 IF (SELECT count(*) FROM public.market_card_references) <> (SELECT count(*)+51 FROM old_refs) OR (SELECT count(*) FROM public.market_card_prices) <> (SELECT count(*)+51 FROM old_prices) THEN RAISE EXCEPTION 'Totaux Bourse incorrects'; END IF;
 IF EXISTS (SELECT 1 FROM new_refs n LEFT JOIN public.market_card_references r USING(card_id,form) LEFT JOIN public.market_card_prices p USING(card_id,form) WHERE r.reference_price IS DISTINCT FROM n.reference_price OR r.floor_price IS DISTINCT FROM n.floor_price OR p.current_price IS DISTINCT FROM n.reference_price OR p.previous_price IS DISTINCT FROM n.reference_price OR p.unique_owners IS DISTINCT FROM 0 OR p.circulating_copies IS DISTINCT FROM 0) THEN RAISE EXCEPTION 'Cotations incorrectes'; END IF;
END $$;
SELECT jsonb_build_object(
 'statut','INSTALLATION DEFINITIVE', 'catalogue_avant',(SELECT count(*) FROM old_cards),
 'catalogue_apres',(SELECT count(*) FROM public.cards),
 'layton_apres',(SELECT count(*) FROM public.cards WHERE active AND series='Professeur Layton'),
 'nouvelles_cartes',(SELECT count(*) FROM new_cards), 'nouvelles_references',(SELECT count(*) FROM new_refs),
 'nouvelles_cotations',(SELECT count(*) FROM public.market_card_prices p JOIN new_cards n ON n.id=p.card_id),
 'eligibilites_boosters',204,'anciennes_cartes_modifiees',0,'anciens_prix_modifies',0,'recompenses_album_modifiees',0,
 'prix_par_rarete',(SELECT jsonb_agg(to_jsonb(t)) FROM (SELECT rarity::text AS rarete,count(*) AS nombre,min(reference_price) AS prix_min,max(reference_price) AS prix_max FROM new_refs GROUP BY rarity ORDER BY rarity) t),
 'controles_valides',true) AS bilan;
COMMIT;
