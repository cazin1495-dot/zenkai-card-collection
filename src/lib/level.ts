import { getLevelReward, type RewardBooster } from "./level-rewards";
import { MAX_LEVEL } from "./economy";
import { getGuestState, type GuestState } from "./guest-collection";

export const XP_PER_LEVEL = 600;

export function xpRequiredForLevel(level: number): number {
  const l = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  return 600
    + Math.max(0, Math.min(l, 25) - 1) * 25
    + Math.max(0, Math.min(l, 50) - 25) * 30
    + Math.max(0, Math.min(l, 100) - 50) * 35
    + Math.max(0, Math.min(l, 150) - 100) * 40
    + Math.max(0, Math.min(l, 200) - 150) * 45
    + Math.max(0, Math.min(l, 250) - 200) * 50
    + Math.max(0, Math.min(l, 300) - 250) * 55
    + Math.max(0, l - 300) * 60;
}

export function legacyXpRequiredForLevel(level: number): number {
  const l = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));

  return 600
    + Math.max(0, Math.min(l, 25) - 1) * 25
    + Math.max(0, Math.min(l, 50) - 25) * 50
    + Math.max(0, Math.min(l, 100) - 50) * 75
    + Math.max(0, Math.min(l, 150) - 100) * 100
    + Math.max(0, Math.min(l, 200) - 150) * 125
    + Math.max(0, Math.min(l, 250) - 200) * 150
    + Math.max(0, Math.min(l, 300) - 250) * 175
    + Math.max(0, l - 300) * 200;
}

export function legacyLevelForXp(xp: number): number {
  let level = 1;
  let remaining = xp;

  while (level < MAX_LEVEL) {
    const required = legacyXpRequiredForLevel(level);

    if (remaining < required) break;

    remaining -= required;
    level++;
  }

  return level;
}

export function levelProgress(xp: number) {
  let level = 1;
  let remaining = Math.max(0, Math.floor(xp));
  let required = xpRequiredForLevel(level);
  while (level < MAX_LEVEL && remaining >= required) {
    remaining -= required;
    level += 1;
    required = xpRequiredForLevel(level);
  }
  if (level >= MAX_LEVEL) {
    return { level: MAX_LEVEL, progress: required, required };
  }
  return { level, progress: remaining, required };
}

export function getPlayerXp() { return getGuestState().xp; }

export function addXp(state: GuestState, amount: number): GuestState {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new Error("Gain d'XP invalide.");
  }

  const xp = state.xp + amount;

  if (!Number.isSafeInteger(xp)) {
    throw new Error("XP locale invalide.");
  }

  const to = levelProgress(xp).level;

  const previous = state.levelRewards ?? {
    lastRewardedLevel: legacyLevelForXp(state.xp),
    boosters: {},
    cosmetics: [],
    showcaseSlots: 0,
  };

  const boosters: Partial<Record<RewardBooster, number>> = {
    ...previous.boosters,
  };

  const cosmetics = new Set(previous.cosmetics);
  let showcaseSlots = previous.showcaseSlots;
  let zen = state.zen;

  const first = previous.lastRewardedLevel + 1;

  for (let level = first; level <= to; level++) {
    const reward = getLevelReward(level);
    if (!reward) continue;

    zen += reward.zen;
    showcaseSlots += reward.showcaseSlots ?? 0;

    for (const [key, count] of Object.entries(reward.boosters ?? {})) {
      const id = key as RewardBooster;
      boosters[id] = (boosters[id] ?? 0) + count;
    }

    for (const cosmetic of reward.cosmetics ?? []) {
      cosmetics.add(cosmetic);
    }
  }

  if (!Number.isSafeInteger(zen)) {
    throw new Error("Solde local invalide.");
  }

  return {
    ...state,
    xp,
    zen,
    levelRewards: {
      lastRewardedLevel: Math.max(previous.lastRewardedLevel, to),
      boosters,
      cosmetics: [...cosmetics],
      showcaseSlots,
    },
  };
}
