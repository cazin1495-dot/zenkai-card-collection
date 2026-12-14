-- 124 : 28 Duo, DUO-039 a DUO-066. Beta 2 (bhrmgwfwvnlhzztyihbl).
-- Definitif : seulement apres validation de la simulation et publication des images.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '120s';
SET LOCAL standard_conforming_strings = on;

LOCK TABLE public.cards, zenkai_private.market_duo_members,
    public.market_card_references, public.market_card_prices
    IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE cards_snapshot_124 ON COMMIT DROP AS
SELECT id, to_jsonb(c) AS original FROM public.cards c;
CREATE TEMP TABLE duo_snapshot_124 ON COMMIT DROP AS
SELECT * FROM zenkai_private.market_duo_members;
CREATE TEMP TABLE refs_snapshot_124 ON COMMIT DROP AS
SELECT card_id, form, to_jsonb(r) AS original FROM public.market_card_references r;
CREATE TEMP TABLE prices_snapshot_124 ON COMMIT DROP AS
SELECT card_id, form, to_jsonb(p) AS original FROM public.market_card_prices p;
CREATE TEMP TABLE duo_candidates_snapshot_124 ON COMMIT DROP AS
SELECT v.card_id, v.form, to_jsonb(v) AS original
FROM zenkai_private.market_reference_candidates v
JOIN duo_snapshot_124 d ON d.duo_id = v.card_id;

