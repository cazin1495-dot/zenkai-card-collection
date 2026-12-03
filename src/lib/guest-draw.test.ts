import { afterEach, describe, expect, it, vi } from "vitest";
import { createLocalGuestDraw, drawPackCards } from "./guest";
import { DEMON_SLAYER_MYTHIC_CARDS, rarityFromRoll, type Card } from "./cards";
import { CUSTOM_TRANSCENDANCE_CARDS, type CustomTranscendanceCard } from "./transcendance-cards";

const cards: Card[] = (["shonen", "seinen", "shojo", "sport", null] as const).map((category, index) => ({
  id: `card-${index}`, name: `Card ${index}`, title: "", description: "",
  rarity: "commune", sort_order: index,
  category,
}));

describe("universal guest booster", () => {
  afterEach(() => vi.restoreAllMocks());

  it("draws standard cards across genres in Shonen Mix", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    expect(createLocalGuestDraw(cards, "shonen", 1, []).map((item) => item.card.id)).toEqual(cards.map((card) => card.id));
  });

  it("can draw an exclusive card assigned only to another pack", () => {
    const exclusive: CustomTranscendanceCard = {
      id: "sport-exclusive", name: "Sport", anime: "Sport", image_url: "",
      pack_ids: ["sport"], rarity: "Transcendance", series_number: "SPORT-001",
    };
    vi.spyOn(Math, "random").mockReturnValue(0).mockReturnValueOnce(0.9999);
    const draw = createLocalGuestDraw(cards, "shonen", 1, [exclusive]);
    expect(draw[0]).toMatchObject({ card: { id: exclusive.id }, customTranscendance: true });
  });

  it.each(["shonen", "protagoniste"] as const)("can draw Gon as an exclusive in %s", (pack) => {
    const gon = CUSTOM_TRANSCENDANCE_CARDS.find((card) => card.id === "trans-gon");
    if (!gon) throw new Error("Gon Transcendance absent.");
    vi.spyOn(Math, "random").mockReturnValue(0).mockReturnValueOnce(0.9999);
    const draw = createLocalGuestDraw(cards.map((card) => ({ ...card, role: "protagoniste" })), pack, 1, [gon]);
    expect(draw[0]).toMatchObject({ card: { id: "trans-gon", image_url: "/gon%20adulte.webp" }, customTranscendance: true });
  });

  it.each(["shonen", "protagoniste"] as const)("can draw Deku as an exclusive in %s", (pack) => {
    const deku = CUSTOM_TRANSCENDANCE_CARDS.find((card) => card.id === "trans-deku");
    if (!deku) throw new Error("Deku Transcendance absent.");
    vi.spyOn(Math, "random").mockReturnValue(0).mockReturnValueOnce(0.9999);
    const draw = createLocalGuestDraw(cards.map((card) => ({ ...card, role: "protagoniste" })), pack, 1, [deku]);
    expect(draw[0]).toMatchObject({ card: { id: "trans-deku", image_url: "/deku%20vigilante.jpg" }, customTranscendance: true });
  });

  it.each(["shonen", "protagoniste"] as const)("can draw Bakugo as an exclusive in %s", (pack) => {
    const bakugo = CUSTOM_TRANSCENDANCE_CARDS.find((card) => card.id === "trans-bakugo");
    if (!bakugo) throw new Error("Bakugo Transcendance absent.");
    vi.spyOn(Math, "random").mockReturnValue(0).mockReturnValueOnce(0.9999);
    const draw = createLocalGuestDraw(cards.map((card) => ({ ...card, role: "protagoniste" })), pack, 1, [bakugo]);
    expect(draw[0]).toMatchObject({ card: { id: "trans-bakugo", image_url: "/katchan.jpg", image_position: "center", image_scale: 0.92 }, customTranscendance: true });
  });

  it.each(["shonen", "antagoniste"] as const)("can draw Shigaraki as an exclusive in %s", (pack) => {
    const shigaraki = CUSTOM_TRANSCENDANCE_CARDS.find((card) => card.id === "trans-shigaraki");
    if (!shigaraki) throw new Error("Shigaraki Transcendance absent.");
    vi.spyOn(Math, "random").mockReturnValue(0).mockReturnValueOnce(0.9999);
    const draw = createLocalGuestDraw(cards.map((card) => ({ ...card, role: "antagoniste" })), pack, 1, [shigaraki]);
    expect(draw[0]).toMatchObject({ card: { id: "trans-shigaraki", image_url: "/shigaraki.jpg" }, customTranscendance: true });
  });

  it("draws Demon Slayer heroes as Mythique rather than exclusive cards", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    for (const hero of DEMON_SLAYER_MYTHIC_CARDS) {
      vi.mocked(Math.random).mockReturnValueOnce(0.9975);
      const draw = createLocalGuestDraw([...cards.map((card) => ({ ...card, role: "protagoniste" as const })), hero], "protagoniste", 1, []);
      expect(draw[0]).toMatchObject({ card: { id: hero.id, rarity: "mythique" } });
      expect(draw[0]?.customTranscendance).toBeUndefined();
    }
  });

});
describe("Mythic pity guarantee", () => {
  afterEach(() => vi.restoreAllMocks());

  const pityCards: Card[] = [
    ...cards,
    {
      ...cards[0]!,
      id: "pity-mythic",
      name: "Guaranteed Mythic",
      rarity: "mythique",
    },
  ];

  it.each([
    [249, 1],
[245, 5],
[240, 10],
  ])(
    "guarantees a Mythique from pity %i with x%i boosters",
    (initialPity, count) => {
      vi.spyOn(Math, "random").mockReturnValue(0);

      const draw = createLocalGuestDraw(
        pityCards, "shonen", count, [], initialPity
      );

      expect(draw).toHaveLength(count * 5);
      expect(draw[count * 5 - 1]?.card.rarity).toBe("mythique");
      expect(
        draw.filter((item) => item.card.rarity === "mythique")
      ).toHaveLength(1);
    }
  );
it("resets pity after a natural Mythique", () => {
  vi.spyOn(Math, "random")
    .mockReturnValue(0)
    .mockReturnValueOnce(0.9975);

  const draw = createLocalGuestDraw(
    pityCards, "shonen", 5, [], 248
  );

  expect(draw).toHaveLength(25);
  expect(draw[0]?.card.rarity).toBe("mythique");
  expect(
    draw.filter((item) => item.card.rarity === "mythique")
  ).toHaveLength(1);
  });
it("keeps Mythic pity after a Transcendance", () => {
  vi.spyOn(Math, "random")
    .mockReturnValue(0)
    .mockReturnValueOnce(0.9999);

  const draw = createLocalGuestDraw(
    pityCards, "shonen", 5,
    CUSTOM_TRANSCENDANCE_CARDS, 248
  );

  expect(draw).toHaveLength(25);
  expect(draw[0]?.customTranscendance).toBe(true);
  expect(draw[9]?.card.rarity).toBe("mythique");
  expect(draw[9]?.customTranscendance).toBeUndefined();

  expect(
    draw.filter((item) =>
      item.card.rarity === "mythique" &&
      !item.customTranscendance
    )
  ).toHaveLength(1);
});
it("preserves a natural Transcendance on the last x10 card", () => {
  const random = vi.spyOn(Math, "random").mockReturnValue(0);

  const baseline = createLocalGuestDraw(
    pityCards, "shonen", 10, [], 240
  );

  const lastRoll = random.mock.calls.length - 2;

  random.mockClear();

  for (let i = 0; i < lastRoll; i++) {
    random.mockReturnValueOnce(0);
  }

  random.mockReturnValueOnce(0.9999);

  const draw = createLocalGuestDraw(
    pityCards, "shonen", 10,
    CUSTOM_TRANSCENDANCE_CARDS, 240
  );

  expect(baseline).toHaveLength(50);
  expect(draw).toHaveLength(50);
  expect(draw[49]?.customTranscendance).toBe(true);
  });
});


