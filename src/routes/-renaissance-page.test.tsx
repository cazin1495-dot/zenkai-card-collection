import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RenaissancePage } from "./-renaissance-page";
import { MANGA_METADATA, MANGA_EVEIL_METADATA, MANGA_APOTHEOSE_METADATA, MANGA_ETERNITE_METADATA } from "@/lib/manga-metadata";
import type { MangaCatalogue } from "@/lib/manga.beta2";

const state = vi.hoisted(() => ({
  session: { user: { id: "renaissance-test" } } as { user: { id: string } } | null,
  read: vi.fn(),
  quote: vi.fn(),
  manga: vi.fn(),
}));

vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ session: state.session }) }));
vi.mock("@/lib/manga.beta2", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/manga.beta2")>(),
  readMangaCatalogue: state.manga,
}));
vi.mock("@/lib/renaissance-state.beta2", () => ({
  RENAISSANCE_RARITIES: ["commune", "non_commune", "rare", "epique", "legendaire", "mythique"],
  renaissanceStateQuery: (id: string) => ({ queryKey: ["renaissance", id], queryFn: state.read }),
}));

vi.mock("@/lib/renaissance-quote-v5.beta2", () => ({ renaissanceQuoteV5Query: (id: string) => ({ queryKey: ["quote", id], queryFn: state.quote }) }));

const real = (niveau = 210, rang = 0, cycle = 17209, conditions = false) => ({
  rang_actuel: rang, rang_suivant: rang === 5 ? null : rang + 1, boosters_cycle: cycle, boosters_requis: rang === 5 ? null : [2000,3000,4000,5000,7500][rang]!, conditions_remplies: conditions,
  niveau, boosters_historiques: 17209, ventes_actives: 0, encheres_engagees: 0, echanges_en_cours: 0,
  collection: ["commune", "non_commune", "rare", "epique", "legendaire", "mythique"].map(rarete => ({ rarete, total: 100, possedees: 20 })),
});

const quoteSample = () => ({
  rang_actuel: 0, rang_suivant: 1, conditions_remplies: false,
  copies_total: 2, copies_sacrifiables: 1, copies_protegees: 1, copies_verrouillees: 0,
  zen_total: 4, zen_creditable: 4, zen_differe: 0, groupes: [],
  zen_prestige: 50000, bonus_boosters: 10, zen_total_v5: 50004,
  zen_creditable_v5: 30004, zen_differe_v5: 20000,
});

const mangaSample = (rank = 1): MangaCatalogue => ({
  enabled: true, rank,
  cards: MANGA_METADATA.map(card => ({ card, serial: null, issued: 0, packs: ["shonen" as const] })),
  eveil: {
    enabled: true, rank,
    cards: MANGA_EVEIL_METADATA.map(card => ({ card, serial: null, issued: 0, packs: ["shonen" as const] })),
  },
});

const clients: QueryClient[] = [];
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  return render(<QueryClientProvider client={client}><RenaissancePage /></QueryClientProvider>);
}

beforeEach(() => {
  state.session = { user: { id: "renaissance-test" } };
  state.read.mockReset();
  state.read.mockResolvedValue(real());
  state.quote.mockReset().mockResolvedValue(quoteSample());
  state.manga.mockReset().mockResolvedValue({ enabled: true, rank: 0, cards: [] });
});

afterEach(() => {
  cleanup();
  for (const client of clients.splice(0)) client.clear();
});

