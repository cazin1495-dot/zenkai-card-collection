import { getBeta2Client } from "@/integrations/supabase/client.beta2";
import { openBeta2Boosters } from "./economy.beta2";
import type { Card, PulledCard } from "./cards";

type PendingOpening = {
  requestId: string;
  pack: string;
  count: number;
  reward: string | null;
  useBonus?: boolean;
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

  if (
    result["request_id"] !== request.requestId ||
    (request.reward === "sceau_mythique"
      ? result["consumed_reward"] !== "sceau_mythique" || result["zen_cost"] !== 0 || result["stock_used"] !== 0 || result["bonus_used"] !== 0
      : result["pack"] !== request.pack || result["opened"] !== request.count) ||
    !Array.isArray(result["cards"]) ||
    result["cards"].length !== (request.reward === "sceau_mythique" ? 1 : request.count * 5)
  ) {
    throw new Error("Resultat du booster incoherent.");
  }

  const catalogue = new Map(cards.map(card => [card.id, card]));
  const copies = new Set<string>();

  const pulled: PulledCard[] = result["cards"].map(value => {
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

    if (!card || (request.reward === "sceau_mythique" && (card.rarity !== "mythique" || row["custom_transcendance"]))) {
      throw new Error("Catalogue a actualiser avant de reveler le tirage.");
    }

    copies.add(row["user_card_id"]);

    return {
      userCardId: row["user_card_id"],
      card,
      customTranscendance: row["custom_transcendance"],
      isNew: row["new_to_collection"],
    };
  });

  return { pulled, requestId: request.requestId };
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

  if (![1, 5, 10].includes(count) || !cards.length || (reward === "sceau_mythique" && count !== 1) || (useBonus && (reward || pack === "zenkai" || pack === "duo"))) {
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
        };

    if (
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
      if (reward === "sceau_mythique") {
        const response = await getBeta2Client().rpc("redeem_mythic_seal", {_request_id: request.requestId});
        if (response.error) throw response.error;
        result = response.data;
      } else result = await openBeta2Boosters({
        _pack: pack,
        _count: count,
        _request_id: request.requestId,
        _use_bonus: useBonus,
        ...(reward ? { _reward: reward } : {}),
      });
    } catch (reason) {
      const code =
        reason && typeof reason === "object" && "code" in reason
          ? reason.code : undefined;

      if (code === "P0001" || code === "22023") {
        localStorage.removeItem(key);
      }

      throw reason;
    }

    return parseBeta2Opening(result, request, cards);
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
 if(typeof r.requestId!=="string"||typeof r.pack!=="string"||![1,5,10].includes(r.count)||(r.reward!==null&&typeof r.reward!=="string")||(r.useBonus!==undefined&&typeof r.useBonus!=="boolean"))throw new Error("Demande en attente invalide.");
 return r;
}
