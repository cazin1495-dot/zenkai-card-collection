-- INSTALLATION DEFINITIVE TOUKEN RANBU. Transaction protegee avec COMMIT.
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
    "id": "touken-ranbu-doujigiri-yasutsuna-hakuraku",
    "name": "Doujigiri Yasutsuna Hakuraku",
    "title": "Touken Ranbu • Doujigiri Yasutsuna Hakuraku",
    "rarity": "mythique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150000,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-doujigiri-yasutsuna-hakuraku.webp",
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
    "id": "touken-ranbu-mikazuki-munechika",
    "name": "Mikazuki Munechika",
    "title": "Touken Ranbu • Mikazuki Munechika",
    "rarity": "mythique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150001,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-mikazuki-munechika.webp",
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
    "id": "touken-ranbu-kashuu-kiyomitsu",
    "name": "Kashuu Kiyomitsu",
    "title": "Touken Ranbu • Kashuu Kiyomitsu",
    "rarity": "mythique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150002,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-kashuu-kiyomitsu.webp",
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
    "id": "touken-ranbu-yamanbagiri-kunihiro",
    "name": "Yamanbagiri Kunihiro",
    "title": "Touken Ranbu • Yamanbagiri Kunihiro",
    "rarity": "mythique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150003,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-yamanbagiri-kunihiro.webp",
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
    "id": "touken-ranbu-tsurumaru-kuninaga",
    "name": "Tsurumaru Kuninaga",
    "title": "Touken Ranbu • Tsurumaru Kuninaga",
    "rarity": "mythique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150004,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-tsurumaru-kuninaga.webp",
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
    "id": "touken-ranbu-onimaru-kunitsuna",
    "name": "Onimaru Kunitsuna",
    "title": "Touken Ranbu • Onimaru Kunitsuna",
    "rarity": "mythique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150005,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-onimaru-kunitsuna.webp",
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
    "id": "touken-ranbu-kogitsunemaru",
    "name": "Kogitsunemaru",
    "title": "Touken Ranbu • Kogitsunemaru",
    "rarity": "legendaire",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150006,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-kogitsunemaru.webp",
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
    "id": "touken-ranbu-oodenta-mitsuyo",
    "name": "Oodenta Mitsuyo",
    "title": "Touken Ranbu • Oodenta Mitsuyo",
    "rarity": "legendaire",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150007,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-oodenta-mitsuyo.webp",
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
    "id": "touken-ranbu-juzumaru-tsunetsugu",
    "name": "Juzumaru Tsunetsugu",
    "title": "Touken Ranbu • Juzumaru Tsunetsugu",
    "rarity": "legendaire",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150008,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-juzumaru-tsunetsugu.webp",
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
    "id": "touken-ranbu-ichigo-hitofuri",
    "name": "Ichigo Hitofuri",
    "title": "Touken Ranbu • Ichigo Hitofuri",
    "rarity": "legendaire",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150009,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-ichigo-hitofuri.webp",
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
    "id": "touken-ranbu-ookanehira",
    "name": "Ookanehira",
    "title": "Touken Ranbu • Ookanehira",
    "rarity": "legendaire",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150010,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-ookanehira.webp",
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
    "id": "touken-ranbu-hotarumaru",
    "name": "Hotarumaru",
    "title": "Touken Ranbu • Hotarumaru",
    "rarity": "legendaire",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150011,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-hotarumaru.webp",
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
    "id": "touken-ranbu-shokudaikiri-mitsutada",
    "name": "Shokudaikiri Mitsutada",
    "title": "Touken Ranbu • Shokudaikiri Mitsutada",
    "rarity": "legendaire",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150012,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-shokudaikiri-mitsutada.webp",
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
    "id": "touken-ranbu-izuminokami-kanesada",
    "name": "Izuminokami Kanesada",
    "title": "Touken Ranbu • Izuminokami Kanesada",
    "rarity": "legendaire",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150013,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-izuminokami-kanesada.webp",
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
    "id": "touken-ranbu-higekiri",
    "name": "Higekiri",
    "title": "Touken Ranbu • Higekiri",
    "rarity": "legendaire",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150014,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-higekiri.webp",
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
    "id": "touken-ranbu-ookurikara",
    "name": "Ookurikara",
    "title": "Touken Ranbu • Ookurikara",
    "rarity": "legendaire",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150015,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-ookurikara.webp",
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
    "id": "touken-ranbu-heshikiri-hasebe",
    "name": "Heshikiri Hasebe",
    "title": "Touken Ranbu • Heshikiri Hasebe",
    "rarity": "legendaire",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150016,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-heshikiri-hasebe.webp",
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
    "id": "touken-ranbu-kogarasumaru",
    "name": "Kogarasumaru",
    "title": "Touken Ranbu • Kogarasumaru",
    "rarity": "legendaire",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150017,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-kogarasumaru.webp",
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
    "id": "touken-ranbu-yamanbagiri-chougi",
    "name": "Yamanbagiri Chougi",
    "title": "Touken Ranbu • Yamanbagiri Chougi",
    "rarity": "legendaire",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150018,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-yamanbagiri-chougi.webp",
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
    "id": "touken-ranbu-sanchoumou",
    "name": "Sanchoumou",
    "title": "Touken Ranbu • Sanchoumou",
    "rarity": "legendaire",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150019,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-sanchoumou.webp",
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
    "id": "touken-ranbu-ishikirimaru",
    "name": "Ishikirimaru",
    "title": "Touken Ranbu • Ishikirimaru",
    "rarity": "epique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150020,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-ishikirimaru.webp",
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
    "id": "touken-ranbu-iwatooshi",
    "name": "Iwatooshi",
    "title": "Touken Ranbu • Iwatooshi",
    "rarity": "epique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150021,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-iwatooshi.webp",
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
    "id": "touken-ranbu-nikkari-aoe",
    "name": "Nikkari Aoe",
    "title": "Touken Ranbu • Nikkari Aoe",
    "rarity": "epique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150022,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-nikkari-aoe.webp",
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
    "id": "touken-ranbu-yagen-toushirou",
    "name": "Yagen Toushirou",
    "title": "Touken Ranbu • Yagen Toushirou",
    "rarity": "epique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150023,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-yagen-toushirou.webp",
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
    "id": "touken-ranbu-uguisumaru",
    "name": "Uguisumaru",
    "title": "Touken Ranbu • Uguisumaru",
    "rarity": "epique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150024,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-uguisumaru.webp",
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
    "id": "touken-ranbu-akashi-kuniyuki",
    "name": "Akashi Kuniyuki",
    "title": "Touken Ranbu • Akashi Kuniyuki",
    "rarity": "epique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150025,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-akashi-kuniyuki.webp",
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
    "id": "touken-ranbu-sengo-muramasa",
    "name": "Sengo Muramasa",
    "title": "Touken Ranbu • Sengo Muramasa",
    "rarity": "epique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150026,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-sengo-muramasa.webp",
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
    "id": "touken-ranbu-tonbokiri",
    "name": "Tonbokiri",
    "title": "Touken Ranbu • Tonbokiri",
    "rarity": "epique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150027,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-tonbokiri.webp",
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
    "id": "touken-ranbu-daihannya-nagamitsu",
    "name": "Daihannya Nagamitsu",
    "title": "Touken Ranbu • Daihannya Nagamitsu",
    "rarity": "epique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150028,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-daihannya-nagamitsu.webp",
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
    "id": "touken-ranbu-koryuu-kagemitsu",
    "name": "Koryuu Kagemitsu",
    "title": "Touken Ranbu • Koryuu Kagemitsu",
    "rarity": "epique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150029,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-koryuu-kagemitsu.webp",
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
    "id": "touken-ranbu-kousetsu-samonji",
    "name": "Kousetsu Samonji",
    "title": "Touken Ranbu • Kousetsu Samonji",
    "rarity": "epique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150030,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-kousetsu-samonji.webp",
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
    "id": "touken-ranbu-yamatonokami-yasusada",
    "name": "Yamatonokami Yasusada",
    "title": "Touken Ranbu • Yamatonokami Yasusada",
    "rarity": "epique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150031,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-yamatonokami-yasusada.webp",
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
    "id": "touken-ranbu-mutsunokami-yoshiyuki",
    "name": "Mutsunokami Yoshiyuki",
    "title": "Touken Ranbu • Mutsunokami Yoshiyuki",
    "rarity": "epique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150032,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-mutsunokami-yoshiyuki.webp",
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
    "id": "touken-ranbu-horikawa-kunihiro",
    "name": "Horikawa Kunihiro",
    "title": "Touken Ranbu • Horikawa Kunihiro",
    "rarity": "epique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150033,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-horikawa-kunihiro.webp",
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
    "id": "touken-ranbu-hizamaru",
    "name": "Hizamaru",
    "title": "Touken Ranbu • Hizamaru",
    "rarity": "epique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150034,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-hizamaru.webp",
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
    "id": "touken-ranbu-shishiou",
    "name": "Shishiou",
    "title": "Touken Ranbu • Shishiou",
    "rarity": "epique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150035,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-shishiou.webp",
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
    "id": "touken-ranbu-taroutachi",
    "name": "Taroutachi",
    "title": "Touken Ranbu • Taroutachi",
    "rarity": "epique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150036,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-taroutachi.webp",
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
    "id": "touken-ranbu-nihongou",
    "name": "Nihongou",
    "title": "Touken Ranbu • Nihongou",
    "rarity": "epique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150037,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-nihongou.webp",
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
    "id": "touken-ranbu-hakusan-yoshimitsu",
    "name": "Hakusan Yoshimitsu",
    "title": "Touken Ranbu • Hakusan Yoshimitsu",
    "rarity": "epique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150038,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-hakusan-yoshimitsu.webp",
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
    "id": "touken-ranbu-ichimonji-norimune",
    "name": "Ichimonji Norimune",
    "title": "Touken Ranbu • Ichimonji Norimune",
    "rarity": "epique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150039,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-ichimonji-norimune.webp",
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
    "id": "touken-ranbu-shichiseiken",
    "name": "Shichiseiken",
    "title": "Touken Ranbu • Shichiseiken",
    "rarity": "epique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150040,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-shichiseiken.webp",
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
    "id": "touken-ranbu-heishishourinken",
    "name": "Heishishourinken",
    "title": "Touken Ranbu • Heishishourinken",
    "rarity": "epique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150041,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-heishishourinken.webp",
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
    "id": "touken-ranbu-douyo-ichimonji",
    "name": "Douyo Ichimonji",
    "title": "Touken Ranbu • Douyo Ichimonji",
    "rarity": "epique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150042,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-douyo-ichimonji.webp",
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
    "id": "touken-ranbu-nikkou-ichimonji",
    "name": "Nikkou Ichimonji",
    "title": "Touken Ranbu • Nikkou Ichimonji",
    "rarity": "epique",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150043,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-nikkou-ichimonji.webp",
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
    "id": "touken-ranbu-imanotsurugi",
    "name": "Imanotsurugi",
    "title": "Touken Ranbu • Imanotsurugi",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150044,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-imanotsurugi.webp",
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
    "id": "touken-ranbu-nakigitsune",
    "name": "Nakigitsune",
    "title": "Touken Ranbu • Nakigitsune",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150045,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-nakigitsune.webp",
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
    "id": "touken-ranbu-namazuo-toushirou",
    "name": "Namazuo Toushirou",
    "title": "Touken Ranbu • Namazuo Toushirou",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150046,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-namazuo-toushirou.webp",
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
    "id": "touken-ranbu-honebami-toushirou",
    "name": "Honebami Toushirou",
    "title": "Touken Ranbu • Honebami Toushirou",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150047,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-honebami-toushirou.webp",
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
    "id": "touken-ranbu-midare-toushirou",
    "name": "Midare Toushirou",
    "title": "Touken Ranbu • Midare Toushirou",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150048,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-midare-toushirou.webp",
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
    "id": "touken-ranbu-gokotai",
    "name": "Gokotai",
    "title": "Touken Ranbu • Gokotai",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150049,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-gokotai.webp",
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
    "id": "touken-ranbu-monoyoshi-sadamune",
    "name": "Monoyoshi Sadamune",
    "title": "Touken Ranbu • Monoyoshi Sadamune",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150050,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-monoyoshi-sadamune.webp",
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
    "id": "touken-ranbu-kikkou-sadamune",
    "name": "Kikkou Sadamune",
    "title": "Touken Ranbu • Kikkou Sadamune",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150051,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-kikkou-sadamune.webp",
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
    "id": "touken-ranbu-souza-samonji",
    "name": "Souza Samonji",
    "title": "Touken Ranbu • Souza Samonji",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150052,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-souza-samonji.webp",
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
    "id": "touken-ranbu-kasen-kanesada",
    "name": "Kasen Kanesada",
    "title": "Touken Ranbu • Kasen Kanesada",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150053,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-kasen-kanesada.webp",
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
    "id": "touken-ranbu-yamabushi-kunihiro",
    "name": "Yamabushi Kunihiro",
    "title": "Touken Ranbu • Yamabushi Kunihiro",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150054,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-yamabushi-kunihiro.webp",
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
    "id": "touken-ranbu-hachisuka-kotetsu",
    "name": "Hachisuka Kotetsu",
    "title": "Touken Ranbu • Hachisuka Kotetsu",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150055,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-hachisuka-kotetsu.webp",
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
    "id": "touken-ranbu-nagasone-kotetsu",
    "name": "Nagasone Kotetsu",
    "title": "Touken Ranbu • Nagasone Kotetsu",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150056,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-nagasone-kotetsu.webp",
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
    "id": "touken-ranbu-nukemaru",
    "name": "Nukemaru",
    "title": "Touken Ranbu • Nukemaru",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150057,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-nukemaru.webp",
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
    "id": "touken-ranbu-doudanuki-masakuni",
    "name": "Doudanuki Masakuni",
    "title": "Touken Ranbu • Doudanuki Masakuni",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150058,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-doudanuki-masakuni.webp",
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
    "id": "touken-ranbu-jiroutachi",
    "name": "Jiroutachi",
    "title": "Touken Ranbu • Jiroutachi",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150059,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-jiroutachi.webp",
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
    "id": "touken-ranbu-otegine",
    "name": "Otegine",
    "title": "Touken Ranbu • Otegine",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150060,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-otegine.webp",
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
    "id": "touken-ranbu-tomoegata-naginata",
    "name": "Tomoegata Naginata",
    "title": "Touken Ranbu • Tomoegata Naginata",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150061,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-tomoegata-naginata.webp",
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
    "id": "touken-ranbu-azuki-nagamitsu",
    "name": "Azuki Nagamitsu",
    "title": "Touken Ranbu • Azuki Nagamitsu",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150062,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-azuki-nagamitsu.webp",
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
    "id": "touken-ranbu-shizukagata-naginata",
    "name": "Shizukagata Naginata",
    "title": "Touken Ranbu • Shizukagata Naginata",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150063,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-shizukagata-naginata.webp",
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
    "id": "touken-ranbu-buzen-gou",
    "name": "Buzen Gou",
    "title": "Touken Ranbu • Buzen Gou",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150064,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-buzen-gou.webp",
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
    "id": "touken-ranbu-nenekirimaru",
    "name": "Nenekirimaru",
    "title": "Touken Ranbu • Nenekirimaru",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150065,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-nenekirimaru.webp",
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
    "id": "touken-ranbu-suishinshi-masahide",
    "name": "Suishinshi Masahide",
    "title": "Touken Ranbu • Suishinshi Masahide",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150066,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-suishinshi-masahide.webp",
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
    "id": "touken-ranbu-kokindenjunotachi",
    "name": "Kokindenjunotachi",
    "title": "Touken Ranbu • Kokindenjunotachi",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150067,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-kokindenjunotachi.webp",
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
    "id": "touken-ranbu-himetsuru-ichimonji",
    "name": "Himetsuru Ichimonji",
    "title": "Touken Ranbu • Himetsuru Ichimonji",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150068,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-himetsuru-ichimonji.webp",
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
    "id": "touken-ranbu-fukushima-mitsutada",
    "name": "Fukushima Mitsutada",
    "title": "Touken Ranbu • Fukushima Mitsutada",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150069,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-fukushima-mitsutada.webp",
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
    "id": "touken-ranbu-jikkyuu-mitsutada",
    "name": "Jikkyuu Mitsutada",
    "title": "Touken Ranbu • Jikkyuu Mitsutada",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150070,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-jikkyuu-mitsutada.webp",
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
    "id": "touken-ranbu-kobizen-nobufusa",
    "name": "Kobizen Nobufusa",
    "title": "Touken Ranbu • Kobizen Nobufusa",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150071,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-kobizen-nobufusa.webp",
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
    "id": "touken-ranbu-saburou-kunimune",
    "name": "Saburou Kunimune",
    "title": "Touken Ranbu • Saburou Kunimune",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150072,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-saburou-kunimune.webp",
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
    "id": "touken-ranbu-kitsunegasaki-tametsugu",
    "name": "Kitsunegasaki Tametsugu",
    "title": "Touken Ranbu • Kitsunegasaki Tametsugu",
    "rarity": "rare",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150073,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-kitsunegasaki-tametsugu.webp",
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
    "id": "touken-ranbu-hirano-toushirou",
    "name": "Hirano Toushirou",
    "title": "Touken Ranbu • Hirano Toushirou",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150074,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-hirano-toushirou.webp",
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
    "id": "touken-ranbu-atsushi-toushirou",
    "name": "Atsushi Toushirou",
    "title": "Touken Ranbu • Atsushi Toushirou",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150075,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-atsushi-toushirou.webp",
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
    "id": "touken-ranbu-gotou-toushirou",
    "name": "Gotou Toushirou",
    "title": "Touken Ranbu • Gotou Toushirou",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150076,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-gotou-toushirou.webp",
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
    "id": "touken-ranbu-shinano-toushirou",
    "name": "Shinano Toushirou",
    "title": "Touken Ranbu • Shinano Toushirou",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150077,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-shinano-toushirou.webp",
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
    "id": "touken-ranbu-hakata-toushirou",
    "name": "Hakata Toushirou",
    "title": "Touken Ranbu • Hakata Toushirou",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150078,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-hakata-toushirou.webp",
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
    "id": "touken-ranbu-aizen-kunitoshi",
    "name": "Aizen Kunitoshi",
    "title": "Touken Ranbu • Aizen Kunitoshi",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150079,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-aizen-kunitoshi.webp",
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
    "id": "touken-ranbu-taikogane-sadamune",
    "name": "Taikogane Sadamune",
    "title": "Touken Ranbu • Taikogane Sadamune",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150080,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-taikogane-sadamune.webp",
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
    "id": "touken-ranbu-sayo-samonji",
    "name": "Sayo Samonji",
    "title": "Touken Ranbu • Sayo Samonji",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150081,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-sayo-samonji.webp",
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
    "id": "touken-ranbu-urashima-kotetsu",
    "name": "Urashima Kotetsu",
    "title": "Touken Ranbu • Urashima Kotetsu",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150082,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-urashima-kotetsu.webp",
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
    "id": "touken-ranbu-fudou-yukimitsu",
    "name": "Fudou Yukimitsu",
    "title": "Touken Ranbu • Fudou Yukimitsu",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150083,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-fudou-yukimitsu.webp",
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
    "id": "touken-ranbu-kotegiri-gou",
    "name": "Kotegiri Gou",
    "title": "Touken Ranbu • Kotegiri Gou",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150084,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-kotegiri-gou.webp",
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
    "id": "touken-ranbu-hyuuga-masamune",
    "name": "Hyuuga Masamune",
    "title": "Touken Ranbu • Hyuuga Masamune",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150085,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-hyuuga-masamune.webp",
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
    "id": "touken-ranbu-nansen-ichimonji",
    "name": "Nansen Ichimonji",
    "title": "Touken Ranbu • Nansen Ichimonji",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150086,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-nansen-ichimonji.webp",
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
    "id": "touken-ranbu-chiyoganemaru",
    "name": "Chiyoganemaru",
    "title": "Touken Ranbu • Chiyoganemaru",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150087,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-chiyoganemaru.webp",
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
    "id": "touken-ranbu-nankaitarou-chouson",
    "name": "Nankaitarou Chouson",
    "title": "Touken Ranbu • Nankaitarou Chouson",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150088,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-nankaitarou-chouson.webp",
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
    "id": "touken-ranbu-hizen-tadahiro",
    "name": "Hizen Tadahiro",
    "title": "Touken Ranbu • Hizen Tadahiro",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150089,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-hizen-tadahiro.webp",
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
    "id": "touken-ranbu-kuwana-gou",
    "name": "Kuwana Gou",
    "title": "Touken Ranbu • Kuwana Gou",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150090,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-kuwana-gou.webp",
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
    "id": "touken-ranbu-minamoto-kiyomaro",
    "name": "Minamoto Kiyomaro",
    "title": "Touken Ranbu • Minamoto Kiyomaro",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150091,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-minamoto-kiyomaro.webp",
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
    "id": "touken-ranbu-matsui-gou",
    "name": "Matsui Gou",
    "title": "Touken Ranbu • Matsui Gou",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150092,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-matsui-gou.webp",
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
    "id": "touken-ranbu-jizou-yukihira",
    "name": "Jizou Yukihira",
    "title": "Touken Ranbu • Jizou Yukihira",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150093,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-jizou-yukihira.webp",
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
    "id": "touken-ranbu-chiganemaru",
    "name": "Chiganemaru",
    "title": "Touken Ranbu • Chiganemaru",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150094,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-chiganemaru.webp",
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
    "id": "touken-ranbu-samidare-gou",
    "name": "Samidare Gou",
    "title": "Touken Ranbu • Samidare Gou",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150095,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-samidare-gou.webp",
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
    "id": "touken-ranbu-oochidori-juumonji-yari",
    "name": "Oochidori Juumonji Yari",
    "title": "Touken Ranbu • Oochidori Juumonji Yari",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150096,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-oochidori-juumonji-yari.webp",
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
    "id": "touken-ranbu-murakumo-gou",
    "name": "Murakumo Gou",
    "title": "Touken Ranbu • Murakumo Gou",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150097,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-murakumo-gou.webp",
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
    "id": "touken-ranbu-inaba-gou",
    "name": "Inaba Gou",
    "title": "Touken Ranbu • Inaba Gou",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150098,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-inaba-gou.webp",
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
    "id": "touken-ranbu-sasanuki",
    "name": "Sasanuki",
    "title": "Touken Ranbu • Sasanuki",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150099,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-sasanuki.webp",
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
    "id": "touken-ranbu-ningen-mukotsu",
    "name": "Ningen Mukotsu",
    "title": "Touken Ranbu • Ningen Mukotsu",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150100,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-ningen-mukotsu.webp",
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
    "id": "touken-ranbu-hacchou-nenbutsu",
    "name": "Hacchou Nenbutsu",
    "title": "Touken Ranbu • Hacchou Nenbutsu",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150101,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-hacchou-nenbutsu.webp",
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
    "id": "touken-ranbu-tomita-gou",
    "name": "Tomita Gou",
    "title": "Touken Ranbu • Tomita Gou",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150102,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-tomita-gou.webp",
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
    "id": "touken-ranbu-itsukushima-no-tomonari",
    "name": "Itsukushima no Tomonari",
    "title": "Touken Ranbu • Itsukushima no Tomonari",
    "rarity": "non_commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150103,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-itsukushima-no-tomonari.webp",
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
    "id": "touken-ranbu-sohayanotsurugi",
    "name": "Sohayanotsurugi",
    "title": "Touken Ranbu • Sohayanotsurugi",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150104,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-sohayanotsurugi.webp",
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
    "id": "touken-ranbu-maeda-toushirou",
    "name": "Maeda Toushirou",
    "title": "Touken Ranbu • Maeda Toushirou",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150105,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-maeda-toushirou.webp",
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
    "id": "touken-ranbu-akita-toushirou",
    "name": "Akita Toushirou",
    "title": "Touken Ranbu • Akita Toushirou",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150106,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-akita-toushirou.webp",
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
    "id": "touken-ranbu-houchou-toushirou",
    "name": "Houchou Toushirou",
    "title": "Touken Ranbu • Houchou Toushirou",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150107,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-houchou-toushirou.webp",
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
    "id": "touken-ranbu-mouri-toushirou",
    "name": "Mouri Toushirou",
    "title": "Touken Ranbu • Mouri Toushirou",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150108,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-mouri-toushirou.webp",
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
    "id": "touken-ranbu-kenshin-kagemitsu",
    "name": "Kenshin Kagemitsu",
    "title": "Touken Ranbu • Kenshin Kagemitsu",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150109,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-kenshin-kagemitsu.webp",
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
    "id": "touken-ranbu-chatannakiri",
    "name": "Chatannakiri",
    "title": "Touken Ranbu • Chatannakiri",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150110,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-chatannakiri.webp",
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
    "id": "touken-ranbu-taikou-samonji",
    "name": "Taikou Samonji",
    "title": "Touken Ranbu • Taikou Samonji",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150111,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-taikou-samonji.webp",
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
    "id": "touken-ranbu-hanjin",
    "name": "Hanjin",
    "title": "Touken Ranbu • Hanjin",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150112,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-hanjin.webp",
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
    "id": "touken-ranbu-ishida-masamune",
    "name": "Ishida Masamune",
    "title": "Touken Ranbu • Ishida Masamune",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150113,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-ishida-masamune.webp",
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
    "id": "touken-ranbu-kyougoku-masamune",
    "name": "Kyougoku Masamune",
    "title": "Touken Ranbu • Kyougoku Masamune",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150114,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-kyougoku-masamune.webp",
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
    "id": "touken-ranbu-magoroku-kanemoto",
    "name": "Magoroku Kanemoto",
    "title": "Touken Ranbu • Magoroku Kanemoto",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150115,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-magoroku-kanemoto.webp",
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
    "id": "touken-ranbu-goke-kanemitsu",
    "name": "Goke Kanemitsu",
    "title": "Touken Ranbu • Goke Kanemitsu",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150116,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-goke-kanemitsu.webp",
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
    "id": "touken-ranbu-kashagiri",
    "name": "Kashagiri",
    "title": "Touken Ranbu • Kashagiri",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150117,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-kashagiri.webp",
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
    "id": "touken-ranbu-taikei-naotane",
    "name": "Taikei Naotane",
    "title": "Touken Ranbu • Taikei Naotane",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150118,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-taikei-naotane.webp",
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
    "id": "touken-ranbu-kuki-masamune",
    "name": "Kuki Masamune",
    "title": "Touken Ranbu • Kuki Masamune",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150119,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-kuki-masamune.webp",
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
    "id": "touken-ranbu-unshou",
    "name": "Unshou",
    "title": "Touken Ranbu • Unshou",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150120,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-unshou.webp",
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
    "id": "touken-ranbu-unji",
    "name": "Unji",
    "title": "Touken Ranbu • Unji",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150121,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-unji.webp",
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
    "id": "touken-ranbu-omokage",
    "name": "Omokage",
    "title": "Touken Ranbu • Omokage",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150122,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-omokage.webp",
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
    "id": "touken-ranbu-kurikara-gou",
    "name": "Kurikara Gou",
    "title": "Touken Ranbu • Kurikara Gou",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150123,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-kurikara-gou.webp",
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
    "id": "touken-ranbu-atagigiri",
    "name": "Atagigiri",
    "title": "Touken Ranbu • Atagigiri",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150124,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-atagigiri.webp",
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
    "id": "touken-ranbu-futasujihi-sadamune",
    "name": "Futasujihi Sadamune",
    "title": "Touken Ranbu • Futasujihi Sadamune",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150125,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-futasujihi-sadamune.webp",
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
    "id": "touken-ranbu-unjuu",
    "name": "Unjuu",
    "title": "Touken Ranbu • Unjuu",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150126,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-unjuu.webp",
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
    "id": "touken-ranbu-kashiwadachi",
    "name": "Kashiwadachi",
    "title": "Touken Ranbu • Kashiwadachi",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150127,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-kashiwadachi.webp",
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
    "id": "touken-ranbu-naminohira-yukiyasu",
    "name": "Naminohira Yukiyasu",
    "title": "Touken Ranbu • Naminohira Yukiyasu",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150128,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-naminohira-yukiyasu.webp",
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
    "id": "touken-ranbu-momotarou-sukesada",
    "name": "Momotarou Sukesada",
    "title": "Touken Ranbu • Momotarou Sukesada",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150129,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-momotarou-sukesada.webp",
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
    "id": "touken-ranbu-asakura-toushirou",
    "name": "Asakura Toushirou",
    "title": "Touken Ranbu • Asakura Toushirou",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150130,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-asakura-toushirou.webp",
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
    "id": "touken-ranbu-pachipachiou-kuniyoshi",
    "name": "Pachipachiou Kuniyoshi",
    "title": "Touken Ranbu • Pachipachiou Kuniyoshi",
    "rarity": "commune",
    "description": "Personnage de Touken Ranbu ONLINE.",
    "sort_order": 150131,
    "category": "shonen",
    "series": "Touken Ranbu",
    "role": "protagoniste",
    "pack_ids": [
      "shonen",
      "protagoniste"
    ],
    "image_url": "/touken-ranbu/touken-ranbu-pachipachiou-kuniyoshi.webp",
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
 IF (SELECT count(*) FROM public.cards) <> 7164 OR EXISTS (SELECT 1 FROM public.cards WHERE series ILIKE '%touken%' OR series ILIKE '%tōken%' OR id ILIKE 'touken-ranbu-%' OR sort_order BETWEEN 150000 AND 150999) OR (SELECT count(*) FROM public.cards WHERE series='Black Butler' AND active) <> 135 OR (SELECT count(*) FROM public.cards WHERE series='Kingdom Hearts' AND active) <> 90 THEN RAISE EXCEPTION 'Catalogue historique inattendu'; END IF;
 IF (SELECT count(*) FROM new_cards) <> 132 OR (SELECT count(DISTINCT id) FROM new_cards) <> 132 OR (SELECT count(DISTINCT sort_order) FROM new_cards) <> 132 THEN RAISE EXCEPTION 'Lot invalide'; END IF;
 IF EXISTS (SELECT 1 FROM public.cards c JOIN new_cards n ON c.id=n.id OR c.anilist_id=n.anilist_id OR c.sort_order=n.sort_order OR (c.series=n.series AND lower(btrim(c.name))=lower(btrim(n.name)))) THEN RAISE EXCEPTION 'Collision catalogue'; END IF;
 IF (SELECT count(*) FROM pg_trigger WHERE tgrelid='public.cards'::regclass AND tgname IN ('protect_album_series_047','protect_catalogue_rows','protect_catalogue_truncate') AND tgenabled='A') <> 3 THEN RAISE EXCEPTION 'Protections absentes'; END IF;