CREATE TEMP TABLE cards_new_124 ON COMMIT DROP AS
SELECT * FROM jsonb_populate_recordset(NULL::public.cards,
$cards124$
[
  {
    "id": "duo-chifuyu-baji",
    "name": "Chifuyu & Baji",
    "title": "Tokyo Revengers · DUO-039",
    "series": "Tokyo Revengers",
    "description": "Deux compagnons du Toman unis par une loyauté indéfectible.",
    "rarity": "duo",
    "sort_order": 100039,
    "category": "shonen",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-chifuyu-baji.webp",
    "role": "protagoniste",
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-mavis-zeref",
    "name": "Mavis & Zeref",
    "title": "Fairy Tail · DUO-040",
    "series": "Fairy Tail",
    "description": "La fondatrice de Fairy Tail et le mage noir, liés par une malédiction tragique.",
    "rarity": "duo",
    "sort_order": 100040,
    "category": "shonen",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-mavis-zeref.webp",
    "role": null,
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-natsu-lucy",
    "name": "Natsu & Lucy",
    "title": "Fairy Tail · DUO-041",
    "series": "Fairy Tail",
    "description": "Le chasseur de dragons et la constellationniste partagent les aventures de Fairy Tail.",
    "rarity": "duo",
    "sort_order": 100041,
    "category": "shonen",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-natsu-lucy.webp",
    "role": "protagoniste",
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-emma-hina",
    "name": "Emma & Hina",
    "title": "Tokyo Revengers · DUO-042",
    "series": "Tokyo Revengers",
    "description": "Deux amies dont les liens résistent aux bouleversements du Toman.",
    "rarity": "duo",
    "sort_order": 100042,
    "category": "shonen",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-emma-hina.webp",
    "role": null,
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-levi-erwin",
    "name": "Levi & Erwin",
    "title": "L'Attaque des Titans · DUO-043",
    "series": "L'Attaque des Titans",
    "description": "Le caporal et le commandant du Bataillon d’exploration, unis par leur détermination.",
    "rarity": "duo",
    "sort_order": 100043,
    "category": "shonen",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-levi-erwin.webp",
    "role": "protagoniste",
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-eren-mikasa",
    "name": "Eren & Mikasa",
    "title": "L'Attaque des Titans · DUO-044",
    "series": "L'Attaque des Titans",
    "description": "Deux destins liés depuis l’enfance, au cœur de la lutte pour la liberté.",
    "rarity": "duo",
    "sort_order": 100044,
    "category": "shonen",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-eren-mikasa.webp",
    "role": "protagoniste",
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-kise-aomine",
    "name": "Kise & Aomine",
    "title": "Kuroko's Basket · DUO-045",
    "series": "Kuroko's Basket",
    "description": "Deux prodiges de la Génération des Miracles, entre admiration et rivalité.",
    "rarity": "duo",
    "sort_order": 100045,
    "category": "sport",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-kise-aomine.webp",
    "role": null,
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-kagami-kuroko",
    "name": "Kagami & Kuroko",
    "title": "Kuroko's Basket · DUO-046",
    "series": "Kuroko's Basket",
    "description": "La lumière et son ombre, unis par leur ambition sur le terrain.",
    "rarity": "duo",
    "sort_order": 100046,
    "category": "sport",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-kagami-kuroko.webp",
    "role": "protagoniste",
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-shoya-shoko",
    "name": "Shoya & Shoko",
    "title": "Silent Voice · DUO-047",
    "series": "Silent Voice",
    "description": "Deux vies réunies par une quête de pardon, de compréhension et d’espoir.",
    "rarity": "duo",
    "sort_order": 100047,
    "category": "shojo",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-shoya-shoko.webp",
    "role": "protagoniste",
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-kirito-asuna",
    "name": "Kirito & Asuna",
    "title": "Sword Art Online · DUO-048",
    "series": "Sword Art Online",
    "description": "Deux épéistes liés par leur amour et leur volonté de survivre ensemble.",
    "rarity": "duo",
    "sort_order": 100048,
    "category": "shonen",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-kirito-asuna.webp",
    "role": "protagoniste",
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-zero-two-hiro",
    "name": "Zero Two & Hiro",
    "title": "Darling in the Franxx · DUO-049",
    "series": "Darling in the Franxx",
    "description": "Deux pilotes du Strelizia dont le lien défie les limites de leur monde.",
    "rarity": "duo",
    "sort_order": 100049,
    "category": "shonen",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-zero-two-hiro.webp",
    "role": "protagoniste",
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-marin-gojo",
    "name": "Marin & Wakana Gojo",
    "title": "My Dress-Up Darling · DUO-050",
    "series": "My Dress-Up Darling",
    "description": "La passion du cosplay rencontre le talent d’un artisan de poupées.",
    "rarity": "duo",
    "sort_order": 100050,
    "category": "seinen",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-marin-gojo.webp",
    "role": "protagoniste",
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-seto-kaiba-yugi",
    "name": "Seto Kaiba & Yugi",
    "title": "Yu-Gi-Oh! · DUO-051",
    "series": "Yu-Gi-Oh!",
    "description": "Deux duellistes légendaires opposés par une rivalité sans fin.",
    "rarity": "duo",
    "sort_order": 100051,
    "category": "shonen",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-seto-kaiba-yugi.webp",
    "role": null,
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-edward-alphonse",
    "name": "Edward & Alphonse",
    "title": "Fullmetal Alchemist: Brotherhood · DUO-052",
    "series": "Fullmetal Alchemist: Brotherhood",
    "description": "Deux frères alchimistes prêts à tout pour retrouver ce qu’ils ont perdu.",
    "rarity": "duo",
    "sort_order": 100052,
    "category": "shonen",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-edward-alphonse.webp",
    "role": "protagoniste",
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-riko-reg",
    "name": "Riko & Reg",
    "title": "Made in Abyss · DUO-053",
    "series": "Made in Abyss",
    "description": "Une exploratrice et son mystérieux compagnon descendent ensemble dans les profondeurs de l’Abysse.",
    "rarity": "duo",
    "sort_order": 100053,
    "category": "seinen",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-riko-reg.webp",
    "role": "protagoniste",
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-momo-okarun",
    "name": "Momo & Okarun",
    "title": "Dandadan · DUO-054",
    "series": "Dandadan",
    "description": "Deux amis plongés dans un monde de phénomènes occultes et extraterrestres.",
    "rarity": "duo",
    "sort_order": 100054,
    "category": "shonen",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-momo-okarun.webp",
    "role": "protagoniste",
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-joel-ellie",
    "name": "Joel & Ellie",
    "title": "The Last of Us · DUO-055",
    "series": "The Last of Us",
    "description": "Deux survivants dont le lien devient essentiel dans un monde dévasté.",
    "rarity": "duo",
    "sort_order": 100055,
    "category": "seinen",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-joel-ellie.webp",
    "role": "protagoniste",
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-leon-ada",
    "name": "Leon & Ada",
    "title": "Resident Evil · DUO-056",
    "series": "Resident Evil",
    "description": "Un agent et une mystérieuse espionne, liés par des rencontres périlleuses.",
    "rarity": "duo",
    "sort_order": 100056,
    "category": "seinen",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-leon-ada.webp",
    "role": null,
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-roxas-axel",
    "name": "Roxas & Axel",
    "title": "Kingdom Hearts · DUO-057",
    "series": "Kingdom Hearts",
    "description": "Deux amis de l’Organisation XIII à la recherche de leur propre identité.",
    "rarity": "duo",
    "sort_order": 100057,
    "category": "shonen",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-roxas-axel.webp",
    "role": null,
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-seth-hameline",
    "name": "Seth & Hameline",
    "title": "Radiant · DUO-058",
    "series": "Radiant",
    "description": "Deux destins marqués par le pouvoir des Némésis et le rejet des infectés.",
    "rarity": "duo",
    "sort_order": 100058,
    "category": "shonen",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-seth-hameline.webp",
    "role": null,
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-haruka-makoto",
    "name": "Haruka & Makoto",
    "title": "Free! · DUO-059",
    "series": "Free!",
    "description": "Deux amis d’enfance réunis par leur passion de la natation.",
    "rarity": "duo",
    "sort_order": 100059,
    "category": "sport",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-haruka-makoto.webp",
    "role": "protagoniste",
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-sora-riku",
    "name": "Sora & Riku",
    "title": "Kingdom Hearts · DUO-060",
    "series": "Kingdom Hearts",
    "description": "Deux amis et porteurs de Keyblades, entre lumière, ténèbres et fidélité.",
    "rarity": "duo",
    "sort_order": 100060,
    "category": "shonen",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-sora-riku.webp",
    "role": "protagoniste",
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-guts-griffith",
    "name": "Guts & Griffith",
    "title": "Berserk · DUO-061",
    "series": "Berserk",
    "description": "Deux guerriers dont les ambitions et les destins s’entrecroisent tragiquement.",
    "rarity": "duo",
    "sort_order": 100061,
    "category": "seinen",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-guts-griffith.webp",
    "role": "antagoniste",
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-mitsuri-obanai",
    "name": "Mitsuri & Obanai",
    "title": "Demon Slayer · DUO-062",
    "series": "Demon Slayer",
    "description": "Le Pilier de l’Amour et le Pilier du Serpent, liés par des sentiments profonds.",
    "rarity": "duo",
    "sort_order": 100062,
    "category": "shonen",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-mitsuri-obanai.webp",
    "role": "protagoniste",
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-tanjiro-giyu",
    "name": "Tanjiro & Giyu",
    "title": "Demon Slayer · DUO-063",
    "series": "Demon Slayer",
    "description": "Le jeune pourfendeur et le Pilier de l’Eau, unis dans leur lutte contre les démons.",
    "rarity": "duo",
    "sort_order": 100063,
    "category": "shonen",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-tanjiro-giyu.webp",
    "role": "protagoniste",
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-zenitsu-nezuko",
    "name": "Zenitsu & Nezuko",
    "title": "Demon Slayer · DUO-064",
    "series": "Demon Slayer",
    "description": "Le pourfendeur de la Foudre et la démone protectrice, liés par un espoir commun.",
    "rarity": "duo",
    "sort_order": 100064,
    "category": "shonen",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-zenitsu-nezuko.webp",
    "role": "protagoniste",
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-ash-eiji",
    "name": "Ash & Eiji",
    "title": "Banana Fish · DUO-065",
    "series": "Banana Fish",
    "description": "Deux jeunes hommes dont le lien apporte une lumière au milieu du danger.",
    "rarity": "duo",
    "sort_order": 100065,
    "category": "shojo",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-ash-eiji.webp",
    "role": "protagoniste",
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  },
  {
    "id": "duo-hori-miyamura",
    "name": "Hori & Miyamura",
    "title": "Horimiya · DUO-066",
    "series": "Horimiya",
    "description": "Deux lycéens découvrent leurs véritables personnalités et se rapprochent.",
    "rarity": "duo",
    "sort_order": 100066,
    "category": "shojo",
    "pack_ids": [
      "duo"
    ],
    "image_url": "/duo-hori-miyamura.webp",
    "role": "protagoniste",
    "draw_packs": [
      "duo"
    ],
    "popularity": 0,
    "anilist_id": null,
    "active": true,
    "is_transcendance": false,
    "is_custom_transcendance": false
  }
]
$cards124$::jsonb);

