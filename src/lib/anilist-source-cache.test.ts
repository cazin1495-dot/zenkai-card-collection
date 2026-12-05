// @vitest-environment jsdom

import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { ANILIST_CACHE_TTL, loadAniListEdges } from "./anilist-source-cache";

const key = "zenkai_anilist_source_v1:123";
const now = 1000000;

function response(start = 1, count = 25) {
  return {
    data: {
      Media: {
        characters: {
          edges: Array.from({ length: count }, (_, i) => ({
            node: {
              id: start + i,
              name: { full: "Personnage " + (start + i) },
              favourites: 100,
            },
          })),
        },
      },
    },
  };
}

describe("Cache des sources AniList", () => {
  beforeEach(() => localStorage.removeItem(key));

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.removeItem(key);
  });

  it("enregistre une reponse complete", async () => {
    const cards = await loadAniListEdges(
      123, async () => response(), now
    );
    expect(cards).toHaveLength(25);
    expect(localStorage.getItem(key)).not.toBeNull();
  });

  it("evite une nouvelle requete tant que le cache est frais", async () => {
    await loadAniListEdges(123, async () => response(), now);
    const fetchSource = vi.fn(async () => response(100));

    await loadAniListEdges(123, fetchSource, now + 1000);

    expect(fetchSource).not.toHaveBeenCalled();
  });

  it("actualise les personnages apres expiration", async () => {
    await loadAniListEdges(123, async () => response(), now);

    const cards = await loadAniListEdges(
      123, async () => response(100),
      now + ANILIST_CACHE_TTL
    );

    expect(cards).toEqual(
      response(100).data.Media.characters.edges
    );
  });

  it("conserve le dernier cache valide en cas de panne", async () => {
    await loadAniListEdges(123, async () => response(), now);
    const original = localStorage.getItem(key);

    const cards = await loadAniListEdges(
      123,
      async () => { throw new Error("Reseau indisponible"); },
      now + ANILIST_CACHE_TTL
    );

    expect(cards).toHaveLength(25);
    expect(localStorage.getItem(key)).toBe(original);
  });

  it("ne remplace pas un cache complet par une liste partielle", async () => {
    await loadAniListEdges(123, async () => response(), now);
    const original = localStorage.getItem(key);

    const cards = await loadAniListEdges(
      123, async () => response(100, 5),
      now + ANILIST_CACHE_TTL
    );

    expect(cards).toHaveLength(25);
    expect(localStorage.getItem(key)).toBe(original);
  });

  it("ne sauvegarde pas une reponse GraphQL en erreur", async () => {
    const cards = await loadAniListEdges(
      123, async () => ({
        ...response(),
        errors: [{ message: "Erreur API" }],
      }), now
    );

    expect(cards).toEqual([]);
    expect(localStorage.getItem(key)).toBeNull();
  });

  it("fonctionne meme si le cache ne peut pas etre enregistre", async () => {
    vi.spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("Quota exceeded");
      });

    const cards = await loadAniListEdges(
      123, async () => response(), now
    );

    expect(cards).toHaveLength(25);
  });
});

describe("Series de moins de 25 personnages", () => {
  beforeEach(() => localStorage.removeItem(key));
  afterEach(() => localStorage.removeItem(key));

  function shortResponse(total = 17, hasNextPage = false) {
    const data = response(1, 17);

    return {
      data: {
        Media: {
          characters: {
            ...data.data.Media.characters,
            pageInfo: { total, hasNextPage },
          },
        },
      },
    };
  }

  it("enregistre une serie complete de 17 personnages", async () => {
    const edges = await loadAniListEdges(
      123, async () => shortResponse(), now
    );

    expect(edges).toHaveLength(17);
    expect(localStorage.getItem(key)).not.toBeNull();
  });

  it("reutilise le cache complet de 17 personnages", async () => {
    await loadAniListEdges(
      123, async () => shortResponse(), now
    );

    const fetchSource = vi.fn(async () => response());

    const edges = await loadAniListEdges(
      123, fetchSource, now + 1000
    );

    expect(edges).toHaveLength(17);
    expect(fetchSource).not.toHaveBeenCalled();
  });

  it("ne sauvegarde pas une pagination incomplete", async () => {
    await loadAniListEdges(
      123, async () => shortResponse(30, true), now
    );

    expect(localStorage.getItem(key)).toBeNull();
  });

  it("preserve le cache valide face a une reponse incomplete", async () => {
    await loadAniListEdges(
      123, async () => shortResponse(), now
    );

    const original = localStorage.getItem(key);

    const edges = await loadAniListEdges(
      123,
      async () => shortResponse(30, true),
      now + ANILIST_CACHE_TTL
    );

    expect(edges).toHaveLength(17);
    expect(localStorage.getItem(key)).toBe(original);
  });
});
