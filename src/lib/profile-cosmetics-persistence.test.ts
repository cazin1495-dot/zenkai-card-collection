import {
  beforeEach, describe, expect, it, vi,
} from "vitest";
import {
  DEFAULT_PLAYER_PROFILE,
  getPlayerProfile,
  savePlayerProfile,
  PLAYER_PROFILE_KEY,
  type PlayerProfile,
} from "./player-profile";

import {
  PROFILE_COSMETICS,
} from "./profile-cosmetics";

function profile(): PlayerProfile {
  return {
    ...DEFAULT_PLAYER_PROFILE,
    showcaseCardIds: [
      ...DEFAULT_PLAYER_PROFILE.showcaseCardIds,
    ],
  };
}

function permissions(
  unlockedCosmetics: readonly string[] = [],
  extraShowcaseSlots = 0
) {
  return {
    ownedIds: new Set(["card-1"]),
    avatarIds: new Set<string>(),
    frames: new Set(["steel"] as const),
    titles: new Set(["Novice Zenkai"]),
    unlockedCosmetics,
    extraShowcaseSlots,
  };
}

describe("Profile cosmetic persistence", () => {
  beforeEach(() => localStorage.clear());

  it("preserves old profiles without cosmetics", () => {
    const old = profile();

    localStorage.setItem(
      PLAYER_PROFILE_KEY,
      JSON.stringify(old)
    );

    expect(getPlayerProfile()).toEqual(old);
  });

  it("persists all four cosmetic categories together", () => {
    const next = profile();

    next.equippedCosmetics = {
      frame: "cadre_ultime",
      aura: "aura_ultime",
      crown: "couronne_ultime",
      banner: "banniere_zenkai_ultime",
    };

    savePlayerProfile(next, permissions(
      PROFILE_COSMETICS.map(item => item.id)
    ));

    expect(getPlayerProfile()).toEqual(next);
  });

  it.each(PROFILE_COSMETICS)(
    "rejects locked cosmetic $id",
    (item) => {
      const next = profile();

      next.equippedCosmetics = {
        [item.category]: item.id,
      };

      expect(() => savePlayerProfile(
        next, permissions()
      )).toThrow();

      expect(localStorage.getItem(
        PLAYER_PROFILE_KEY
      )).toBeNull();
    }
  );

  it("rejects a cosmetic in the wrong category", () => {
    const next = profile();

    next.equippedCosmetics = {
      aura: "cadre_argent",
    };

    expect(() => savePlayerProfile(
      next, permissions(["cadre_argent"])
    )).toThrow();
  });

  it("allows removing equipped cosmetics", () => {
    const next = profile();

    next.equippedCosmetics = {
      frame: "cadre_argent",
    };

    savePlayerProfile(
      next, permissions(["cadre_argent"])
    );

    next.equippedCosmetics = {};

    savePlayerProfile(
      next, permissions(["cadre_argent"])
    );

    expect(getPlayerProfile().equippedCosmetics)
      .toEqual({});
  });

  it.each([0, 1, 2, 3, 4])(
    "persists a showcase with %s extra slots",
    (extra) => {
      const next = profile();

      next.showcaseCardIds = Array.from(
        { length: 8 + extra },
        () => "card-1"
      );

      savePlayerProfile(
        next, permissions([], extra)
      );

      expect(getPlayerProfile().showcaseCardIds)
        .toEqual(next.showcaseCardIds);
    }
  );

  it("rejects showcase slots that are not unlocked", () => {
    const next = profile();

    next.showcaseCardIds.push("card-1");

    expect(() => savePlayerProfile(
      next, permissions()
    )).toThrow();
  });

  it("rejects a showcase exceeding twelve slots", () => {
    const next = profile();

    next.showcaseCardIds = Array(13).fill("card-1");

    expect(() => savePlayerProfile(
      next, permissions([], 4)
    )).toThrow();
  });

  it("preserves the previous profile after a refusal", () => {
    const before = profile();

    savePlayerProfile(before, permissions());

    const next = {
      ...before,
      equippedCosmetics: {
        frame: "cadre_ultime" as const,
      },
    };

    expect(() => savePlayerProfile(
      next, permissions()
    )).toThrow();

    expect(getPlayerProfile()).toEqual(before);
  });

  it("preserves the profile when storage fails", () => {
    const before = profile();

    savePlayerProfile(before, permissions());

    const spy = vi.spyOn(
      Storage.prototype, "setItem"
    ).mockImplementation(() => {
      throw new Error("Storage failure");
    });

    try {
      expect(() => savePlayerProfile(
        { ...before, bio: "New bio" },
        permissions()
      )).toThrow();
    } finally {
      spy.mockRestore();
    }

    expect(getPlayerProfile()).toEqual(before);
  });
});

describe("Custom banner persistence", () => {
  beforeEach(() => localStorage.clear());

  it("persists an unlocked custom banner", async () => {
    const { DEFAULT_CUSTOM_BANNER } = await import(
      "./profile-banner"
    );

    const next = profile();

    next.equippedCosmetics = {
      banner: "banniere_personnalisable",
    };

    next.customBanner = {
      ...DEFAULT_CUSTOM_BANNER,
      primary: "#065f46",
      angle: 180,
      pattern: "geometry",
    };

    savePlayerProfile(next, permissions([
      "banniere_personnalisable",
    ]));

    expect(getPlayerProfile()).toEqual(next);
  });

  it("rejects customization without the reward", async () => {
    const { DEFAULT_CUSTOM_BANNER } = await import(
      "./profile-banner"
    );

    const next = profile();
    next.customBanner = DEFAULT_CUSTOM_BANNER;

    expect(() => savePlayerProfile(
      next, permissions()
    )).toThrow();

    expect(localStorage.getItem(
      PLAYER_PROFILE_KEY
    )).toBeNull();
  });

  it("preserves customization when changing banners", async () => {
    const { DEFAULT_CUSTOM_BANNER } = await import(
      "./profile-banner"
    );

    const next = profile();

    next.customBanner = {
      ...DEFAULT_CUSTOM_BANNER,
      pattern: "energy",
    };

    next.equippedCosmetics = {
      banner: "banniere_divinite",
    };

    savePlayerProfile(next, permissions([
      "banniere_personnalisable",
      "banniere_divinite",
    ]));

    expect(getPlayerProfile().customBanner)
      .toEqual(next.customBanner);
  });

  it("rejects malformed custom banner data", () => {
    const next = profile();

    savePlayerProfile(next, permissions());

    const before = getPlayerProfile();

    const invalid = {
      ...next,
      customBanner: {
        primary: "invalid",
        secondary: "#0f172a",
        angle: 135,
        pattern: "stars",
      },
    } as unknown as PlayerProfile;

    expect(() => savePlayerProfile(
      invalid,
      permissions(["banniere_personnalisable"])
    )).toThrow();

    expect(getPlayerProfile()).toEqual(before);
  });
});
