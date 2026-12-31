-- INSTALLATION DEFINITIVE BLACK BUTLER : 125 cartes, controles transactionnels conserves.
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
    "id": "black-butler-sebastian-michaelis",
    "name": "Sebastian Michaelis",
    "title": "Black Butler • Sebastian Michaelis",
    "rarity": "mythique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140000,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/sebastian-michaelis.webp",
    "popularity": 5115,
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
    "id": "black-butler-ciel-phantomhive",
    "name": "Ciel Phantomhive",
    "title": "Black Butler • Ciel Phantomhive",
    "rarity": "mythique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140001,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/ciel-phantomhive.webp",
    "popularity": 3503,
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
    "id": "black-butler-undertaker",
    "name": "Undertaker",
    "title": "Black Butler • Undertaker",
    "rarity": "mythique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140002,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/undertaker.webp",
    "popularity": 2131,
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
    "id": "black-butler-grell-sutcliff",
    "name": "Grell Sutcliff",
    "title": "Black Butler • Grell Sutcliff",
    "rarity": "mythique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140003,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/grell-sutcliff.webp",
    "popularity": 2227,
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
    "id": "black-butler-claude-faustus",
    "name": "Claude Faustus",
    "title": "Black Butler • Claude Faustus",
    "rarity": "legendaire",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140004,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/claude-faustus.webp",
    "popularity": 184,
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
    "id": "black-butler-alois-trancy",
    "name": "Alois Trancy",
    "title": "Black Butler • Alois Trancy",
    "rarity": "legendaire",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140005,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/alois-trancy.webp",
    "popularity": 641,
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
    "id": "black-butler-ciel-phantomhive-veritable",
    "name": "Ciel Phantomhive (véritable)",
    "title": "Black Butler • Ciel Phantomhive (véritable)",
    "rarity": "legendaire",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140006,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/ciel-phantomhive-veritable.webp",
    "popularity": 45,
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
    "id": "black-butler-snake",
    "name": "Snake",
    "title": "Black Butler • Snake",
    "rarity": "legendaire",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140007,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/snake.webp",
    "popularity": 446,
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
    "id": "black-butler-joker",
    "name": "Joker",
    "title": "Black Butler • Joker",
    "rarity": "legendaire",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140008,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/joker.webp",
    "popularity": 259,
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
    "id": "black-butler-ash-landers-angela-blanc",
    "name": "Ash Landers / Angela Blanc",
    "title": "Black Butler • Ash Landers / Angela Blanc",
    "rarity": "legendaire",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140009,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/ash-landers-angela-blanc.webp",
    "popularity": 41,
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
    "id": "black-butler-sieglinde-sullivan",
    "name": "Sieglinde Sullivan",
    "title": "Black Butler • Sieglinde Sullivan",
    "rarity": "legendaire",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140010,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/sieglinde-sullivan.webp",
    "popularity": 186,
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
    "id": "black-butler-hannah-anafeloz",
    "name": "Hannah Anafeloz",
    "title": "Black Butler • Hannah Anafeloz",
    "rarity": "legendaire",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140011,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/hannah-anafeloz.webp",
    "popularity": 57,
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
    "id": "black-butler-vincent-phantomhive",
    "name": "Vincent Phantomhive",
    "title": "Black Butler • Vincent Phantomhive",
    "rarity": "legendaire",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140012,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/vincent-phantomhive.webp",
    "popularity": 87,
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
    "id": "black-butler-madame-red",
    "name": "Madame Red",
    "title": "Black Butler • Madame Red",
    "rarity": "legendaire",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140013,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/madame-red.webp",
    "popularity": 148,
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
    "id": "black-butler-ronald-knox",
    "name": "Ronald Knox",
    "title": "Black Butler • Ronald Knox",
    "rarity": "epique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140014,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/ronald-knox.webp",
    "popularity": 166,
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
    "id": "black-butler-charles-grey",
    "name": "Charles Grey",
    "title": "Black Butler • Charles Grey",
    "rarity": "epique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140015,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/charles-grey.webp",
    "popularity": 75,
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
    "id": "black-butler-charles-phipps",
    "name": "Charles Phipps",
    "title": "Black Butler • Charles Phipps",
    "rarity": "epique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140016,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/charles-phipps.webp",
    "popularity": 5,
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
    "id": "black-butler-doll",
    "name": "Doll",
    "title": "Black Butler • Doll",
    "rarity": "epique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140017,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/doll.webp",
    "popularity": 167,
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
    "id": "black-butler-beast",
    "name": "Beast",
    "title": "Black Butler • Beast",
    "rarity": "epique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140018,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/beast.webp",
    "popularity": 81,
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
    "id": "black-butler-baron-kelvin",
    "name": "Baron Kelvin",
    "title": "Black Butler • Baron Kelvin",
    "rarity": "epique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140019,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/baron-kelvin.webp",
    "popularity": 1,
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
    "id": "black-butler-gregory-violet",
    "name": "Gregory Violet",
    "title": "Black Butler • Gregory Violet",
    "rarity": "epique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140020,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/gregory-violet.webp",
    "popularity": 126,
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
    "id": "black-butler-lawrence-bluewer",
    "name": "Lawrence Bluewer",
    "title": "Black Butler • Lawrence Bluewer",
    "rarity": "epique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140021,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/lawrence-bluewer.webp",
    "popularity": 21,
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
    "id": "black-butler-edgar-redmond",
    "name": "Edgar Redmond",
    "title": "Black Butler • Edgar Redmond",
    "rarity": "epique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140022,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/edgar-redmond.webp",
    "popularity": 21,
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
    "id": "black-butler-herman-greenhill",
    "name": "Herman Greenhill",
    "title": "Black Butler • Herman Greenhill",
    "rarity": "epique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140023,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/herman-greenhill.webp",
    "popularity": 15,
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
    "id": "black-butler-wolfram-gelzer",
    "name": "Wolfram Gelzer",
    "title": "Black Butler • Wolfram Gelzer",
    "rarity": "epique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140024,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/wolfram-gelzer.webp",
    "popularity": 20,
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
    "id": "black-butler-blavat-sky",
    "name": "Blavat Sky",
    "title": "Black Butler • Blavat Sky",
    "rarity": "epique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140025,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/blavat-sky.webp",
    "popularity": 7,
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
    "id": "black-butler-othello",
    "name": "Othello",
    "title": "Black Butler • Othello",
    "rarity": "epique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140026,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/othello.webp",
    "popularity": 15,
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
    "id": "black-butler-layla",
    "name": "Layla",
    "title": "Black Butler • Layla",
    "rarity": "epique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140027,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/layla.webp",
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
    "id": "black-butler-john-brown",
    "name": "John Brown",
    "title": "Black Butler • John Brown",
    "rarity": "epique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140028,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/john-brown.webp",
    "popularity": 7,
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
    "id": "black-butler-pluto",
    "name": "Pluto",
    "title": "Black Butler • Pluto",
    "rarity": "epique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140029,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/pluto.webp",
    "popularity": 112,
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
    "id": "black-butler-aleister-chamber",
    "name": "Aleister Chamber",
    "title": "Black Butler • Aleister Chamber",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140030,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/aleister-chamber.webp",
    "popularity": 49,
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
    "id": "black-butler-drossel-keinz",
    "name": "Drossel Keinz",
    "title": "Black Butler • Drossel Keinz",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140031,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/drossel-keinz.webp",
    "popularity": 68,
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
    "id": "black-butler-reine-victoria",
    "name": "Reine Victoria",
    "title": "Black Butler • Reine Victoria",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140032,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/reine-victoria.webp",
    "popularity": 8,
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
    "id": "black-butler-dagger",
    "name": "Dagger",
    "title": "Black Butler • Dagger",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140033,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/dagger.webp",
    "popularity": 89,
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
    "id": "black-butler-peter",
    "name": "Peter",
    "title": "Black Butler • Peter",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140034,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/peter.webp",
    "popularity": 8,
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
    "id": "black-butler-wendy",
    "name": "Wendy",
    "title": "Black Butler • Wendy",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140035,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/wendy.webp",
    "popularity": 7,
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
    "id": "black-butler-jumbo",
    "name": "Jumbo",
    "title": "Black Butler • Jumbo",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140036,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/jumbo.webp",
    "popularity": 6,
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
    "id": "black-butler-frances-midford",
    "name": "Frances Midford",
    "title": "Black Butler • Frances Midford",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140037,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/frances-midford.webp",
    "popularity": 4,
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
    "id": "black-butler-edward-midford",
    "name": "Edward Midford",
    "title": "Black Butler • Edward Midford",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140038,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/edward-midford.webp",
    "popularity": 30,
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
    "id": "black-butler-alexis-leon-midford",
    "name": "Alexis Leon Midford",
    "title": "Black Butler • Alexis Leon Midford",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140039,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/alexis-leon-midford.webp",
    "popularity": 1,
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
    "id": "black-butler-diedrich",
    "name": "Diedrich",
    "title": "Black Butler • Diedrich",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140040,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/diedrich.webp",
    "popularity": 4,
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
    "id": "black-butler-sascha",
    "name": "Sascha",
    "title": "Black Butler • Sascha",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140041,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/sascha.webp",
    "popularity": 3,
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
    "id": "black-butler-ludger",
    "name": "Ludger",
    "title": "Black Butler • Ludger",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140042,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/ludger.webp",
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
    "id": "black-butler-johann-agares",
    "name": "Johann Agares",
    "title": "Black Butler • Johann Agares",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140043,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/johann-agares.webp",
    "popularity": 1,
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
    "id": "black-butler-derrick-arden",
    "name": "Derrick Arden",
    "title": "Black Butler • Derrick Arden",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140044,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/derrick-arden.webp",
    "popularity": 1,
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
    "id": "black-butler-arthur-conan-doyle",
    "name": "Arthur Conan Doyle",
    "title": "Black Butler • Arthur Conan Doyle",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140045,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/arthur-conan-doyle.webp",
    "popularity": 6,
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
    "id": "black-butler-fred-abberline",
    "name": "Fred Abberline",
    "title": "Black Butler • Fred Abberline",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140046,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/fred-abberline.webp",
    "popularity": 25,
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
    "id": "black-butler-thompson",
    "name": "Thompson",
    "title": "Black Butler • Thompson",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140047,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/thompson.webp",
    "popularity": 26,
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
    "id": "black-butler-timber",
    "name": "Timber",
    "title": "Black Butler • Timber",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140048,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/timber.webp",
    "popularity": 18,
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
    "id": "black-butler-canterbury",
    "name": "Canterbury",
    "title": "Black Butler • Canterbury",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140049,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/canterbury.webp",
    "popularity": 15,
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
    "id": "black-butler-le-docteur",
    "name": "Le Docteur",
    "title": "Black Butler • Le Docteur",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140050,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/le-docteur.webp",
    "popularity": 1,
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
    "id": "black-butler-rachel-phantomhive",
    "name": "Rachel Phantomhive",
    "title": "Black Butler • Rachel Phantomhive",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140051,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/rachel-phantomhive.webp",
    "popularity": 9,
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
    "id": "black-butler-paula",
    "name": "Paula",
    "title": "Black Butler • Paula",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140052,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/paula.webp",
    "popularity": 16,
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
    "id": "black-butler-nina-hopkins",
    "name": "Nina Hopkins",
    "title": "Black Butler • Nina Hopkins",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140053,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/nina-hopkins.webp",
    "popularity": 9,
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
    "id": "black-butler-luka-macken",
    "name": "Luka Macken",
    "title": "Black Butler • Luka Macken",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140054,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/luka-macken.webp",
    "popularity": 12,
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
    "id": "black-butler-azzurro-vanel",
    "name": "Azzurro Vanel",
    "title": "Black Butler • Azzurro Vanel",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140055,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/azzurro-vanel.webp",
    "popularity": 2,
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
    "id": "black-butler-arthur-randall",
    "name": "Arthur Randall",
    "title": "Black Butler • Arthur Randall",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140056,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/arthur-randall.webp",
    "popularity": 2,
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
    "id": "black-butler-edward-abberline",
    "name": "Edward Abberline",
    "title": "Black Butler • Edward Abberline",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140057,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/edward-abberline.webp",
    "popularity": 2,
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
    "id": "black-butler-chlaus",
    "name": "Chlaus",
    "title": "Black Butler • Chlaus",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140058,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/chlaus.webp",
    "popularity": 1,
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
    "id": "black-butler-ryan-stoker",
    "name": "Ryan Stoker",
    "title": "Black Butler • Ryan Stoker",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140059,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/ryan-stoker.webp",
    "popularity": 1,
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
    "id": "black-butler-mcmillan",
    "name": "McMillan",
    "title": "Black Butler • McMillan",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140060,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/mcmillan.webp",
    "popularity": 4,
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
    "id": "black-butler-maurice-cole",
    "name": "Maurice Cole",
    "title": "Black Butler • Maurice Cole",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140061,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/maurice-cole.webp",
    "popularity": 1,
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
    "id": "black-butler-joanne-harcourt",
    "name": "Joanne Harcourt",
    "title": "Black Butler • Joanne Harcourt",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140062,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/joanne-harcourt.webp",
    "popularity": 17,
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
    "id": "black-butler-ada",
    "name": "Ada",
    "title": "Black Butler • Ada",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140063,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/ada.webp",
    "popularity": 3,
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
    "id": "black-butler-clayton",
    "name": "Clayton",
    "title": "Black Butler • Clayton",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140064,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/clayton.webp",
    "popularity": 1,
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
    "id": "black-butler-cheslock",
    "name": "Cheslock",
    "title": "Black Butler • Cheslock",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140065,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/cheslock.webp",
    "popularity": 7,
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
    "id": "black-butler-grete-hilbart",
    "name": "Grete Hilbart",
    "title": "Black Butler • Grete Hilbart",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140066,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/grete-hilbart.webp",
    "popularity": 1,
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
    "id": "black-butler-hilde-dickhaut",
    "name": "Hilde Dickhaut",
    "title": "Black Butler • Hilde Dickhaut",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140067,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/hilde-dickhaut.webp",
    "popularity": 1,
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
    "id": "black-butler-anne-drewanz",
    "name": "Anne Drewanz",
    "title": "Black Butler • Anne Drewanz",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140068,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/anne-drewanz.webp",
    "popularity": 5,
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
    "id": "black-butler-baba-sama",
    "name": "Baba-sama",
    "title": "Black Butler • Baba-sama",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140069,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/baba-sama.webp",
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
    "id": "black-butler-edward-v-plantagenet",
    "name": "Edward V Plantagenet",
    "title": "Black Butler • Edward V Plantagenet",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140070,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/edward-v-plantagenet.webp",
    "popularity": 4,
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
    "id": "black-butler-richard",
    "name": "Richard",
    "title": "Black Butler • Richard",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140071,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/richard.webp",
    "popularity": 4,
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
    "id": "black-butler-meena",
    "name": "Meena",
    "title": "Black Butler • Meena",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140072,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/meena.webp",
    "popularity": 8,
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
    "id": "black-butler-damian",
    "name": "Damian",
    "title": "Black Butler • Damian",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140073,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/damian.webp",
    "popularity": 1,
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
    "id": "black-butler-arnold-trancy",
    "name": "Arnold Trancy",
    "title": "Black Butler • Arnold Trancy",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140074,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/arnold-trancy.webp",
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
    "id": "black-butler-karl-woodley",
    "name": "Karl Woodley",
    "title": "Black Butler • Karl Woodley",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140075,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/karl-woodley.webp",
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
    "id": "black-butler-henry-barrymore",
    "name": "Henry Barrymore",
    "title": "Black Butler • Henry Barrymore",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140076,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/henry-barrymore.webp",
    "popularity": 1,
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
    "id": "black-butler-harold-west",
    "name": "Harold West",
    "title": "Black Butler • Harold West",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140077,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/harold-west.webp",
    "popularity": 1,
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
    "id": "black-butler-james",
    "name": "James",
    "title": "Black Butler • James",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140078,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/james.webp",
    "popularity": 3,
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
    "id": "black-butler-patrick-phelps",
    "name": "Patrick Phelps",
    "title": "Black Butler • Patrick Phelps",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140079,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/patrick-phelps.webp",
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
    "id": "black-butler-georg-von-siemens",
    "name": "Georg von Siemens",
    "title": "Black Butler • Georg von Siemens",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140080,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/georg-von-siemens.webp",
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
    "id": "black-butler-irene-diaz",
    "name": "Irene Diaz",
    "title": "Black Butler • Irene Diaz",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140081,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/irene-diaz.webp",
    "popularity": 1,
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
    "id": "black-butler-maria",
    "name": "Maria",
    "title": "Black Butler • Maria",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140082,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/maria.webp",
    "popularity": 1,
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
    "id": "black-butler-thomas-wallis",
    "name": "Thomas Wallis",
    "title": "Black Butler • Thomas Wallis",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140083,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/thomas-wallis.webp",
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
    "id": "black-butler-florence-nightingale",
    "name": "Florence Nightingale",
    "title": "Black Butler • Florence Nightingale",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140084,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/florence-nightingale.webp",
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
    "id": "black-butler-nicholas",
    "name": "Nicholas",
    "title": "Black Butler • Nicholas",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140085,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/nicholas.webp",
    "popularity": 1,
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
    "id": "black-butler-connie",
    "name": "Connie",
    "title": "Black Butler • Connie",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140086,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/connie.webp",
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
    "id": "black-butler-grimsby-keane",
    "name": "Grimsby Keane",
    "title": "Black Butler • Grimsby Keane",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140087,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/grimsby-keane.webp",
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
    "id": "black-butler-briegel",
    "name": "Briegel",
    "title": "Black Butler • Briegel",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140088,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/briegel.webp",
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
    "id": "black-butler-reinald",
    "name": "Reinald",
    "title": "Black Butler • Reinald",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140089,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/reinald.webp",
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
    "id": "black-butler-augusta",
    "name": "Augusta",
    "title": "Black Butler • Augusta",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140090,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/augusta.webp",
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
    "id": "black-butler-meg",
    "name": "Meg",
    "title": "Black Butler • Meg",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140091,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/meg.webp",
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
    "id": "black-butler-heinrich",
    "name": "Heinrich",
    "title": "Black Butler • Heinrich",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140092,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/heinrich.webp",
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
    "id": "black-butler-cedric-brandel",
    "name": "Cedric Brandel",
    "title": "Black Butler • Cedric Brandel",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140093,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/cedric-brandel.webp",
    "popularity": 1,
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
    "id": "black-butler-mme-meyeri",
    "name": "Mme Meyeri",
    "title": "Black Butler • Mme Meyeri",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140094,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/mme-meyeri.webp",
    "popularity": 1,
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
    "id": "black-butler-polaris",
    "name": "Polaris",
    "title": "Black Butler • Polaris",
    "rarity": "legendaire",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140095,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/polaris.webp",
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
    "id": "black-butler-eric-slingby",
    "name": "Eric Slingby",
    "title": "Black Butler • Eric Slingby",
    "rarity": "epique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140096,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/eric-slingby.webp",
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
    "id": "black-butler-alan-humphries",
    "name": "Alan Humphries",
    "title": "Black Butler • Alan Humphries",
    "rarity": "epique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140097,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/alan-humphries.webp",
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
    "id": "black-butler-jane",
    "name": "Jane",
    "title": "Black Butler • Jane",
    "rarity": "epique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140098,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/jane.webp",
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
    "id": "black-butler-modri-vladis",
    "name": "Modri Vladis",
    "title": "Black Butler • Modri Vladis",
    "rarity": "epique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140099,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/modri-vladis.webp",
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
    "id": "black-butler-theodore",
    "name": "Theodore",
    "title": "Black Butler • Theodore",
    "rarity": "epique",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140100,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/theodore.webp",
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
    "id": "black-butler-chris-heathfield",
    "name": "Chris Heathfield",
    "title": "Black Butler • Chris Heathfield",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140101,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/chris-heathfield.webp",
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
    "id": "black-butler-artie",
    "name": "Artie",
    "title": "Black Butler • Artie",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140102,
    "category": "shonen",
    "series": "Black Butler",
    "role": "antagoniste",
    "pack_ids": [
      "shonen",
      "antagoniste"
    ],
    "image_url": "/black-butler/artie.webp",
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
    "id": "black-butler-haku",
    "name": "Haku",
    "title": "Black Butler • Haku",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140103,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/haku.webp",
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
    "id": "black-butler-pitt",
    "name": "Pitt",
    "title": "Black Butler • Pitt",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140104,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/pitt.webp",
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
    "id": "black-butler-heinz",
    "name": "Heinz",
    "title": "Black Butler • Heinz",
    "rarity": "rare",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140105,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/heinz.webp",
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
    "id": "black-butler-mabel",
    "name": "Mabel",
    "title": "Black Butler • Mabel",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140106,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/mabel.webp",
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
    "id": "black-butler-oliver",
    "name": "Oliver",
    "title": "Black Butler • Oliver",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140107,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/oliver.webp",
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
    "id": "black-butler-ginny",
    "name": "Ginny",
    "title": "Black Butler • Ginny",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140108,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/ginny.webp",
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
    "id": "black-butler-joanna",
    "name": "Joanna",
    "title": "Black Butler • Joanna",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140109,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/joanna.webp",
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
    "id": "black-butler-baldroy-jr",
    "name": "Baldroy Jr.",
    "title": "Black Butler • Baldroy Jr.",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140110,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/baldroy-jr.webp",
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
    "id": "black-butler-miranda",
    "name": "Miranda",
    "title": "Black Butler • Miranda",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140111,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/miranda.webp",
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
    "id": "black-butler-darius-starling",
    "name": "Darius Starling",
    "title": "Black Butler • Darius Starling",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140112,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/darius-starling.webp",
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
    "id": "black-butler-hoffman",
    "name": "Hoffman",
    "title": "Black Butler • Hoffman",
    "rarity": "non_commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140113,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/hoffman.webp",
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
    "id": "black-butler-abbie",
    "name": "Abbie",
    "title": "Black Butler • Abbie",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140114,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/abbie.webp",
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
    "id": "black-butler-annie",
    "name": "Annie",
    "title": "Black Butler • Annie",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140115,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/annie.webp",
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
    "id": "black-butler-daniel",
    "name": "Daniel",
    "title": "Black Butler • Daniel",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140116,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/daniel.webp",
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
    "id": "black-butler-irina-petrovna",
    "name": "Irina Petrovna",
    "title": "Black Butler • Irina Petrovna",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140117,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/irina-petrovna.webp",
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
    "id": "black-butler-nick",
    "name": "Nick",
    "title": "Black Butler • Nick",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140118,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/nick.webp",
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
    "id": "black-butler-susan",
    "name": "Susan",
    "title": "Black Butler • Susan",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140119,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/susan.webp",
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
    "id": "black-butler-terry",
    "name": "Terry",
    "title": "Black Butler • Terry",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140120,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/terry.webp",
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
    "id": "black-butler-rodney-hall",
    "name": "Rodney Hall",
    "title": "Black Butler • Rodney Hall",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140121,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/rodney-hall.webp",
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
    "id": "black-butler-margaret-turner",
    "name": "Margaret Turner",
    "title": "Black Butler • Margaret Turner",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140122,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/margaret-turner.webp",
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
    "id": "black-butler-mathilda-simmons",
    "name": "Mathilda Simmons",
    "title": "Black Butler • Mathilda Simmons",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140123,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/mathilda-simmons.webp",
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
    "id": "black-butler-julius-pittman",
    "name": "Julius Pittman",
    "title": "Black Butler • Julius Pittman",
    "rarity": "commune",
    "description": "Personnage de Black Butler (Kuroshitsuji).",
    "sort_order": 140124,
    "category": "shonen",
    "series": "Black Butler",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/black-butler/julius-pittman.webp",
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
 IF (SELECT count(*) FROM public.cards) <> 7039 OR (SELECT count(*) FROM public.cards WHERE btrim(series)='Black Butler') <> 10 OR (SELECT count(*) FROM public.cards WHERE series='Black Butler' AND active AND id IN ('c35-agni','c35-bardroy','c35-lau','c35-ranmao','c35-soma','c35-tanaka','c35-william','pcf-lizzy','pcf-finnian','pcf-meyrin')) <> 10 OR (SELECT count(*) FROM public.cards WHERE series='Kingdom Hearts' AND active) <> 90 THEN RAISE EXCEPTION 'Catalogue historique inattendu'; END IF;
 IF (SELECT count(*) FROM new_cards) <> 125 OR (SELECT count(DISTINCT id) FROM new_cards) <> 125 OR (SELECT count(DISTINCT sort_order) FROM new_cards) <> 125 THEN RAISE EXCEPTION 'Lot invalide'; END IF;
 IF EXISTS (SELECT 1 FROM public.cards c JOIN new_cards n ON c.id=n.id OR c.anilist_id=n.anilist_id OR c.sort_order=n.sort_order OR (c.series=n.series AND lower(btrim(c.name))=lower(btrim(n.name)))) THEN RAISE EXCEPTION 'Collision catalogue'; END IF;
 IF (SELECT count(*) FROM pg_trigger WHERE tgrelid='public.cards'::regclass AND tgname IN ('protect_album_series_047','protect_catalogue_rows','protect_catalogue_truncate') AND tgenabled='A') <> 3 THEN RAISE EXCEPTION 'Protections absentes'; END IF;
