const PREFIX = "zenkai_anilist_source_v1:";
export const ANILIST_CACHE_TTL = 15 * 60 * 1000;

type Source = {
  savedAt: number;
  edges: unknown[];
  pageInfo?: unknown;
};

function object(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object"
    ? value as Record<string, unknown>
    : {};
}

function validEdges(value: unknown): value is unknown[] {
  if (!Array.isArray(value) || !value.length) return false;

  const ids = new Set<number>();

  for (const edge of value) {
    const node = object(object(edge)["node"]);
    const id = node["id"];
    const name = object(node["name"])["full"];

    if (
      typeof id !== "number" ||
      !Number.isSafeInteger(id) ||
      id <= 0 ||
      ids.has(id) ||
      typeof name !== "string" ||
      !name.trim()
    ) return false;

    ids.add(id);
  }

  return true;
}

function completePage(
  edges: unknown[],
  pageInfo: unknown,
): boolean {
  // Compatibilite avec les anciens caches de 25 personnages.
  if (pageInfo === undefined) return edges.length === 25;

  const info = object(pageInfo);
  const total = info["total"];
  const hasNextPage = info["hasNextPage"];

  return typeof total === "number" &&
    Number.isSafeInteger(total) &&
    total > 0 &&
    edges.length === Math.min(total, 25) &&
    hasNextPage === (total > 25);
}

function readSource(key: string, now: number): Source | undefined {
  try {
    if (typeof window === "undefined") return undefined;

    const raw = localStorage.getItem(key);
    if (!raw) return undefined;

    const saved = JSON.parse(raw) as Source;

    if (
      !Number.isFinite(saved.savedAt) ||
      saved.savedAt > now ||
      !validEdges(saved.edges) ||
      !completePage(saved.edges, saved.pageInfo)
    ) return undefined;

    return saved;
  } catch {
    return undefined;
  }
}

export async function loadAniListEdges(
  mediaId: number,
  fetchSource: () => Promise<unknown>,
  now = Date.now(),
): Promise<unknown[]> {
  const key = PREFIX + mediaId;
  const cached = readSource(key, now);

  if (cached && now - cached.savedAt < ANILIST_CACHE_TTL) {
    return cached.edges;
  }

  try {
    const json = object(await fetchSource());

    if (
      Array.isArray(json["errors"]) &&
      json["errors"].length
    ) return cached?.edges ?? [];

    const media = object(object(json["data"])["Media"]);
    const characters = object(media["characters"]);
    const edges = characters["edges"];
    const pageInfo = characters["pageInfo"];

    if (!validEdges(edges)) return cached?.edges ?? [];

    if (!completePage(edges, pageInfo)) {
      return cached?.edges ?? edges;
    }

    try {
      if (typeof window !== "undefined") {
        localStorage.setItem(key, JSON.stringify({
          savedAt: now,
          edges,
          pageInfo,
        }));
      }
    } catch {
      // Un stockage indisponible ne doit pas bloquer le jeu.
    }

    return edges;
  } catch {
    return cached?.edges ?? [];
  }
}