CREATE TEMP TABLE members_new_124 ON COMMIT DROP AS
SELECT * FROM (VALUES
    ('duo-chifuyu-baji', 'tr-chifuyu', 'tr-baji'),
    ('duo-mavis-zeref', 'al-50163', 'al-37720'),
    ('duo-natsu-lucy', 'al-5187', 'al-5186'),
    ('duo-emma-hina', 'c5-emma-tr', 'tr-hinata'),
    ('duo-levi-erwin', 'al-45627', 'al-46496'),
    ('duo-eren-mikasa', 'al-40882', 'al-40881'),
    ('duo-kise-aomine', 'al-21332', 'al-36820'),
    ('duo-kagami-kuroko', 'al-18770', 'al-18769'),
    ('duo-shoya-shoko', 'sv-shouya', 'sv-shouko'),
    ('duo-kirito-asuna', 'sao-kirito', 'sao-asuna'),
    ('duo-marin-gojo', 'mdd-marin', 'mdd-wakana'),
    ('duo-seto-kaiba-yugi', 'al-1378', 'al-1375'),
    ('duo-edward-alphonse', 'fmab-edward', 'fmab-alphonse'),
    ('duo-riko-reg', 'mia-riko', 'mia-reg'),
    ('duo-momo-okarun', 'ddd-momo', 'ddd-okarun'),
    ('duo-seth-hameline', 'rad-seth', 'rad-hameline'),
    ('duo-haruka-makoto', 'al-83023', 'al-83027'),
    ('duo-guts-griffith', 'al-422', 'al-424'),
    ('duo-mitsuri-obanai', 'ds-mitsuri', 'ds-obanai'),
    ('duo-tanjiro-giyu', 'trans-ds-tanjiro', 'ds-giyu'),
    ('duo-zenitsu-nezuko', 'trans-ds-zenitsu', 'trans-ds-nezuko'),
    ('duo-ash-eiji', 'bf-ash', 'bf-eiji'),
    ('duo-hori-miyamura', 'hr-hori', 'hr-miyamura')
) AS v(duo_id, first_id, second_id);