END $$;
INSERT INTO public.cards(id,name,title,rarity,description,sort_order,category,series,role,pack_ids,image_url,popularity,anilist_id,draw_packs,active,is_transcendance,is_custom_transcendance)
SELECT id,name,title,rarity,description,sort_order,category,series,role,pack_ids,image_url,popularity,anilist_id,draw_packs,active,is_transcendance,is_custom_transcendance FROM new_cards;
CREATE TEMP TABLE new_refs ON COMMIT DROP AS SELECT v.card_id,v.form,v.name,v.rarity,v.reference_price,greatest(1,round(v.reference_price::numeric/4)::integer) AS floor_price FROM zenkai_private.market_reference_candidates v JOIN new_cards n ON n.id=v.card_id;
DO $$ BEGIN
 IF (SELECT count(*) FROM new_refs) <> 132 OR (SELECT count(DISTINCT card_id) FROM new_refs) <> 132 OR EXISTS (SELECT 1 FROM new_refs r JOIN new_cards n ON n.id=r.card_id WHERE r.form IS DISTINCT FROM 'base' OR r.name IS DISTINCT FROM n.name OR r.rarity::text IS DISTINCT FROM n.rarity::text OR r.reference_price IS NULL OR r.reference_price<=0 OR r.reference_price IS DISTINCT FROM zenkai_private.card_market_price(n.rarity,n.name,n.popularity)) THEN RAISE EXCEPTION 'References Bourse invalides'; END IF;
