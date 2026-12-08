import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getPlayerProfile } from "@/lib/player-profile";
import { updateGuestState, getGuestCollection } from "@/lib/guest-collection";
import { getPlus, setPlus } from "@/lib/subscription";
import { BETA_END, claimBetaAccess } from "@/lib/beta";
import { PlayerProfileDialog } from "./PlayerProfile";

const fixtures = vi.hoisted(() => ({
  userId: null as string | null,
  accountRows: [] as {
    id: string;
    card_id: string;
    obtained_at: string;
    transcended: boolean;
    awaken_attempted: boolean;
  }[],
  cards: [
    {
      id: "guest",
      name: "Carte invitée",
      series: "Anime",
      rarity: "rare",
      title: "",
      description: "",
      sort_order: 0,
    },
    {
      id: "account",
      name: "Carte compte",
      series: "Autre",
      rarity: "mythique",
      title: "",
      description: "",
      sort_order: 1,
    },
  ],
  updateUser: vi.fn(),
  selectUsername: vi.fn(),
  insertUsername: vi.fn(),
  usernameEq: vi.fn(),
  error: vi.fn(),
}));
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({
    ready: true,
    session: fixtures.userId ? { user: { id: fixtures.userId } } : null,
  }),
}));
vi.mock("@/lib/queries", () => ({
  cardsQuery: { queryKey: ["cards"], queryFn: async () => fixtures.cards },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { updateUser: fixtures.updateUser },
    from: () => ({
      select: () => ({ eq: fixtures.usernameEq }),
      insert: fixtures.insertUsername,
    }),
  },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: fixtures.error } }));
vi.mock("@/components/AnimeCard", () => ({
  AnimeCard: ({ card, transcended }: { card: { name: string }; transcended: boolean }) => (
    <div>
      {card.name}
      {transcended ? " éveillée" : ""}
    </div>
  ),
}));

const row = (id: string, transcended = false) => ({
  id,
  card_id: id,
  transcended,
  awaken_attempted: false,
  obtained_at: "2026-01-01T00:00:00Z",
});
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PlayerProfileDialog />
    </QueryClientProvider>,
  );
}

