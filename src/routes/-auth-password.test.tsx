import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PasswordInput } from "./auth";

describe("Password visibility", () => {
  it("masks passwords by default and toggles visibility without submitting", () => {
    const submit = vi.fn((e) => e.preventDefault());
    render(<form onSubmit={submit}><PasswordInput aria-label="Password" defaultValue="Secret123" /></form>);
    const input = screen.getByLabelText("Password");
    expect(input).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByRole("button", { name: "Afficher le mot de passe" }));
    expect(input).toHaveAttribute("type", "text");
    expect(input).toHaveValue("Secret123");
    fireEvent.click(screen.getByRole("button", { name: "Masquer le mot de passe" }));
    expect(input).toHaveAttribute("type", "password");
    expect(submit).not.toHaveBeenCalled();
  });
  it("keeps visibility independent between fields", () => {
    render(<><PasswordInput aria-label="First" /><PasswordInput aria-label="Second" /></>);
    const buttons = screen.getAllByRole("button", { name: "Afficher le mot de passe" });
    expect(buttons).toHaveLength(2);
    const first = buttons[0];
    if (!first) throw new Error("Missing password toggle");
    fireEvent.click(first);
    expect(screen.getByLabelText("First")).toHaveAttribute("type", "text");
    expect(screen.getByLabelText("Second")).toHaveAttribute("type", "password");
  });
});
