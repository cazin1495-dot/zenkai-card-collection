import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import { openBeta2Boosters } from "./economy.beta2";
import { parseMangaReceipt } from "./manga.beta2";
import { parseMangaAwakeningEvents } from "./manga-awakening-receipt";
import { mangaChaptersEnabled, mangaApotheoseEnabled, mangaEterniteEnabled } from "./manga-chapters-gate";
import { mangaPreviewEnabled } from "./manga-preview";
import {
  isTranscendanceCatalogCard,
  type Card,
  type PulledCard,
  type BaseRarity,
} from "./cards";

import { cardDiscoveryXp } from "./xp-rewards";

export type SealOpeningSummary = {
  reward: "sceau_mythique" | "sceau_transcendance" | "sceau_duo" | "sceau_secret";
  cardCount: number;
  discoveryXp: number;
  discoveries: Partial<Record<BaseRarity, number>>;
};

export function isRewardSeal(
  reward: string | null | undefined
): reward is "sceau_mythique" | "sceau_transcendance" | "sceau_duo" | "sceau_secret" {
  return reward === "sceau_mythique" ||
    reward === "sceau_transcendance" ||
    reward === "sceau_duo" ||
    reward === "sceau_secret";
}

type PendingOpening = {
  requestId: string;
  pack: string;
  count: number;
  reward: string | null;
  useBonus?: boolean;
  mangaReady?: boolean;
  mangaChapters?: boolean;
  mangaSlots?: boolean;
  mangaApotheose?: boolean;
  mangaEternite?: boolean;
  mangaAwakening?: boolean;
};

const running = new Set<string>();

function storageKey(userId: string) {
  return `zenkai:beta2:pending-opening:${userId}`;
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Resultat serveur invalide.");
  }
  return value as Record<string, unknown>;
}