describe("Duo draw engine", () => {
  afterEach(() => vi.restoreAllMocks());

  const duoCard: Card = {
    ...cards[0]!,
    id: "test-duo",
    name: "Test Duo",
    rarity: "duo",
  };

  const mythic: Card = {
    ...cards[0]!,
    id: "test-mythic",
    rarity: "mythique",
  };

  const epic: Card = {
    ...cards[0]!,
    id: "test-epic",
    rarity: "epique",
  };

  const catalogue = [...cards, duoCard, mythic, epic];

  it.each([1, 5, 10])("opens the public Duo pack x%i", (count) => {
    const random = vi.spyOn(Math, "random").mockReturnValue(0.1);
    try {
      const draw = createLocalGuestDraw(
        catalogue, "duo", count, CUSTOM_TRANSCENDANCE_CARDS
      );
      expect(draw).toHaveLength(count * 5);
      expect(draw.every((item) => !item.customTranscendance)).toBe(true);
    } finally {
      random.mockRestore();
    }
  });


  it("uses the correct Duo drop threshold", () => {
    expect(rarityFromRoll(99.2, "duo")).toBe("mythique");
    expect(rarityFromRoll(99.8999, "duo")).toBe("mythique");
    expect(rarityFromRoll(99.9, "duo")).toBe("duo");
    expect(rarityFromRoll(99.9999, "duo")).toBe("duo");
  });

  it("draws a natural Duo instead of Transcendance", () => {
    vi.spyOn(Math, "random")
      .mockReturnValue(0)
      .mockReturnValueOnce(0.9995);

    const draw = drawPackCards(
      catalogue, "duo", 1, CUSTOM_TRANSCENDANCE_CARDS
    );

    expect(draw).toHaveLength(5);
    expect(draw[0]?.card.id).toBe("test-duo");
    expect(draw[0]?.customTranscendance).toBeUndefined();
  });

  it("never awards Duo through a standard fallback", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);

    const standardCards = cards.map(
      (card): Card => ({ ...card, rarity: "rare" })
    );

    const draw = drawPackCards(
      [duoCard, ...standardCards], "duo", 1, []
    );

    expect(draw).toHaveLength(5);
    expect(draw.every(
      (item) => item.card.rarity !== "duo"
    )).toBe(true);
  });

  it("excludes Duo from other packs", () => {
    vi.spyOn(Math, "random")
      .mockReturnValue(0)
      .mockReturnValueOnce(0.9999);

    const draw = drawPackCards(
      catalogue, "shonen", 1, []
    );

    expect(draw).toHaveLength(5);
    expect(draw.every(
      (item) => item.card.rarity !== "duo"
    )).toBe(true);
  });

  it("counts Duo toward the x10 Epic+ guarantee", () => {
    vi.spyOn(Math, "random")
      .mockReturnValue(0)
      .mockReturnValueOnce(0.9995);

    const draw = drawPackCards(
      catalogue, "duo", 10, []
    );

    expect(draw).toHaveLength(50);
    expect(draw[0]?.card.rarity).toBe("duo");
    expect(draw[49]?.card.rarity).toBe("commune");
  });

  it("preserves Duo and carries Mythic pity forward", () => {
    const random = vi.spyOn(Math, "random")
      .mockReturnValue(0);

    for (let i = 0; i < 8; i++) {
      random.mockReturnValueOnce(0);
    }

    random.mockReturnValueOnce(0.9995);

    const draw = drawPackCards(
      catalogue, "duo", 2, [], 249
    );

    expect(draw).toHaveLength(10);
    expect(draw[4]?.card.rarity).toBe("duo");
    expect(draw[9]?.card.rarity).toBe("mythique");
  });
});