END $$;
INSERT INTO public.cards(id,name,title,rarity,description,sort_order,category,series,role,pack_ids,image_url,popularity,anilist_id,draw_packs,active,is_transcendance,is_custom_transcendance)
SELECT id,name,title,rarity,description,sort_order,category,series,role,pack_ids,image_url,popularity,anilist_id,draw_packs,active,is_transcendance,is_custom_transcendance FROM new_cards;
CREATE TEMP TABLE new_refs ON COMMIT DROP AS SELECT v.card_id,v.form,v.name,v.rarity,v.reference_price,greatest(1,round(v.reference_price::numeric/4)::integer) AS floor_price FROM zenkai_private.market_reference_candidates v JOIN new_cards n ON n.id=v.card_id;
DO $$ BEGIN
 IF (SELECT count(*) FROM new_refs) <> 125 OR (SELECT count(DISTINCT card_id) FROM new_refs) <> 125 OR EXISTS (SELECT 1 FROM new_refs r JOIN new_cards n ON n.id=r.card_id WHERE r.form IS DISTINCT FROM 'base' OR r.name IS DISTINCT FROM n.name OR r.rarity::text IS DISTINCT FROM n.rarity::text OR r.reference_price IS NULL OR r.reference_price<=0 OR r.reference_price IS DISTINCT FROM zenkai_private.card_market_price(n.rarity,n.name,n.popularity)) THEN RAISE EXCEPTION 'References Bourse invalides'; END IF;
