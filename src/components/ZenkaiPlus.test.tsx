import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ZenkaiPlus, PlusBadge } from "./ZenkaiPlus";
import { getGuestBalance } from "@/lib/guest-collection";

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ session: null, guest: true }),
}));

describe("Abonnements pendant la beta", () => {
  beforeEach(() => localStorage.clear());

  it("interdit les activations et les recompenses payantes", async () => {
    const balance = getGuestBalance();

    render(<ZenkaiPlus />);
    fireEvent.click(screen.getByRole("button", {
      name: "Zenkai+",
    }));

    expect((await screen.findAllByText(
      /Disponible après la bêta/i
    )).length).toBeGreaterThan(0);

    expect(screen.queryAllByRole("button", {
      name: /Activer Zenkai/i,
    })).toHaveLength(0);

    expect(getGuestBalance()).toBe(balance);
  });
});

describe("subscription badges", () => {
  it("displays the correct badge for each tier", () => {
    const { rerender, container } = render(<PlusBadge tier="free" />);
    expect(container.firstChild).toBeNull();

    rerender(<PlusBadge tier="plus" />);
    expect(screen.getByText("ZENKAI+")).toHaveClass("text-sky-400");

    rerender(<PlusBadge tier="premium" />);
    expect(screen.getByText("PREMIUM")).toHaveClass("text-violet-400");

    rerender(<PlusBadge tier="ultimate" />);
    expect(screen.getByText("ULTIMATE")).toHaveClass(
      "text-amber-300",
      "motion-safe:animate-pulse",
    );

    rerender(<PlusBadge tier="free" />);
    expect(container.firstChild).toBeNull();
  });
});