describe("Actual rarity guarantee", () => {
  afterEach(() => vi.restoreAllMocks());

  const epic: Card = {
    ...cards[0]!,
    id: "guarantee-epic",
    rarity: "epique",
  };

  it.each([
    [0.97, "unavailable Legendary"],
    [0.9995, "unavailable Duo"],
  ])(
    "preserves x10 Epic+ guarantee after roll %s (%s)",
    (roll) => {
      vi.spyOn(Math, "random")
        .mockReturnValue(0)
        .mockReturnValueOnce(roll);

      const draw = drawPackCards(
        [...cards, epic], "duo", 10, []
      );

      expect(draw).toHaveLength(50);
      expect(draw[0]?.card.rarity).toBe("commune");
      expect(draw[49]?.card.rarity).toBe("epique");
    }
  );

  it("preserves x10 guarantee in a standard pack", () => {
    vi.spyOn(Math, "random")
      .mockReturnValue(0)
      .mockReturnValueOnce(0.985);

    const draw = drawPackCards(
      [...cards, epic], "shonen", 10, []
    );

    expect(draw).toHaveLength(50);
    expect(draw[0]?.card.rarity).toBe("commune");
    expect(draw[49]?.card.rarity).toBe("epique");
  });
});


describe("Epic guarantee fallback", () => {
  afterEach(() => vi.restoreAllMocks());

  it.each(["legendaire", "mythique"] as const)(
    "uses %s when no Epic is available in Duo",
    (rarity) => {
      vi.spyOn(Math, "random").mockReturnValue(0);

      const superior: Card = {
        ...cards[0]!,
        id: "guaranteed-superior",
        rarity,
      };

      const draw = drawPackCards(
        [...cards, superior], "duo", 10, []
      );

      expect(draw).toHaveLength(50);
      expect(draw[49]?.card.rarity).toBe(rarity);
    }
  );

  it("uses Legendary fallback in a standard pack", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);

    const legendary: Card = {
      ...cards[0]!,
      id: "guaranteed-legendary",
      rarity: "legendaire",
    };

    const draw = drawPackCards(
      [...cards, legendary], "shonen", 10, []
    );

    expect(draw).toHaveLength(50);
    expect(draw[49]?.card.rarity).toBe("legendaire");
  });

  it("never forces Duo to satisfy the Epic guarantee", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);

    const duo: Card = {
      ...cards[0]!,
      id: "protected-duo",
      rarity: "duo",
    };

    const draw = drawPackCards(
      [...cards, duo], "duo", 10, []
    );

    expect(draw).toHaveLength(50);
    expect(draw.every(
      (item) => item.card.rarity !== "duo"
    )).toBe(true);
  });

  it("preserves the draw when no superior rarity exists", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);

    const draw = drawPackCards(
      cards, "shonen", 10, []
    );

    expect(draw).toHaveLength(50);
    expect(draw.every(
      (item) => item.card.rarity === "commune"
    )).toBe(true);
  });

  it("recovers the guarantee after an unavailable final roll", () => {
    const epic: Card = {
      ...cards[0]!,
      id: "guaranteed-epic-final",
      rarity: "epique",
    };

    const catalogue = [...cards, epic];

    const random = vi.spyOn(Math, "random")
      .mockReturnValue(0);

    drawPackCards(catalogue, "shonen", 10, []);

    const lastRoll = random.mock.calls.length - 2;

    random.mockClear();

    for (let i = 0; i < lastRoll; i++) {
      random.mockReturnValueOnce(0);
    }

    random.mockReturnValueOnce(0.985);

    const draw = drawPackCards(
      catalogue, "shonen", 10, []
    );

    expect(draw).toHaveLength(50);
    expect(draw[49]?.card.rarity).toBe("epique");
  });
});
