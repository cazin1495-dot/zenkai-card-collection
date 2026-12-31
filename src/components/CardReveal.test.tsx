import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { CardReveal } from "./CardReveal";
import * as sfx from "@/lib/sfx";
import { CARD_BACK_BY_PACK, type PulledCard } from "@/lib/cards";
import { MANGA_METADATA, mangaImage } from "@/lib/manga-metadata";
import type { MangaIssue } from "@/lib/manga.beta2";
import { sortBoosterCardsByRarity } from "@/lib/booster-order";
import { CUSTOM_TRANSCENDANCE_CARDS, customTranscendanceAsCard } from "@/lib/transcendance-cards";
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: vi.fn() } }));

const cards: PulledCard[] = [
  { id: "riku", name: "Riku Tanaka", title: "Lycéen épéiste", rarity: "commune" as const, description: "", sort_order: 1 },
  { id: "kaito", name: "Kaito Ren", title: "Samouraï", rarity: "rare" as const, description: "", sort_order: 5 },
  { id: "ryujin", name: "Ryujin", title: "Dieu-dragon", rarity: "legendaire" as const, description: "", sort_order: 10 },
].map((card, i) => ({ userCardId: `uc-${i}`, card }));

describe("booster reveal one card at a time", () => {
  afterEach(() => {
    localStorage.removeItem("zenkai:favorite-cards");
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("reveals the Gon exclusive with Transcendance effects", () => {
    const gon = CUSTOM_TRANSCENDANCE_CARDS.find((card) => card.id === "trans-gon");
    if (!gon) throw new Error("Gon Transcendance absent.");
    const { container } = render(<CardReveal cards={[{ userCardId: "gon", card: customTranscendanceAsCard(gon), customTranscendance: true }]} onDone={() => {}} />);
    expect(container.querySelector(".card-reveal-transcendence")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByRole("img", { name: gon.name })).toHaveAttribute("src", "/gon%20adulte.webp");
    expect(container.querySelector("svg[data-transcend-frame]")).toBeTruthy();
    expect(container.querySelector(".zenkai-transcendance-card")).toBeTruthy();
    expect(container.querySelector(".zenkai-transcendance-holo")).toBeNull();
    expect(container.querySelectorAll(".transcendance-sparkles-overlay")).toHaveLength(1);
    expect(container.querySelector(".relic-seal")).toBeTruthy();
    expect(container.querySelector(".holo-prism")).toBeNull();
  });
  it("reveals Deku with the Transcendance cinematic and rainbow effects", () => {
    const deku = CUSTOM_TRANSCENDANCE_CARDS.find((card) => card.id === "trans-deku");
    if (!deku) throw new Error("Deku Transcendance absent.");
    const { container } = render(<CardReveal cards={[{ userCardId: "deku", card: customTranscendanceAsCard(deku), customTranscendance: true }]} onDone={() => {}} />);
    expect(container.querySelector(".card-reveal-transcendence")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByRole("status", { name: "Révélation Transcendance" })).toBeTruthy();
    expect(screen.getByRole("img", { name: deku.name })).toHaveAttribute("src", "/deku%20vigilante.jpg");
    expect(container.querySelector("svg[data-transcend-frame]")).toBeTruthy();
    expect(container.querySelector(".transcendance-sparkles-overlay")).toBeTruthy();
  });
  it("reveals Bakugo with the Transcendance cinematic and centered portrait", () => {
    const bakugo = CUSTOM_TRANSCENDANCE_CARDS.find((card) => card.id === "trans-bakugo");
    if (!bakugo) throw new Error("Bakugo Transcendance absent.");
    const { container } = render(<CardReveal cards={[{ userCardId: "bakugo", card: customTranscendanceAsCard(bakugo), customTranscendance: true }]} onDone={() => {}} />);
    expect(container.querySelector(".card-reveal-transcendence")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByRole("status", { name: "Révélation Transcendance" })).toBeTruthy();
    expect(screen.getByRole("img", { name: bakugo.name })).toHaveAttribute("src", "/katchan.jpg");
    expect(screen.getByRole("img", { name: bakugo.name })).toHaveStyle({ objectPosition: "center", transform: "scale(0.92)" });
    expect(container.querySelector("svg[data-transcend-frame]")).toBeTruthy();
    expect(container.querySelector(".transcendance-sparkles-overlay")).toBeTruthy();
  });
  it("reveals Shigaraki with the Transcendance cinematic", () => {
    const shigaraki = CUSTOM_TRANSCENDANCE_CARDS.find((card) => card.id === "trans-shigaraki");
    if (!shigaraki) throw new Error("Shigaraki Transcendance absent.");
    const { container } = render(<CardReveal cards={[{ userCardId: "shigaraki", card: customTranscendanceAsCard(shigaraki), customTranscendance: true }]} onDone={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByRole("status", { name: "Révélation Transcendance" })).toBeTruthy();
    expect(screen.getByRole("img", { name: shigaraki.name })).toHaveAttribute("src", "/shigaraki.jpg");
    expect(container.querySelector("svg[data-transcend-frame]")).toBeTruthy();
    expect(container.querySelector(".transcendance-sparkles-overlay")).toBeTruthy();
  });
  it("recognizes a catalog Transcendance and places its reveal burst behind the card", () => {
    const card = { ...cards[0]!.card, transcendance_series_number: "ZEN-099-TR" };
    const { container } = render(<CardReveal cards={[{ userCardId: "catalog", card }]} onDone={() => {}} />);
    expect(container.querySelector(".card-reveal-transcendence")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(container.querySelector(".rarity-glow-layer .transcendence-reveal-flash")).toBeTruthy();
    expect(container.querySelector(".zenkai-transcendance-card")).toBeTruthy();
    expect(screen.getByRole("status", { name: "Révélation Transcendance" })).toBeTruthy();
  });
  it("reveals the favorite badge alongside new only after flipping the matching card", () => {
    localStorage.setItem("zenkai:favorite-cards", JSON.stringify(["riku"]));
    render(<CardReveal cards={[{ ...cards[0]!, isNew: true }, cards[1]!]} onDone={() => {}} />);
    expect(screen.queryByText("★ FAVORI")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByText("★ FAVORI")).toBeTruthy();
    expect(screen.getByText("NOUVEAU")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Carte suivante/ }));
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.queryByText("★ FAVORI")).toBeNull();
  });
  it("reveals on the first card click and advances only on the second click", () => {
    render(<CardReveal cards={cards} onDone={() => {}} />);
    const hidden = screen.getByRole("button", { name: "Retourner la carte" });
    hidden.setPointerCapture = vi.fn();
    fireEvent.pointerDown(hidden, { clientX: 0, pointerId: 1 });
    fireEvent.pointerUp(hidden);
    fireEvent.click(hidden);
    fireEvent.click(screen.getByRole("button", { name: "Riku Tanaka, Commune" }));
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByRole("button", { name: "Kaito Ren, Rare" })).toBeTruthy();
  });
  it("opens the summary by clicking the last revealed card", () => {
    const onDone = vi.fn();
    render(<CardReveal cards={cards} onDone={onDone} />);
    for (const item of cards) {
      fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
      const rarity = item.card.rarity === "commune" ? "Commune" : item.card.rarity === "rare" ? "Rare" : "Légendaire";
      fireEvent.click(screen.getByRole("button", { name: `${item.card.name}, ${rarity}` }));
    }
    expect(onDone).toHaveBeenCalledTimes(1);
  });
  it("starts with a single face-down card and no next button", () => {
    const { container } = render(<CardReveal cards={cards} onDone={() => {}} />);
    expect(screen.getAllByRole("button", { name: "Retourner la carte" })).toHaveLength(1);
    expect(container.querySelectorAll(".flip-scene")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /Carte suivante/ })).toBeNull();
  });

  it("keeps the selected pack back mounted during the flip", () => {
    const { container } = render(
      <CardReveal
        cards={cards}
        onDone={() => {}}
        backTheme={{
          image: "/image_39f4fe98.jpg",
        }}
      />,
    );
    const packArt = container.querySelector(".flip-face img");

    expect(packArt).toHaveAttribute("src", "/image_39f4fe98.jpg");
    expect(packArt).toHaveClass("scale-[1.12]", "object-cover");
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(container.querySelector(".flip-face img")).toBe(packArt);
  });

  it("flips on click, then moves to the next card with 'Carte suivante'", () => {
    const { container } = render(<CardReveal cards={cards} onDone={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByRole("button", { name: "Riku Tanaka, Commune" })).toBeTruthy();
    expect(container.querySelector(".card-personal-halo, .animate-suspense")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Carte suivante/ }));
    expect(screen.getByRole("button", { name: "Retourner la carte" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Riku Tanaka, Commune" })).toBeNull();
    expect(container.querySelectorAll(".flip-scene")).toHaveLength(1);
  });

  it("shows a rarity halo before the flip and flashes an epic card when revealed", () => {
    const epicCard = { ...cards[1]!.card, rarity: "epique" as const };
    const { container } = render(
      <CardReveal cards={[{ userCardId: "uc-epic", card: epicCard }]} onDone={() => {}} />,
    );

    expect(container.querySelector(".rarity-glow-layer")).toHaveAttribute("data-glow", "pulse");
    expect(container.querySelector(".rarity-glow-blur")).toBeTruthy();
    expect(container.querySelector(".rarity-glow-flash")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(container.querySelector(".rarity-glow-flash")).toBeTruthy();
    expect(screen.queryByRole("status", { name: "Révélation Transcendance" })).toBeNull();
  });

  it("adds golden particles around a legendary card before it is revealed", () => {
    const legendaryCard = { ...cards[2]!.card, rarity: "legendaire" as const };
    const { container } = render(
      <CardReveal cards={[{ userCardId: "uc-legendary", card: legendaryCard }]} onDone={() => {}} />,
    );

    expect(container.querySelector(".rarity-glow-layer")).toHaveAttribute("data-glow", "double");
    expect(container.querySelectorAll(".rarity-glow-particle")).toHaveLength(6);
  });

  it("vibrates the Transcendance card back and flashes when the card is revealed", () => {
    const card = {
      ...cards[2]!.card,
      id: "goku-ui-transcendance",
      name: "Goku Ultra Instinct",
      rarity: "mythique" as const,
      image_url: "/goku%20ui.png",
    };
    const { container } = render(
      <CardReveal
        cards={[{ userCardId: "uc-goku-ui", card, customTranscendance: true }]}
        onDone={() => {}}
      />,
    );

    expect(container.querySelector(".relative.isolate")).toHaveClass("card-reveal-transcendence");
    expect(container.querySelector(".transcendence-card-anticipation")).toBeTruthy();
    expect(container.querySelectorAll(".rarity-glow-particle")).toHaveLength(16);
    expect(container.querySelector(".transcendence-reveal-flash")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));

    expect(container.querySelector(".transcendence-card-anticipation")).toBeNull();
    expect(container.querySelector(".transcendence-reveal-flash")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Goku Ultra Instinct, Transcendance" })).toBeTruthy();
  });

  it("reveals a sorted booster from the lowest rarity to the highest", () => {
    const unsorted: PulledCard[] = [
      { userCardId: "uc-rare", card: cards[1]!.card },
      { userCardId: "uc-common", card: cards[0]!.card },
      {
        userCardId: "uc-transcendance",
        card: { ...cards[2]!.card, id: "goku-ui", name: "Goku UI", rarity: "mythique" },
        customTranscendance: true,
      },
      {
        userCardId: "uc-uncommon",
        card: { ...cards[0]!.card, id: "mei", name: "Mei", rarity: "non_commune" },
      },
      {
        userCardId: "uc-mythic",
        card: { ...cards[0]!.card, id: "goku", name: "Goku", rarity: "mythique" },
      },
    ];
    const ordered = sortBoosterCardsByRarity(unsorted);
    const labels = [
      "Riku Tanaka, Commune",
      "Mei, Peu Commune",
      "Kaito Ren, Rare",
      "Goku, Mythique",
      "Goku UI, Transcendance",
    ];

    render(<CardReveal cards={ordered} onDone={() => {}} />);
    for (let index = 0; index < labels.length; index++) {
      const label = labels[index];
      if (!label) throw new Error(`Missing expected card label at index ${index}.`);
      fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
      expect(screen.getByRole("button", { name: label })).toBeTruthy();
      if (index < labels.length - 1) {
        fireEvent.click(screen.getByRole("button", { name: /Carte suivante/ }));
      }
    }
  });

  it("shows the summary after the 3rd card", () => {
    const onDone = vi.fn();
    render(<CardReveal cards={cards} onDone={onDone} />);
    for (let i = 0; i < 2; i++) {
      fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
      fireEvent.click(screen.getByRole("button", { name: /Carte suivante/ }));
    }
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.queryByRole("button", { name: /Carte suivante/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Voir le récapitulatif/ }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("displays a dynamic skip button after flipping, showing next rare card (épique+)", () => {
    render(<CardReveal cards={cards} onDone={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByRole("button", { name: "Skip → Prochaine Légendaire" })).toBeTruthy();
  });

  it("hides the skip button on the last card when no more rare cards remain", () => {
    render(<CardReveal cards={[cards[2]!]} onDone={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.queryByRole("button", { name: /Skip →/ })).toBeNull();
  });

  it("skips to the next rare card when skip button is clicked", () => {
    render(<CardReveal cards={cards} onDone={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    fireEvent.click(screen.getByRole("button", { name: "Skip → Prochaine Légendaire" }));
    expect(screen.getByRole("button", { name: "Retourner la carte" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByRole("button", { name: "Ryujin, Légendaire" })).toBeTruthy();
  });

  it("updates skip button label to next rarity after skipping", () => {
    const moreCards: PulledCard[] = [
      { userCardId: "uc-0", card: cards[0]!.card },
      { userCardId: "uc-1", card: cards[1]!.card },
      { userCardId: "uc-2", card: { ...cards[2]!.card, rarity: "epique" as const } },
      { userCardId: "uc-3", card: { ...cards[2]!.card, id: "aizawa", name: "Aizawa", rarity: "legendaire" as const } },
    ];
    render(<CardReveal cards={moreCards} onDone={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    fireEvent.click(screen.getByRole("button", { name: "Skip → Prochaine Épique" }));
    expect(screen.getByRole("button", { name: "Retourner la carte" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByRole("button", { name: "Skip → Prochaine Légendaire" })).toBeTruthy();
  });

  it("offers skip while cards are face down, advancing through each exact rarity", () => {
    const sequence: PulledCard[] = [
      cards[0]!,
      { userCardId: "epic", card: { ...cards[0]!.card, id: "epic", rarity: "epique" } },
      { userCardId: "legendary", card: { ...cards[0]!.card, id: "legendary", rarity: "legendaire" } },
      { userCardId: "mythic", card: { ...cards[0]!.card, id: "mythic", rarity: "mythique" } },
      { userCardId: "trans", card: { ...cards[0]!.card, id: "trans", rarity: "mythique" }, customTranscendance: true },
    ];
    const onDone = vi.fn();
    render(<CardReveal cards={sequence} onDone={onDone} />);
    for (const [rarity, className] of [
      ["Épique", "bg-purple-600/80"],
      ["Légendaire", "bg-amber-500"],
      ["Mythique", "bg-rose-600"],
      ["Transcendance", "from-amber-400"],
    ] as const) {
      const skip = screen.getByRole("button", { name: `Skip → Prochaine ${rarity}` });
      expect(skip).toHaveClass(className);
      fireEvent.click(skip);
      expect(screen.getByRole("button", { name: "Retourner la carte" })).toBeTruthy();
    }
    expect(screen.queryByRole("button", { name: /Skip →/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
    expect(onDone).toHaveBeenCalledOnce();
  });

  it.each([5, 25, 50])("skips to the first qualifying copy in a %i-card draw", (count) => {
    const sequence: PulledCard[] = Array.from({ length: count }, (_, i) => ({
      userCardId: `copy-${i}`,
      card: { ...cards[0]!.card, id: `card-${i}`, name: `Carte ${i}` },
    }));
    sequence[2] = { ...sequence[2]!, card: { ...sequence[2]!.card, rarity: "epique" } };
    sequence[3] = { ...sequence[3]!, transcended: true };
    const onDone = vi.fn();
    render(<CardReveal cards={sequence} onDone={onDone} />);

    fireEvent.click(screen.getByRole("button", { name: "Skip → Prochaine Épique" }));
    expect(screen.getByLabelText(`Carte 3 sur ${count}`)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retourner la carte" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Skip → Prochaine Transcendance" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
    expect(onDone).toHaveBeenCalledOnce();
  });

  it("recognizes an awakened target even when its catalog rarity is low", () => {
    render(
      <CardReveal
        cards={[cards[0]!, cards[1]!]}
        awakened={{ [cards[1]!.userCardId]: "transcended" }}
        onDone={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Skip → Prochaine Transcendance" }));
    expect(screen.getByLabelText("Carte 2 sur 2")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Skip →/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Full Skip" })).toBeEnabled();
  });

  it("uses the awakened current copy's effective rarity as the escalation threshold", () => {
    render(
      <CardReveal
        cards={[cards[0]!, { ...cards[1]!, transcended: true }]}
        awakened={{ [cards[0]!.userCardId]: "transcended" }}
        onDone={() => {}}
      />,
    );
    expect(screen.queryByRole("button", { name: /Skip →/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Full Skip" })).toBeEnabled();
  });

  it.each(["commune", "non_commune", "rare"] as const)(
    "uses epic as the minimum target from %s",
    (rarity) => {
      const sequence: PulledCard[] = [
        { ...cards[0]!, card: { ...cards[0]!.card, rarity } },
        { ...cards[1]!, card: { ...cards[1]!.card, rarity: "rare" } },
        { ...cards[2]!, card: { ...cards[2]!.card, rarity: "epique" } },
      ];
      render(<CardReveal cards={sequence} onDone={() => {}} />);
      fireEvent.click(screen.getByRole("button", { name: "Skip → Prochaine Épique" }));
      expect(screen.getByLabelText("Carte 3 sur 3")).toBeTruthy();
    },
  );

  it("skips repeated rarities and targets the first strictly higher effective rarity", () => {
    const sequence: PulledCard[] = [
      cards[0]!,
      { userCardId: "epic-1", card: { ...cards[0]!.card, rarity: "epique" } },
      { userCardId: "epic-2", card: { ...cards[0]!.card, rarity: "epique" } },
      { userCardId: "legendary-1", card: { ...cards[0]!.card, rarity: "legendaire" } },
      { userCardId: "legendary-2", card: { ...cards[0]!.card, rarity: "legendaire" } },
      { userCardId: "mythic-1", card: { ...cards[0]!.card, rarity: "mythique" } },
      { userCardId: "mythic-2", card: { ...cards[0]!.card, rarity: "mythique" } },
      { userCardId: "trans-1", card: cards[0]!.card, customTranscendance: true },
      { userCardId: "trans-2", card: cards[0]!.card, transcended: true },
    ];
    render(<CardReveal cards={sequence} onDone={() => {}} />);
    for (const [label, position] of [
      ["Épique", 2],
      ["Légendaire", 4],
      ["Mythique", 6],
      ["Transcendance", 8],
    ] as const) {
      fireEvent.click(screen.getByRole("button", { name: `Skip → Prochaine ${label}` }));
      expect(screen.getByLabelText(`Carte ${position} sur 9`)).toBeTruthy();
      expect(screen.getByRole("button", { name: "Retourner la carte" })).toBeTruthy();
    }
    expect(screen.queryByRole("button", { name: /Skip →/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Full Skip" })).toBeEnabled();
  });

  it("hides the skip when only equal or lower rarities remain", () => {
    const sequence: PulledCard[] = [
      { ...cards[0]!, card: { ...cards[0]!.card, rarity: "legendaire" } },
      { ...cards[1]!, card: { ...cards[1]!.card, rarity: "epique" } },
      cards[2]!,
    ];
    render(<CardReveal cards={sequence} onDone={() => {}} />);
    expect(screen.queryByRole("button", { name: /Skip →/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Full Skip" })).toBeEnabled();
  });

  it("shows the new badge only after revealing a new card", () => {
    render(<CardReveal cards={[{ ...cards[0]!, isNew: true }]} onDone={() => {}} />);
    expect(screen.queryByText("NOUVEAU")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByText("NOUVEAU")).toHaveClass("bg-amber-400", "text-black", "rounded-full");
  });

  it("plays the sequence for each Transcendance, including after a rarity skip", () => {
    vi.useFakeTimers();
    const sequence: PulledCard[] = [
      ...Array.from({ length: 8 }, (_, index) => ({ ...cards[0]!, userCardId: `common-${index}` })),
      { ...cards[1]!, userCardId: "exclusive", customTranscendance: true },
      { ...cards[2]!, userCardId: "evolved", transcended: true },
    ];
    const { container } = render(<CardReveal cards={sequence} onDone={() => {}} />);
    expect(screen.queryByRole("status", { name: "Révélation Transcendance" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Skip → Prochaine Transcendance" }));
    expect(screen.queryByRole("status", { name: "Révélation Transcendance" })).toBeNull();
    const scene = container.querySelector(".card-reveal-transcendence");
    if (!(scene instanceof HTMLDivElement)) throw new Error("Expected the Transcendance reveal scene.");
    vi.spyOn(scene, "getBoundingClientRect").mockReturnValue({
      x: 100, y: 50, left: 100, top: 50, right: 300, bottom: 330, width: 200, height: 280, toJSON: () => ({}),
    });
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByRole("status", { name: "Révélation Transcendance" })).toBeTruthy();
    expect(document.querySelector(".transcendence-rift")).toBeTruthy();
    expect(document.querySelectorAll(".transcendence-invocation-ring")).toHaveLength(2);
    const shockwaves = document.querySelectorAll<HTMLElement>(".transcendence-shockwave");
    expect(shockwaves).toHaveLength(2);
    for (const wave of shockwaves) expect(wave).toHaveStyle({ left: "200px", top: "190px" });
    expect(document.querySelector(".transcendence-blackout-title")).toHaveTextContent("✦ TRANSCENDANCE ✦");
    expect(document.querySelector(".transcendence-blackout-subtitle")).toHaveTextContent("ÉVEIL ULTIME · 0,02 %");
    expect(container.querySelector(".transcendence-card-arrival .zenkai-transcendance-card")).toBeTruthy();
    expect(container.querySelector(".transcendence-divine-rays")).toBeTruthy();
    expect(container.querySelector(".transcendence-ultimate-seal")).toHaveTextContent("✦ TRANSCENDANCE ULTIME · 0,02 % ✦");
    expect(container.querySelector(".transcendence-ultimate-seal")).toHaveTextContent("TAUX STANDARD");
    expect(container.querySelectorAll(".transcendence-arrival-stars span")).toHaveLength(12);
    expect(screen.getByRole("button", { name: /Carte suivante/ })).toBeDisabled();
    const revealedCard = screen.getByRole("button", { name: "Kaito Ren, Transcendance" });
    expect(revealedCard).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(revealedCard);
    expect(screen.getByLabelText("Carte 9 sur 10")).toBeTruthy();
    act(() => vi.advanceTimersByTime(2999));
    expect(screen.getByRole("status", { name: "Révélation Transcendance" })).toBeTruthy();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByRole("status", { name: "Révélation Transcendance" })).toBeNull();
    expect(container.querySelector(".transcendence-card-arrival")).toBeNull();
    expect(container.querySelector(".transcendence-card-settled")).toBeTruthy();
    expect(container.querySelector(".transcendence-divine-rays")).toBeTruthy();
    expect(container.querySelector(".transcendence-ultimate-seal")).toBeTruthy();
    expect(container.querySelector(".transcendence-arrival-stars")).toBeTruthy();
    expect(document.querySelector(".transcendence-slam-overlay")).toBeNull();
    expect(screen.getByRole("button", { name: "Kaito Ren, Transcendance" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: /Carte suivante/ }));
    expect(container.querySelector(".transcendence-divine-rays, .transcendence-ultimate-seal, .transcendence-arrival-stars")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByRole("status", { name: "Révélation Transcendance" })).toBeTruthy();
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByRole("button", { name: "Ryujin, Transcendance" })).toBeEnabled();
  });

  it("plays the sequence on swipe and lets the next click advance", () => {
    vi.useFakeTimers();
    render(<CardReveal cards={[{ ...cards[0]!, customTranscendance: true }, cards[1]!]} onDone={() => {}} />);
    const hidden = screen.getByRole("button", { name: "Retourner la carte" });
    hidden.setPointerCapture = vi.fn();
    fireEvent(hidden, new MouseEvent("pointerdown", { bubbles: true, clientX: 0 }));
    fireEvent(hidden, new MouseEvent("pointermove", { bubbles: true, clientX: 80 }));
    expect(screen.getByRole("status", { name: "Révélation Transcendance" })).toBeTruthy();
    act(() => vi.advanceTimersByTime(3000));
    fireEvent.click(screen.getByRole("button", { name: "Riku Tanaka, Transcendance" }));
    expect(screen.getByLabelText("Carte 2 sur 2")).toBeTruthy();
  });

  it("allows full skip during the sequence and cancels its timer", () => {
    vi.useFakeTimers();
    const onDone = vi.fn();
    render(<CardReveal cards={[{ ...cards[0]!, transcended: true }]} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByRole("status", { name: "Révélation Transcendance" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Full Skip" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
    expect(onDone).toHaveBeenCalledOnce();
    expect(screen.queryByRole("status", { name: "Révélation Transcendance" })).toBeNull();
    expect(document.querySelector(".transcendence-slam-overlay")).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("reveals immediately without a blackout when reduced motion is requested", () => {
    const originalMatchMedia = window.matchMedia;
    vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
      ...originalMatchMedia(query),
      matches: query === "(prefers-reduced-motion: reduce)",
    }));
    render(<CardReveal cards={[{ ...cards[0]!, customTranscendance: true }]} onDone={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.queryByRole("status", { name: "Révélation Transcendance" })).toBeNull();
    expect(screen.getByRole("button", { name: "Riku Tanaka, Transcendance" })).toBeEnabled();
  });
});

describe("Dynamic Transcendance reveal rates", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it.each([
    [0.02, "0,02 %", "TAUX STANDARD"],
    [0.1, "0,10 %", "TAUX BOOSTER ZENKAI"],
    [0.1, "0,10 %", "TAUX BOOSTER DIVIN I"],
    [0.2, "0,20 %", "TAUX BOOSTER DIVIN II"],
    [0.5, "0,50 %", "TAUX BOOSTER DIVIN III"],
    [1, "1,00 %", "TAUX BOOSTER DIVIN ULTIME"],
  ] as const)(
    "displays rate %s with label %s and note %s",
    (rate, label, note) => {
      vi.useFakeTimers();

      const { container } = render(
        <CardReveal
          cards={[
            {
              ...cards[0]!,
              customTranscendance: true,
            },
          ]}
          transcendRate={rate}
          transcendRateNote={note}
          onDone={() => {}}
        />
      );

      fireEvent.click(
        screen.getByRole("button", {
          name: "Retourner la carte",
        })
      );

      expect(
        document.querySelector(".transcendence-blackout-subtitle")
      ).toHaveTextContent(`ÉVEIL ULTIME · ${label}`);

      expect(
        document.querySelector(".transcendence-blackout-rate-note")
      ).toHaveTextContent(note);

      expect(
        container.querySelector(".transcendence-ultimate-seal")
      ).toHaveTextContent(
        `✦ TRANSCENDANCE ULTIME · ${label} ✦`
      );

      expect(
        container.querySelector(".transcendence-ultimate-seal")
      ).toHaveTextContent(note);

      act(() => vi.advanceTimersByTime(3000));

      expect(
        screen.queryByRole("status", {
          name: "Révélation Transcendance",
        })
      ).toBeNull();

      expect(
        container.querySelector(".transcendence-ultimate-seal")
      ).toHaveTextContent(label);
    }
  );
});

vi.mock("@/components/secrets/SukunaReveal", () => ({ SukunaReveal: ({ onDone }: { onDone: () => void }) => <button onClick={onDone}>Terminer Sukuna</button> }));

describe("Secret Sukuna reveal", () => {
  const secret: PulledCard = { userCardId: "secret-copy", card: { ...cards[0]!.card, id: "sukuna-secret", name: "Ryomen Sukuna", rarity: "secrete" } };
  afterEach(() => vi.restoreAllMocks());
  it("conceals secret rarity before flipping", () => {
    const { container } = render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    expect(container.querySelector(".zenkai-reveal-scene")).toHaveAttribute("data-rarity", "commune");
    expect(screen.queryByRole("button", { name: /Terminer Sukuna/ })).toBeNull();
  });
  it("starts only one secret cinematic", () => {
    render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    const button = screen.getByRole("button", { name: "Retourner la carte" });
    fireEvent.click(button); fireEvent.click(button);
    expect(screen.getAllByRole("button", { name: "Terminer Sukuna" })).toHaveLength(1);
  });
  it("preserves secret during full skip", () => {
    const onDone = vi.fn();
    render(<CardReveal cards={[cards[0]!, secret]} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
    expect(screen.getByLabelText("Carte 2 sur 2")).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
    expect(screen.getByText("Terminer Sukuna")).toBeTruthy();
  });
  it("intercepts rarity skip without announcing secret", () => {
    render(<CardReveal cards={[cards[0]!, secret, cards[2]!]} onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Skip.*Prochaine L/ }));
    expect(screen.getByLabelText("Carte 2 sur 3")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByText("Terminer Sukuna")).toBeTruthy();
  });
  it("reveals secret after cinematic and advances", () => {
    const onDone = vi.fn();
    render(<CardReveal cards={[secret]} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    fireEvent.click(screen.getByText("Terminer Sukuna"));
    expect(screen.getByRole("button", { name: /Ryomen Sukuna,/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Voir le r/ }));
    expect(onDone).toHaveBeenCalledOnce();
  });
  it("bypasses cinematic with reduced motion", () => {
    const original = window.matchMedia;
    vi.spyOn(window, "matchMedia").mockImplementation(query => ({ ...original(query), matches: query === "(prefers-reduced-motion: reduce)" }));
    render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.queryByText("Terminer Sukuna")).toBeNull();
    expect(screen.getByRole("button", { name: /Ryomen Sukuna,/ })).toBeTruthy();
  });
});

vi.mock("@/components/secrets/LuffyReveal", () => ({ LuffyReveal: ({ onDone }: { onDone: () => void }) => <button onClick={onDone}>Terminer Luffy</button> }));

describe("Secret Luffy reveal", () => {
  const secret: PulledCard = { userCardId: "luffy-secret-copy", card: { ...cards[0]!.card, id: "luffy-secret", name: "Monkey D. Luffy", rarity: "secrete" } };
  afterEach(() => vi.restoreAllMocks());
  it("conceals secret rarity before flipping", () => {
    const { container } = render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    expect(container.querySelector(".zenkai-reveal-scene")).toHaveAttribute("data-rarity", "commune");
    expect(screen.queryByRole("button", { name: /Terminer Luffy/ })).toBeNull();
  });
  it("starts only one secret cinematic", () => {
    render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    const button = screen.getByRole("button", { name: "Retourner la carte" });
    fireEvent.click(button); fireEvent.click(button);
    expect(screen.getAllByRole("button", { name: "Terminer Luffy" })).toHaveLength(1);
    expect(screen.queryByText("Terminer Sukuna")).toBeNull();
    expect(screen.queryByRole("button", { name: /Monkey D. Luffy,/ })).toBeNull();
  });
  it("preserves secret during full skip", () => {
    const onDone = vi.fn();
    render(<CardReveal cards={[cards[0]!, secret]} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
    expect(screen.getByLabelText("Carte 2 sur 2")).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
    expect(screen.getByText("Terminer Luffy")).toBeTruthy();
  });
  it("intercepts rarity skip without announcing secret", () => {
    render(<CardReveal cards={[cards[0]!, secret, cards[2]!]} onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Skip.*Prochaine L/ }));
    expect(screen.getByLabelText("Carte 2 sur 3")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByText("Terminer Luffy")).toBeTruthy();
  });
  it("reveals secret after cinematic and advances", () => {
    const onDone = vi.fn();
    render(<CardReveal cards={[secret]} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    fireEvent.click(screen.getByText("Terminer Luffy"));
    expect(screen.getByRole("button", { name: /Monkey D. Luffy,/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Voir le r/ }));
    expect(onDone).toHaveBeenCalledOnce();
  });
  it("bypasses cinematic with reduced motion", () => {
    const original = window.matchMedia;
    vi.spyOn(window, "matchMedia").mockImplementation(query => ({ ...original(query), matches: query === "(prefers-reduced-motion: reduce)" }));
    render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.queryByText("Terminer Luffy")).toBeNull();
    expect(screen.getByRole("button", { name: /Monkey D. Luffy,/ })).toBeTruthy();
  });
});

vi.mock("@/components/secrets/IzukuReveal", () => ({ IzukuReveal: ({ onDone, strictSealAudio }: { onDone: () => void; strictSealAudio?: boolean }) => <button data-seal-audio={strictSealAudio ? "true" : "false"} onClick={onDone}>Terminer Izuku</button> }));

describe("Secret Izuku reveal", () => {
  const secret: PulledCard = { userCardId: "izuku-secret-copy", card: { ...cards[0]!.card, id: "izuku-secret", name: "Izuku Midoriya", rarity: "secrete" } };
  afterEach(() => vi.restoreAllMocks());
  it("conceals secret rarity before flipping", () => {
    const { container } = render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    expect(container.querySelector(".zenkai-reveal-scene")).toHaveAttribute("data-rarity", "commune");
    expect(screen.queryByRole("button", { name: /Terminer Izuku/ })).toBeNull();
  });
  it("starts only one secret cinematic", () => {
    render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    const button = screen.getByRole("button", { name: "Retourner la carte" });
    fireEvent.click(button); fireEvent.click(button);
    expect(screen.getAllByRole("button", { name: "Terminer Izuku" })).toHaveLength(1);
    expect(screen.queryByText("Terminer Sukuna")).toBeNull();
    expect(screen.queryByText("Terminer Luffy")).toBeNull();
    expect(screen.queryByRole("button", { name: /Izuku Midoriya,/ })).toBeNull();
  });
  it("preserves secret during full skip", () => {
    const onDone = vi.fn();
    render(<CardReveal cards={[cards[0]!, secret]} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
    expect(screen.getByLabelText("Carte 2 sur 2")).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
    expect(screen.getByText("Terminer Izuku")).toBeTruthy();
  });
  it("intercepts rarity skip without announcing secret", () => {
    render(<CardReveal cards={[cards[0]!, secret, cards[2]!]} onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Skip.*Prochaine L/ }));
    expect(screen.getByLabelText("Carte 2 sur 3")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByText("Terminer Izuku")).toBeTruthy();
  });
  it("reveals secret after cinematic and advances", () => {
    const onDone = vi.fn();
    render(<CardReveal cards={[secret]} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    fireEvent.click(screen.getByText("Terminer Izuku"));
    expect(screen.getByRole("button", { name: /Izuku Midoriya,/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Voir le r/ }));
    expect(onDone).toHaveBeenCalledOnce();
  });
  it("bypasses cinematic with reduced motion", () => {
    const original = window.matchMedia;
    vi.spyOn(window, "matchMedia").mockImplementation(query => ({ ...original(query), matches: query === "(prefers-reduced-motion: reduce)" }));
    render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.queryByText("Terminer Izuku")).toBeNull();
    expect(screen.getByRole("button", { name: /Izuku Midoriya,/ })).toBeTruthy();
  });
});

vi.mock("@/components/secrets/BakugoReveal", () => ({ BakugoReveal: ({ onDone }: { onDone: () => void }) => <button onClick={onDone}>Terminer Bakugo</button> }));

describe("Secret Bakugo reveal", () => {
  const secret: PulledCard = { userCardId: "bakugo-secret-copy", card: { ...cards[0]!.card, id: "bakugo-secret", name: "Katsuki Bakugo", rarity: "secrete" } };
  afterEach(() => vi.restoreAllMocks());
  it("conceals secret rarity before flipping", () => {
    const { container } = render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    expect(container.querySelector(".zenkai-reveal-scene")).toHaveAttribute("data-rarity", "commune");
    expect(screen.queryByRole("button", { name: /Terminer Bakugo/ })).toBeNull();
  });
  it("starts only one secret cinematic", () => {
    render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    const button = screen.getByRole("button", { name: "Retourner la carte" });
    fireEvent.click(button); fireEvent.click(button);
    expect(screen.getAllByRole("button", { name: "Terminer Bakugo" })).toHaveLength(1);
    expect(screen.queryByText("Terminer Sukuna")).toBeNull();
    expect(screen.queryByText("Terminer Luffy")).toBeNull();
    expect(screen.queryByText("Terminer Izuku")).toBeNull();
    expect(screen.queryByRole("button", { name: /Katsuki Bakugo,/ })).toBeNull();
  });
  it("preserves secret during full skip", () => {
    const onDone = vi.fn();
    render(<CardReveal cards={[cards[0]!, secret]} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
    expect(screen.getByLabelText("Carte 2 sur 2")).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
    expect(screen.getByText("Terminer Bakugo")).toBeTruthy();
  });
  it("intercepts rarity skip without announcing secret", () => {
    render(<CardReveal cards={[cards[0]!, secret, cards[2]!]} onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Skip.*Prochaine L/ }));
    expect(screen.getByLabelText("Carte 2 sur 3")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByText("Terminer Bakugo")).toBeTruthy();
  });
  it("reveals secret after cinematic and advances", () => {
    const onDone = vi.fn();
    render(<CardReveal cards={[secret]} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    fireEvent.click(screen.getByText("Terminer Bakugo"));
    expect(screen.getByRole("button", { name: /Katsuki Bakugo,/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Voir le r/ }));
    expect(onDone).toHaveBeenCalledOnce();
  });
  it("bypasses cinematic with reduced motion", () => {
    const original = window.matchMedia;
    vi.spyOn(window, "matchMedia").mockImplementation(query => ({ ...original(query), matches: query === "(prefers-reduced-motion: reduce)" }));
    render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.queryByText("Terminer Bakugo")).toBeNull();
    expect(screen.getByRole("button", { name: /Katsuki Bakugo,/ })).toBeTruthy();
  });
});

vi.mock("@/components/secrets/VegettoReveal", () => ({ VegettoReveal: ({ onDone }: { onDone: () => void }) => <button onClick={onDone}>Terminer Vegetto</button> }));

describe("Secret Vegetto reveal", () => {
  const secret: PulledCard = { userCardId: "vegetto-secret-copy", card: { ...cards[0]!.card, id: "vegetto-secret", name: "Vegetto Blue", rarity: "secrete" } };
  afterEach(() => vi.restoreAllMocks());
  it("conceals secret rarity before flipping", () => {
    const { container } = render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    expect(container.querySelector(".zenkai-reveal-scene")).toHaveAttribute("data-rarity", "commune");
    expect(screen.queryByRole("button", { name: /Terminer Vegetto/ })).toBeNull();
  });
  it("starts only one secret cinematic", () => {
    render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    const button = screen.getByRole("button", { name: "Retourner la carte" });
    fireEvent.click(button); fireEvent.click(button);
    expect(screen.getAllByRole("button", { name: "Terminer Vegetto" })).toHaveLength(1);
    expect(screen.queryByText("Terminer Sukuna")).toBeNull();
    expect(screen.queryByText("Terminer Luffy")).toBeNull();
    expect(screen.queryByText("Terminer Izuku")).toBeNull();
    expect(screen.queryByText("Terminer Bakugo")).toBeNull();
    expect(screen.queryByRole("button", { name: /Vegetto Blue,/ })).toBeNull();
  });
  it("preserves secret during full skip", () => {
    const onDone = vi.fn();
    render(<CardReveal cards={[cards[0]!, secret]} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
    expect(screen.getByLabelText("Carte 2 sur 2")).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
    expect(screen.getByText("Terminer Vegetto")).toBeTruthy();
  });
  it("intercepts rarity skip without announcing secret", () => {
    render(<CardReveal cards={[cards[0]!, secret, cards[2]!]} onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Skip.*Prochaine L/ }));
    expect(screen.getByLabelText("Carte 2 sur 3")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByText("Terminer Vegetto")).toBeTruthy();
  });
  it("reveals secret after cinematic and advances", () => {
    const onDone = vi.fn();
    render(<CardReveal cards={[secret]} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    fireEvent.click(screen.getByText("Terminer Vegetto"));
    expect(screen.getByRole("button", { name: /Vegetto Blue,/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Voir le r/ }));
    expect(onDone).toHaveBeenCalledOnce();
  });
  it("bypasses cinematic with reduced motion", () => {
    const original = window.matchMedia;
    vi.spyOn(window, "matchMedia").mockImplementation(query => ({ ...original(query), matches: query === "(prefers-reduced-motion: reduce)" }));
    render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.queryByText("Terminer Vegetto")).toBeNull();
    expect(screen.getByRole("button", { name: /Vegetto Blue,/ })).toBeTruthy();
  });
});

vi.mock("@/components/secrets/LeviReveal", () => ({ LeviReveal: ({ onDone }: { onDone: () => void }) => <button onClick={onDone}>Terminer Levi</button> }));

describe("Secret Levi reveal", () => {
  const secret: PulledCard = { userCardId: "levi-secret-copy", card: { ...cards[0]!.card, id: "levi-secret", name: "Levi Ackerman", rarity: "secrete" } };
  afterEach(() => vi.restoreAllMocks());
  it("conceals secret rarity before flipping", () => {
    const { container } = render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    expect(container.querySelector(".zenkai-reveal-scene")).toHaveAttribute("data-rarity", "commune");
    expect(screen.queryByRole("button", { name: /Terminer Levi/ })).toBeNull();
  });
  it("starts Levi on swipe release, not pointermove", () => {
    render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    const hidden = screen.getByRole("button", { name: "Retourner la carte" });
    hidden.setPointerCapture = vi.fn();
    fireEvent(hidden, new MouseEvent("pointerdown", { bubbles: true, clientX: 0 }));
    fireEvent(hidden, new MouseEvent("pointermove", { bubbles: true, clientX: 80 }));
    expect(screen.queryByText("Terminer Levi")).toBeNull();
    fireEvent(hidden, new MouseEvent("pointerup", { bubbles: true, clientX: 80 }));
    expect(screen.getAllByRole("button", { name: "Terminer Levi" })).toHaveLength(1);
  });
  it("starts only one secret cinematic", () => {
    render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    const button = screen.getByRole("button", { name: "Retourner la carte" });
    fireEvent.click(button); fireEvent.click(button);
    expect(screen.getAllByRole("button", { name: "Terminer Levi" })).toHaveLength(1);
    expect(screen.queryByText("Terminer Sukuna")).toBeNull();
    expect(screen.queryByText("Terminer Luffy")).toBeNull();
    expect(screen.queryByText("Terminer Izuku")).toBeNull();
    expect(screen.queryByText("Terminer Bakugo")).toBeNull();
    expect(screen.queryByText("Terminer Vegetto")).toBeNull();
    expect(screen.queryByRole("button", { name: /Levi Ackerman,/ })).toBeNull();
  });
  it("preserves secret during full skip", () => {
    const onDone = vi.fn();
    render(<CardReveal cards={[cards[0]!, secret]} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
    expect(screen.getByLabelText("Carte 2 sur 2")).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
    expect(screen.getByText("Terminer Levi")).toBeTruthy();
  });
  it("intercepts rarity skip without announcing secret", () => {
    render(<CardReveal cards={[cards[0]!, secret, cards[2]!]} onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Skip.*Prochaine L/ }));
    expect(screen.getByLabelText("Carte 2 sur 3")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByText("Terminer Levi")).toBeTruthy();
  });
  it("reveals secret after cinematic and advances", () => {
    const onDone = vi.fn();
    render(<CardReveal cards={[secret]} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    fireEvent.click(screen.getByText("Terminer Levi"));
    expect(screen.getByRole("button", { name: /Levi Ackerman,/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Voir le r/ }));
    expect(onDone).toHaveBeenCalledOnce();
  });
  it("bypasses cinematic with reduced motion", () => {
    const original = window.matchMedia;
    vi.spyOn(window, "matchMedia").mockImplementation(query => ({ ...original(query), matches: query === "(prefers-reduced-motion: reduce)" }));
    render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.queryByText("Terminer Levi")).toBeNull();
    expect(screen.getByRole("button", { name: /Levi Ackerman,/ })).toBeTruthy();
  });
});

describe("Levi audio handoff", () => {
  const secret: PulledCard = { userCardId: "levi-copy", card: { ...cards[0]!.card, id: "levi-secret", name: "Levi Ackerman", rarity: "secrete" } };
  afterEach(() => vi.restoreAllMocks());
  it.each([false, true])("pauses and resumes the appropriate music (Ghost=%s)", ghostPack => {
    const order: string[] = [];
    vi.spyOn(sfx, "unlockZenkaiAudio").mockImplementation(() => { order.push("unlock"); });
    render(<CardReveal cards={[secret]} ghostPack={ghostPack} secretSealAudio={!ghostPack} onDone={vi.fn()} onSecretCinematicChange={active => order.push(active ? "pause" : "resume")} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(order).toEqual(["pause", "unlock"]);
    fireEvent.click(screen.getByText("Terminer Levi"));
    expect(order).toEqual(["pause", "unlock", "resume"]);
    expect(screen.getByRole("button", { name: /Levi Ackerman,/ })).toBeTruthy();
  });
});

describe("Ghost Pack manual reveal", () => {
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
  it("never allows normal skips and preserves two-click reveals", () => {
    const done = vi.fn();
    render(<CardReveal cards={cards} onDone={done} ghostPack />);
    expect(screen.queryByRole("button", { name: "Full Skip" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Skip →/ })).toBeNull();
    expect(document.querySelectorAll(".ghost-deck-layer")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByRole("button", { name: "Riku Tanaka, Commune" })).toBeTruthy();
    expect(done).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Riku Tanaka, Commune" }));
    expect(document.querySelectorAll(".ghost-deck-layer")).toHaveLength(1);
    expect(screen.getByLabelText("Carte 2 sur 3")).toBeTruthy();
  });
  it("does not offer full skip during a Ghost Transcendance", () => {
    vi.useFakeTimers();
    render(<CardReveal cards={[{ ...cards[0]!, customTranscendance: true }]} ghostPack transcendanceGuaranteed onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByRole("status", { name: "Révélation Transcendance" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Full Skip" })).toBeNull();
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByRole("button", { name: /Voir le récapitulatif/ })).toBeEnabled();
  });
  it("reuses the existing secret cinematic", () => {
    const done = vi.fn();
    const secret: PulledCard = { ...cards[0]!, card: { ...cards[0]!.card, id: "sukuna-secret", rarity: "secrete" } };
    const secretState = vi.fn();
    render(<CardReveal cards={[secret]} ghostPack onDone={done} onSecretCinematicChange={secretState} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByText("Terminer Sukuna")).toBeTruthy();
    expect(done).not.toHaveBeenCalled();
    expect(secretState.mock.calls).toEqual([[true]]);
    fireEvent.click(screen.getByText("Terminer Sukuna"));
    expect(secretState.mock.calls).toEqual([[true], [false]]);
    fireEvent.click(screen.getByRole("button", { name: /Voir le récapitulatif/ }));
    expect(done).toHaveBeenCalledOnce();
  });
});

describe("Secret Seal audio handoff", () => {
  const secret: PulledCard = { userCardId: "seal-izuku", card: { ...cards[0]!.card, id: "izuku-secret", name: "Izuku Midoriya", rarity: "secrete" } };
  afterEach(() => vi.restoreAllMocks());
  it("pauses only the seal music before unlocking Izuku on the flip", () => {
    const order: string[] = [];
    vi.spyOn(sfx, "getSoundPreferences").mockReturnValue({enabled:true,boosters:true,volume:70,ui:true,notifications:true});
    vi.spyOn(sfx, "getZenkaiAudioContext").mockImplementation(() => { order.push("voice"); return null; });
    render(<CardReveal cards={[secret]} secretSealAudio onDone={vi.fn()} onSecretCinematicChange={active => order.push(active ? "pause" : "resume")} />);
    fireEvent.click(screen.getByRole("button", {name:"Retourner la carte"}));
    expect(order).toEqual(["pause", "voice"]);
    expect(screen.getByText("Terminer Izuku")).toHaveAttribute("data-seal-audio", "true");
    fireEvent.click(screen.getByText("Terminer Izuku"));
    expect(order).toEqual(["pause", "voice", "resume"]);
  });
  it.each([false,true])("does not enable the strict seal mode for ordinary/ghost reveals (%s)", ghostPack => {
    const getContext = vi.spyOn(sfx, "getZenkaiAudioContext").mockReturnValue(null);
    render(<CardReveal cards={[secret]} ghostPack={ghostPack} onDone={vi.fn()} onSecretCinematicChange={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", {name:"Retourner la carte"}));
    expect(screen.getByText("Terminer Izuku")).toHaveAttribute("data-seal-audio", "false");
    expect(getContext).not.toHaveBeenCalled();
  });
});

vi.mock("@/components/secrets/GohanReveal", () => ({ GohanReveal: ({ onDone }: { onDone: () => void }) => <button onClick={onDone}>Terminer Gohan</button> }));

describe("Secret Gohan reveal", () => {
  const secret: PulledCard = { userCardId: "gohan-secret-copy", card: { ...cards[0]!.card, id: "gohan-secret", name: "Gohan SSJ2", rarity: "secrete" } };
  afterEach(() => vi.restoreAllMocks());
  it("conceals secret rarity before flipping", () => {
    const { container } = render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    expect(container.querySelector(".zenkai-reveal-scene")).toHaveAttribute("data-rarity", "commune");
    expect(screen.queryByRole("button", { name: /Terminer Gohan/ })).toBeNull();
  });
  it("starts Gohan on swipe release, not pointermove", () => {
    render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    const hidden = screen.getByRole("button", { name: "Retourner la carte" });
    hidden.setPointerCapture = vi.fn();
    fireEvent(hidden, new MouseEvent("pointerdown", { bubbles: true, clientX: 0 }));
    fireEvent(hidden, new MouseEvent("pointermove", { bubbles: true, clientX: 80 }));
    expect(screen.queryByText("Terminer Gohan")).toBeNull();
    fireEvent(hidden, new MouseEvent("pointerup", { bubbles: true, clientX: 80 }));
    expect(screen.getAllByRole("button", { name: "Terminer Gohan" })).toHaveLength(1);
  });
  it("starts only one secret cinematic", () => {
    render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    const button = screen.getByRole("button", { name: "Retourner la carte" });
    fireEvent.click(button); fireEvent.click(button);
    expect(screen.getAllByRole("button", { name: "Terminer Gohan" })).toHaveLength(1);
    expect(screen.queryByText("Terminer Sukuna")).toBeNull();
    expect(screen.queryByText("Terminer Luffy")).toBeNull();
    expect(screen.queryByText("Terminer Izuku")).toBeNull();
    expect(screen.queryByText("Terminer Bakugo")).toBeNull();
    expect(screen.queryByText("Terminer Vegetto")).toBeNull();
    expect(screen.queryByRole("button", { name: /Gohan SSJ2,/ })).toBeNull();
  });
  it("preserves secret during full skip", () => {
    const onDone = vi.fn();
    render(<CardReveal cards={[cards[0]!, secret]} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
    expect(screen.getByLabelText("Carte 2 sur 2")).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
    expect(screen.getByText("Terminer Gohan")).toBeTruthy();
  });
  it("intercepts rarity skip without announcing secret", () => {
    render(<CardReveal cards={[cards[0]!, secret, cards[2]!]} onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Skip.*Prochaine L/ }));
    expect(screen.getByLabelText("Carte 2 sur 3")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByText("Terminer Gohan")).toBeTruthy();
  });
  it("reveals secret after cinematic and advances", () => {
    const onDone = vi.fn();
    render(<CardReveal cards={[secret]} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    fireEvent.click(screen.getByText("Terminer Gohan"));
    expect(screen.getByRole("button", { name: /Gohan SSJ2,/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Voir le r/ }));
    expect(onDone).toHaveBeenCalledOnce();
  });
  it("bypasses cinematic with reduced motion", () => {
    const original = window.matchMedia;
    vi.spyOn(window, "matchMedia").mockImplementation(query => ({ ...original(query), matches: query === "(prefers-reduced-motion: reduce)" }));
    render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.queryByText("Terminer Gohan")).toBeNull();
    expect(screen.getByRole("button", { name: /Gohan SSJ2,/ })).toBeTruthy();
  });
});

describe("Gohan audio handoff", () => {
  const secret: PulledCard = { userCardId: "gohan-copy", card: { ...cards[0]!.card, id: "gohan-secret", name: "Gohan SSJ2", rarity: "secrete" } };
  afterEach(() => vi.restoreAllMocks());
  it.each([false, true])("pauses and resumes the appropriate music (Ghost=%s)", ghostPack => {
    const order: string[] = [];
    vi.spyOn(sfx, "unlockZenkaiAudio").mockImplementation(() => { order.push("unlock"); });
    render(<CardReveal cards={[secret]} ghostPack={ghostPack} secretSealAudio={!ghostPack} onDone={vi.fn()} onSecretCinematicChange={active => order.push(active ? "pause" : "resume")} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(order).toEqual(["pause", "unlock"]);
    fireEvent.click(screen.getByText("Terminer Gohan"));
    expect(order).toEqual(["pause", "unlock", "resume"]);
    expect(screen.getByRole("button", { name: /Gohan SSJ2,/ })).toBeTruthy();
  });
});

vi.mock("@/components/secrets/LightReveal", () => ({ LightReveal: ({ onDone }: { onDone: () => void }) => <button onClick={onDone}>Terminer Light</button> }));

describe("Secret Light reveal", () => {
  const secret: PulledCard = { userCardId: "light-secret-copy", card: { ...cards[0]!.card, id: "light-secret", name: "Light Yagami", rarity: "secrete" } };
  afterEach(() => vi.restoreAllMocks());
  it("conceals secret rarity before flipping", () => {
    const { container } = render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    expect(container.querySelector(".zenkai-reveal-scene")).toHaveAttribute("data-rarity", "commune");
    expect(screen.queryByRole("button", { name: /Terminer Light/ })).toBeNull();
  });
  it("starts Light on swipe release, not pointermove", () => {
    render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    const hidden = screen.getByRole("button", { name: "Retourner la carte" });
    hidden.setPointerCapture = vi.fn();
    fireEvent(hidden, new MouseEvent("pointerdown", { bubbles: true, clientX: 0 }));
    fireEvent(hidden, new MouseEvent("pointermove", { bubbles: true, clientX: 80 }));
    expect(screen.queryByText("Terminer Light")).toBeNull();
    fireEvent(hidden, new MouseEvent("pointerup", { bubbles: true, clientX: 80 }));
    expect(screen.getAllByRole("button", { name: "Terminer Light" })).toHaveLength(1);
  });
  it("starts only one secret cinematic", () => {
    render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    const button = screen.getByRole("button", { name: "Retourner la carte" });
    fireEvent.click(button); fireEvent.click(button);
    expect(screen.getAllByRole("button", { name: "Terminer Light" })).toHaveLength(1);
    expect(screen.queryByText("Terminer Sukuna")).toBeNull();
    expect(screen.queryByText("Terminer Luffy")).toBeNull();
    expect(screen.queryByText("Terminer Izuku")).toBeNull();
    expect(screen.queryByText("Terminer Bakugo")).toBeNull();
    expect(screen.queryByText("Terminer Vegetto")).toBeNull();
    expect(screen.queryByRole("button", { name: /Light Yagami,/ })).toBeNull();
  });
  it("preserves secret during full skip", () => {
    const onDone = vi.fn();
    render(<CardReveal cards={[cards[0]!, secret]} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
    expect(screen.getByLabelText("Carte 2 sur 2")).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
    expect(screen.getByText("Terminer Light")).toBeTruthy();
  });
  it("intercepts rarity skip without announcing secret", () => {
    render(<CardReveal cards={[cards[0]!, secret, cards[2]!]} onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Skip.*Prochaine L/ }));
    expect(screen.getByLabelText("Carte 2 sur 3")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByText("Terminer Light")).toBeTruthy();
  });
  it("reveals secret after cinematic and advances", () => {
    const onDone = vi.fn();
    render(<CardReveal cards={[secret]} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    fireEvent.click(screen.getByText("Terminer Light"));
    expect(screen.getByRole("button", { name: /Light Yagami,/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Voir le r/ }));
    expect(onDone).toHaveBeenCalledOnce();
  });
  it("bypasses cinematic with reduced motion", () => {
    const original = window.matchMedia;
    vi.spyOn(window, "matchMedia").mockImplementation(query => ({ ...original(query), matches: query === "(prefers-reduced-motion: reduce)" }));
    render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.queryByText("Terminer Light")).toBeNull();
    expect(screen.getByRole("button", { name: /Light Yagami,/ })).toBeTruthy();
  });
});

describe("Light audio handoff", () => {
  const secret: PulledCard = { userCardId: "light-copy", card: { ...cards[0]!.card, id: "light-secret", name: "Light Yagami", rarity: "secrete" } };
  afterEach(() => vi.restoreAllMocks());
  it.each([false, true])("pauses and resumes the appropriate music (Ghost=%s)", ghostPack => {
    const order: string[] = [];
    vi.spyOn(sfx, "unlockZenkaiAudio").mockImplementation(() => { order.push("unlock"); });
    render(<CardReveal cards={[secret]} ghostPack={ghostPack} secretSealAudio={!ghostPack} onDone={vi.fn()} onSecretCinematicChange={active => order.push(active ? "pause" : "resume")} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(order).toEqual(["pause", "unlock"]);
    fireEvent.click(screen.getByText("Terminer Light"));
    expect(order).toEqual(["pause", "unlock", "resume"]);
    expect(screen.getByRole("button", { name: /Light Yagami,/ })).toBeTruthy();
  });
});

vi.mock("@/components/secrets/DuoSecretReveal", () => ({ DuoSecretReveal: ({ onDone }: { onDone: () => void }) => <button onClick={onDone}>Terminer DuoSecret</button> }));

describe("Secret DuoSecret reveal", () => {
  const secret: PulledCard = { userCardId: "duo-secret-copy", card: { ...cards[0]!.card, id: "izuku-katsuki-duo-secret", name: "Izuku & Katsuki", rarity: "secrete" } };
  afterEach(() => vi.restoreAllMocks());
  it("conceals secret rarity before flipping", () => {
    const { container } = render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    expect(container.querySelector(".zenkai-reveal-scene")).toHaveAttribute("data-rarity", "commune");
    expect(screen.queryByRole("button", { name: /Terminer DuoSecret/ })).toBeNull();
  });
  it("starts DuoSecret on swipe release, not pointermove", () => {
    render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    const hidden = screen.getByRole("button", { name: "Retourner la carte" });
    hidden.setPointerCapture = vi.fn();
    fireEvent(hidden, new MouseEvent("pointerdown", { bubbles: true, clientX: 0 }));
    fireEvent(hidden, new MouseEvent("pointermove", { bubbles: true, clientX: 80 }));
    expect(screen.queryByText("Terminer DuoSecret")).toBeNull();
    fireEvent(hidden, new MouseEvent("pointerup", { bubbles: true, clientX: 80 }));
    expect(screen.getAllByRole("button", { name: "Terminer DuoSecret" })).toHaveLength(1);
  });
  it("starts only one secret cinematic", () => {
    render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    const button = screen.getByRole("button", { name: "Retourner la carte" });
    fireEvent.click(button); fireEvent.click(button);
    expect(screen.getAllByRole("button", { name: "Terminer DuoSecret" })).toHaveLength(1);
    expect(screen.queryByText("Terminer Sukuna")).toBeNull();
    expect(screen.queryByText("Terminer Luffy")).toBeNull();
    expect(screen.queryByText("Terminer Izuku")).toBeNull();
    expect(screen.queryByText("Terminer Bakugo")).toBeNull();
    expect(screen.queryByText("Terminer Vegetto")).toBeNull();
    expect(screen.queryByRole("button", { name: /Izuku & Katsuki,/ })).toBeNull();
  });
  it("preserves secret during full skip", () => {
    const onDone = vi.fn();
    render(<CardReveal cards={[cards[0]!, secret]} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
    expect(screen.getByLabelText("Carte 2 sur 2")).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Full Skip" }));
    expect(screen.getByText("Terminer DuoSecret")).toBeTruthy();
  });
  it("intercepts rarity skip without announcing secret", () => {
    render(<CardReveal cards={[cards[0]!, secret, cards[2]!]} onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Skip.*Prochaine L/ }));
    expect(screen.getByLabelText("Carte 2 sur 3")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.getByText("Terminer DuoSecret")).toBeTruthy();
  });
  it("reveals secret after cinematic and advances", () => {
    const onDone = vi.fn();
    render(<CardReveal cards={[secret]} onDone={onDone} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    fireEvent.click(screen.getByText("Terminer DuoSecret"));
    expect(screen.getByRole("button", { name: /Izuku & Katsuki,/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Voir le r/ }));
    expect(onDone).toHaveBeenCalledOnce();
  });
  it("bypasses cinematic with reduced motion", () => {
    const original = window.matchMedia;
    vi.spyOn(window, "matchMedia").mockImplementation(query => ({ ...original(query), matches: query === "(prefers-reduced-motion: reduce)" }));
    render(<CardReveal cards={[secret]} onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(screen.queryByText("Terminer DuoSecret")).toBeNull();
    expect(screen.getByRole("button", { name: /Izuku & Katsuki,/ })).toBeTruthy();
  });
});

describe("DuoSecret audio handoff", () => {
  const secret: PulledCard = { userCardId: "duo-secret-copy", card: { ...cards[0]!.card, id: "izuku-katsuki-duo-secret", name: "Izuku & Katsuki", rarity: "secrete" } };
  afterEach(() => vi.restoreAllMocks());
  it.each([false, true])("pauses and resumes the appropriate music (Sceau=%s)", seal => {
    const order: string[] = [];
    vi.spyOn(sfx, "unlockZenkaiAudio").mockImplementation(() => { order.push("unlock"); });
    render(<CardReveal cards={[secret]} secretSealAudio={seal} onDone={vi.fn()} onSecretCinematicChange={active => order.push(active ? "pause" : "resume")} />);
    fireEvent.click(screen.getByRole("button", { name: "Retourner la carte" }));
    expect(order).toEqual(["pause", "unlock"]);
    fireEvent.click(screen.getByText("Terminer DuoSecret"));
    expect(order).toEqual(["pause", "unlock", "resume"]);
    expect(screen.getByRole("button", { name: /Izuku & Katsuki,/ })).toBeTruthy();
  });
});

describe("Manga in the normal booster reveal", () => {
  const rudo: MangaIssue = {card: MANGA_METADATA[5]!, serial: 1, boosterIndex: 1, issueId: "rudo-issue"};
  const zoro: MangaIssue = {card: MANGA_METADATA[6]!, serial: 10, boosterIndex: 2, issueId: "zoro-issue"};
  const ordinary = (count: number) => Array.from({length: count * 5}, (_, i) => ({
    ...cards[0]!, userCardId: `normal-${i}`,
  }));
  const flip = () => fireEvent.click(screen.getByRole("button", {name: "Retourner la carte"}));
  const next = () => fireEvent.click(screen.getByRole("button", {name: /Carte suivante/}));
  const fullSkip = () => fireEvent.click(screen.getByRole("button", {name: "Full Skip"}));

  it("mounts the decorative aura only for a face-down Manga, and restarts for the next Manga", () => {
    const {container} = render(<CardReveal cards={ordinary(1)} mangaCards={[rudo,zoro]} onDone={vi.fn()} />);
    const aura = () => container.querySelector("canvas.manga-reveal-aura-v3");
    expect(aura()).toBeNull();
    fullSkip();
    const first = aura();
    expect(first).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("button", {name: "Retourner la carte"}).contains(first)).toBe(false);
    flip();
    expect(aura()).toBeNull();
    next();
    expect(aura()).not.toBeNull();
    expect(aura()).not.toBe(first);
    fullSkip();
    expect(aura()).toBeNull();
  });

  it("counts the Manga as the sixth card and flips it in the same scene", () => {
    const done = vi.fn();
    const {container} = render(<CardReveal cards={ordinary(1)} mangaCards={[rudo]} onDone={done}
      backTheme={{image: CARD_BACK_BY_PACK.shonen}} />);
    const scene = container.querySelector(".zenkai-reveal-scene");
    expect(screen.getByLabelText("Carte 1 sur 6")).toBeVisible();
    for (let i = 0; i < 5; i++) {
      flip();
      expect(screen.queryByRole("button", {name: /Voir le récapitulatif/})).toBeNull();
      next();
    }
    expect(container.querySelector(".zenkai-reveal-scene")).toBe(scene);
    expect(screen.getByLabelText("Carte 6 sur 6")).toBeVisible();
    expect(screen.queryByRole("img", {name: rudo.card.name})).toBeNull();
    expect(container.querySelector(".card-opening-rarity-outline[data-card-rarity=manga]")).toBeInTheDocument();
    flip();
    expect(container.querySelector(".flip-inner")).toHaveClass("flipped");
    expect(screen.getByRole("img", {name: rudo.card.name})).toHaveAttribute("src", mangaImage(rudo.card.id));
    expect(screen.getByText(/001 \/ 050/)).toBeVisible();
    expect(screen.getByText("NOUVEAU")).toBeVisible();
    expect(done).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", {name: /Voir le récapitulatif/}));
    expect(done).toHaveBeenCalledOnce();
  });

  it.each([5, 10])("includes all x%s bonus cards and never skips an unrevealed Manga", count => {
    const done = vi.fn();
    render(<CardReveal cards={ordinary(count)} mangaCards={[rudo,zoro]} onDone={done}/>);
    expect(screen.getByLabelText(`Carte 1 sur ${count * 5 + 2}`)).toBeVisible();
    fullSkip();
    expect(screen.getByLabelText(`Carte ${count * 5 + 1} sur ${count * 5 + 2}`)).toBeVisible();
    expect(done).not.toHaveBeenCalled();
    fullSkip(); // reveal Rudo, do not acknowledge
    expect(screen.getByRole("img", {name: rudo.card.name})).toBeVisible();
    fullSkip(); // next Manga remains face down
    expect(screen.getByLabelText(`Carte ${count * 5 + 2} sur ${count * 5 + 2}`)).toBeVisible();
    expect(screen.queryByRole("img", {name: zoro.card.name})).toBeNull();
    flip();
    expect(screen.getByRole("img", {name: zoro.card.name})).toBeVisible();
    expect(done).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", {name:/Voir le récapitulatif/}));
    expect(done).toHaveBeenCalledOnce();
  });

  it.each(Object.entries(CARD_BACK_BY_PACK))("reuses the official %s card back", (_pack, image) => {
    render(<CardReveal cards={[]} mangaCards={[rudo]} backTheme={{image}} onDone={vi.fn()} />);
    const button = screen.getByRole("button", {name: "Retourner la carte"});
    expect(button.querySelector("img")).toHaveAttribute("src", image);
    expect(button.querySelector(".card-opening-rarity-outline[data-card-rarity=manga]")).toBeInTheDocument();
    expect(document.querySelector(".manga-reveal-aura-v3")).toBeInTheDocument();
    expect(screen.queryByRole("img", {name: rudo.card.name})).toBeNull();
    flip();
    expect(document.querySelector(".manga-reveal-aura-v3")).toBeNull();
    expect(screen.getByRole("img", {name: rudo.card.name})).toBeVisible();
  });

  it("reveals a Manga on swipe without immediately advancing", () => {
    const done = vi.fn();
    render(<CardReveal cards={[]} mangaCards={[rudo]} onDone={done} />);
    const button = screen.getByRole("button", {name: "Retourner la carte"});
    button.setPointerCapture = vi.fn();
    fireEvent(button, new MouseEvent("pointerdown", {bubbles:true, clientX: 0}));
    fireEvent(button, new MouseEvent("pointermove", {bubbles:true, clientX: 80}));
    fireEvent(button, new MouseEvent("pointerup", {bubbles:true, clientX: 80}));
    fireEvent.click(button);
    expect(screen.getByRole("img", {name: rudo.card.name})).toBeVisible();
    expect(done).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", {name: "Voir le récapitulatif"}));
    expect(done).toHaveBeenCalledOnce();
  });

  it("keeps a Secret cinematic before the Manga during a full skip", () => {
    const done = vi.fn();
    const secret: PulledCard = {...cards[0]!, card: {...cards[0]!.card, id: "gohan-secret", name: "Gohan SSJ2", rarity: "secrete"}};
    render(<CardReveal cards={[cards[0]!,secret]} mangaCards={[rudo]} onDone={done}/>);
    fullSkip();
    expect(screen.getByLabelText("Carte 2 sur 3")).toBeVisible();
    fullSkip();
    fireEvent.click(screen.getByText("Terminer Gohan"));
    fullSkip();
    expect(screen.getByLabelText("Carte 3 sur 3")).toBeVisible();
    expect(screen.queryByRole("img", {name: rudo.card.name})).toBeNull();
    expect(done).not.toHaveBeenCalled();
    flip();
    fireEvent.click(screen.getByRole("button", { name: /Voir le récapitulatif/ }));
    expect(done).toHaveBeenCalledOnce();
  });
});


describe("Manga Awakening manual finale", () => {
  it("locks skips without Ghost visuals and displays the actual batch positions", () => {
    const done = vi.fn();
    const manga: MangaIssue = {card: MANGA_METADATA.find(m=>m.supplyLimit===30)!, serial: 1, boosterIndex: 1, issueId: "aw-final"};
    render(<CardReveal cards={cards.slice(0,1)} mangaCards={[manga]} onDone={done} lockSkip progressOffset={48} progressTotal={50} />);
    expect(screen.getByLabelText("Carte 49 sur 50")).toBeVisible();
    expect(screen.queryByRole("button", {name: "Full Skip"})).toBeNull();
    expect(document.querySelector(".ghost-deck-layer")).toBeNull();
    fireEvent.click(screen.getByRole("button", {name: "Retourner la carte"}));
    fireEvent.click(screen.getByRole("button", {name: /Carte suivante/}));
    expect(screen.getByLabelText("Carte 50 sur 50")).toBeVisible();
    expect(done).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", {name: "Retourner la carte"}));
    expect(screen.getByRole("img", {name: manga.card.name})).toBeVisible();
    fireEvent.click(screen.getByRole("button", {name: /Voir le récapitulatif/}));
    expect(done).toHaveBeenCalledOnce();
  });
  it("cannot skip the Transcendance cinematic of a guaranteed reward", () => {
    vi.useFakeTimers();
    try {
      render(<CardReveal cards={[{...cards[0]!, customTranscendance: true}]} onDone={vi.fn()} lockSkip transcendanceGuaranteed />);
      fireEvent.click(screen.getByRole("button", {name: "Retourner la carte"}));
      expect(screen.getByRole("status", {name: "Révélation Transcendance"})).toBeVisible();
      expect(screen.queryByRole("button", {name: "Full Skip"})).toBeNull();
      act(()=>vi.advanceTimersByTime(3000));
      expect(screen.getByRole("button", {name: /Voir le récapitulatif/})).toBeEnabled();
    } finally { vi.useRealTimers(); }
  });
});
