import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { CelestialOpeningDemo } from "./CelestialOpeningDemo";
import { BoosterPack } from "./BoosterPack";

describe("Éveil Céleste", () => {
  beforeEach(() => localStorage.clear());

  it("only displays celestial effects when enabled", () => {
    const { container, rerender } = render(
      <BoosterPack state="opening" />
    );

    expect(container.querySelector(".celestial-energy")).toBeNull();

    rerender(<BoosterPack state="opening" ultimate />);

    expect(container.querySelector(".celestial-energy")).not.toBeNull();
    expect(container.querySelectorAll(".celestial-particle")).toHaveLength(24);
    expect(container.querySelector(".celestial-burst")).toBeNull();

    rerender(<BoosterPack state="tearing" ultimate />);
    expect(container.querySelector(".celestial-burst")).not.toBeNull();

    rerender(<BoosterPack state="idle" ultimate />);
    expect(container.querySelector(".celestial-energy")).toBeNull();
  });

  it("plays the free demo without modifying local storage", async () => {
    localStorage.setItem("test-save", "preserved");
    const before = JSON.stringify(localStorage);

    render(<CelestialOpeningDemo />);

    fireEvent.click(screen.getByRole("button", {
      name: "Tester gratuitement",
    }));

    const booster = screen.getByRole("button", {
      name: "Déchirer le booster",
    });

    expect(booster).toHaveAttribute("data-celestial", "true");
    fireEvent.click(booster);

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(
        "Éveil Céleste terminé !"
      );
    }, { timeout: 3500 });

    expect(JSON.stringify(localStorage)).toBe(before);

    fireEvent.click(screen.getByRole("button", {
      name: "Rejouer Éveil Céleste",
    }));

    expect(screen.getByRole("button", {
      name: "Déchirer le booster",
    })).toBeTruthy();

    expect(JSON.stringify(localStorage)).toBe(before);
  });
});
