import { describe, it, expect } from "vitest";
import { normalizeCatalogCard, type Card } from "./cards";

const cases = [
  ["al-46494", "Armin Arlert", "mythique", "legendaire"],
  ["al-46484", "Reiner Braun", "mythique", "legendaire"],
  ["al-46486", "Connie Springer", "mythique", "rare"],
  ["86-anju-emma", "Anju Emma", "epique", "epique"],
  ["c503-kaguya-cg", "Kaguya Sumeragi", "commune", "commune"],
  ["r6-ookusu", "Yuji Ookusu", "rare", "rare"],
  ["r3-lucy", "Lucy Maud Montgomery", "rare", "rare"],
  ["c35-yukine", "Yukine Miyazawa", "commune", "commune"],
  ["com-yuri", "Yuri Alpha", "commune", "commune"],
  ["tnk-nagi", "Nagi Amano", "legendaire", "legendaire"],
  ["suz-chika", "Chika Amabe", "rare", "rare"],
  ["kl-naasan", "Na-san", "legendaire", "legendaire"],
  ["tot-chutotoro", "Totoro Moyen", "epique", "epique"],
  ["tot-shoutotoro", "Petit Totoro", "epique", "epique"],
] as const;

describe("Correction des raretes auditees", () => {
  it.each(cases)("%s - %s", (id, name, original, target) => {
    const card = {
      id,
      name,
      title: name,
      rarity: "mythique",
      serverRarity: original,
      sort_order: 0,
    } as Card;

    const result = normalizeCatalogCard(card, {});

    expect(result.rarity).toBe(target);
    expect(result.id).toBe(id);
    expect(result.serverRarity).toBe(original);
    expect(normalizeCatalogCard(result, {}).rarity).toBe(target);
  });

  it("protege la rarete auditee contre une surcharge", () => {
    const card = {
      id: "al-46494",
      name: "Armin Arlert",
      rarity: "mythique",
    } as Card;

    expect(normalizeCatalogCard(card, {
      "al-46494": "epique",
    }).rarity).toBe("legendaire");
  });

  it.each([
    ["dn-ryuk", "Ryuk"],
    ["al-45627", "Levi"],
    ["al-40882", "Eren Yeager"],
    ["al-40881", "Mikasa Ackerman"],
    ["tpn-emma", "Emma"],
    ["tot-totoro", "Totoro"],
    ["mnk-san", "San"],
  ])("preserve le Mythique %s - %s", (id, name) => {
    const card = {
      id,
      name,
      rarity: "mythique",
    } as Card;

    expect(normalizeCatalogCard(card, {}).rarity).toBe("mythique");
  });
});