export function parseBeta2Opening(
  value: unknown,
  request: PendingOpening,
  cards: readonly Card[],
) {
  const result = record(value);

  const seal = isRewardSeal(request.reward);
  const ghostPack = result["ghost_pack"] === true;

  // The server alone decides whether the bonus exists. Legacy receipts
  // omit this field; never infer a Ghost Pack from the card count.
  if ((result["ghost_pack"] !== undefined &&
       typeof result["ghost_pack"] !== "boolean") ||
      (ghostPack && (
        seal || request.pack !== "zenkai" || request.count !== 10 ||
        request.reward !== null || !!request.useBonus ||
        result["consumed_reward"] !== null ||
        result["zen_cost"] !== 5000 || result["stock_used"] !== 0 ||
        result["bonus_used"] !== 0 || result["booster_xp"] !== 500
      ))) {
    throw new Error("Recu Ghost Pack incoherent.");
  }

  // Explicit version marker: unmarked historical receipts keep their original count.
  const inSlots = result["manga_in_slots_v1"] === true;
  if ((result["manga_in_slots_v1"] !== undefined && !inSlots) ||
      (inSlots && (seal || !request.mangaReady || !request.mangaChapters ||
        ![1, 5, 10].includes(request.count)))) {
    throw new Error("Version du recu Manga incoherente.");
  }
  const slotManga = inSlots ? parseMangaReceipt(result, request) : null;
  const normalCount = request.count * 5 - (slotManga?.mangaCards.length ?? 0);
  const mangaByBooster = new Map<number, number>();
  for (const issue of slotManga?.mangaCards ?? []) {
    mangaByBooster.set(issue.boosterIndex, (mangaByBooster.get(issue.boosterIndex) ?? 0) + 1);
  }
  const classicByBooster = new Map<number, number>();
  let lastNormalPosition = 0;

  const historicalMythic =
    request.reward === "sceau_mythique" &&
    Array.isArray(result["cards"]) &&
    result["cards"].length === 1 &&
    result["opened"] === undefined;

  const expectedRarities: BaseRarity[] = historicalMythic
    ? ["mythique"]
    : [
        "commune",
        "non_commune",
        "rare",
        "epique",
        request.reward === "sceau_transcendance"
          ? "transcendance"
          : request.reward === "sceau_duo"
            ? "duo"
            : request.reward === "sceau_secret"
              ? "secrete"
              : "mythique",
      ];

  if (
    result["request_id"] !== request.requestId ||
    (seal
      ? request.count !== 1 ||
        (request.reward === "sceau_secret" && (request.pack !== "shonen" || !!request.useBonus)) ||
        result["consumed_reward"] !== request.reward ||
        result["zen_cost"] !== 0 ||
        result["stock_used"] !== 0 ||
        result["bonus_used"] !== 0 ||
        (!historicalMythic && (
          result["opened"] !== 1 ||
          result["booster_xp"] !== 0
        ))
      : result["pack"] !== request.pack ||
        result["opened"] !== request.count) ||
    !Array.isArray(result["cards"]) ||
    result["cards"].length !== (
      seal ? expectedRarities.length : normalCount + (ghostPack ? 5 : 0)
    )
  ) {
    throw new Error("Resultat du booster incoherent.");
  }

  const catalogue = new Map(cards.map(card => [card.id, card]));
  const copies = new Set<string>();
  const discoveries: Partial<Record<BaseRarity, number>> = {};
  let expectedXp = 0;
  const ghostIds = new Set<string>();
  const normalSecretIds = new Set<string>();
  let duoSecretSeen = false;

  const pulled: PulledCard[] = result["cards"].map((value, index) => {
    const row = record(value);

    if (
      typeof row["user_card_id"] !== "string" ||
      typeof row["card_id"] !== "string" ||
      typeof row["custom_transcendance"] !== "boolean" ||
      typeof row["new_to_collection"] !== "boolean" ||
      copies.has(row["user_card_id"])
    ) {
      throw new Error("Carte obtenue invalide.");
    }

    const card = catalogue.get(row["card_id"]);

    if (!card) {
      throw new Error("Catalogue a actualiser avant de reveler le tirage.");
    }

    if (card.id === "izuku-katsuki-duo-secret") {
      const validSource = request.reward === "sceau_secret" ||
        (request.pack === "duo" && request.reward === null && !request.useBonus && !ghostPack);
      if (!validSource || duoSecretSeen || card.rarity !== "secrete" ||
          row["custom_transcendance"] || !row["new_to_collection"]) {
        throw new Error("Duo Secrete hors obtention autorisee.");
      }
      duoSecretSeen = true;
    }

    if (inSlots && index < normalCount) {
      const b = row["booster_index"], c = row["card_index"];
      if (typeof b !== "number" || !Number.isInteger(b) || b < 1 || b > request.count ||
          typeof c !== "number" || !Number.isInteger(c) || c < 1 || c > 5 ||
          (b - 1) * 5 + c <= lastNormalPosition) {
        throw new Error("Position du booster Manga incoherente.");
      }
      lastNormalPosition = (b - 1) * 5 + c;
      classicByBooster.set(b, (classicByBooster.get(b) ?? 0) + 1);
    }

    if (ghostPack) {
      // Historical receipts have five classic slots per booster. New receipts
      // can have holes in normal positions, but the bonus always has five slots.
      if ((!inSlots && (row["booster_index"] !== Math.floor(index / 5) + 1 ||
                        row["card_index"] !== index % 5 + 1)) ||
          (inSlots && index >= normalCount && (row["booster_index"] !== 11 ||
                                             row["card_index"] !== index - normalCount + 1))) {
        throw new Error("Position Ghost Pack incoherente.");
      }
      if (index < normalCount) {
        if (card.rarity === "secrete") normalSecretIds.add(card.id);
      } else {
        const slot = index - normalCount;
        const isTranscendance = row["custom_transcendance"] === true &&
          isTranscendanceCatalogCard(card);
        const ordinary = row["custom_transcendance"] === false &&
          !isTranscendanceCatalogCard(card);
        const correct = slot < 2
          ? ordinary && card.rarity === "legendaire"
          : slot === 2
            ? ordinary && card.rarity === "mythique"
            : slot === 3
              ? isTranscendance
              : isTranscendance || (ordinary && card.rarity === "secrete" &&
                  row["new_to_collection"] === true && !normalSecretIds.has(card.id));
        if (!correct || ghostIds.has(card.id)) {
          throw new Error("Composition Ghost Pack incoherente.");
        }
        ghostIds.add(card.id);
      }
    } else if (row["booster_index"] === 11) {
      throw new Error("Carte Ghost Pack sans indicateur officiel.");
    }

    if (seal) {
      const expected = expectedRarities[index];

      const correctRarity = expected === "transcendance"
        ? row["custom_transcendance"] === true &&
          isTranscendanceCatalogCard(card)
        : row["custom_transcendance"] === false &&
          !isTranscendanceCatalogCard(card) &&
          card.rarity === expected;

      if (!correctRarity) {
        throw new Error("Composition du sceau incoherente.");
      }

      if (request.reward === "sceau_secret" && expected === "secrete" && row["new_to_collection"] !== true) {
        throw new Error("Secrete deja possedee dans le recu.");
      }

      if (typeof row["new_discovery"] !== "boolean") {
        throw new Error("Decouverte du sceau invalide.");
      }

      if (row["new_discovery"] && expected) {
        discoveries[expected] =
          (discoveries[expected] ?? 0) + 1;

        expectedXp += cardDiscoveryXp(expected);
      }
    }

    copies.add(row["user_card_id"]);

    return {
      userCardId: row["user_card_id"],
      card,
      customTranscendance: row["custom_transcendance"],
      isNew: row["new_to_collection"],
    };
  });

  if (inSlots) {
    for (let b = 1; b <= request.count; b++) {
      if ((classicByBooster.get(b) ?? 0) + (mangaByBooster.get(b) ?? 0) !== 5) {
        throw new Error("Nombre de cartes par booster Manga incoherent.");
      }
    }
  }

  let sealSummary: SealOpeningSummary | null = null;

  if (isRewardSeal(request.reward)) {
    const officialDiscoveries = record(result["discoveries"]);

    if (
      result["discovery_xp"] !== expectedXp ||
      result["booster_xp"] !== 0 ||
      Object.keys(officialDiscoveries).length !==
        Object.keys(discoveries).length ||
      Object.entries(discoveries).some(
        ([rarity, count]) =>
          officialDiscoveries[rarity] !== count
      )
    ) {
      throw new Error("Bilan XP du sceau incoherent.");
    }

    sealSummary = {
      reward: request.reward,
      cardCount: pulled.length,
      discoveryXp: expectedXp,
      discoveries,
    };
  }

  // Keep the entire receipt for the summary, and expose the bonus separately.
  // The reveal page must not sort the bonus together with normal cards.
  const ghostCards = ghostPack ? pulled.slice(normalCount) : [];
  const manga = parseMangaReceipt(result, request, copies);
  const mangaAwakeningEvents = parseMangaAwakeningEvents(result["manga_awakening_v1"], request, result["cards"], pulled, manga.mangaCards, inSlots);
  return { pulled, ghostCards, requestId: request.requestId, sealSummary, ...manga, mangaAwakeningEvents };
}

