import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ProfileAvatarAura } from "./ProfileAvatarAura";
import { CHARACTER_PROFILE_AURAS } from "@/lib/profile-character-auras";

// IDs, distinct effects, static ring and accessible decoration.
afterEach(cleanup);
describe("ProfileAvatarAura", () => {
  it.each([
    ["aura_profil", null],
    ["aura_cosmique", "stars"],
    ["aura_astrale", "astral"],
    ["aura_divine", "rays"],
    ["aura_ultime", "lightning"],
  ] as const)("renders %s with an exterior ring", (id, layer) => {
    const { container } = render(<ProfileAvatarAura auraId={id} />);
    expect(container.querySelector(`.profile-aura-${id}`)).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelector('.profile-aura-rim circle[r="49"]')).toBeTruthy();
    expect(container.querySelector("svg")).toHaveAttribute("focusable", "false");
    if (layer) expect(container.querySelector(`[data-aura-layer="${layer}"]`)).toBeTruthy();
    else expect(container.querySelector("[data-aura-layer]")).toBeNull();
  });
  it.each(CHARACTER_PROFILE_AURAS)("renders $id as decorative animated artwork with static fallback", item => {
    const { container } = render(<ProfileAvatarAura auraId={item.id} />);
    const aura = container.querySelector(`.profile-aura-${item.id}`);
    expect(aura).toHaveAttribute("aria-hidden", "true");
    expect(aura?.querySelector("img")).toHaveAttribute("src", item.asset);
    expect(aura?.querySelector("img")).toHaveAttribute("alt", "");
    expect(aura?.querySelector("source")).toHaveAttribute("media", "(prefers-reduced-motion: reduce)");
    expect(aura?.querySelector("source")).toHaveAttribute("srcset", item.staticAsset);
    expect(aura?.querySelector("svg")).toBeNull();
  });
  it("does not render a missing or invalid aura", () => {
    const { container, rerender } = render(<ProfileAvatarAura auraId="" />);
    expect(container.firstChild).toBeNull();
    rerender(<ProfileAvatarAura auraId="cadre_or" />);
    expect(container.firstChild).toBeNull();
  });
  it("uses unique SVG gradient IDs for simultaneous avatars", () => {
    const { container } = render(<><ProfileAvatarAura auraId="aura_cosmique" /><ProfileAvatarAura auraId="aura_cosmique" /></>);
    const ids = [...container.querySelectorAll("defs [id]")].map(node => node.id);
    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(4);
    for (const avatar of container.querySelectorAll(".profile-progression-aura")) {
      const ring = avatar.querySelector("linearGradient")!;
      expect(avatar.querySelector(`[stroke="url(#${ring.id})"]`)).toBeTruthy();
    }
  });
});
