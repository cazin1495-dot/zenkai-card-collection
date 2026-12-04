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
