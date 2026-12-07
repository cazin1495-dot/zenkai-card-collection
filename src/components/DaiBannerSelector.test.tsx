import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProfileCosmeticSelector } from "./ProfileCosmeticSelector";
import { DAI_BANNERS } from "@/lib/dai-banners";
afterEach(cleanup);
describe("Dai banner selector", () => {
  it("hides every exclusive banner when the player has no grants", () => {
    render(<ProfileCosmeticSelector includeAdvent unlocked={[]} equipped={{}} onChange={vi.fn()} />);
    const select = screen.getByRole("combobox", { name: "Bannière de progression" });
    for (const item of DAI_BANNERS) expect(within(select).queryByRole("option", { name: item.name })).toBeNull();
  });
  it("allows the owner to select any of the four granted banners", () => {
    const onChange = vi.fn();
    render(<ProfileCosmeticSelector includeAdvent unlocked={DAI_BANNERS.map(item => item.id)} equipped={{}} onChange={onChange} />);
    const select = screen.getByRole("combobox", { name: "Bannière de progression" });
    for (const item of DAI_BANNERS) {
      expect(within(select).getByRole("option", { name: item.name })).not.toBeDisabled();
      fireEvent.change(select, { target: { value: item.id } });
      expect(onChange).toHaveBeenLastCalledWith({ banner: item.id });
    }
  });
});