CREATE TEMP TABLE expected_124 ON COMMIT DROP AS
SELECT * FROM (VALUES
    ('duo-chifuyu-baji', 6470, 1618, false),
    ('duo-mavis-zeref', 8800, 2200, false),
    ('duo-natsu-lucy', 12665, 3166, false),
    ('duo-emma-hina', 5785, 1446, false),
    ('duo-levi-erwin', 15865, 3966, false),
    ('duo-eren-mikasa', 24000, 6000, false),
    ('duo-kise-aomine', 15630, 3908, false),
    ('duo-kagami-kuroko', 14320, 3580, false),
    ('duo-shoya-shoko', 18145, 4536, false),
    ('duo-kirito-asuna', 19570, 4893, false),
    ('duo-zero-two-hiro', 20000, 5000, true),
    ('duo-marin-gojo', 14855, 3714, false),
    ('duo-seto-kaiba-yugi', 10130, 2533, false),
    ('duo-edward-alphonse', 17715, 4429, false),
    ('duo-riko-reg', 10715, 2679, false),
    ('duo-momo-okarun', 10215, 2554, false),
    ('duo-joel-ellie', 22000, 5500, true),
    ('duo-leon-ada', 20000, 5000, true),
    ('duo-roxas-axel', 18000, 4500, true),
    ('duo-seth-hameline', 14000, 3500, false),
    ('duo-haruka-makoto', 12010, 3003, false),
    ('duo-sora-riku', 22000, 5500, true),
    ('duo-guts-griffith', 15195, 3799, false),
    ('duo-mitsuri-obanai', 22000, 5500, false),
    ('duo-tanjiro-giyu', 24000, 6000, false),
    ('duo-zenitsu-nezuko', 23285, 5821, false),
    ('duo-ash-eiji', 17570, 4393, false),
    ('duo-hori-miyamura', 9930, 2483, false)
) AS v(card_id, reference_price, floor_price, manual);

