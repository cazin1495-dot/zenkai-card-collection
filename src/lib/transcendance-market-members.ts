import type { Card } from "./cards";

/** Personnage d'origine de chaque Transcendance. */
export const TRANSCENDANCE_MARKET_MEMBERS: Readonly<
  Record<string, string | undefined>
> = {
  "goku-ui-transcendance": "al-246",
  "goku-black-rose-transcendance": "al-126199",
  "naruto-baryon-transcendance": "al-17",
  "borushiki-transcendance": "al-121439",
  "ichigo-bankai-transcendance": "al-5",
  "sukuna-fuga-transcendance": "al-133701",
  "luffy-gear-5-transcendance": "al-40",
  "trans-gon": "al-30",
  "trans-deku": "al-89028",
  "trans-bakugo": "al-88892",
  "trans-shigaraki": "al-89226",
  "trans-meliodas": "sds-meliodas",
  "gojo-satoru-TR": "al-127691",
  "escanor-TR": "sds-escanor",
  "kirua-TR": "al-27",
  "sanji-ifrit-TR": "al-305",
  "eren-originel-TR": "al-40882",
  "all-for-one-TR": "al-125956",
  "sasuke-TR": "al-13",
  "shinra-TR": "ff-shinra",
  "vegeta-ultra-ego-TR": "al-913",
  "all-might-armored-TR": "al-89224",
  "zoro-TR": "al-62",
  "kawaki-TR": "al-130426",
  "sung-jinwoo-TR": "sl-jinwoo",
  "okarun-turbo-granny-transcendance": "ddd-okarun",
  "asta-black-asta-transcendance": "bc-asta",
  "rimuru-roi-demon-transcendance": "slime-rimuru-tempest",
  "hitsugaya-bankai-mature-transcendance": "al-245",
  "bardock-super-saiyan-transcendance": "al-6122",
  "yamato-forme-hybride-transcendance": "al-176840",
  "shoto-phosphore-transcendance": "al-89220",
  "nezuko-forme-demoniaque-transcendance": "trans-ds-nezuko",
  "elizabeth-transcendance": "sds-elizabeth",
  "gai-huit-portes-transcendance": "al-307",
  "gohan-beast-transcendance": "al-2093",
  "aizen-hogyoku-transcendance": "al-1086",
  "kakashi-double-mangekyo-transcendance": "al-85",
  "guts-berserker-transcendance": "al-422",
  "kaneki-kakuja-transcendance": "al-87275",
  "obito-jubito-transcendance": "al-3149",
  "itachi-susanoo-transcendance": "al-14",
  "madara-jubi-transcendance": "al-53901",
  "genos-mode-10-secondes-transcendance": "opm-genos",
  "garou-cosmic-fear-transcendance": "opm-garou",
  "kaido-hybride-transcendance": "al-46109",
  "rob-lucci-zoan-eveille-transcendance": "r6-lucci",
  "golden-freezer-transcendance": "al-3694",
  "yami-forme-demon-transcendance": "bc-yami",
  "zeldris-transcendance": "sds-zeldris",
  "dabi-phosphore-transcendance": "al-126378",
  "sephiroth-safer-transcendance": "ff7-sephiroth",
  "maki-zenin-eveillee-transcendance": "al-134167",
  "yuta-rika-transcendance": "al-129571",
  "mereoleona-hellfire-incarnate-transcendance": "bc-mereoleona",
  "yuno-star-magic-transcendance": "bc-yuno",
};

export function resolveTranscendanceMember(
  id: string,
  catalog: readonly Card[],
): Card | undefined {
  const memberId = TRANSCENDANCE_MARKET_MEMBERS[id];

  if (!memberId) return undefined;

  return catalog.find(card =>
    card.id === memberId && card.rarity !== "duo"
  );
}
