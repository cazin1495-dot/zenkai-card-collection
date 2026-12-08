import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProfileCosmeticSelector } from "./ProfileCosmeticSelector";
import { DAI_BANNERS, EXCLUSIVE_BANNERS } from "@/lib/dai-banners";
afterEach(cleanup);
describe("Dai banner selector", () => {
  it("hides every exclusive banner when the player has no grants", () => {
    render(<ProfileCosmeticSelector includeAdvent unlocked={[]} equipped={{}} onChange={vi.fn()} />);
    const select = screen.getByRole("combobox", { name: "Bannière" });
    for (const item of EXCLUSIVE_BANNERS) expect(within(select).queryByRole("option", { name: item.name })).toBeNull();
  });
  it("allows the owner to select any of the four granted banners", () => {
    const onChange = vi.fn();
    render(<ProfileCosmeticSelector includeAdvent unlocked={DAI_BANNERS.map(item => item.id)} equipped={{}} onChange={onChange} />);
    const select = screen.getByRole("combobox", { name: "Bannière" });
    for (const item of DAI_BANNERS) {
      expect(within(select).getByRole("option", { name: item.name })).not.toBeDisabled();
      fireEvent.change(select, { target: { value: item.id } });
      expect(onChange).toHaveBeenLastCalledWith({ banner: item.id });
    }
  });
  it.each(EXCLUSIVE_BANNERS)("preserve le droit individuel et le retour classique : $id", item => {
    const onChange = vi.fn();
    const onClassicChange = vi.fn();
    const classicChoices = {
      frame: { value: "steel", options: [{ id: "steel", name: "Acier", unlocked: true, requirement: "Depart" }] },
      banner: { value: "solar", options: [{ id: "solar", name: "Or Solaire", unlocked: true, requirement: "Depart" }] },
    };
    const props = { includeAdvent: true, unlocked: [item.id, "cadre_or"], classicChoices, onChange, onClassicChange };
    const { rerender } = render(<ProfileCosmeticSelector {...props} equipped={{ frame: "cadre_or", banner: item.id }} />);
    const select = screen.getByRole("combobox", { name: "Bannière" });
    expect(select).toHaveValue(item.id);
    for (const other of EXCLUSIVE_BANNERS) {
      if (other.id !== item.id) expect(within(select).queryByRole("option", { name: other.name })).toBeNull();
    }
    expect(within(select).getByRole("option", { name: item.name })).toBeEnabled();
    fireEvent.change(select, { target: { value: "classic:solar" } });
    expect(onClassicChange).toHaveBeenCalledOnce();
    expect(onClassicChange).toHaveBeenCalledWith("banner", "solar", { frame: "cadre_or" });
    expect(onChange).not.toHaveBeenCalled();
    rerender(<ProfileCosmeticSelector {...props} equipped={{ frame: "cadre_or" }} />);
    expect(select).toHaveValue("classic:solar");
    fireEvent.change(select, { target: { value: item.id } });
    expect(onChange).toHaveBeenCalledWith({ frame: "cadre_or", banner: item.id });
  });
});