-- Etat initial : avant OU apres la publication Wakfu/Arcane.
-- La migration doit rester atomique, y compris le changement de garde 121.
DO $check124$
DECLARE
    n bigint;
    published bigint;
    old_def text;
    new_def text;
    missing text;
BEGIN
    SELECT count(*) INTO n FROM cards_snapshot_124;
    SELECT count(*) INTO published FROM public.cards WHERE id IN ('wakfu-yugo', 'wakfu-tristepin', 'wakfu-nox', 'wakfu-qilby', 'wakfu-adamai', 'wakfu-amalia', 'wakfu-evangelyne', 'wakfu-ruel', 'al-318488', 'arcane-vi', 'al-200025', 'al-200022', 'arcane-silco', 'arcane-sevika', 'arcane-viktor', 'arcane-jayce', 'arcane-vander', 'arcane-isha', 'arcane-mel', 'arcane-heimerdinger');
    IF NOT ((n = 6824 AND published = 0) OR (n = 6844 AND published = 20)) THEN
        RAISE EXCEPTION 'Etat initial inattendu : % cartes, % Wakfu/Arcane', n, published;
    END IF;
    IF (SELECT count(*) FROM public.cards WHERE rarity = 'duo') <> 38
       OR (SELECT count(*) FROM public.cards WHERE rarity = 'duo' AND active) <> 38
       OR (SELECT count(*) FROM duo_snapshot_124) <> 38
       OR (SELECT count(*) FROM cards_new_124) <> 28
       OR (SELECT count(*) FROM members_new_124) <> 23
       OR (SELECT count(*) FROM expected_124) <> 28
       OR (SELECT count(*) FROM expected_124 WHERE manual) <> 5 THEN
        RAISE EXCEPTION 'Totaux Duo initiaux incorrects';
    END IF;
    IF (SELECT count(*) FROM pg_trigger
        WHERE tgrelid = 'public.cards'::regclass AND tgenabled = 'A'
        AND tgname IN ('protect_catalogue_rows','protect_catalogue_truncate','protect_album_series_047')) <> 3 THEN
        RAISE EXCEPTION 'Protections historiques manquantes';
    END IF;
    IF EXISTS (SELECT 1 FROM cards_new_124 a JOIN public.cards c
        ON c.id = a.id OR c.sort_order = a.sort_order
        OR (c.series = a.series AND lower(c.name) = lower(a.name))) THEN
        RAISE EXCEPTION 'Collision catalogue Duo';
    END IF;
    IF EXISTS (SELECT 1 FROM expected_124 e LEFT JOIN members_new_124 m ON m.duo_id=e.card_id
        LEFT JOIN cards_new_124 c ON c.id=e.card_id WHERE c.id IS NULL OR (m.duo_id IS NULL) IS DISTINCT FROM e.manual) THEN
        RAISE EXCEPTION 'Politique membres/cotes incoherente';
    END IF;
    IF EXISTS (SELECT 1 FROM members_new_124 m JOIN duo_snapshot_124 d ON d.duo_id = m.duo_id) THEN
        RAISE EXCEPTION 'Collision associations Bourse';
    END IF;
    SELECT string_agg(m.duo_id, ', ' ORDER BY m.duo_id) INTO missing
      FROM members_new_124 m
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
           OR position('duo-ho-oh-lugia' IN old_def) = 0
           OR position('duo-cornelia-lucario' IN old_def) = 0
           OR length(old_def)-length(replace(old_def, 'IF (SELECT count(*) FROM public.cards) <> 6824', ''))
               <> length('IF (SELECT count(*) FROM public.cards) <> 6824')
           OR length(old_def)-length(replace(old_def, 'IF (SELECT count(*) FROM public.cards) <> 6844', ''))
               <> length('IF (SELECT count(*) FROM public.cards) <> 6844') THEN
            RAISE EXCEPTION 'Fonction 121 differente de la version attendue';
        END IF;
        new_def := replace(old_def,
            'IF (SELECT count(*) FROM public.cards) <> 6824',
            $guard124$IF (SELECT count(*) FROM public.cards) <> 6852
       OR (SELECT count(*) FROM public.cards WHERE id IN ('duo-chifuyu-baji', 'duo-mavis-zeref', 'duo-natsu-lucy', 'duo-emma-hina', 'duo-levi-erwin', 'duo-eren-mikasa', 'duo-kise-aomine', 'duo-kagami-kuroko', 'duo-shoya-shoko', 'duo-kirito-asuna', 'duo-zero-two-hiro', 'duo-marin-gojo', 'duo-seto-kaiba-yugi', 'duo-edward-alphonse', 'duo-riko-reg', 'duo-momo-okarun', 'duo-joel-ellie', 'duo-leon-ada', 'duo-roxas-axel', 'duo-seth-hameline', 'duo-haruka-makoto', 'duo-sora-riku', 'duo-guts-griffith', 'duo-mitsuri-obanai', 'duo-tanjiro-giyu', 'duo-zenitsu-nezuko', 'duo-ash-eiji', 'duo-hori-miyamura') AND active AND rarity = 'duo') <> 28$guard124$);
        new_def := replace(new_def, 'IF (SELECT count(*) FROM public.cards) <> 6844',
            'IF (SELECT count(*) FROM public.cards) <> 6872');
        new_def := replace(new_def, 'OK - 6824 cartes historiques intactes', 'OK - 6852 cartes historiques intactes');
        new_def := replace(new_def, 'OK - Catalogue de 6844 cartes', 'OK - Catalogue de 6872 cartes');
        EXECUTE new_def;
        RAISE NOTICE 'OK - Publication 121 conservee : memes 20 cartes, meme heure, garde adaptee aux 28 Duo';
    ELSE
        IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'zenkai-wakfu-arcane-121' AND active) THEN
            RAISE EXCEPTION 'Wakfu/Arcane publies mais tache encore active';
        END IF;
        RAISE NOTICE 'OK - Publication 121 deja effectuee, aucune modification de sa fonction';
    END IF;
