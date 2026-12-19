import { readFavoriteCardIds } from "./favorites";
import { addNotification } from "./notifications";
import type { MarketListing } from "./guest-market";

const labels = { secrete: "Secrète", duo: "Duo",
  commune: "Commune",
  non_commune: "Peu commune",
  rare: "Rare",
  epique: "Épique",
  legendaire: "Légendaire",
  mythique: "Mythique",
  transcendance: "Transcendance",
};

export function notifyFavoriteListings(
  scope: string,
  listings: MarketListing[],
  now = Date.now(),
) {
  const favorites = new Set(readFavoriteCardIds());
  const key = `zenkai:favorite-market-alerts:v1:${scope}`;
  const saved = JSON.parse(localStorage.getItem(key) ?? "[]");
  if (!Array.isArray(saved) || !saved.every(id => typeof id === "string")) {
    throw new Error("Historique des alertes favoris invalide.");
  }
  const seen = new Set<string>(saved);

  for (const item of listings) {
    if (item.seller !== "npc" || !favorites.has(item.cardId) || seen.has(item.id)) continue;
    if (item.endAt !== null && item.endAt <= now) continue;
    const auction = item.kind === "auction";
    const price = (auction ? item.bid ?? item.price : item.price).toLocaleString("fr-FR");
    const message = `⭐ Favori disponible : ${item.cardName} — ${labels[item.rarity]} — ${auction ? "Enchère actuelle" : "Prix"} : ${price} Zen.`;
    addNotification(scope, "marche", message, auction ? "/market#encheres" : "/market");
    seen.add(item.id);
    localStorage.setItem(key, JSON.stringify([...seen]));
  }
}
