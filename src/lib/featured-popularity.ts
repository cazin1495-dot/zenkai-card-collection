import type { Card } from "@/lib/cards";

const TOP_POPULARITY: Record<string, number> = {
  "lelouch lamperouge": 182000, "monkey d. luffy": 150400, "satoru gojo": 149000, "levi": 147400,
  "l lawliet": 132400, "roronoa zoro": 116700, "killua zoldyck": 115000, "eren yeager": 112000,
  "edward elric": 105000, "light yagami": 100000, "son goku": 98000, "naruto uzumaki": 95000,
  "itachi uchiha": 93000, "guts": 91000, "ken kaneki": 89000, "mikasa ackerman": 87000,
  "ichigo kurosaki": 85000, "sasuke uchiha": 83000, "vegeta": 81000, "saitama": 79000,
  "tanjiro kamado": 77000, "denji": 75000, "makima": 74000, "kakashi hatake": 73000,
  "nezuko kamado": 72000, "izuku midoriya": 71000, "katsuki bakugo": 70000, "sanji": 69000,
  "trafalgar law": 68000, "portgas d. ace": 67000, "shanks": 66000, "madara uchiha": 65000,
  "sukuna": 64500, "gon freecss": 64000, "kurapika": 63500, "hisoka morow": 63000,
  "rimuru tempest": 62500, "cid kagenou": 62000, "shouko komi": 61500, "nazuna nanakusa": 61000,
  "rudeus greyrat": 60500, "kamina": 60000, "kusuo saiki": 59500, "shinei nouzen": 59000,
};
export const previewPopularity = (card: Card) => {
  const key = card.name.trim().toLowerCase();
  if (TOP_POPULARITY[key]) return TOP_POPULARITY[key];
  if (card.popularity && card.popularity > 0) return card.popularity;
  return Math.max(1, 50000 - (card.sort_order ?? 99999));
};


export function hasReferencePopularity(card: Card) {
  return Object.prototype.hasOwnProperty.call(
    TOP_POPULARITY, card.name.trim().toLowerCase()
  );
}

const HERO_REFERENCES: Record<string, string[]> = {
  shonen: [
    "Monkey D. Luffy|Luffy|Luffy Monkey D.",
    "Satoru Gojo|Gojo Satoru|Gojo|Satoru Gojou",
    "Roronoa Zoro|Zoro|Zoro Roronoa"
  ],
  zenkai: [
    "Son Goku|Goku",
    "Monkey D. Luffy|Luffy|Luffy Monkey D.",
    "Naruto Uzumaki|Naruto"
  ],
  seinen: [
    "Guts", "Ken Kaneki", "Thorfinn", "Johan Liebert",
    "Musashi Miyamoto", "Griffith", "Saitama", "Makima",
    "Miyamoto Musashi", "Askeladd"
  ],
  shojo: [
    "Nana Osaki", "Tohru Honda", "Sakura Kinomoto",
    "Usagi Tsukino|Sailor Moon", "Kyo Sohma",
    "Yuki Sohma", "Nana Komatsu", "Yona",
    "Hak", "Doremi Harukaze", "Ichigo Momomiya"
  ],
  sport: [
    "Shoyo Hinata|Shouyou Hinata",
    "Tobio Kageyama", "Yoichi Isagi|Youichi Isagi",
    "Meguru Bachira", "Tetsuya Kuroko",
    "Rin Itoshi", "Seishiro Nagi|Seishirou Nagi",
    "Taiga Kagami", "Tooru Oikawa|Toru Oikawa",
    "Ippo Makunouchi", "Mamoru Endou"
  ],
  antagoniste: [
    "Light Yagami", "Madara Uchiha",
    "Sukuna|Ryomen Sukuna", "Sousuke Aizen|Sosuke Aizen",
    "Hisoka Morow|Hisoka", "Griffith",
    "Johan Liebert", "Meruem", "Frieza|Freezer",
    "Dio Brando", "Muzan Kibutsuji"
  ],
  protagoniste: [
    "Monkey D. Luffy|Luffy|Luffy Monkey D.", "Naruto Uzumaki|Naruto",
    "Son Goku|Goku", "Ichigo Kurosaki",
    "Edward Elric", "Eren Yeager", "Guts",
    "Gon Freecss", "Izuku Midoriya", "Saitama"
  ],
  duo: [
    "Goku Vegeta|Son Goku Vegeta",
    "Luffy Zoro|Monkey D Luffy Roronoa Zoro",
    "Naruto Sasuke|Naruto Uzumaki Sasuke Uchiha",
    "Gojo Sukuna|Satoru Gojo Ryomen Sukuna",
    "Gon Kirua|Gon Killua|Gon Freecss Killua Zoldyck",
    "Deku Katsuki|Izuku Midoriya Katsuki Bakugo"
  ]
};

const heroNameKey = (name: string) =>
  name.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export function heroCategoryRank(card: Card, pack: string) {
  if (pack === "shonen") {
    const ids = ["al-40", "al-127691", "al-62"];
    const priority = ids.indexOf(card.id);
    if (priority !== -1) return priority;
  }

  const names = HERO_REFERENCES[pack] ?? [];
  const key = heroNameKey(card.name);
  const rank = names.findIndex(group =>
    group.split("|").some(name => heroNameKey(name) === key)
  );
  return rank === -1 ? 9999 : rank;
}
