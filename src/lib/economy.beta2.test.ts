import { beforeEach, describe, expect, it, vi } from "vitest";
import { openBeta2Boosters, type Beta2OpeningArgs } from "./economy.beta2";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client.beta2", () => ({
  getBeta2Client: () => ({ rpc }),
}));

const args: Beta2OpeningArgs = {
  _pack: "zenkai",
  _count: 10,
  _request_id: "00000000-0000-4000-8000-000000000001",
  _use_bonus: false,
};

describe("Ghost Pack RPC client", () => {
  beforeEach(() => rpc.mockReset());

  it.each([50, 55])("transmet le recu de %i cartes sans modification", async (count) => {
    const receipt = {
      request_id: args._request_id,
      cards: Array.from({ length: count }, (_, i) => ({ card_id: `card-${i}` })),
      ...(count === 55 ? { ghost_pack: true } : {}),
    };
    rpc.mockResolvedValue({ data: receipt, error: null });
    await expect(openBeta2Boosters(args)).resolves.toBe(receipt);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("open_boosters_ghost_ready", args);
  });

  it("conserve les arguments et le meme identifiant de reprise", async () => {
    const request = { ...args, _pack: "shonen", _count: 5, _reward: "rare" } as Beta2OpeningArgs;
    const receipt = { request_id: request._request_id, cards: [] };
    rpc.mockResolvedValue({ data: receipt, error: null });
    await openBeta2Boosters(request);
    await openBeta2Boosters(request);
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc).toHaveBeenNthCalledWith(1, "open_boosters_ghost_ready", request);
    expect(rpc).toHaveBeenNthCalledWith(2, "open_boosters_ghost_ready", request);
  });

  it.each(["55000", "PGRST202", "57014", "P0001"])("aucun repli vers une ancienne RPC pour %s", async (code) => {
    const failure = { code, message: "Erreur serveur" };
    rpc.mockResolvedValue({ data: null, error: failure });
    await expect(openBeta2Boosters(args)).rejects.toBe(failure);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("open_boosters_ghost_ready", args);
  });

  it("utilise le nouveau RPC uniquement sur demande Manga", async () => {
    const receipt = { manga_cards: [], manga_discovery_xp: 0 };
    rpc.mockResolvedValue({ data: receipt, error: null });
    await expect(openBeta2Boosters(args, true)).resolves.toBe(receipt);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("open_boosters_manga_ready", args);
  });

  it("ne replie jamais une demande Manga vers le RPC historique", async () => {
    const error = { code: "PGRST202", message: "RPC indisponible" };
    rpc.mockResolvedValue({ data: null, error });
    await expect(openBeta2Boosters(args, true)).rejects.toBe(error);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("open_boosters_manga_ready", args);
  });

  it("route les nouveaux recus vers Manga Slots sans modifier le contenu", async () => {
    const receipt = { manga_in_slots_v1: true, cards: [], manga_cards: [], manga_eveil_cards: [] };
    rpc.mockResolvedValue({ data: receipt, error: null });
    await expect(openBeta2Boosters(args, true, true, true)).resolves.toBe(receipt);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("open_boosters_manga_slots_v1", args);
  });

  it.each(["42501", "PGRST202", "55000", "57014"])("ne change jamais de RPC Slots sur %s", async (code) => {
    const error = { code, message: "Erreur serveur" };
    rpc.mockResolvedValue({ data: null, error });
    await expect(openBeta2Boosters(args, true, true, true)).rejects.toBe(error);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("open_boosters_manga_slots_v1", args);
  });

  it("rejette le mode Slots sans les deux chapitres", async () => {
    await expect(openBeta2Boosters(args, true, false, true)).rejects.toThrow("Version Manga invalide.");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("rejette une reponse vide sans relancer le tirage", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await expect(openBeta2Boosters(args)).rejects.toThrow("Resultat du tirage indisponible.");
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it("ne contacte pas le serveur pour une quantite invalide", async () => {
    await expect(openBeta2Boosters({ ...args, _count: 2 })).rejects.toThrow("Quantite de boosters invalide.");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("ne contacte pas le serveur sans identifiant de transaction", async () => {
    await expect(openBeta2Boosters({ ...args, _request_id: "" })).rejects.toThrow("Identifiant de transaction obligatoire.");
    expect(rpc).not.toHaveBeenCalled();
  });
});


describe("Manga Awakening RPC ferme par defaut", () => {
  beforeEach(() => rpc.mockReset());
  it("route uniquement sur demande explicite", async () => {
    const receipt = { cards: [] }; rpc.mockResolvedValue({ data: receipt, error: null });
    await expect(openBeta2Boosters(args, true, true, true, true)).resolves.toBe(receipt);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("open_boosters_manga_awakening_v1", args);
  });
  it("ne replie pas le RPC si ferme", async () => {
    const error = { code: "42501" }; rpc.mockResolvedValue({ data: null, error });
    await expect(openBeta2Boosters(args, true, true, true, true)).rejects.toBe(error);
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it("refuse un pack non eligible", async () => {
    await expect(openBeta2Boosters({...args,_pack:"shonen"}, true, true, true, true)).rejects.toThrow();
    expect(rpc).not.toHaveBeenCalled();
  });
});