END $$;
INSERT INTO public.market_card_references(card_id,form,name,rarity,reference_price,floor_price) SELECT card_id,form,name,rarity::text,reference_price,floor_price FROM new_refs;
INSERT INTO public.market_card_prices(card_id,form,current_price,previous_price,unique_owners,circulating_copies) SELECT card_id,form,reference_price,reference_price,0,0 FROM new_refs;
CREATE TEMP TABLE touken_pack_checks ON COMMIT DROP AS
 SELECT x.pack,x.rarity,zenkai_private.pack_candidates(x.pack,x.rarity,ARRAY[]::text[]) AS ids
 FROM (SELECT DISTINCT p.pack,n.rarity FROM new_cards n CROSS JOIN LATERAL unnest(n.draw_packs) p(pack)) x;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.cards) <> (SELECT count(*)+132 FROM old_cards) OR (SELECT count(*) FROM public.cards WHERE active AND series='Touken Ranbu') <> 132 THEN RAISE EXCEPTION 'Totaux catalogue incorrects'; END IF;
 IF EXISTS (SELECT 1 FROM old_cards o LEFT JOIN public.cards c USING(id) WHERE o.data IS DISTINCT FROM to_jsonb(c)) OR EXISTS (SELECT 1 FROM old_refs o LEFT JOIN public.market_card_references c USING(card_id,form) WHERE o.data IS DISTINCT FROM to_jsonb(c)) OR EXISTS (SELECT 1 FROM old_prices o LEFT JOIN public.market_card_prices c USING(card_id,form) WHERE o.data IS DISTINCT FROM to_jsonb(c)) THEN RAISE EXCEPTION 'Historique modifie'; END IF;
 IF EXISTS (SELECT data FROM old_claims EXCEPT ALL SELECT to_jsonb(c) FROM zenkai_private.album_claims c) OR EXISTS (SELECT to_jsonb(c) FROM zenkai_private.album_claims c EXCEPT ALL SELECT data FROM old_claims) THEN RAISE EXCEPTION 'Recompenses modifiees'; END IF;
 IF EXISTS (SELECT 1 FROM new_cards n LEFT JOIN public.cards c USING(id) WHERE c.id IS NULL OR ROW(c.id,c.name,c.title,c.rarity,c.description,c.sort_order,c.category,c.series,c.role,c.pack_ids,c.image_url,c.popularity,c.anilist_id,c.draw_packs,c.active,c.is_transcendance,c.is_custom_transcendance) IS DISTINCT FROM ROW(n.id,n.name,n.title,n.rarity,n.description,n.sort_order,n.category,n.series,n.role,n.pack_ids,n.image_url,n.popularity,n.anilist_id,n.draw_packs,n.active,n.is_transcendance,n.is_custom_transcendance)) THEN RAISE EXCEPTION 'Donnees nouvelles divergentes'; END IF;
 IF (SELECT count(*) FROM new_cards n CROSS JOIN LATERAL unnest(n.draw_packs) p(pack)) <> 528 THEN RAISE EXCEPTION 'Nombre associations invalide'; END IF;
 IF (SELECT count(*) FROM new_cards n CROSS JOIN LATERAL unnest(n.draw_packs) p(pack) JOIN touken_pack_checks e ON e.pack=p.pack AND e.rarity=n.rarity WHERE n.id=ANY(e.ids)) <> 528 THEN RAISE EXCEPTION 'Eligibilites boosters incorrectes'; END IF;
 IF (SELECT count(*) FROM public.market_card_references) <> (SELECT count(*)+132 FROM old_refs) OR (SELECT count(*) FROM public.market_card_prices) <> (SELECT count(*)+132 FROM old_prices) THEN RAISE EXCEPTION 'Totaux Bourse incorrects'; END IF;
 IF EXISTS (SELECT 1 FROM new_refs n LEFT JOIN public.market_card_references r USING(card_id,form) LEFT JOIN public.market_card_prices p USING(card_id,form) WHERE r.reference_price IS DISTINCT FROM n.reference_price OR r.floor_price IS DISTINCT FROM n.floor_price OR p.current_price IS DISTINCT FROM n.reference_price OR p.previous_price IS DISTINCT FROM n.reference_price OR p.unique_owners IS DISTINCT FROM 0 OR p.circulating_copies IS DISTINCT FROM 0) THEN RAISE EXCEPTION 'Cotations incorrectes'; END IF;
END $$;
SELECT jsonb_build_object(
 'statut','INSTALLATION DEFINITIVE', 'catalogue_avant',(SELECT count(*) FROM old_cards),
 'catalogue_apres',(SELECT count(*) FROM public.cards),
 'touken_ranbu_apres',(SELECT count(*) FROM public.cards WHERE active AND series='Touken Ranbu'),
 'nouvelles_cartes',(SELECT count(*) FROM new_cards), 'nouvelles_references',(SELECT count(*) FROM new_refs),
 'nouvelles_cotations',(SELECT count(*) FROM public.market_card_prices p JOIN new_cards n ON n.id=p.card_id),
 'eligibilites_boosters',528,'anciennes_cartes_modifiees',0,'anciens_prix_modifies',0,'recompenses_album_modifiees',0,
 'prix_par_rarete',(SELECT jsonb_agg(to_jsonb(t)) FROM (SELECT rarity::text AS rarete,count(*) AS nombre,min(reference_price) AS prix_min,max(reference_price) AS prix_max FROM new_refs GROUP BY rarity ORDER BY rarity) t),
 'controles_valides',true) AS bilan;
COMMIT;