END;
$check124$;

INSERT INTO public.cards (
    id, anilist_id, name, title, rarity, description, sort_order,
    category, series, role, pack_ids, draw_packs, image_url,
    popularity, active, is_transcendance, is_custom_transcendance
)
SELECT id, anilist_id, name, title, rarity, description, sort_order,
    category, series, role, pack_ids, draw_packs, image_url,
    popularity, active, is_transcendance, is_custom_transcendance
FROM cards_new_124;

INSERT INTO zenkai_private.market_duo_members (duo_id, first_id, second_id)
SELECT duo_id, first_id, second_id FROM members_new_124;

-- Etend exclusivement la liste de secours 122 aux trois nouvelles Duo Demon Slayer.
-- Prix manuels uniquement dans la branche Duo de la vue. Aucun changement de formule generale.
DO $duo_policy124$
DECLARE
    old_def text;
    new_def text;
    anchor constant text := $anchor$'duo-aurore-tiplouf'$anchor$;
    expanded constant text := $expand$'duo-mitsuri-obanai'::text, 'duo-tanjiro-giyu'::text, 'duo-zenitsu-nezuko'::text, 'duo-aurore-tiplouf'$expand$;
    pattern constant text := $regex$zenkai_private\.market_premium_price\('duo'::text,\s*(?:s\.)?duo_score\)$regex$;
    expression text;
    cases text;
BEGIN
    SELECT pg_get_viewdef('zenkai_private.market_reference_candidates'::regclass, true) INTO old_def;
    IF old_def IS NULL OR length(old_def)-length(replace(old_def, anchor, '')) <> length(anchor)
       OR position('duo-zacian-zamazenta' IN old_def) = 0
       OR position('duo-mitsuri-obanai' IN old_def) <> 0
       OR (SELECT count(*) FROM regexp_matches(old_def, pattern, 'g')) <> 1 THEN
        RAISE EXCEPTION 'Vue Bourse differente de la version attendue';
    END IF;
    expression := substring(old_def FROM pattern);
    SELECT string_agg(format('WHEN %L THEN %s', card_id, reference_price), ' ' ORDER BY card_id)
        INTO cases FROM expected_124 WHERE manual;
    IF cases IS NULL OR expression IS NULL THEN RAISE EXCEPTION 'Regles Duo invalides'; END IF;
    new_def := replace(old_def, anchor, expanded);
    new_def := replace(new_def, expression, 'CASE s.id ' || cases || ' ELSE ' || expression || ' END');
    EXECUTE 'CREATE OR REPLACE VIEW zenkai_private.market_reference_candidates AS ' || new_def;
