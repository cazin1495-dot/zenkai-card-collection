import type { Card } from "./cards";
import registry from "./catalog-rarities.json";

const DB_NAME = "zenkai_catalogue_display_v1";
const STORE = "snapshots";
const KEY = "current";
const VERSION = 1;

export const DISPLAY_CACHE_TTL = 24 * 60 * 60 * 1000;

const requiredIds = Object.keys(registry);

const rarities = new Set([
  "commune", "non_commune", "rare", "epique",
  "legendaire", "mythique", "duo", "transcendance",
]);

export function isCompleteDisplayCatalogue(
  value: unknown,
  expectedIds: readonly string[] = requiredIds,
): value is Card[] {
  if (!Array.isArray(value) || !value.length) return false;

  const ids = new Set<string>();

  for (const entry of value) {
    if (!entry || typeof entry !== "object") return false;

    const card = entry as Partial<Card>;

    if (
      typeof card.id !== "string" ||
      !card.id.trim() ||
      ids.has(card.id) ||
      typeof card.name !== "string" ||
      !card.name.trim() ||
      typeof card.title !== "string" ||
      typeof card.description !== "string" ||
      typeof card.sort_order !== "number" ||
      !Number.isFinite(card.sort_order) ||
      typeof card.rarity !== "string" ||
      !rarities.has(card.rarity) ||
      typeof card.image_url !== "string" ||
      !card.image_url.trim()
    ) return false;

    ids.add(card.id);
  }

  return expectedIds.every(id => ids.has(id));
}

export function readDisplaySnapshot(
  value: unknown,
  now = Date.now(),
  expectedIds: readonly string[] = requiredIds,
): Card[] | undefined {
  if (!value || typeof value !== "object") return undefined;

  const snapshot = value as {
    version?: unknown;
    savedAt?: unknown;
    cards?: unknown;
  };

  if (
    snapshot.version !== VERSION ||
    typeof snapshot.savedAt !== "number" ||
    !Number.isFinite(snapshot.savedAt) ||
    snapshot.savedAt > now ||
    now - snapshot.savedAt >= DISPLAY_CACHE_TTL ||
    !isCompleteDisplayCatalogue(snapshot.cards, expectedIds)
  ) return undefined;

  return snapshot.cards;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, VERSION);
    let blocked = false;

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE);
      }
    };

    request.onsuccess = () => {
      const db = request.result;

      if (blocked) {
        db.close();
        return;
      }

      db.onversionchange = () => db.close();
      resolve(db);
    };

    request.onerror = () => reject(request.error);

    request.onblocked = () => {
      blocked = true;
      reject(new Error("Cache IndexedDB bloque"));
    };
  });
}

async function access<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDatabase();

  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = action(tx.objectStore(STORE));

      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function saveDisplayCatalogue(
  cards: Card[],
): Promise<boolean> {
  try {
    if (
      typeof window === "undefined" ||
      typeof indexedDB === "undefined" ||
      !isCompleteDisplayCatalogue(cards)
    ) return false;

    await access("readwrite", store =>
      store.put({
        version: VERSION,
        savedAt: Date.now(),
        cards,
      }, KEY)
    );

    return true;
  } catch {
    return false;
  }
}

export async function loadDisplayCatalogue():
  Promise<Card[] | undefined> {
  try {
    if (
      typeof window === "undefined" ||
      typeof indexedDB === "undefined"
    ) return undefined;

    const snapshot = await access(
      "readonly",
      store => store.get(KEY),
    );

    return readDisplaySnapshot(snapshot);
  } catch {
    return undefined;
  }
}
