import type { Card } from "./cards";

/** Personnages de reference pour la cote des Duo. */
export const DUO_MARKET_MEMBERS: Readonly<
  Record<string, readonly [string, string] | undefined>
> = {
  "duo-shinra-arthur": [
    "ff-shinra", "ff-arthur",
  ],
  "duo-all-for-one-all-might": [
    "al-125956", "al-89224",
  ],
  "duo-gojo-sukuna": [
    "al-127691", "al-133701",
  ],
  "duo-deku-katsuki": [
    "al-89028", "al-88892",
  ],
  "duo-gon-kirua": [
    "al-30", "al-27",
  ],
  "duo-meliodas-ban": [
    "sds-meliodas", "sds-ban",
  ],
  "duo-kaneki-rize": [
    "al-87275", "pc1-rize",
  ],
  "duo-escanor-merlin": [
    "sds-escanor", "sds-merlin",
  ],
  "duo-tohru-kyo": [
    "al-207", "al-209",
  ],
  "duo-goku-vegeta": [
    "al-246", "al-913",
  ],
  "duo-naruto-sasuke": [
    "al-17", "al-13",
  ],
  "duo-tanjiro-nezuko": [
    "trans-ds-tanjiro", "trans-ds-nezuko",
  ],
  "duo-luffy-zoro": [
    "al-40", "al-62",
  ],
  "duo-akaza-rengoku": [
    "ds-akaza", "trans-ds-rengoku",
  ],
  "duo-maomao-jinshi": [
    "apo-maomao", "apo-jinshi",
  ],
  "duo-isagi-bachira": [
    "al-140856", "al-162213",
  ],
  "duo-david-lucy": [
    "cp-david", "cp-lucy",
  ],
  "duo-light-l": [
    "dn-light", "dn-l",
  ],

  "duo-asta-yuno": ["bc-asta", "bc-yuno"],
  "duo-cloud-zack": ["ff7-cloud", "ff7-zack"],
  "duo-gabimaru-sagiri": ["jigo-gabimaru", "jigo-sagiri"],
  "duo-shawn-aiden": ["al-26939", "pc3-atsuya"],
  "duo-draken-mikey": ["tr-draken", "tr-mikey"],
  "duo-ho-oh-lugia": ["pk-250", "pk-249"],
  "duo-mew-mewtwo": ["pk-151", "pk-150"],
  "duo-koraidon-miraidon": ["pk-1007", "pk-1008"],
  "duo-zacian-zamazenta": ["pk-888", "pk-889"],
  "duo-solgaleo-lunala": ["pk-791", "pk-792"],
  "duo-groudon-kyogre": ["pk-383", "pk-382"],
  "duo-reshiram-zekrom": ["pk-643", "pk-644"],
  "duo-xerneas-yveltal": ["pk-716", "pk-717"],
  "duo-gladio-silvallie": ["al-131545", "pk-773"],
  "duo-cynthia-carchacrok": ["al-17947", "pk-445"],
  "duo-sacha-pikachu": ["al-2473", "pk-25"],
  "duo-aurore-tiplouf": ["al-3966", "pk-393"],
  "duo-ondine-togepi": ["al-2909", "pk-175"],
  "duo-lilie-goupix-alola": ["al-125925", "pk-37"],
  "duo-cornelia-lucario": ["al-146598", "pk-448"],
  "duo-chifuyu-baji": ["tr-chifuyu", "tr-baji"],
  "duo-mavis-zeref": ["al-50163", "al-37720"],
  "duo-natsu-lucy": ["al-5187", "al-5186"],
  "duo-emma-hina": ["c5-emma-tr", "tr-hinata"],
  "duo-levi-erwin": ["al-45627", "al-46496"],
  "duo-eren-mikasa": ["al-40882", "al-40881"],
  "duo-kise-aomine": ["al-21332", "al-36820"],
  "duo-kagami-kuroko": ["al-18770", "al-18769"],
  "duo-shoya-shoko": ["sv-shouya", "sv-shouko"],
  "duo-kirito-asuna": ["sao-kirito", "sao-asuna"],
  "duo-marin-gojo": ["mdd-marin", "mdd-wakana"],
  "duo-seto-kaiba-yugi": ["al-1378", "al-1375"],
  "duo-edward-alphonse": ["fmab-edward", "fmab-alphonse"],
  "duo-riko-reg": ["mia-riko", "mia-reg"],
  "duo-momo-okarun": ["ddd-momo", "ddd-okarun"],
  "duo-seth-hameline": ["rad-seth", "rad-hameline"],
  "duo-haruka-makoto": ["al-83023", "al-83027"],
  "duo-guts-griffith": ["al-422", "al-424"],
  "duo-mitsuri-obanai": ["ds-mitsuri", "ds-obanai"],
  "duo-tanjiro-giyu": ["trans-ds-tanjiro", "ds-giyu"],
  "duo-zenitsu-nezuko": ["trans-ds-zenitsu", "trans-ds-nezuko"],
  "duo-ash-eiji": ["bf-ash", "bf-eiji"],
  "duo-hori-miyamura": ["hr-hori", "hr-miyamura"],
  "duo-dialga-palkia": ["pk-483", "pk-484"],
  "duo-karma-nagisa": ["ac-karma", "ac-nagisa"],
  "duo-gazelle-torch": ["pc3-gazelle", "pc3-burn"],
};

export function resolveDuoMembers(
  duoId: string,
  catalog: readonly Card[],
): readonly [Card, Card] | undefined {
  const ids = DUO_MARKET_MEMBERS[duoId];

  if (!ids) return undefined;

  const first = catalog.find(
    card => card.id === ids[0] &&
      card.rarity !== "duo"
  );

  const second = catalog.find(
    card => card.id === ids[1] &&
      card.rarity !== "duo"
  );

  if (!first || !second) return undefined;

  return [first, second];
}
