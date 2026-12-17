import { DUO_CARDS } from "./duo-cards";
import { describe, expect, it } from "vitest";
import { inPack, isTranscendanceCatalogCard } from "./cards";
import { CUSTOM_TRANSCENDANCE_CARDS, customTranscendanceAsCard, customTranscendanceInPack } from "./transcendance-cards";

describe("dedicated Transcendance catalogue", () => {
  it("contains the configured Transcendance cards with their pack assignments", () => {
    expect(CUSTOM_TRANSCENDANCE_CARDS).toEqual([
      {
        id: "goku-ui-transcendance",
        name: "Goku Ultra Instinct",
        anime: "Dragon Ball Super",
        image_url: "/goku%20ui.png",
        pack_ids: ["shonen"],
        rarity: "Transcendance",
        series_number: "ZEN-001-TR",
      },
      {
        id: "goku-black-rose-transcendance",
        name: "Goku Black Rosé",
        anime: "Dragon Ball Super",
        image_url: "/blackj%20goku%20rose.jpg",
        pack_ids: ["antagoniste", "shonen"],
        rarity: "Transcendance",
        series_number: "ZEN-002-TR",
      },
      {
        id: "naruto-baryon-transcendance",
        name: "Naruto Mode Baryon",
        anime: "Naruto Shippuden",
        image_url: "/naruto%20bayron.jpg",
        pack_ids: ["shonen", "protagoniste"],
        rarity: "Transcendance",
        series_number: "ZEN-003-TR",
      },
      {
        id: "borushiki-transcendance",
        name: "Borushiki",
        anime: "Boruto",
        image_url: "/borushiki.jpg",
        pack_ids: ["shonen", "protagoniste"],
        rarity: "Transcendance",
        series_number: "ZEN-004-TR",
      },
      {
        id: "ichigo-bankai-transcendance",
        name: "Ichigo Kurosaki (Bankai)",
        anime: "Bleach",
        image_url: "/ichigo%20bankai.webp",
        pack_ids: ["shonen", "protagoniste"],
        rarity: "Transcendance",
        series_number: "ZEN-005-TR",
      },
      {
        id: "sukuna-fuga-transcendance",
        name: "Ryomen Sukuna (Fuga)",
        anime: "Jujutsu Kaisen",
        image_url: "/sukuna-fuga-hd.webp",
        pack_ids: ["antagoniste", "shonen"],
        rarity: "Transcendance",
        series_number: "ZEN-006-TR",
      },
      {
        id: "luffy-gear-5-transcendance",
        name: "Monkey D. Luffy (Gear 5)",
        anime: "One Piece",
        image_url: "/luffy%20gear%205.jpg",
        pack_ids: ["shonen", "protagoniste"],
        rarity: "Transcendance",
        series_number: "ZEN-007-TR",
      },
      {
        id: "trans-gon",
        name: "Gon Freecss · Serment Absolu",
        anime: "Hunter x Hunter",
        title: "Hunter x Hunter · Sacrifice Ultime",
        description: "Tout le potentiel d'une vie libéré en un seul instant d'ombre et de lumière.",
        popularity: 99500,
        image_url: "/gon%20adulte.webp",
        pack_ids: ["shonen", "protagoniste"],
        rarity: "Transcendance",
        series_number: "ZEN-008-TR",
      },
      {
        id: "trans-deku",
        name: "Izuku Midoriya · Vigilante",
        anime: "My Hero Academia",
        title: "My Hero Academia · Héros Solitaire",
        description: "Portant seul le poids du One For All dans l'ombre, déterminé à protéger tout le monde.",
        popularity: 99400,
        image_url: "/deku%20vigilante.jpg",
        pack_ids: ["shonen", "protagoniste"],
        rarity: "Transcendance",
        series_number: "ZEN-009-TR",
      },
      {
        id: "trans-bakugo",
        name: "Katsuki Bakugo · Dynamight",
        anime: "My Hero Academia",
        title: "My Hero Academia · Explosion Ultime",
        description: "La fureur explosive d'un génie du combat prêt à tout surpasser pour la victoire.",
        popularity: 99350,
        image_url: "/katchan.jpg",
        image_position: "center",
        image_scale: 0.92,
        pack_ids: ["shonen", "protagoniste"],
        rarity: "Transcendance",
        series_number: "ZEN-010-TR",
      },
      {
        id: "trans-shigaraki",
        name: "Shigaraki Transcendant",
        anime: "My Hero Academia",
        title: "My Hero Academia · Héritier de la Destruction",
        description: "Animé par la désintégration, Shigaraki menace de réduire le monde des héros en cendres.",
        image_url: "/shigaraki.jpg",
        image_position: "center",
        image_scale: 0.92,
        pack_ids: ["shonen", "antagoniste"],
        rarity: "Transcendance",
        series_number: "ZEN-011-TR",
      },
      {
  id: "trans-meliodas",
  name: "Meliodas • Mode Assaut",
  anime: "Seven Deadly Sins",
  title: "Seven Deadly Sins • Roi des Démons",
  description: "Libérant toute la noirceur de son pouvoir originel, le Capitaine des Seven Deadly Sins retrouve sa puissance terrifiante de chef des Dix Commandements.",
  image_url: "/meliodas%20demon.jpg",
  image_position: "center",
  image_scale: 0.95,
  pack_ids: ["shonen", "protagoniste"],
  popularity: 99300,
  rarity: "Transcendance",
  series_number: "ZEN-012-TR",
},
      {
        id: "gojo-satoru-TR",
        name: "Satoru Gojo · Sixième Œil",
        anime: "Jujutsu Kaisen",
        image_url: "/gojo%20satoru.webp",
        pack_ids: ["shonen", "protagoniste", "zenkai"],
        rarity: "Transcendance",
        series_number: "ZEN-013-TR",
      },
      {
        id: "escanor-TR",
        name: "Escanor · The One",
        anime: "Seven Deadly Sins",
        image_url: "/escanor.webp",
        pack_ids: ["shonen", "protagoniste", "zenkai"],
        rarity: "Transcendance",
        series_number: "ZEN-014-TR",
      },
      {
        id: "kirua-TR",
        name: "Kirua Zoldik · Godspeed",
        anime: "Hunter x Hunter",
        image_url: "/kirua.jpg",
        pack_ids: ["shonen", "protagoniste", "zenkai"],
        rarity: "Transcendance",
        series_number: "ZEN-015-TR",
      },
      {
        id: "sanji-ifrit-TR",
        name: "Sanji · Ifrit Jambe",
        anime: "One Piece",
        image_url: "/sanjiifrit.jpg",
        pack_ids: ["shonen", "protagoniste", "zenkai"],
        rarity: "Transcendance",
        series_number: "ZEN-016-TR",
      },
      {
        id: "eren-originel-TR",
        name: "Eren Jäger · Titan Originel",
        anime: "L'Attaque des Titans",
        image_url: "/eren.jpg",
        pack_ids: ["shonen", "protagoniste", "zenkai"],
        rarity: "Transcendance",
        series_number: "ZEN-017-TR",
      },
      {
        id: "all-for-one-TR",
        name: "All For One · Puissance Absolue",
        anime: "My Hero Academia",
        image_url: "/afo.jpg",
        pack_ids: ["shonen", "antagoniste", "zenkai"],
        rarity: "Transcendance",
        series_number: "ZEN-018-TR",
      },
      {
        id: "sasuke-TR",
        name: "Sasuke Uchiha · Susanoo Parfait",
        anime: "Naruto Shippuden",
        image_url: "/sasuke.jpg",
        pack_ids: ["shonen", "protagoniste", "zenkai"],
        rarity: "Transcendance",
        series_number: "ZEN-019-TR",
      },
      {
        id: "shinra-TR",
        name: "Shinra Kusakabe · Shinrabanshōman",
        anime: "Fire Force",
        image_url: "/shinra.jpg",
        pack_ids: ["shonen", "protagoniste", "zenkai"],
        rarity: "Transcendance",
        series_number: "ZEN-020-TR",
      },
      {
        id: "vegeta-ultra-ego-TR",
        name: "Vegeta · Ultra Ego",
        anime: "Dragon Ball Super",
        image_url: "/vegeta.jpg",
        pack_ids: ["shonen", "protagoniste", "zenkai"],
        rarity: "Transcendance",
        series_number: "ZEN-021-TR",
      },
      {
        id: "all-might-armored-TR",
        name: "All Might · Armored Hero",
        anime: "My Hero Academia",
        image_url: "/all%20might.jpg",
        pack_ids: ["shonen", "protagoniste", "zenkai"],
        rarity: "Transcendance",
        series_number: "ZEN-022-TR",
      },
      {
        id: "zoro-TR",
        name: "Roronoa Zoro · Roi des Enfers",
        anime: "One Piece",
        image_url: "/zoro.webp",
        pack_ids: ["shonen", "protagoniste", "zenkai"],
        rarity: "Transcendance",
        series_number: "ZEN-023-TR",
      },
      {
        id: "kawaki-TR",
        name: "Kawaki · Kāma d'Isshiki",
        anime: "Boruto: Two Blue Vortex",
        image_url: "/kawaki.jpg",
        pack_ids: ["shonen", "antagoniste", "zenkai"],
        rarity: "Transcendance",
        series_number: "ZEN-024-TR",
      },
      {
        id: "sung-jinwoo-TR",
        name: "Sung Jinwoo · Monarque des Ombres",
        anime: "Solo Leveling",
        image_url: "/sung%20jin%20woo.jpg",
        pack_ids: ["shonen", "protagoniste", "zenkai"],
        rarity: "Transcendance",
        series_number: "ZEN-025-TR",
      },
  {
    id: "okarun-turbo-granny-transcendance",
    name: "Okarun (Turbo Granny)",
    anime: "Dandadan",
    title: "Dandadan · Le Démon de la Vitesse",
    description: "Investi des pouvoirs de Mémé-Turbo, Okarun déploie une vitesse surnaturelle et une puissance spirituelle redoutable.",
    image_url: "/okarun-turbo-granny.webp",
    pack_ids: ["shonen", "protagoniste", "zenkai"],
    rarity: "Transcendance",
    series_number: "ZEN-026-TR",
  },
  {
    id: "kaneki-kakuja-transcendance",
    name: "Ken Kaneki · Kakuja",
    anime: "Tokyo Ghoul",
    title: "Tokyo Ghoul · Le Centipède Écarlate",
    description: "Dévoré par ses instincts de goule, Kaneki libère son Kakuja, une manifestation terrifiante de sa puissance et de sa folie.",
    image_url: "/kaneki-kakuja.webp",
    pack_ids: ["seinen", "protagoniste", "zenkai"],
    rarity: "Transcendance",
    series_number: "ZEN-027-TR",
  },
  {
    id: "asta-black-asta-transcendance",
    name: "Asta · Black Asta",
    anime: "Black Clover",
    title: "Black Clover · Le Démon de l'Anti-Magie",
    description: "Libérant la puissance démoniaque de son anti-magie, Asta transcende ses limites et anéantit la magie de ses adversaires.",
    image_url: "/asta-black-asta.webp",
    pack_ids: ["shonen", "protagoniste", "zenkai"],
    rarity: "Transcendance",
    series_number: "ZEN-028-TR",
  },
  {
    id: "guts-berserker-transcendance",
    name: "Guts · Berserker",
    anime: "Berserk",
    title: "Berserk · Le Guerrier des Ténèbres",
    description: "Revêtu de l'Armure du Berserker et armé de sa Dragonslayer, Guts dépasse ses limites humaines au prix de sa propre humanité.",
    image_url: "/guts-berserker.webp",
    pack_ids: ["seinen", "protagoniste", "zenkai"],
    rarity: "Transcendance",
    series_number: "ZEN-029-TR",
  },
  {
    id: "rimuru-roi-demon-transcendance",
    name: "Rimuru Tempest · Roi-Démon",
    anime: "Tensei Shitara Slime Datta Ken",
    title: "Tensei Shitara Slime Datta Ken · Le Souverain des Démons",
    description: "Ayant atteint le rang de Véritable Roi-Démon, Rimuru Tempest maîtrise des pouvoirs dépassant l'entendement et protège son royaume de Tempest.",
    image_url: "/rimuru-roi-demon.webp",
    pack_ids: ["shonen", "protagoniste", "zenkai"],
    rarity: "Transcendance",
    series_number: "ZEN-030-TR",
  },
  {
    id: "hitsugaya-bankai-mature-transcendance",
    name: "Toushirou Hitsugaya · Bankai mature",
    anime: "Bleach",
    image_url: "/hitsugaya-bankai-mature-corrige.webp",
    pack_ids: ["shonen", "protagoniste", "zenkai"],
    rarity: "Transcendance",
    series_number: "ZEN-1091-TR",
  },
  {
    id: "bardock-super-saiyan-transcendance",
    name: "Bardock · Super Saiyan",
    anime: "Dragon Ball",
    image_url: "/bardock-super-saiyan.webp",
    pack_ids: ["shonen", "protagoniste", "zenkai"],
    rarity: "Transcendance",
    series_number: "ZEN-1088-TR",
  },
  {
    id: "yamato-forme-hybride-transcendance",
    name: "Yamato · Forme hybride",
    anime: "One Piece",
    image_url: "/yamato-forme-hybride-corrigee.webp",
    pack_ids: ["shonen", "protagoniste", "zenkai"],
    rarity: "Transcendance",
    series_number: "ZEN-1083-TR",
  },
  {
    id: "shoto-phosphore-transcendance",
    name: "Shoto Todoroki · Phosphore",
    anime: "My Hero Academia",
    image_url: "/shoto-phosphore.webp",
    pack_ids: ["shonen", "protagoniste", "zenkai"],
    rarity: "Transcendance",
    series_number: "ZEN-1080-TR",
  },
  {
    id: "nezuko-forme-demoniaque-transcendance",
    name: "Nezuko Kamado · Forme démoniaque",
    anime: "Demon Slayer",
    image_url: "/nezuko-transcendance-corrigee.webp",
    pack_ids: ["shonen", "protagoniste", "zenkai"],
    rarity: "Transcendance",
    series_number: "ZEN-1082-TR",
  },
  {
    id: "elizabeth-transcendance",
    name: "Elizabeth",
    anime: "Seven Deadly Sins",
    image_url: "/elizabeth-illustration.webp",
    pack_ids: ["shonen", "protagoniste", "zenkai"],
    rarity: "Transcendance",
    series_number: "ZEN-1087-TR",
  },
  {
    id: "gai-huit-portes-transcendance",
    name: "Gai · Huit Portes",
    anime: "Naruto Shippuden",
    image_url: "/gai-huit-portes-illustration.webp",
    pack_ids: ["shonen", "protagoniste", "zenkai"],
    rarity: "Transcendance",
    series_number: "ZEN-1081-TR",
  },
  {
    id: "gohan-beast-transcendance",
    name: "Gohan Beast",
    anime: "Dragon Ball Super",
    image_url: "/gohan-beast-illustration.webp",
    pack_ids: ["shonen", "protagoniste", "zenkai"],
    rarity: "Transcendance",
    series_number: "ZEN-032-TR",
  },
  {
    id: "aizen-hogyoku-transcendance",
    name: "Aizen · Fusion Hōgyoku",
    anime: "Bleach",
    image_url: "/aizen-hogyoku-illustration.webp",
    pack_ids: ["shonen", "antagoniste", "zenkai"],
    rarity: "Transcendance",
    series_number: "ZEN-033-TR",
  },
  {
    id: "kakashi-double-mangekyo-transcendance",
    name: "Kakashi Hatake · Double Mangekyō",
    anime: "Naruto Shippuden",
    image_url: "/kakashi-double-mangekyo-illustration.webp",
    pack_ids: ["shonen", "protagoniste", "zenkai"],
    rarity: "Transcendance",
    series_number: "ZEN-039-TR",
  },
  {
    "id": "obito-jubito-transcendance",
    "name": "Obito Uchiha · Jūbito",
    "anime": "Naruto Shippuden",
    "image_url": "/obito-jubito-illustration.webp",
    "pack_ids": [
      "shonen",
      "antagoniste",
      "zenkai"
    ],
    "rarity": "Transcendance",
    "series_number": "ZEN-038-TR"
  },
  {
    "id": "itachi-susanoo-transcendance",
    "name": "Itachi Uchiha · Susanoo",
    "anime": "Naruto Shippuden",
    "image_url": "/itachi-susanoo-illustration.webp",
    "pack_ids": [
      "shonen",
      "antagoniste",
      "zenkai"
    ],
    "rarity": "Transcendance",
    "series_number": "ZEN-037-TR"
  },
  {
    "id": "madara-jubi-transcendance",
    "name": "Madara · Jinchūriki de Jūbi",
    "anime": "Naruto Shippuden",
    "image_url": "/madara-jubi-illustration.webp",
    "pack_ids": [
      "shonen",
      "antagoniste",
      "zenkai"
    ],
    "rarity": "Transcendance",
    "series_number": "ZEN-036-TR"
  },
  {
    "id": "genos-mode-10-secondes-transcendance",
    "name": "Genos · Mode 10 secondes",
    "anime": "One Punch Man",
    "image_url": "/genos-mode-10-secondes-illustration.webp",
    "pack_ids": [
      "seinen",
      "protagoniste",
      "zenkai"
    ],
    "rarity": "Transcendance",
    "series_number": "ZEN-035-TR"
  },
  {
    "id": "garou-cosmic-fear-transcendance",
    "name": "Garou · Cosmic Fear Mode",
    "anime": "One Punch Man",
    "image_url": "/garou-cosmic-fear-illustration.webp",
    "pack_ids": [
      "seinen",
      "antagoniste",
      "zenkai"
    ],
    "rarity": "Transcendance",
    "series_number": "ZEN-034-TR"
  },
  {
    "id": "broly-full-power-transcendance",
    "name": "Broly · Full Power",
    "anime": "Dragon Ball Super",
    "image_url": "/broly-full-power-illustration.webp",
    "pack_ids": [
      "shonen",
      "antagoniste",
      "zenkai"
    ],
    "rarity": "Transcendance",
    "series_number": "ZEN-031-TR",
    "popularity": 1438
  },
  {
    "id": "kaido-hybride-transcendance",
    "name": "Kaido · Forme hybride",
    "anime": "One Piece",
    "image_url": "/kaido-hybride-illustration.webp",
    "pack_ids": [
      "shonen",
      "antagoniste",
      "zenkai"
    ],
    "rarity": "Transcendance",
    "series_number": "ZEN-1093-TR"
  },
  {
    "id": "rob-lucci-zoan-eveille-transcendance",
    "name": "Rob Lucci · Zoan éveillé",
    "anime": "One Piece",
    "image_url": "/rob-lucci-zoan-eveille-illustration.webp",
    "pack_ids": [
      "shonen",
      "antagoniste",
      "zenkai"
    ],
    "rarity": "Transcendance",
    "series_number": "ZEN-1092-TR"
  },
  {
    "id": "golden-freezer-transcendance",
    "name": "Golden Freezer",
    "anime": "Dragon Ball",
    "image_url": "/golden-freezer-illustration.webp",
    "pack_ids": [
      "shonen",
      "antagoniste",
      "zenkai"
    ],
    "rarity": "Transcendance",
    "series_number": "ZEN-1090-TR"
  },
  {
    "id": "yami-forme-demon-transcendance",
    "name": "Yami · Forme Démon",
    "anime": "Black Clover",
    "image_url": "/yami-forme-demon-illustration.webp",
    "pack_ids": [
      "shonen",
      "protagoniste",
      "zenkai"
    ],
    "rarity": "Transcendance",
    "series_number": "ZEN-1089-TR"
  },
  {
    "id": "zeldris-transcendance",
    "name": "Zeldris · Énergie démoniaque",
    "anime": "Seven Deadly Sins",
    "image_url": "/zeldris-illustration.webp",
    "pack_ids": [
      "shonen",
      "antagoniste",
      "zenkai"
    ],
    "rarity": "Transcendance",
    "series_number": "ZEN-1086-TR"
  },
  {
    "id": "vegetto-blue-transcendance",
    "name": "Vegetto Blue",
    "anime": "Dragon Ball Super",
    "image_url": "/vegetto-blue-illustration.webp",
    "pack_ids": [
      "shonen",
      "protagoniste",
      "zenkai"
    ],
    "rarity": "Transcendance",
    "series_number": "ZEN-1085-TR"
  },
  {
    "id": "gogeta-film-z-transcendance",
    "name": "Gogeta · Film Z",
    "anime": "Dragon Ball Z",
    "image_url": "/gogeta-film-z-illustration.webp",
    "pack_ids": [
      "shonen",
      "protagoniste",
      "zenkai"
    ],
    "rarity": "Transcendance",
    "series_number": "ZEN-1084-TR"
  },
  {
    "id": "dabi-phosphore-transcendance",
    "name": "Dabi · Phosphore",
    "anime": "My Hero Academia",
    "image_url": "/dabi-phosphore-illustration.webp",
    "pack_ids": [
      "shonen",
      "antagoniste",
      "zenkai"
    ],
    "rarity": "Transcendance",
    "series_number": "ZEN-1079-TR"
  },
  {
    "id": "sephiroth-safer-transcendance",
    "name": "Sephiroth · Safer Sephiroth",
    "anime": "Final Fantasy VII",
    "image_url": "/sephiroth-safer-illustration.webp",
    "pack_ids": [
      "shonen",
      "antagoniste",
      "zenkai"
    ],
    "rarity": "Transcendance",
    "series_number": "ZEN-040-TR"
  },
  {
    "id": "maki-zenin-eveillee-transcendance",
    "name": "Maki Zenin · Éveillée",
    "anime": "Jujutsu Kaisen",
    "image_url": "/maki-zenin-eveillee-illustration.webp",
    "pack_ids": [
      "shonen",
      "protagoniste",
      "zenkai"
    ],
    "rarity": "Transcendance",
    "series_number": "ZEN-041-TR"
  },
  {
    "id": "yuta-rika-transcendance",
    "name": "Yuta Okkotsu · Rika",
    "anime": "Jujutsu Kaisen",
    "image_url": "/yuta-rika-illustration.webp",
    "pack_ids": [
      "shonen",
      "protagoniste",
      "zenkai"
    ],
    "rarity": "Transcendance",
    "series_number": "ZEN-042-TR"
  },
  {
    "id": "mereoleona-hellfire-incarnate-transcendance",
    "name": "Mereoleona · Hellfire Incarnate",
    "anime": "Black Clover",
    "image_url": "/mereoleona-hellfire-incarnate-v3-illustration.webp",
    "pack_ids": [
      "shonen",
      "protagoniste",
      "zenkai"
    ],
    "rarity": "Transcendance",
    "series_number": "ZEN-043-TR"
  },
  {
    "id": "derieri-energie-demoniaque-transcendance",
    "name": "Derieri · Énergie démoniaque",
    "anime": "Seven Deadly Sins",
    "image_url": "/derieri-energie-demoniaque-illustration.webp",
    "pack_ids": [
      "shonen",
      "antagoniste",
      "zenkai"
    ],
    "rarity": "Transcendance",
    "series_number": "ZEN-044-TR",
    "popularity": 427
  },
  {
    "id": "yuno-star-magic-transcendance",
    "name": "Yuno Grinberryall · Star Magic",
    "anime": "Black Clover",
    "image_url": "/yuno_star_magic-transcendance.webp",
    "pack_ids": [
      "shonen",
      "protagoniste",
      "zenkai"
    ],
    "rarity": "Transcendance",
    "series_number": "ZEN-045-TR"
  },
    ]);
  });

  it("classifies and routes Gon as a dedicated Transcendance card", () => {
    const gon = CUSTOM_TRANSCENDANCE_CARDS.find((card) => card.id === "trans-gon");
    if (!gon) throw new Error("Gon Transcendance absent.");
    const card = customTranscendanceAsCard(gon);
    expect(card).toMatchObject({
      id: "trans-gon", name: gon.name, title: gon.title, description: gon.description,
      series: "Hunter x Hunter", category: "shonen", role: "protagoniste",
      popularity: 99500, image_url: "/gon%20adulte.webp",
    });
    expect(isTranscendanceCatalogCard(card)).toBe(true);
    for (const pack of ["shonen", "protagoniste", "zenkai"] as const) {
      expect(customTranscendanceInPack(gon, pack)).toBe(true);
      expect(inPack(card, pack)).toBe(true);
    }
    expect(customTranscendanceInPack(gon, "antagoniste")).toBe(false);
    expect(inPack(card, "antagoniste")).toBe(false);
  });

  it("classifies and routes Deku as a dedicated Transcendance card", () => {
    const deku = CUSTOM_TRANSCENDANCE_CARDS.find((card) => card.id === "trans-deku");
    if (!deku) throw new Error("Deku Transcendance absent.");
    const card = customTranscendanceAsCard(deku);
    expect(card).toMatchObject({
      id: "trans-deku", name: deku.name, title: deku.title, description: deku.description,
      series: "My Hero Academia", category: "shonen", role: "protagoniste",
      popularity: 99400, image_url: "/deku%20vigilante.jpg",
    });
    expect(isTranscendanceCatalogCard(card)).toBe(true);
    for (const pack of ["shonen", "protagoniste", "zenkai"] as const) {
      expect(customTranscendanceInPack(deku, pack)).toBe(true);
      expect(inPack(card, pack)).toBe(true);
    }
    expect(customTranscendanceInPack(deku, "antagoniste")).toBe(false);
    expect(inPack(card, "antagoniste")).toBe(false);
  });

  it("classifies and routes Bakugo as a dedicated Transcendance card", () => {
    const bakugo = CUSTOM_TRANSCENDANCE_CARDS.find((card) => card.id === "trans-bakugo");
    if (!bakugo) throw new Error("Bakugo Transcendance absent.");
    const card = customTranscendanceAsCard(bakugo);
    expect(card).toMatchObject({
      id: "trans-bakugo", name: bakugo.name, title: bakugo.title, description: bakugo.description,
      series: "My Hero Academia", category: "shonen", role: "protagoniste",
      popularity: 99350, image_url: "/katchan.jpg", image_position: "center", image_scale: 0.92,
    });
    expect(isTranscendanceCatalogCard(card)).toBe(true);
    for (const pack of ["shonen", "protagoniste", "zenkai"] as const) {
      expect(customTranscendanceInPack(bakugo, pack)).toBe(true);
      expect(inPack(card, pack)).toBe(true);
    }
    expect(customTranscendanceInPack(bakugo, "antagoniste")).toBe(false);
    expect(inPack(card, "antagoniste")).toBe(false);
  });

  it("routes Shigaraki as a My Hero Academia antagonist", () => {
    const shigaraki = CUSTOM_TRANSCENDANCE_CARDS.find((card) => card.id === "trans-shigaraki");
    if (!shigaraki) throw new Error("Shigaraki Transcendance absent.");
    const card = customTranscendanceAsCard(shigaraki);
    expect(card).toMatchObject({
      series: "My Hero Academia", category: "shonen", role: "antagoniste",
      image_url: "/shigaraki.jpg", image_position: "center", image_scale: 0.92,
    });
    expect(isTranscendanceCatalogCard(card)).toBe(true);
    for (const pack of ["shonen", "antagoniste", "zenkai"] as const) {
      expect(customTranscendanceInPack(shigaraki, pack)).toBe(true);
      expect(inPack(card, pack)).toBe(true);
    }
    expect(customTranscendanceInPack(shigaraki, "protagoniste")).toBe(false);
    expect(inPack(card, "protagoniste")).toBe(false);
  });

});