END;
$duo_policy124$;

-- Prix calcules par la vue corrigee et la formule premium officielle.
CREATE TEMP TABLE candidates_124 ON COMMIT DROP AS
SELECT v.* FROM zenkai_private.market_reference_candidates v
JOIN cards_new_124 n ON n.id = v.card_id
WHERE v.form = 'base' AND v.rarity = 'duo';
DO $scores124$
DECLARE missing text;
BEGIN
    SELECT string_agg(n.id, ', ' ORDER BY n.id) INTO missing
    FROM cards_new_124 n LEFT JOIN candidates_124 c ON c.card_id = n.id
    WHERE c.card_id IS NULL OR c.reference_price IS NULL OR c.reference_price <= 0;
    IF missing IS NOT NULL THEN
        RAISE EXCEPTION 'Cote officielle indisponible : %', missing;
    END IF;
    IF (SELECT count(*) FROM candidates_124) <> 28 OR EXISTS (
        SELECT 1 FROM expected_124 e LEFT JOIN candidates_124 c ON c.card_id=e.card_id
        WHERE c.card_id IS NULL OR c.reference_price IS DISTINCT FROM e.reference_price
           OR round(c.reference_price::numeric / 4)::integer IS DISTINCT FROM e.floor_price
    ) THEN
        RAISE EXCEPTION 'Nombre de cotes incorrect';
    END IF;
END;
$scores124$;

-- Meme formule de plancher que market_sync_references, limitee aux 28 Duo.
INSERT INTO public.market_card_references (card_id, form, name, rarity, reference_price, floor_price)
SELECT card_id, form, name, rarity, reference_price,
    greatest(1, round(reference_price::numeric / 4)::integer)
FROM candidates_124;

-- Initialisation des nouvelles cotes seulement, sans rafraichissement global.
INSERT INTO public.market_card_prices
(card_id, form, current_price, previous_price, unique_owners, circulating_copies)
SELECT card_id, form, reference_price, reference_price, 0, 0
FROM candidates_124;