export async function executeBeta2Opening(
  userId: string,
  pack: string,
  count: number,
  reward: string | null,
  cards: readonly Card[],
  useBonus = false,
) {
  if (running.has(userId)) {
    throw new Error("Une ouverture est deja en cours.");
  }

  if (![1, 5, 10].includes(count) || !cards.length || (isRewardSeal(reward) && count !== 1) || (reward === "sceau_secret" && pack !== "shonen") || (useBonus && (reward || pack === "zenkai" || pack === "duo"))) {
    throw new Error("Ouverture indisponible.");
  }

  running.add(userId);

  try {
    const { data, error } = await getBeta2Client().auth.getSession();

    if (error || data.session?.user.id !== userId) {
      throw new Error("Session joueur indisponible.");
    }

    const key = storageKey(userId);
    const saved = localStorage.getItem(key);

    const request: PendingOpening = saved
      ? JSON.parse(saved)
      : {
          requestId: crypto.randomUUID(),
          pack,
          count,
          reward,
          useBonus,
          ...(mangaPreviewEnabled && !isRewardSeal(reward) ? { mangaReady: true, ...(mangaChaptersEnabled ? { mangaChapters: true, ...(import.meta.env["VITE_BETA2_MANGA_SLOTS"] === "1" ? { mangaSlots: true, ...(mangaApotheoseEnabled ? { mangaApotheose: true, ...(mangaEterniteEnabled ? { mangaEternite: true } : {}) } : {}), ...(import.meta.env["VITE_BETA2_MANGA_AWAKENING"] === "1" && pack === "zenkai" && reward === null && !useBonus ? { mangaAwakening: true } : {}) } : {}) } : {}) } : {}),
        };

    if (
      (request.mangaReady !== undefined && typeof request.mangaReady !== "boolean") ||
      (request.mangaReady && isRewardSeal(reward)) ||
      (request.mangaChapters !== undefined && typeof request.mangaChapters !== "boolean") ||
      (request.mangaChapters && !request.mangaReady) ||
      (request.mangaEternite !== undefined && typeof request.mangaEternite !== "boolean") ||
      (request.mangaEternite && !request.mangaApotheose) ||
      (request.mangaApotheose !== undefined && typeof request.mangaApotheose !== "boolean") ||
      (request.mangaApotheose && !request.mangaSlots) ||
      (request.mangaSlots !== undefined && typeof request.mangaSlots !== "boolean") ||
      (request.mangaSlots && !request.mangaChapters) ||
      (request.mangaAwakening !== undefined && typeof request.mangaAwakening !== "boolean") ||
      (request.mangaAwakening && (!request.mangaSlots || request.pack !== "zenkai" || request.reward !== null || request.useBonus)) ||
      request.pack !== pack ||
      request.count !== count ||
      request.reward !== reward || !!request.useBonus !== useBonus
    ) {
      throw new Error(
        "Une ouverture reste a confirmer. Relance le meme pack et la meme quantite."
      );
    }

    localStorage.setItem(key, JSON.stringify(request));

    let result: unknown;

    try {
      if (reward === "sceau_secret") {
        const response = await getBeta2Client().rpc("redeem_secret_seal", {
          _request_id: request.requestId,
        });
        if (response.error) throw response.error;
        result = response.data;
      } else if (isRewardSeal(reward)) {
        const response = await getBeta2Client().rpc(
          "redeem_reward_seal",
          {
            _seal: reward,
            _request_id: request.requestId,
          }
        );
        if (response.error) throw response.error;
        result = response.data;
      } else {
        const args = {
          _pack: pack,
          _count: count,
          _request_id: request.requestId,
          _use_bonus: useBonus,
          ...(reward ? { _reward: reward } : {}),
        };
        // Same endpoint and request id throughout retries, including after a gate change.
        result = request.mangaEternite ? await openBeta2Boosters(args, true, true, true, !!request.mangaAwakening, true, true) : request.mangaApotheose ? await openBeta2Boosters(args, true, true, true, !!request.mangaAwakening, true) : request.mangaAwakening ? await openBeta2Boosters(args, true, true, true, true) : request.mangaSlots ? await openBeta2Boosters(args, true, true, true) : request.mangaChapters ? await openBeta2Boosters(args, true, true) : request.mangaReady ? await openBeta2Boosters(args, true) : await openBeta2Boosters(args);
      }
    } catch (reason) {
      const code =
        reason && typeof reason === "object" && "code" in reason
          ? reason.code : undefined;

      if (code === "P0001" || code === "22023") {
        localStorage.removeItem(key);
      }

      throw reason;
    }

    try {
      return parseBeta2Opening(result, request, cards);
    } catch (reason) {
      if (!(reason instanceof Error) || reason.message !== "Catalogue a actualiser avant de reveler le tirage.") throw reason;
      const { readBeta2Cards } = await import("./catalogue.beta2");
      const refreshedCards = await readBeta2Cards();
      return parseBeta2Opening(result, request, refreshedCards);
    }
  } finally {
    running.delete(userId);
  }
}