describe("personnalisation du profil", () => {
  beforeEach(() => {
    localStorage.clear();
    fixtures.userId = null;
    fixtures.accountRows = [];
    vi.clearAllMocks();
    fixtures.selectUsername.mockResolvedValue({ data: null, error: null });
    fixtures.usernameEq.mockReturnValue({ maybeSingle: fixtures.selectUsername });
    fixtures.insertUsername.mockResolvedValue({ error: null });
    fixtures.updateUser.mockResolvedValue({ data: { user: null }, error: null });
    vi.spyOn(Date, "now").mockReturnValue(Date.parse(BETA_END) - 1000);
  });
  afterEach(() => vi.restoreAllMocks());

  it("ne réinitialise pas la progression si la confirmation est annulée", async () => {
    updateGuestState((state) => ({ state: { ...state, zen: 900 }, result: undefined }));
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Profil" }));
    await screen.findByText("Collection locale sur cet appareil");
    fireEvent.click(screen.getByRole("button", { name: "Réinitialiser ma progression Bêta (repartir de 0)" }));
    expect(confirm).toHaveBeenCalledOnce();
    expect(JSON.parse(localStorage.getItem("zenkai_guest_collection")!).zen).toBe(900);
  });

  it("indique que la réinitialisation d'un compte connecté est indisponible", async () => {
    fixtures.userId = "alice";
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Profil" }));
    await screen.findByText("Collection locale sur cet appareil");
    expect(screen.getByRole("button", { name: "Réinitialiser ma progression Bêta (repartir de 0)" })).toBeDisabled();
    expect(screen.getByText(/nécessite une prise en charge sécurisée côté serveur/)).toBeTruthy();
  });

  it("permet d'équiper le titre du pack de bienvenue bêta", async () => {
    claimBetaAccess("ZENKAI7", Date.parse(BETA_END) - 1);
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Profil" }));
    await screen.findByText("Collection locale sur cet appareil");
    const select = screen.getByLabelText("Titre équipé");
    expect(within(select).getByRole("option", { name: "Pionnier Bêta" })).toBeEnabled();
    fireEvent.change(select, { target: { value: "Pionnier Bêta" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le profil" }));
    expect(getPlayerProfile().equippedTitle).toBe("Pionnier Bêta");
  });

  it("choisit une carte locale pour l'avatar et la vitrine puis la retrouve à la réouverture", async () => {
    updateGuestState((state) => ({
      state: { ...state, rows: [row("guest", true)] },
      result: undefined,
    }));
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Profil" }));
    await screen.findByText("Collection locale sur cet appareil");
    expect(screen.getAllByRole("button", { name: /Modifier emplacement/ })).toHaveLength(8);
    fireEvent.change(screen.getByLabelText("Pseudo"), { target: { value: "Alice" } });
    const frameSelect = screen.getByLabelText("Cadre d'avatar");
    expect(within(frameSelect).getByRole("option", { name: /Arc-en-Ciel Transcendance/ })).toBeEnabled();
    fireEvent.change(frameSelect, { target: { value: "classic:rainbow" } });
    fireEvent.click(screen.getByRole("button", { name: "Changer d'avatar" }));
    const avatarSelector = screen.getByRole("dialog", { name: "Choisir un avatar" });
    expect(within(avatarSelector).getByText("Carte compte")).toBeTruthy();
    fireEvent.click(within(avatarSelector).getByRole("button", { name: /Carte invitée/ }));
    fireEvent.click(screen.getByRole("button", { name: "Modifier emplacement 1" }));
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "Choisir une carte pour la vitrine" })).getByRole(
        "button",
        { name: /Carte invitée/ },
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Modifier emplacement 8" }));
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "Choisir une carte pour la vitrine" })).getByRole(
        "button",
        { name: /Carte invitée/ },
      ),
    );
    expect(screen.getAllByText("Carte invitée éveillée")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le profil" }));
    expect(getPlayerProfile()).toMatchObject({
      username: "Alice",
      avatarCardId: "guest",
      avatarFrame: "rainbow",
      showcaseCardIds: ["guest", null, null, null, null, null, null, "guest"],
    });
    fireEvent.click(screen.getByRole("button", { name: "Profil" }));
    expect(await screen.findByDisplayValue("Alice")).toBeTruthy();
    expect(screen.getAllByText("Carte invitée éveillée")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Retirer carte 8" }));
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le profil" }));
    expect(getPlayerProfile().showcaseCardIds).toEqual([
      "guest",
      null,
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
  });

   it("utilise la collection locale même connecté et synchronise le pseudo personnalisé", async () => {
    fixtures.userId = "alice";
    updateGuestState((state) => ({
      state: { ...state, rows: [row("guest"), row("account")] },
      result: undefined,
    }));
    localStorage.setItem(
      "zenkai_player_profile",
      JSON.stringify({
        username: "Alice",
        bio: "",
        banner: "solar",
        avatarCardId: "guest",
        avatarFrame: "steel",
        equippedTitle: "Novice Zenkai",
        showcaseCardIds: [null, null, null, null, null, null, null, null],
      }),
    );
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Profil" }));
    await screen.findByText("Collection locale sur cet appareil");
    await waitFor(() => expect(screen.getByLabelText("Pseudo")).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Changer d'avatar" }));
    const selector = screen.getByRole("dialog", { name: "Choisir un avatar" });
    expect(await within(selector).findByText("Carte invitée")).toBeTruthy();
    expect(within(selector).getByText("Carte compte")).toBeTruthy();
    fireEvent.click(within(selector).getByRole("button", { name: /Carte compte/ }));
    fireEvent.change(screen.getByLabelText("Pseudo"), { target: { value: "Alice perso" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le profil" }));
    await waitFor(() => expect(fixtures.insertUsername).toHaveBeenCalledWith({
      user_id: "alice", username: "Alice perso", locked: true,
    }));
    await waitFor(() => expect(fixtures.updateUser).toHaveBeenCalledWith({
      data: { username: "Alice perso" },
    }));
    expect(getPlayerProfile()).toMatchObject({
      username: "Alice perso",
      lockedUsername: { userId: "alice", username: "Alice perso" },
      avatarCardId: "account",
      showcaseCardIds: [null, null, null, null, null, null, null, null],
    });
  });

    it("affiche le pseudo serveur comme définitif et permet de modifier le reste du profil", async () => {
      fixtures.userId = "alice";
      fixtures.selectUsername.mockResolvedValue({ data: { username: "Alice unique" }, error: null });
      mount();
      fireEvent.click(screen.getByRole("button", { name: "Profil" }));
      expect(await screen.findByDisplayValue("Alice unique")).toBeDisabled();
      expect(fixtures.usernameEq).toHaveBeenCalledWith("user_id", "alice");
      expect(screen.getByText("🔒 Pseudo définitif")).toBeTruthy();
      fireEvent.change(screen.getByLabelText("Bio"), { target: { value: "Salut" } });
      fireEvent.click(screen.getByRole("button", { name: "Enregistrer le profil" }));
      await waitFor(() => expect(getPlayerProfile().bio).toBe("Salut"));
      expect(getPlayerProfile().lockedUsername).toEqual({ userId: "alice", username: "Alice unique" });
      expect(fixtures.insertUsername).not.toHaveBeenCalled();
      expect(fixtures.updateUser).not.toHaveBeenCalled();
    });

    it("refuse un pseudo déjà pris sans verrouiller le profil local", async () => {
      fixtures.userId = "alice";
      fixtures.insertUsername.mockResolvedValue({ error: { code: "23505", message: "duplicate" } });
      mount();
      fireEvent.click(screen.getByRole("button", { name: "Profil" }));
      await waitFor(() => expect(screen.getByLabelText("Pseudo")).toBeEnabled());
      expect(screen.getByText(/Attention : ton pseudo est définitif/)).toBeTruthy();
      fireEvent.change(screen.getByLabelText("Pseudo"), { target: { value: " Bob " } });
      fireEvent.click(screen.getByRole("button", { name: "Enregistrer le profil" }));
      await waitFor(() => expect(fixtures.error).toHaveBeenCalledWith(expect.stringContaining("déjà pris")));
      expect(fixtures.insertUsername).toHaveBeenCalledWith({ user_id: "alice", username: "Bob", locked: true });
      expect(getPlayerProfile().lockedUsername).toBeUndefined();
      expect(fixtures.updateUser).not.toHaveBeenCalled();
    });

    it("bloque la validation si le pseudo ne peut pas être vérifié", async () => {
      fixtures.userId = "alice";
      fixtures.selectUsername.mockResolvedValue({ data: null, error: { message: "hors ligne" } });
      mount();
      fireEvent.click(screen.getByRole("button", { name: "Profil" }));
      expect(await screen.findByRole("alert")).toHaveTextContent("Impossible de vérifier ton pseudo définitif");
      expect(screen.getByLabelText("Pseudo")).toBeDisabled();
      expect(screen.getByRole("button", { name: "Enregistrer le profil" })).toBeDisabled();
      expect(fixtures.insertUsername).not.toHaveBeenCalled();
    });

    it("respecte le verrou local uniquement pour le compte concerné", async () => {
      fixtures.userId = "alice";
      localStorage.setItem("zenkai_player_profile", JSON.stringify({
        ...getPlayerProfile(), username: "Ancien", lockedUsername: { userId: "bob", username: "Bob" },
      }));
      mount();
      fireEvent.click(screen.getByRole("button", { name: "Profil" }));
      await waitFor(() => expect(screen.getByLabelText("Pseudo")).toBeEnabled());
      expect(screen.getByLabelText("Pseudo")).toHaveValue("");
      expect(screen.queryByText("Bob")).toBeNull();
    });

    it("resynchronise en base un pseudo déjà verrouillé localement pour ce compte", async () => {
      fixtures.userId = "alice";
      localStorage.setItem("zenkai_player_profile", JSON.stringify({
        ...getPlayerProfile(), username: "Alice", lockedUsername: { userId: "alice", username: "Alice" },
      }));
      mount();
      fireEvent.click(screen.getByRole("button", { name: "Profil" }));
      expect(await screen.findByDisplayValue("Alice")).toBeDisabled();
      await waitFor(() => expect(screen.getByRole("button", { name: "Enregistrer le profil" })).toBeEnabled());
      fireEvent.click(screen.getByRole("button", { name: "Enregistrer le profil" }));
      await waitFor(() => expect(fixtures.insertUsername).toHaveBeenCalledWith({
        user_id: "alice", username: "Alice", locked: true,
      }));
      expect(fixtures.updateUser).toHaveBeenCalledWith({ data: { username: "Alice" } });
    });

    it("conserve le verrou et signale une erreur de synchronisation du compte", async () => {
      fixtures.userId = "alice";
      fixtures.updateUser.mockResolvedValue({ error: { message: "hors ligne" } });
      mount();
      fireEvent.click(screen.getByRole("button", { name: "Profil" }));
      await waitFor(() => expect(screen.getByLabelText("Pseudo")).toBeEnabled());
      fireEvent.change(screen.getByLabelText("Pseudo"), { target: { value: "Alice unique" } });
      fireEvent.click(screen.getByRole("button", { name: "Enregistrer le profil" }));
      await waitFor(() => expect(fixtures.error).toHaveBeenCalledWith(expect.stringContaining("synchronisation du compte impossible")));
      expect(getPlayerProfile().lockedUsername).toEqual({ userId: "alice", username: "Alice unique" });
    });
  it("garde un avatar du catalogue même si sa carte est retirée de la collection", async () => {
    updateGuestState((state) => ({
      state: { ...state, rows: [row("guest")] },
      result: undefined,
    }));
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Profil" }));
    await screen.findByText("Collection locale sur cet appareil");
    fireEvent.click(screen.getByRole("button", { name: "Changer d'avatar" }));
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "Choisir un avatar" })).getByRole("button", {
        name: /Carte invitée/,
      }),
    );
    act(() => {
      updateGuestState((state) => ({ state: { ...state, rows: [] }, result: undefined }));
    });
    expect(screen.queryByText(/Cet avatar n'appartient plus/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le profil" }));
    expect(getPlayerProfile().avatarCardId).toBe("guest");
  });

  it.each([
    ["free", 0],
    ["plus", 5],
    ["premium", 10],
    ["ultimate", 15],
  ] as const)("débloque les avatars Transcendance du palier %s", async (tier, count) => {
    fixtures.userId = "alice";
    fixtures.selectUsername.mockResolvedValue({
      data: { username: "Alice" }, error: null,
    });

    setPlus("alice", false, { tier });
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Profil" }));
    await screen.findByDisplayValue("Alice");

    fireEvent.click(screen.getByRole("button", { name: "Changer d'avatar" }));
    const selector = screen.getByRole("dialog", { name: "Choisir un avatar" });

    await waitFor(() => {
      expect(within(selector).queryAllByText("✦ Transcendance · Abonnement")).toHaveLength(count);
    });

    expect(getGuestCollection()).toHaveLength(0);
  });

  it("synchronise les avatars exclusifs et retire leur accès après désactivation", async () => {
    fixtures.userId = "alice";
    fixtures.selectUsername.mockResolvedValue({
      data: { username: "Alice" }, error: null,
    });

    setPlus("alice", false, { tier: "ultimate" });
    setPlus("alice", false, { avatar: "jinwoo" });
    mount();

    fireEvent.click(screen.getByRole("button", { name: "Profil" }));
    await screen.findByRole("img", { name: /Avatar.*Jinwoo/i });

    fireEvent.click(screen.getByRole("button", { name: "Changer d'avatar" }));
    const selector = screen.getByRole("dialog", { name: "Choisir un avatar" });
    fireEvent.click(within(selector).getByRole("button", { name: /Kirua.*Godspeed/i }));

    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le profil" }));
    await waitFor(() => {
      expect(getPlus("alice", false).avatar).toBe("kirua");
    });

    act(() => {
      setPlus("alice", false, { tier: "free" });
    });

    expect(getPlus("alice", false).avatar).toBe("kirua");
    expect(getGuestCollection()).toHaveLength(0);
  });


  it("verrouille les cosmetiques non obtenus", async () => {
    mount();

    fireEvent.click(screen.getByRole("button", {
      name: "Profil",
    }));

    await screen.findByText("Collection locale sur cet appareil");

    const section = screen.getByRole("region", {
      name: "Personnalisation du profil",
    });

    expect(within(section).getAllByRole("combobox", { name: "Cadre d'avatar" })).toHaveLength(1);
    expect(within(section).getAllByRole("combobox", { name: "Bannière" })).toHaveLength(1);
    const options = section.querySelectorAll('optgroup[label="Progression et récompenses"] option');
    expect(options).toHaveLength(18);
    for (const option of options) expect(option).toBeDisabled();

    const details = section.querySelector("details");
    expect(details).toBeTruthy();
    expect(details).not.toHaveAttribute("open");
    expect(within(section).getByText(/Voir les récompenses verrouillées/)).toBeTruthy();
    const frameSelect = within(section).getByLabelText("Cadre d'avatar");
    expect(within(frameSelect).getByRole("option", { name: /Classique.*Acier/ })).toBeEnabled();
    expect(within(frameSelect).getByRole("option", { name: /Arc-en-Ciel Transcendance/ })).toBeDisabled();
    fireEvent.change(frameSelect, { target: { value: "classic:rainbow" } });
    expect(frameSelect).toHaveValue("classic:steel");

    fireEvent.change(
      within(section).getByLabelText("Cadre d'avatar"),
      { target: { value: "cadre_ultime" } }
    );

    expect(within(section).getByLabelText(
      "Cadre d'avatar"
    )).toHaveValue("classic:steel");

    expect(document.querySelector(
      ".profile-frame-cadre_ultime"
    )).toBeNull();
  });

  it("equipe et sauvegarde les quatre categories de cosmetiques", async () => {
    updateGuestState(state => ({
      state: {
        ...state,
        levelRewards: {
          lastRewardedLevel: 1,
          boosters: {},
          cosmetics: [
            "cadre_or",
            "aura_cosmique",
            "couronne",
            "banniere_divinite",
          ],
          showcaseSlots: 0,
        },
      },
      result: undefined,
    }));

    mount();

    fireEvent.click(screen.getByRole("button", {
      name: "Profil",
    }));

    await screen.findByText("Collection locale sur cet appareil");

    const section = screen.getByRole("region", { name: "Personnalisation du profil" });
    const unlockedSpecial = section.querySelectorAll('optgroup[label="Progression et récompenses"] option:not(:disabled)');
    expect(unlockedSpecial).toHaveLength(4);

    const selections = [
      ["Cadre d'avatar", "cadre_or"],
      ["Aura", "aura_cosmique"],
      ["Couronne", "couronne"],
      ["Bannière", "banniere_divinite"],
    ];

    for (const [label, value] of selections) {
      fireEvent.change(screen.getByLabelText(label!), {
        target: { value },
      });
    }

    expect(document.querySelector(
      ".profile-frame-cadre_or"
    )).toBeTruthy();

    expect(document.querySelector(
      ".profile-aura-aura_cosmique"
    )).toBeTruthy();

    expect(document.querySelector(
      ".profile-crown-couronne"
    )).toBeTruthy();

    expect(document.querySelector(
      ".profile-banner-banniere_divinite"
    )).toBeTruthy();

    expect(getPlayerProfile().equippedCosmetics)
      .toBeUndefined();

    fireEvent.click(screen.getByRole("button", {
      name: "Enregistrer le profil",
    }));

    expect(getPlayerProfile().equippedCosmetics).toEqual({
      frame: "cadre_or",
      aura: "aura_cosmique",
      crown: "couronne",
      banner: "banniere_divinite",
    });

    fireEvent.click(screen.getByRole("button", {
      name: "Profil",
    }));

    await screen.findByText("Collection locale sur cet appareil");

    for (const [label, value] of selections) {
      expect(screen.getByLabelText(label!)).toHaveValue(value);
    }

    for (const [label] of selections) {
      const value = label === "Cadre d'avatar" ? "classic:steel" : label === "Bannière" ? "classic:solar" : "";
      fireEvent.change(screen.getByLabelText(label!), {
        target: { value },
      });
    }

    expect(document.querySelector(
      ".profile-frame-steel"
    )).toBeTruthy();

    expect(document.querySelector(
      ".profile-progression-aura"
    )).toBeNull();

    expect(document.querySelector(
      ".profile-progression-crown"
    )).toBeNull();

    expect(document.querySelector(
      ".profile-progression-banner"
    )).toBeNull();

    fireEvent.click(screen.getByRole("button", {
      name: "Enregistrer le profil",
    }));

    expect(getPlayerProfile().equippedCosmetics).toEqual({});
  });

  it.each([0, 1, 2, 3, 4])(
    "affiche et sauvegarde la vitrine avec %s extensions",
    async extra => {
      updateGuestState(state => ({
        state: {
          ...state,
          rows: [row("guest")],
          levelRewards: {
            lastRewardedLevel: 1,
            boosters: {},
            cosmetics: [],
            showcaseSlots: extra,
          },
        },
        result: undefined,
      }));

      mount();

      fireEvent.click(screen.getByRole("button", {
        name: "Profil",
      }));

      await screen.findByText("Collection locale sur cet appareil");

      const capacity = 8 + extra;

      expect(screen.getAllByRole("button", {
        name: /Modifier emplacement/,
      })).toHaveLength(capacity);

      expect(screen.getByText(
        `${capacity} / 12 emplacements disponibles`
      )).toBeTruthy();

      fireEvent.click(screen.getByRole("button", {
        name: `Modifier emplacement ${capacity}`,
      }));

      const dialog = screen.getByRole("dialog", {
        name: "Choisir une carte pour la vitrine",
      });

      fireEvent.click(within(dialog).getByRole("button", {
        name: /Carte invitée/,
      }));

      fireEvent.click(screen.getByRole("button", {
        name: "Enregistrer le profil",
      }));

      expect(getPlayerProfile().showcaseCardIds)
        .toHaveLength(capacity);

      expect(getPlayerProfile().showcaseCardIds.at(-1))
        .toBe("guest");

      fireEvent.click(screen.getByRole("button", {
        name: "Profil",
      }));

      await screen.findByText("Collection locale sur cet appareil");

      expect(screen.getByRole("button", {
        name: `Retirer carte ${capacity}`,
      })).toBeTruthy();
    }
  );

  it("actualise les recompenses pendant que le profil est ouvert", async () => {
    mount();

    fireEvent.click(screen.getByRole("button", {
      name: "Profil",
    }));

    await screen.findByText("Collection locale sur cet appareil");

    expect(screen.getAllByRole("button", {
      name: /Modifier emplacement/,
    })).toHaveLength(8);

    act(() => {
      updateGuestState(state => ({
        state: {
          ...state,
          levelRewards: {
            lastRewardedLevel: 1,
            boosters: {},
            cosmetics: ["cadre_argent"],
            showcaseSlots: 1,
          },
        },
        result: undefined,
      }));
    });

    await waitFor(() => {
      expect(screen.getAllByRole("button", {
        name: /Modifier emplacement/,
      })).toHaveLength(9);
    });

    const select = screen.getByLabelText("Cadre d'avatar");

    expect(within(select).getByRole("option", {
      name: "Cadre Argent",
    })).toBeEnabled();

    fireEvent.change(select, {
      target: { value: "cadre_argent" },
    });

    expect(document.querySelector(
      ".profile-frame-cadre_argent"
    )).toBeTruthy();
  });


  it("personnalise la banniere et conserve les choix", async () => {
    updateGuestState(state => ({
      state: {
        ...state,
        levelRewards: {
          lastRewardedLevel: 1,
          boosters: {},
          cosmetics: [
            "banniere_personnalisable",
            "banniere_divinite",
          ],
          showcaseSlots: 0,
        },
      },
      result: undefined,
    }));

    mount();

    fireEvent.click(screen.getByRole("button", {
      name: "Profil",
    }));

    await screen.findByText("Collection locale sur cet appareil");

    expect(screen.queryByRole("region", {
      name: "Éditeur de bannière",
    })).toBeNull();

    fireEvent.change(
      screen.getByLabelText("Bannière"),
      { target: { value: "banniere_personnalisable" } }
    );

    const editor = screen.getByRole("region", {
      name: "Éditeur de bannière",
    });

    fireEvent.click(within(editor).getByRole("button", {
      name: "Couleur principale #065f46",
    }));

    fireEvent.click(within(editor).getByRole("button", {
      name: "Couleur secondaire #111111",
    }));

    fireEvent.change(
      within(editor).getByLabelText("Direction du dégradé"),
      { target: { value: "180" } }
    );

    fireEvent.change(
      within(editor).getByLabelText("Motif décoratif"),
      { target: { value: "geometry" } }
    );

    const banner = document.querySelector<HTMLElement>(
      ".profile-banner-banniere_personnalisable"
    );

    expect(banner).toBeTruthy();

    expect(banner?.style.getPropertyValue(
      "--profile-banner-gradient"
    )).toBe(
      "linear-gradient(180deg, #065f46, #111111)"
    );

    const preview = within(editor).getByLabelText(
      "Aperçu de la bannière personnalisée"
    );

    expect(preview.style.getPropertyValue(
      "--profile-banner-gradient"
    )).toBe(
      "linear-gradient(180deg, #065f46, #111111)"
    );

    expect(banner?.querySelector(
      ".profile-banner-pattern-geometry"
    )).toBeTruthy();

    expect(getPlayerProfile().customBanner)
      .toBeUndefined();

    fireEvent.click(screen.getByRole("button", {
      name: "Enregistrer le profil",
    }));

    const expected = {
      primary: "#065f46",
      secondary: "#111111",
      angle: 180,
      pattern: "geometry",
    };

    expect(getPlayerProfile().customBanner)
      .toEqual(expected);

    fireEvent.click(screen.getByRole("button", {
      name: "Profil",
    }));

    await screen.findByText("Collection locale sur cet appareil");

    expect(screen.getByLabelText("Direction du dégradé"))
      .toHaveValue("180");

    expect(screen.getByLabelText("Motif décoratif"))
      .toHaveValue("geometry");

    fireEvent.change(
      screen.getByLabelText("Bannière"),
      { target: { value: "banniere_divinite" } }
    );

    expect(screen.queryByRole("region", {
      name: "Éditeur de bannière",
    })).toBeNull();

    fireEvent.click(screen.getByRole("button", {
      name: "Enregistrer le profil",
    }));

    expect(getPlayerProfile().customBanner)
      .toEqual(expected);

    fireEvent.click(screen.getByRole("button", {
      name: "Profil",
    }));

    await screen.findByText("Collection locale sur cet appareil");

    fireEvent.change(
      screen.getByLabelText("Bannière"),
      { target: { value: "banniere_personnalisable" } }
    );

    expect(screen.getByLabelText("Motif décoratif"))
      .toHaveValue("geometry");

    fireEvent.click(screen.getByRole("button", {
      name: "Réinitialiser la bannière",
    }));

    expect(screen.getByLabelText("Motif décoratif"))
      .toHaveValue("stars");

    fireEvent.click(screen.getByRole("button", {
      name: "Enregistrer le profil",
    }));

    expect(getPlayerProfile().customBanner).toEqual({
      primary: "#581c87",
      secondary: "#0f172a",
      angle: 135,
      pattern: "stars",
    });
  });


  it("fusionne les choix classiques et speciaux sans perdre les droits ni le decor personnalise", async () => {
    updateGuestState(state => ({
      state: {
        ...state,
        rows: [row("guest", true)],
        levelRewards: {
          lastRewardedLevel: 1,
          boosters: {},
          cosmetics: ["cadre_or", "banniere_personnalisable"],
          showcaseSlots: 0,
        },
      },
      result: undefined,
    }));
    const customBanner = { primary: "#065f46", secondary: "#111111", angle: 180, pattern: "geometry" };
    localStorage.setItem("zenkai_player_profile", JSON.stringify({
      ...getPlayerProfile(),
      avatarFrame: "steel",
      banner: "solar",
      equippedCosmetics: { frame: "cadre_or", banner: "banniere_personnalisable" },
      customBanner,
    }));
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Profil" }));
    await screen.findByText("Collection locale sur cet appareil");
    expect(screen.getByLabelText("Cadre d'avatar")).toHaveValue("cadre_or");
    expect(screen.getByLabelText("Bannière")).toHaveValue("banniere_personnalisable");
    expect(document.querySelector(".profile-frame-cadre_or")).toBeTruthy();
    expect(document.querySelector(".profile-banner-banniere_personnalisable")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Cadre d'avatar"), { target: { value: "classic:rainbow" } });
    fireEvent.change(screen.getByLabelText("Bannière"), { target: { value: "classic:cosmic" } });
    expect(document.querySelector(".profile-frame-rainbow")).toBeTruthy();
    expect(document.querySelector(".profile-frame-progression")).toBeNull();
    expect(document.querySelector(".profile-progression-banner")).toBeNull();
    expect(screen.queryByRole("region", { name: "Éditeur de bannière" })).toBeNull();
    expect(getPlayerProfile().equippedCosmetics).toEqual({ frame: "cadre_or", banner: "banniere_personnalisable" });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le profil" }));
    expect(getPlayerProfile()).toMatchObject({ avatarFrame: "rainbow", banner: "cosmic", equippedCosmetics: {}, customBanner });
    expect(getPlayerProfile().equippedCosmetics).toEqual({});

    fireEvent.click(screen.getByRole("button", { name: "Profil" }));
    await screen.findByText("Collection locale sur cet appareil");
    expect(screen.getByLabelText("Cadre d'avatar")).toHaveValue("classic:rainbow");
    expect(screen.getByLabelText("Bannière")).toHaveValue("classic:cosmic");
    expect(within(screen.getByLabelText("Cadre d'avatar")).getByRole("option", { name: "Cadre Or" })).toBeEnabled();
    expect(within(screen.getByLabelText("Bannière")).getByRole("option", { name: "Bannière personnalisable" })).toBeEnabled();
    fireEvent.change(screen.getByLabelText("Cadre d'avatar"), { target: { value: "cadre_or" } });
    fireEvent.change(screen.getByLabelText("Bannière"), { target: { value: "banniere_personnalisable" } });
    expect(screen.getByLabelText("Motif décoratif")).toHaveValue("geometry");
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer le profil" }));
    expect(getPlayerProfile()).toMatchObject({ avatarFrame: "rainbow", banner: "cosmic", equippedCosmetics: { frame: "cadre_or", banner: "banniere_personnalisable" }, customBanner });
    expect(getGuestCollection()).toHaveLength(1);
  });

  it("retire les cosmetiques devenus indisponibles", async () => {
    localStorage.setItem(
      "zenkai_player_profile",
      JSON.stringify({
        ...getPlayerProfile(),
        equippedCosmetics: {
          frame: "cadre_or",
          aura: "aura_cosmique",
          crown: "couronne",
          banner: "banniere_divinite",
        },
      })
    );

    mount();

    fireEvent.click(screen.getByRole("button", {
      name: "Profil",
    }));

    await screen.findByText("Collection locale sur cet appareil");

    expect(document.querySelector(
      ".profile-frame-cadre_or"
    )).toBeNull();

    expect(document.querySelector(
      ".profile-progression-aura"
    )).toBeNull();

    expect(document.querySelector(
      ".profile-progression-crown"
    )).toBeNull();

    expect(document.querySelector(
      ".profile-progression-banner"
    )).toBeNull();

    fireEvent.click(screen.getByRole("button", {
      name: "Enregistrer le profil",
    }));

    expect(getPlayerProfile().equippedCosmetics)
      .toEqual({});
  });

  it.each([false, true])(
    "respecte la confirmation de retrait de vitrine : %s",
    async accepted => {
      updateGuestState(state => ({
        state: {
          ...state,
          rows: [row("guest")],
        },
        result: undefined,
      }));

      const original = {
        ...getPlayerProfile(),
        showcaseCardIds: [
          null, null, null, null,
          null, null, null, null,
          null, null, null, "guest",
        ],
      };

      localStorage.setItem(
        "zenkai_player_profile",
        JSON.stringify(original)
      );

      const confirmation = vi.spyOn(
        window, "confirm"
      ).mockReturnValue(accepted);

      mount();

      fireEvent.click(screen.getByRole("button", {
        name: "Profil",
      }));

      await screen.findByText("Collection locale sur cet appareil");

      expect(screen.getAllByRole("button", {
        name: /Modifier emplacement/,
      })).toHaveLength(8);

      fireEvent.click(screen.getByRole("button", {
        name: "Modifier emplacement 1",
      }));

      fireEvent.click(within(screen.getByRole("dialog", {
        name: "Choisir une carte pour la vitrine",
      })).getByRole("button", {
        name: /Carte invitée/,
      }));

      fireEvent.click(screen.getByRole("button", {
        name: "Enregistrer le profil",
      }));

      expect(confirmation).toHaveBeenCalledOnce();

      if (accepted) {
        expect(getPlayerProfile().showcaseCardIds)
          .toEqual([
            "guest", null, null, null,
            null, null, null, null,
          ]);
      } else {
        expect(getPlayerProfile()).toEqual(original);
      }

      expect(getGuestCollection()).toHaveLength(1);
    }
  );

  it("retire les extensions vides sans confirmation", async () => {
    localStorage.setItem(
      "zenkai_player_profile",
      JSON.stringify({
        ...getPlayerProfile(),
        showcaseCardIds: Array(12).fill(null),
      })
    );

    const confirmation = vi.spyOn(
      window, "confirm"
    ).mockReturnValue(false);

    mount();

    fireEvent.click(screen.getByRole("button", {
      name: "Profil",
    }));

    await screen.findByText("Collection locale sur cet appareil");

    fireEvent.click(screen.getByRole("button", {
      name: "Enregistrer le profil",
    }));

    expect(confirmation).not.toHaveBeenCalled();

    expect(getPlayerProfile().showcaseCardIds)
      .toHaveLength(8);
  });

  it.each([false, true])(
    "respecte la confirmation de retrait de personnalisation : %s",
    async accepted => {
      const original = {
        ...getPlayerProfile(),
        equippedCosmetics: {
          banner: "banniere_personnalisable",
        },
        customBanner: {
          primary: "#065f46",
          secondary: "#111111",
          angle: 180,
          pattern: "geometry",
        },
      };

      localStorage.setItem(
        "zenkai_player_profile",
        JSON.stringify(original)
      );

      const confirmation = vi.spyOn(
        window, "confirm"
      ).mockReturnValue(accepted);

      mount();

      fireEvent.click(screen.getByRole("button", {
        name: "Profil",
      }));

      await screen.findByText("Collection locale sur cet appareil");

      expect(screen.queryByRole("region", {
        name: "Éditeur de bannière",
      })).toBeNull();

      fireEvent.click(screen.getByRole("button", {
        name: "Enregistrer le profil",
      }));

      expect(confirmation).toHaveBeenCalledOnce();

      if (accepted) {
        expect(getPlayerProfile().customBanner)
          .toBeUndefined();

        expect(getPlayerProfile().equippedCosmetics)
          .toEqual({});
      } else {
        expect(getPlayerProfile()).toEqual(original);
      }
    }
  );

});


 // Simulation des abonnements apres la beta.
 // Le verrou reel reste actif dans le code de production.
vi.mock("@/lib/subscription-policy", () => ({
  SUBSCRIPTIONS_ENABLED: true,
}));