DO $verify124$
BEGIN
    IF EXISTS (SELECT 1 FROM cards_snapshot_124 s LEFT JOIN public.cards c ON c.id=s.id
        WHERE c.id IS NULL OR to_jsonb(c) IS DISTINCT FROM s.original) THEN
        RAISE EXCEPTION 'Carte historique modifiee';
    END IF;
    IF EXISTS (SELECT * FROM duo_snapshot_124 EXCEPT SELECT * FROM zenkai_private.market_duo_members) THEN
        RAISE EXCEPTION 'Association historique modifiee';
    END IF;
    IF EXISTS (
        SELECT card_id, form, original FROM duo_candidates_snapshot_124
        EXCEPT
        SELECT v.card_id, v.form, to_jsonb(v)
        FROM zenkai_private.market_reference_candidates v
        JOIN duo_snapshot_124 d ON d.duo_id = v.card_id
    ) OR EXISTS (
        SELECT v.card_id, v.form, to_jsonb(v)
        FROM zenkai_private.market_reference_candidates v
        JOIN duo_snapshot_124 d ON d.duo_id = v.card_id
        EXCEPT
        SELECT card_id, form, original FROM duo_candidates_snapshot_124
    ) THEN
        RAISE EXCEPTION 'Calcul historique Duo modifie';
    END IF;
    IF EXISTS (SELECT 1 FROM refs_snapshot_124 s LEFT JOIN public.market_card_references r USING(card_id,form)
        WHERE r.card_id IS NULL OR to_jsonb(r) IS DISTINCT FROM s.original)
       OR EXISTS (SELECT 1 FROM prices_snapshot_124 s LEFT JOIN public.market_card_prices p USING(card_id,form)
        WHERE p.card_id IS NULL OR to_jsonb(p) IS DISTINCT FROM s.original) THEN
        RAISE EXCEPTION 'Cote historique modifiee';
    END IF;
    IF (SELECT count(*) FROM public.cards) <> (SELECT count(*) + 28 FROM cards_snapshot_124)
       OR (SELECT count(*) FROM public.cards WHERE rarity = 'duo' AND active) <> 66
       OR (SELECT count(*) FROM zenkai_private.market_duo_members) <> 61
       OR (SELECT count(*) FROM public.market_card_references) <> (SELECT count(*) + 28 FROM refs_snapshot_124)
       OR (SELECT count(*) FROM public.market_card_prices) <> (SELECT count(*) + 28 FROM prices_snapshot_124) THEN
        RAISE EXCEPTION 'Totaux finaux incorrects';
    END IF;
    IF EXISTS (SELECT 1 FROM cards_new_124 n LEFT JOIN public.cards c ON c.id = n.id
        WHERE c.id IS NULL OR ROW(c.name,c.title,c.description,c.series,c.rarity,c.sort_order,c.category,
            c.role,c.pack_ids,c.draw_packs,c.image_url,c.popularity,c.anilist_id,c.active,c.is_transcendance,c.is_custom_transcendance)
        IS DISTINCT FROM ROW(n.name,n.title,n.description,n.series,n.rarity,n.sort_order,n.category,
            n.role,n.pack_ids,n.draw_packs,n.image_url,n.popularity,n.anilist_id,n.active,n.is_transcendance,n.is_custom_transcendance)) THEN
        RAISE EXCEPTION 'Nouvelle carte incorrecte';
    END IF;
    IF EXISTS (SELECT 1 FROM members_new_124 n LEFT JOIN zenkai_private.market_duo_members d USING(duo_id)
        WHERE d.duo_id IS NULL OR ROW(d.first_id,d.second_id) IS DISTINCT FROM ROW(n.first_id,n.second_id)) THEN
        RAISE EXCEPTION 'Nouvelle association incorrecte';
    END IF;
    IF EXISTS (SELECT 1 FROM cards_new_124 n CROSS JOIN unnest(ARRAY['shonen','seinen','shojo','sport','protagoniste','antagoniste','zenkai','duo']) AS p(pack)
        WHERE coalesce(n.id = ANY(zenkai_private.pack_candidates(p.pack,'duo',ARRAY[]::text[])),false)
          IS DISTINCT FROM (p.pack = 'duo')) THEN
        RAISE EXCEPTION 'Eligibilite tirage Duo incorrecte';
    END IF;
    IF EXISTS (SELECT 1 FROM candidates_124 c LEFT JOIN public.market_card_references r USING(card_id,form)
        LEFT JOIN public.market_card_prices p USING(card_id,form)
        WHERE r.card_id IS NULL OR p.card_id IS NULL
          OR r.reference_price IS DISTINCT FROM c.reference_price
          OR r.floor_price IS DISTINCT FROM greatest(1,round(c.reference_price::numeric / 4)::integer)
          OR p.current_price IS DISTINCT FROM c.reference_price
          OR p.previous_price IS DISTINCT FROM c.reference_price
          OR p.unique_owners <> 0 OR p.circulating_copies <> 0) THEN
        RAISE EXCEPTION 'Nouvelle cote incorrecte';
    END IF;
    IF EXISTS (SELECT 1 FROM expected_124 e JOIN zenkai_private.market_duo_members d ON d.duo_id=e.card_id WHERE e.manual) THEN
        RAISE EXCEPTION 'Association artificielle interdite';
    END IF;
    RAISE NOTICE 'OK - 28 nouvelles Duo, 66 Duo actives, 61 associations, aucune carte ni cote historique modifiee';
    RAISE NOTICE 'OK - 224 controles eligibilite (28 Duo x 8 packs)';
END;
$verify124$;

SELECT c.id,c.name,c.title,c.draw_packs,m.first_id,m.second_id,r.reference_price,r.floor_price,p.current_price,
    (SELECT count(*) FROM public.cards) AS total_cartes_apres_duo,
    (SELECT count(*) FROM public.cards WHERE rarity = 'duo' AND active) AS total_duo_actives
FROM cards_new_124 n JOIN public.cards c ON c.id = n.id
LEFT JOIN zenkai_private.market_duo_members m ON m.duo_id = c.id
JOIN public.market_card_references r ON r.card_id = c.id AND r.form = 'base'
JOIN public.market_card_prices p ON p.card_id = c.id AND p.form = 'base'
ORDER BY c.sort_order;

COMMIT;