describe("Naruto and Boruto album separation", () => {
  const expected = [["naruto-baryon-transcendance", "Boruto"], ["borushiki-transcendance", "Boruto"], ["kawaki-TR", "Boruto"], ["sasuke-TR", "Naruto"], ["gai-huit-portes-transcendance", "Naruto"], ["kakashi-double-mangekyo-transcendance", "Naruto"], ["obito-jubito-transcendance", "Naruto"], ["itachi-susanoo-transcendance", "Naruto"], ["madara-jubi-transcendance", "Naruto"]] as const;
  it.each(expected)("assigns %s to %s", (id, series) => {
    const source = CUSTOM_TRANSCENDANCE_CARDS.find((card) => card.id === id);
    if (!source) throw new Error(id);
    expect(customTranscendanceAsCard(source)).toMatchObject({
      id, series, name: source.name, title: source.title ?? source.anime,
      image_url: source.image_url, rarity: "mythique",
      transcendance_series_number: source.series_number,
    });
  });
  it("preserves every other anime series", () => {
    for (const source of CUSTOM_TRANSCENDANCE_CARDS) {
      if (expected.some(([id]) => id === source.id)) continue;
      expect(customTranscendanceAsCard(source).series).toBe(source.anime);
    }
  });
  it("preserves Naruto and Sasuke Duo identity", () => {
    expect(DUO_CARDS.find((card) => card.id === "duo-naruto-sasuke")).toMatchObject({
      series: "Naruto", rarity: "duo", sort_order: 100011,
      title: "Naruto Shippuden · DUO-011",
      image_url: "/duo-naruto-sasuke.webp",
    });
  });
});
