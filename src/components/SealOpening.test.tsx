// @vitest-environment jsdom

import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { SealXpSummary } from "./OpeningXpSummary";
import { CardReveal } from "./CardReveal";
import type { PulledCard } from "@/lib/cards";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Interface des Sceaux exclusifs", () => {
  it.each([
    ["sceau_mythique", "Sceau Mythique", 1200],
    ["sceau_transcendance", "Sceau Transcendance", 2900],
    ["sceau_duo", "Sceau Duo", 2900],
  ] as const)("affiche le bilan officiel : %s", (reward, label, xp) => {
    render(
      <SealXpSummary
        result={{
          reward,
          cardCount: 5,
          discoveryXp: xp,
          discoveries: {
            commune: 1,
            non_commune: 1,
            rare: 1,
            epique: 1,
            ...(reward === "sceau_mythique"
              ? { mythique: 1 }
              : reward === "sceau_duo"
                ? { duo: 1 }
                : { transcendance: 1 }),
          },
        }}
      />
    );

    expect(screen.getByText(`Bilan du ${label}`))
      .toBeTruthy();

    expect(screen.getByText(
      `+${xp.toLocaleString("fr-FR").replace(/\s/g, " ")} XP`
    )).toBeTruthy();

    expect(screen.getByText(
      "5 carte(s) obtenue(s) · 0 Zen"
    )).toBeTruthy();

    expect(screen.getByText(
      "5 nouvelle(s) carte(s) découverte(s)"
    )).toBeTruthy();
  });

  it("affiche zero XP sans nouvelle decouverte", () => {
    render(
      <SealXpSummary
        result={{
          reward: "sceau_transcendance",
          cardCount: 5,
          discoveryXp: 0,
          discoveries: {},
        }}
      />
    );

    expect(screen.getByText("+0 XP")).toBeTruthy();

    expect(screen.getByText(
      "0 nouvelle(s) carte(s) découverte(s)"
    )).toBeTruthy();
  });

  it.each([true, false])(
    "adapte uniquement le libelle garanti : %s",
    guaranteed => {
      vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }));

      const item: PulledCard = {
        userCardId: "seal-test-copy",
        customTranscendance: true,
        card: {
          id: "seal-test-transcendance",
          name: "Test Transcendance",
          title: "Test",
          description: "",
          rarity: "mythique",
          sort_order: 1,
          transcendance_series_number: "TEST-001-TR",
        },
      };

      render(
        <CardReveal
          cards={[item]}
          onDone={vi.fn()}
          transcendRate={0.02}
          transcendanceGuaranteed={guaranteed}
          transcendRateNote={
            guaranteed
              ? "SCEAU TRANSCENDANCE"
              : "TAUX STANDARD"
          }
        />
      );

      fireEvent.click(screen.getByRole("button", {
        name: "Retourner la carte",
      }));

      expect(screen.getByText(
        guaranteed
          ? "ÉVEIL ULTIME · GARANTIE"
          : "ÉVEIL ULTIME · 0,02 %"
      )).toBeTruthy();

      expect(screen.getByRole("status", {
        name: "Révélation Transcendance",
      })).toBeTruthy();
    }
  );
});
