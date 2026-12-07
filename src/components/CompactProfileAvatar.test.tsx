import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CompactProfileAvatar } from "./CompactProfileAvatar";

describe("Compact profile avatar", () => {
  it.each(["header", "mobile", "friend"] as const)("shows the equipped Advent frame in %s size", size => {
    const { container } = render(<CompactProfileAvatar image="/avatar.jpg" username="Test" frame="solar" equippedFrame="noel_2026_flocon" level={1} size={size} />);
    expect(container.querySelector(`.compact-profile-avatar-${size} .profile-frame-noel_2026_flocon img`)?.getAttribute("src")).toBe("/avatar.jpg");
  });
  it("preserves the frame when the portrait fails and retries a changed image", () => {
    const { container, rerender } = render(<CompactProfileAvatar image="/bad.jpg" username="Test" frame="rainbow" level={1} />);
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector(".profile-frame-rainbow .profile-frame-image")?.textContent).toBe("T");
    rerender(<CompactProfileAvatar image="/new.jpg" username="Test" frame="rainbow" level={1} />);
    expect(container.querySelector("img")?.getAttribute("src")).toBe("/new.jpg");
  });
});
