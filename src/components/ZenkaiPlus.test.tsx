import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ZenkaiPlus, PlusBadge } from "./ZenkaiPlus";
import { getGuestBalance } from "@/lib/guest-collection";

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ session: null, guest: true }),
}));

describe("Zenkai+ local demo", () => {
  beforeEach(() => localStorage.clear());

  it("activates once, selects an avatar, and can be disabled and reactivated", async () => {
    render(<ZenkaiPlus />);
    fireEvent.click(screen.getByRole("button", { name: "Zenkai+" }));
    expect(screen.getByText(/mode test gratuit/i)).toBeTruthy();
    const activate = await screen.findByRole("button", { name: "Activer Zenkai+ (Mode Test)" });
    await waitFor(() => expect(activate).toBeEnabled());
    fireEvent.click(activate);
    expect(getGuestBalance()).toBe(800);
    const avatar = screen.getByRole("button", { name: "Goku Ultra Instinct PLUS" });
    fireEvent.click(avatar);
    expect(avatar).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Désactiver Zenkai+" }));
    fireEvent.click(screen.getByRole("button", { name: "Activer Zenkai+ (Mode Test)" }));
    expect(getGuestBalance()).toBe(800);
    expect(screen.getByRole("button", { name: "Goku Ultra Instinct PLUS" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});

describe("subscription offers", () => {
  beforeEach(() => localStorage.clear());

  it("unlocks avatars progressively without repeating welcome rewards", async () => {
    render(<ZenkaiPlus />);
    fireEvent.click(screen.getByRole("button", { name: "Zenkai+" }));

    const activate = await screen.findByRole("button", {
      name: "Activer Zenkai+ (Mode Test)",
    });

    fireEvent.click(activate);
    expect(getGuestBalance()).toBe(800);
    expect(screen.getByRole("button", { name: /Sasuke/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Sung Jinwoo/ })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", {
      name: "Activer Zenkai Premium (Mode Test)",
    }));

    expect(getGuestBalance()).toBe(1100);
    expect(screen.getByRole("button", { name: /Sasuke/ })).toBeEnabled();
    expect(screen.getByRole("button", { name: /Sung Jinwoo/ })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", {
      name: "Activer Zenkai Ultimate (Mode Test)",
    }));

    expect(getGuestBalance()).toBe(1500);
    const avatar = screen.getByRole("button", { name: /Sung Jinwoo/ });
    expect(avatar).toBeEnabled();
    fireEvent.click(avatar);
    expect(avatar).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", {
      name: "Activer Zenkai+ (Mode Test)",
    }));

    expect(avatar).toBeDisabled();
    expect(avatar).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(screen.getByRole("button", {
      name: "Activer Zenkai Ultimate (Mode Test)",
    }));

    expect(avatar).toBeEnabled();
    expect(avatar).toHaveAttribute("aria-pressed", "true");
    expect(getGuestBalance()).toBe(1500);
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