export function acknowledgeBeta2Opening(
  userId: string,
  requestId: string,
) {
  const key = storageKey(userId);
  const saved = localStorage.getItem(key);

  if (saved && JSON.parse(saved).requestId === requestId) {
    localStorage.removeItem(key);
  }
}

export function readPendingBeta2Opening(userId:string):PendingOpening|null {
 const raw=localStorage.getItem(storageKey(userId));
 if(!raw)return null;
 const r=JSON.parse(raw) as PendingOpening;
 if(typeof r.requestId!=="string"||typeof r.pack!=="string"||![1,5,10].includes(r.count)||(r.reward!==null&&typeof r.reward!=="string")||(r.useBonus!==undefined&&typeof r.useBonus!=="boolean")||(r.mangaReady!==undefined&&typeof r.mangaReady!=="boolean")||(r.mangaReady&&isRewardSeal(r.reward))||(r.mangaChapters!==undefined&&typeof r.mangaChapters!=="boolean")||(r.mangaChapters&&!r.mangaReady)||(r.mangaEternite!==undefined&&typeof r.mangaEternite!=="boolean")||(r.mangaEternite&&!r.mangaApotheose)||(r.mangaApotheose!==undefined&&typeof r.mangaApotheose!=="boolean")||(r.mangaApotheose&&!r.mangaSlots)||(r.mangaSlots!==undefined&&typeof r.mangaSlots!=="boolean")||(r.mangaSlots&&!r.mangaChapters)||(r.mangaAwakening!==undefined&&typeof r.mangaAwakening!=="boolean")||(r.mangaAwakening&&(!r.mangaSlots||r.pack!=="zenkai"||r.reward!==null||r.useBonus)))throw new Error("Demande en attente invalide.");
 return r;
}