END $$;
INSERT INTO public.market_card_references(card_id,form,name,rarity,reference_price,floor_price) SELECT card_id,form,name,rarity::text,reference_price,floor_price FROM new_refs;
INSERT INTO public.market_card_prices(card_id,form,current_price,previous_price,unique_owners,circulating_copies) SELECT card_id,form,reference_price,reference_price,0,0 FROM new_refs;
CREATE TEMP TABLE bb_pack_checks ON COMMIT DROP AS
 SELECT x.pack,x.rarity,zenkai_private.pack_candidates(x.pack,x.rarity,ARRAY[]::text[]) AS ids
 FROM (SELECT DISTINCT p.pack,n.rarity FROM new_cards n CROSS JOIN LATERAL unnest(n.draw_packs) p(pack)) x;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.cards) <> (SELECT count(*)+125 FROM old_cards) OR (SELECT count(*) FROM public.cards WHERE active AND series='Black Butler') <> 135 THEN RAISE EXCEPTION 'Totaux catalogue incorrects'; END IF;
 IF EXISTS (SELECT 1 FROM old_cards o LEFT JOIN public.cards c USING(id) WHERE o.data IS DISTINCT FROM to_jsonb(c)) OR EXISTS (SELECT 1 FROM old_refs o LEFT JOIN public.market_card_references c USING(card_id,form) WHERE o.data IS DISTINCT FROM to_jsonb(c)) OR EXISTS (SELECT 1 FROM old_prices o LEFT JOIN public.market_card_prices c USING(card_id,form) WHERE o.data IS DISTINCT FROM to_jsonb(c)) THEN RAISE EXCEPTION 'Historique modifie'; END IF;
 IF EXISTS (SELECT data FROM old_claims EXCEPT ALL SELECT to_jsonb(c) FROM zenkai_private.album_claims c) OR EXISTS (SELECT to_jsonb(c) FROM zenkai_private.album_claims c EXCEPT ALL SELECT data FROM old_claims) THEN RAISE EXCEPTION 'Recompenses modifiees'; END IF;
 IF EXISTS (SELECT 1 FROM new_cards n LEFT JOIN public.cards c USING(id) WHERE c.id IS NULL OR ROW(c.id,c.name,c.title,c.rarity,c.description,c.sort_order,c.category,c.series,c.role,c.pack_ids,c.image_url,c.popularity,c.anilist_id,c.draw_packs,c.active,c.is_transcendance,c.is_custom_transcendance) IS DISTINCT FROM ROW(n.id,n.name,n.title,n.rarity,n.description,n.sort_order,n.category,n.series,n.role,n.pack_ids,n.image_url,n.popularity,n.anilist_id,n.draw_packs,n.active,n.is_transcendance,n.is_custom_transcendance)) THEN RAISE EXCEPTION 'Donnees nouvelles divergentes'; END IF;
 IF (SELECT count(*) FROM new_cards n CROSS JOIN LATERAL unnest(n.draw_packs) p(pack)) <> 500 THEN RAISE EXCEPTION 'Nombre associations invalide'; END IF;
 IF (SELECT count(*) FROM new_cards n CROSS JOIN LATERAL unnest(n.draw_packs) p(pack) JOIN bb_pack_checks e ON e.pack=p.pack AND e.rarity=n.rarity WHERE n.id=ANY(e.ids)) <> 500 THEN RAISE EXCEPTION 'Eligibilites boosters incorrectes'; END IF;
 IF (SELECT count(*) FROM public.market_card_references) <> (SELECT count(*)+125 FROM old_refs) OR (SELECT count(*) FROM public.market_card_prices) <> (SELECT count(*)+125 FROM old_prices) THEN RAISE EXCEPTION 'Totaux Bourse incorrects'; END IF;
 IF EXISTS (SELECT 1 FROM new_refs n LEFT JOIN public.market_card_references r USING(card_id,form) LEFT JOIN public.market_card_prices p USING(card_id,form) WHERE r.reference_price IS DISTINCT FROM n.reference_price OR r.floor_price IS DISTINCT FROM n.floor_price OR p.current_price IS DISTINCT FROM n.reference_price OR p.previous_price IS DISTINCT FROM n.reference_price OR p.unique_owners IS DISTINCT FROM 0 OR p.circulating_copies IS DISTINCT FROM 0) THEN RAISE EXCEPTION 'Cotations incorrectes'; END IF;
END $$;
SELECT jsonb_build_object(
 'statut','INSTALLATION DEFINITIVE', 'catalogue_avant',(SELECT count(*) FROM old_cards),
 'catalogue_apres',(SELECT count(*) FROM public.cards),
 'black_butler_apres',(SELECT count(*) FROM public.cards WHERE active AND series='Black Butler'),
 'nouvelles_cartes',(SELECT count(*) FROM new_cards), 'nouvelles_references',(SELECT count(*) FROM new_refs),
 'nouvelles_cotations',(SELECT count(*) FROM public.market_card_prices p JOIN new_cards n ON n.id=p.card_id),
 'eligibilites_boosters',500,'anciennes_cartes_modifiees',0,'anciens_prix_modifies',0,'recompenses_album_modifiees',0,
 'prix_par_rarete',(SELECT jsonb_agg(to_jsonb(t)) FROM (SELECT rarity::text AS rarete,count(*) AS nombre,min(reference_price) AS prix_min,max(reference_price) AS prix_max FROM new_refs GROUP BY rarity ORDER BY rarity) t),
 'controles_valides',true) AS bilan;
COMMIT;
