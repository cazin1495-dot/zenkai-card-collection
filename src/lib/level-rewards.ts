import { MAX_LEVEL } from "./economy";

export type RewardBooster =
  | "classique"
  | "rare"
  | "epique"
  | "legendaire"
  | "sceau_mythique"
  | "sceau_transcendance"
  | "sceau_duo"
  | "sceau_secret"
  | "divin_1"
  | "divin_2"
  | "divin_3"
  | "divin_ultime";

export type LevelReward = {
  zen: number;
  boosters?: Partial<Record<RewardBooster, number>>;
  cosmetics?: readonly string[];
  showcaseSlots?: number;
};

export const CLASSIC_LEVEL_REWARD: LevelReward = {
  zen: 100,
  boosters: { classique: 1 },
};

export const MAJOR_LEVEL_REWARDS: Partial<Record<number, LevelReward>> = {
  15: { zen: 300, boosters: { rare: 1 } },
  30: { zen: 500, boosters: { epique: 1 }, cosmetics: ["cadre_argent"] },
  45: { zen: 750, boosters: { epique: 2 }, showcaseSlots: 1 },
  60: { zen: 1000, boosters: { legendaire: 1 } },
  75: { zen: 0, boosters: { sceau_mythique: 1 }, cosmetics: ["cadre_or"] },
  90: { zen: 1500, boosters: { legendaire: 2 }, showcaseSlots: 1 },
  105: { zen: 2000, cosmetics: ["banniere_personnalisable"] },
  120: { zen: 0, boosters: { sceau_mythique: 1 }, cosmetics: ["aura_profil"] },
  135: { zen: 2500, boosters: { divin_1: 1 } },
  150: {
    zen: 3000,
    boosters: { divin_1: 2 },
    cosmetics: ["couronne", "aura_cosmique", "banniere_divinite"],
  },

  165: { zen: 2000, boosters: { legendaire: 2 } },
  180: { zen: 2500, boosters: { divin_1: 1 }, cosmetics: ["cadre_celeste"] },
  195: { zen: 2500, boosters: { divin_2: 1 } },
  210: { zen: 3000, showcaseSlots: 1 },
  225: { zen: 3000, boosters: { sceau_mythique: 2 } },
  240: { zen: 3500, cosmetics: ["aura_astrale"] },

  255: { zen: 4000, boosters: { divin_2: 2 } },
  270: { zen: 4500, cosmetics: ["banniere_animee_exclusive"] },
  285: { zen: 4500, boosters: { divin_3: 1 }, cosmetics: ["cadre_cosmique"] },
  300: {
    zen: 5000,
    boosters: { divin_3: 2 },
    cosmetics: ["couronne_celeste"],
  },

  315: { zen: 5000, showcaseSlots: 1, cosmetics: ["aura_divine"] },
  330: { zen: 6000, boosters: { divin_ultime: 1 } },
  345: { zen: 7500, cosmetics: ["cadre_ultime", "banniere_omnipotence"] },
  350: {
    zen: 10000,
    boosters: { divin_ultime: 3 },
    cosmetics: ["couronne_ultime", "aura_ultime", "banniere_zenkai_ultime"],
  },
};

export function getLevelReward(level: number): LevelReward | null {
  if (!Number.isInteger(level) || level < 2 || level > MAX_LEVEL) {
    return null;
  }

  return MAJOR_LEVEL_REWARDS[level] ?? CLASSIC_LEVEL_REWARD;
}