describe("Renaissance : aperçu sans transaction", () => {
  it("affiche le niveau réel et non un niveau fictif", async () => {
    mount();
    expect(await screen.findByText("210 / 350")).toBeVisible();
    expect(screen.getByRole("progressbar", { name: "Niveau vers la Renaissance" })).toHaveAttribute("aria-valuenow", "210");
    expect(screen.queryByText("Condition de niveau atteinte")).toBeNull();
    expect(screen.getByText("Rang personnel : 0")).toBeVisible();
  });

  it("ne permet aucune Renaissance même au niveau 350", async () => {
    state.read.mockResolvedValue(real(350));
    mount();
    expect(await screen.findByText("Condition de niveau atteinte")).toBeVisible();
    for (const roman of ["I", "II", "III", "IV", "V"]) {
      fireEvent.click(screen.getByRole("button", { name: new RegExp("^Ascension " + roman + " —") }));
      const button = screen.getByRole("button", { name: "Accomplir ma Renaissance" });
      expect(button).toBeDisabled();
      fireEvent.click(button);
      expect(screen.getByText("Rang personnel : 0")).toBeVisible();
    }
  });

  it("ne fabrique aucune progression sans session", () => {
    state.session = null;
    mount();
    expect(screen.getByText("Non chargé")).toBeVisible();
    expect(screen.queryByRole("progressbar", { name: "Niveau vers la Renaissance" })).toBeNull();
    expect(state.read).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Accomplir ma Renaissance" })).toBeDisabled();
  });

  it("ne fabrique aucune progression en cas d'erreur serveur", async () => {
    state.read.mockRejectedValue(new Error("Serveur indisponible"));
    mount();
    expect(await screen.findByText("Indisponible", { exact: true })).toBeVisible();
    expect(screen.queryByRole("progressbar", { name: "Niveau vers la Renaissance" })).toBeNull();
    expect(screen.getByRole("button", { name: "Accomplir ma Renaissance" })).toBeDisabled();
  });

  it.each([
    ["I", [25,20,15,10,5,2], 2000, 50000, 10, "0,01", "0,02"],
    ["II", [30,25,20,15,8,4], 3000, 100000, 20, "0,01", "0,02"],
    ["III", [40,35,25,20,12,6], 4000, 150000, 30, "0,01", "0,02"],
    ["IV", [50,45,35,30,18,10], 5000, 250000, 40, "0,01", "0,02"],
    ["V", [60,55,45,40,25,15], 7500, 500000, 50, "0,05", "0,10"],
  ] as const)("affiche les paramètres prévus du rang %s", async (roman, thresholds, boosters, zen, bonus, free, paid) => {
    mount();
    await screen.findByText("210 / 350");
    const selector = screen.getByRole("button", { name: new RegExp("^Ascension " + roman + " —") });
    fireEvent.click(selector);
    expect(selector).toHaveAttribute("aria-pressed", "true");
    const conditions = screen.getByRole("region", { name: "Conditions de Renaissance · " + roman });
    const rewards = screen.getByRole("region", { name: "Récompenses prévues · " + roman });
    const rarities = ["Communes", "Peu communes", "Rares", "Épiques", "Légendaires", "Mythiques"];
    rarities.forEach((rarity, index) => {
      const row = within(conditions).getByText(rarity, { selector: "dt" }).parentElement!;
      expect(within(row).getByText(thresholds[index] + " %")).toBeVisible();
      expect(within(row).getByText(thresholds[index]! <= 20 ? "Seuil atteint" : `${thresholds[index]! - 20} manquantes`)).toBeVisible();
      expect(within(row).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "20");
    });
    const boosterRow = within(conditions).getByText("Boosters du cycle").parentElement!;
    if (roman === "I") {
      expect(within(boosterRow).getByText(`${(17209).toLocaleString("fr-FR")} / ${boosters.toLocaleString("fr-FR")}`, { normalizer: value => value })).toBeVisible();
      expect(within(boosterRow).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2000");
      expect(within(conditions).queryByText("Non évalué")).toBeNull();
    } else {
      expect(within(boosterRow).getByText(boosters.toLocaleString("fr-FR"), { normalizer: value => value })).toBeVisible();
      expect(within(boosterRow).getByText("Non évalué")).toBeVisible();
      expect(within(conditions).getAllByText("Non évalué")).toHaveLength(1);
      expect(within(boosterRow).queryByRole("progressbar")).toBeNull();
    }
    expect(within(conditions).getByText((17209).toLocaleString("fr-FR"), { normalizer: value => value })).toBeVisible();
    expect(within(rewards).getByText(zen.toLocaleString("fr-FR"), { normalizer: (value) => value })).toBeVisible();
    expect(within(rewards).getByText(String(bonus))).toBeVisible();
    if (roman === "III" || roman === "IV") {
      const panel = screen.getByRole("region", { name: roman === "III" ? /Manga III/ : /Manga IV/ });
      expect(within(panel).getByText(`${free} % par booster classique compatible`, { exact: false })).toBeVisible();
      expect(within(panel).getByText(`${paid} % par booster Zenkai`, { exact: false })).toBeVisible();
      expect(within(panel).getByText(/Obtention d.sactiv.e/)).toBeVisible();
    } else {
      expect(screen.getByText(free + " %")).toBeVisible();
      expect(screen.getByText(paid + " %")).toBeVisible();
      expect(screen.getByText(/Aucune carte Manga garantie/)).toBeVisible();
      expect(screen.getByText(/Aucun tirage Manga au rang 0/)).toBeVisible();
    }
    expect(screen.getByRole("button", { name: "Accomplir ma Renaissance" })).toBeDisabled();
  });

  it("separe les 20 cartes par rang consulte sans changer le rang reel", async () => {
    state.read.mockResolvedValue(real(210, 1, 1200));
    state.manga.mockResolvedValue(mangaSample(1));
    mount();
    await screen.findByText("Rang personnel : I");
    const a = MANGA_METADATA[0]!;
    const e = MANGA_EVEIL_METADATA[0]!;
    await screen.findByText(e.name);
    const select = (roman: string) => fireEvent.click(screen.getByRole("button", { name: new RegExp("^Ascension " + roman + " —") }));
    const assertChapter = (label: string, cards: typeof MANGA_METADATA) => {
      const panel = screen.getByRole("region", { name: label });
      expect(within(panel).getAllByRole("article")).toHaveLength(20);
      for (const card of cards) expect(within(panel).getByRole("img", { name: card.name })).toBeVisible();
    };
    assertChapter("Collection Éveil Manga", MANGA_EVEIL_METADATA);
    expect(screen.queryByText(a.name)).toBeNull();
    expect(screen.getByText(/Atteins Renaissance II pour pouvoir obtenir/)).toBeVisible();
    expect(screen.getByText("Volume II · 20 illustrations sélectionnées")).toBeVisible();
    expect(screen.getByText("0,01 %")).toBeVisible();
    expect(screen.getByText("0,02 %")).toBeVisible();

    select("I");
    assertChapter("Collection Ascension Manga", MANGA_METADATA);
    expect(screen.queryByText(e.name)).toBeNull();
    expect(screen.getByText("Volume I · 20 illustrations sélectionnées")).toBeVisible();

    select("III");
    const apotheose = screen.getByRole("region", { name: /Manga III/ });
    expect(within(apotheose).getAllByRole("article")).toHaveLength(20);
    expect(screen.getAllByRole("article")).toHaveLength(20);
    for (const card of MANGA_APOTHEOSE_METADATA) {
      expect(within(apotheose).getByRole("img", { name: card.name })).toBeVisible();
    }
    expect(screen.queryByText(a.name)).toBeNull();
    expect(screen.queryByText(e.name)).toBeNull();
    expect(MANGA_APOTHEOSE_METADATA.reduce((sum, card) => sum + card.supplyLimit, 0)).toBe(1040);

    select("IV");
    const eternite = screen.getByRole("region", { name: /Manga IV/ });
    expect(within(eternite).getAllByRole("article")).toHaveLength(20);
    for (const card of MANGA_ETERNITE_METADATA) expect(within(eternite).getByRole("img", { name: card.name })).toBeVisible();
    expect(screen.queryByText(a.name)).toBeNull();
    expect(screen.queryByText(e.name)).toBeNull();
    for (const roman of ["V"]) {
      select(roman);
      expect(screen.getByText(a.name)).toBeVisible();
      expect(screen.getByText(e.name)).toBeVisible();
      expect(screen.getAllByRole("article")).toHaveLength(40);
    }

    select("II");
    assertChapter("Collection Éveil Manga", MANGA_EVEIL_METADATA);
    expect(screen.queryByText(a.name)).toBeNull();
    expect(screen.getByText("Rang personnel : I")).toBeVisible();
    expect(screen.getByRole("button", { name: "Accomplir ma Renaissance" })).toBeDisabled();
  });

  it("affiche la chance reelle Eveil au rang II atteint", async () => {
    state.read.mockResolvedValue(real(210, 2, 1200));
    state.manga.mockResolvedValue(mangaSample(2));
    mount();
    await screen.findByText("Rang personnel : II");
    fireEvent.click(screen.getByRole("button", { name: /^Ascension II —/ }));
    const panel = screen.getByRole("region", { name: "Collection Éveil Manga" });
    expect(await within(panel).findByText(MANGA_EVEIL_METADATA[0]!.name)).toBeVisible();
    expect(within(panel).getByText("Rang 2 · 0,01 % par booster classique éligible · 0,02 % par booster Zenkai.")).toBeVisible();
    expect(screen.queryByText(MANGA_METADATA[0]!.name)).toBeNull();
  });

  it("ne substitue pas Ascension si le catalogue Eveil est absent", async () => {
    state.read.mockResolvedValue(real(210, 1, 1200));
    const legacy = mangaSample(1);
    delete legacy.eveil;
    state.manga.mockResolvedValue(legacy);
    mount();
    expect(await screen.findByText("Catalogue Éveil Manga indisponible.")).toBeVisible();
    expect(screen.queryByText(MANGA_METADATA[0]!.name)).toBeNull();
    expect(screen.queryByRole("article")).toBeNull();
  });

  it("affiche les transactions bloquantes malgré les boosters atteints", async () => {
    state.read.mockResolvedValue({ ...real(350), ventes_actives: 1, encheres_engagees: 2, echanges_en_cours: 3 });
    mount();
    expect(await screen.findByText("Transactions en cours")).toBeVisible();
    expect(screen.getByText("Ventes : 1 · Enchères : 2 · Échanges : 3")).toBeVisible();
    expect(screen.getByText("Conditions du prochain rang non remplies")).toBeVisible();
    expect(screen.getByText("Objectif boosters atteint")).toBeVisible();
    expect(screen.getByRole("button", { name: "Accomplir ma Renaissance" })).toBeDisabled();
  });
  it("ouvre par défaut le prochain rang et affiche le cycle réel", async () => {
    state.read.mockResolvedValue(real(210, 1, 1200));
    mount();
    expect(await screen.findByText("Rang personnel : I")).toBeVisible();
    expect(screen.getByRole("button", { name: /^Ascension II —/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("progressbar", { name: "Boosters vers la Renaissance" })).toHaveAttribute("aria-valuenow", "1200");
    expect(screen.getByRole("progressbar", { name: "Boosters vers la Renaissance" })).toHaveAttribute("aria-valuemax", "3000");
    fireEvent.click(screen.getByRole("button", { name: /^Ascension III —/ }));
    expect(screen.queryByRole("progressbar", { name: "Boosters vers la Renaissance" })).toBeNull();
    expect(screen.queryByText("Conditions du prochain rang non remplies")).toBeNull();
  });
  it("affiche les conditions remplies sans autoriser le sacrifice", async () => {
    state.read.mockResolvedValue({ ...real(350,0,17209,true), collection: real().collection.map(row => ({ ...row, possedees: 100 })) });
    mount();
    expect(await screen.findByText("Conditions du prochain rang remplies")).toBeVisible();
    expect(screen.getByRole("button", { name: "Accomplir ma Renaissance" })).toBeDisabled();
  });
  it("ne propose aucune validation au rang V", async () => {
    state.read.mockResolvedValue(real(350,5,0));
    mount();
    expect(await screen.findByText("Rang personnel : V")).toBeVisible();
    expect(screen.getByText("Rang V atteint · aucune Renaissance supplémentaire.")).toBeVisible();
    expect(screen.queryByRole("progressbar", { name: "Boosters vers la Renaissance" })).toBeNull();
    expect(screen.queryByText("Conditions du prochain rang remplies")).toBeNull();
    expect(screen.getByRole("button", { name: "Accomplir ma Renaissance" })).toBeDisabled();
  });
  it("ne calcule pas de pourcentage sur un catalogue vide", async () => {
    const sample = real();
    sample.collection[0] = { rarete: "commune", total: 0, possedees: 0 };
    state.read.mockResolvedValue(sample);
    mount();
    await screen.findByText("210 / 350");
    expect(screen.queryByRole("progressbar", { name: "Collection Communes" })).toBeNull();
  });
  it("affiche le devis uniquement pour le prochain rang", async () => {
    mount();
    expect(await screen.findByText("Compensation estimée : 4 Zen")).toBeVisible();
    fireEvent.click(screen.getByRole("button", {name: /^Ascension II —/}));
    expect(screen.queryByText("Compensation estimée : 4 Zen")).toBeNull();
    expect(screen.getByRole("button", {name: "Accomplir ma Renaissance"})).toBeDisabled();
  });
  it("affiche les montants V5 du serveur sans autoriser la transaction", async () => {
    mount();
    const total = (50004).toLocaleString("fr-FR") + " Zen";
    await screen.findByText("Compensation estimée : 4 Zen");
    expect(screen.getByText("Zen de prestige")).toBeVisible();
    expect(screen.getByText("Boosters bonus de prestige").parentElement).toHaveTextContent("10");
    expect(within(screen.getByText("Total estimé").parentElement!).getByText(total, { normalizer: value => value })).toBeVisible();
    expect(within(screen.getByText("Zen différés (total)").parentElement!).getByText((20000).toLocaleString("fr-FR"), { normalizer: value => value })).toBeVisible();
    expect(screen.getByRole("button", { name: "Accomplir ma Renaissance" })).toBeDisabled();
  });
  it("affiche les favoris protégés du devis et leurs zéro Zen", async () => {
    state.quote.mockResolvedValue({
      ...quoteSample(),
      groupes: [
        { category: "favorite", rarity: "mythique", copies: 1, locked_copies: 0, zen: 0 },
        { category: "classic", rarity: "commune", copies: 1, locked_copies: 0, zen: 4 },
      ],
    });
    mount();
    const label = await screen.findByText("Favoris protégés");
    expect(label.parentElement).toHaveTextContent("1");
    expect(screen.getByText(/Un exemplaire par carte favorite protégée/)).toBeVisible();
    const row = screen.getByText("Favori protégé · mythique · 1 copies").parentElement!;
    expect(within(row).getByText("0 Zen")).toBeVisible();
  });
  it("ne promet aucune protection favorite absente du devis", async () => {
    mount();
    const label = await screen.findByText("Favoris protégés");
    expect(label.parentElement).toHaveTextContent("0");
    expect(screen.getByText("Aucune protection supplémentaire liée aux favoris dans ce devis serveur.")).toBeVisible();
  });
  it("ne montre pas un devis provenant d'un autre rang", async () => {
    state.quote.mockResolvedValue({ ...quoteSample(), rang_actuel: 1, rang_suivant: 2 });
    mount();
    expect(await screen.findByText("Devis indisponible ou incohérent.")).toBeVisible();
    expect(screen.queryByText("Total estimé")).toBeNull();
  });
  it("affiche la condition supplémentaire du devis même si V3 est éligible", async () => {
    state.read.mockResolvedValue(real(350,0,17209,true));
    mount();
    expect(await screen.findByText("Le devis serveur indique une condition supplémentaire non remplie.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Accomplir ma Renaissance" })).toBeDisabled();
  });
  it("masque le devis après un changement de compte", async () => {
    const view = mount();
    await screen.findByText("Compensation estimée : 4 Zen");
    state.session = { user: { id: "autre" } };
    state.read.mockImplementation(() => new Promise(() => {}));
    view.rerender(<QueryClientProvider client={clients[0]!}><RenaissancePage /></QueryClientProvider>);
    expect(screen.queryByText("Total estimé")).toBeNull();
    expect(screen.getByRole("button", { name: "Accomplir ma Renaissance" })).toBeDisabled();
  });
  it("recharge la progression sur demande", async () => {
    mount();
    await screen.findByText("210 / 350");
    state.read.mockResolvedValue(real(350));
    fireEvent.click(await screen.findByRole("button", { name: "Actualiser ma progression" }));
    expect(await screen.findByText("350 / 350")).toBeVisible();
    expect(state.read).toHaveBeenCalledTimes(2);
  });
  it("ne montre pas les données précédentes après un changement de compte", async () => {
    const view = mount();
    await screen.findByText("210 / 350");
    state.session = { user: { id: "autre" } };
    state.read.mockImplementation(() => new Promise(() => {}));
    view.rerender(<QueryClientProvider client={clients[0]!}><RenaissancePage /></QueryClientProvider>);
    expect(screen.queryByText("210 / 350")).toBeNull();
    expect(screen.queryByText("Rang personnel : 0")).toBeNull();
    expect(screen.queryByRole("progressbar", { name: "Boosters vers la Renaissance" })).toBeNull();
    expect(screen.queryByRole("progressbar", { name: "Collection Communes" })).toBeNull();
  });
});
