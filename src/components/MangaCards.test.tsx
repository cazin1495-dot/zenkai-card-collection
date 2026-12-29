import { render, screen, fireEvent, within } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { MangaCardView } from "./MangaCards";
import { MANGA_METADATA, mangaImage } from "@/lib/manga-metadata";

describe("Manga card view and zoom", () => {
  const card = MANGA_METADATA[6]!;

  it("opens the owned card in an accessible dialog with its original serial", () => {
    render(<MangaCardView card={card} serial={10} issued={10} zoomable />);
    expect(screen.getByText("010 / 010")).toBeVisible();
    const trigger = screen.getByRole("button", { name: "Agrandir Roronoa Zoro" });
    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "Roronoa Zoro" });
    expect(within(dialog).getByRole("img", { name: card.name })).toHaveAttribute("src", mangaImage(card.id));
    expect(within(dialog).getByText("010 / 010")).toBeVisible();
    expect(within(dialog).queryByRole("button", { name: /vendre|recycler|échanger/i })).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it.each(["summary", "collectionGrid"] as const)("uses the classic ratio in %s without changing the original zoom", (mode) => {
    const { rerender } = render(<MangaCardView card={card} serial={10} zoomable summary={mode === "summary"} collectionGrid={mode === "collectionGrid"} />);
    const trigger = screen.getByRole("button", {name: "Agrandir Roronoa Zoro"});
    expect(trigger.firstElementChild).toHaveClass("aspect-[2.5/3.5]", "w-full");
    expect(within(trigger).getByRole("img", {name: card.name})).toHaveClass("object-contain");
    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog", {name: card.name});
    expect(within(dialog).getByRole("img", {name: card.name}).parentElement).toHaveClass("aspect-[2/3]");
    fireEvent.click(within(dialog).getByRole("button", {name: "Close"}));
    rerender(<MangaCardView card={card} serial={10} zoomable />);
    expect(screen.getByRole("button", {name: "Agrandir Roronoa Zoro"}).firstElementChild).toHaveClass("aspect-[2/3]");
  });

  it("does not offer collection zoom for an unowned card", () => {
    render(<MangaCardView card={card} serial={null} issued={0} zoomable />);
    expect(screen.getByText("Non possédée")).toBeVisible();
    expect(screen.queryByRole("button", { name: /Agrandir/ })).toBeNull();
  });

  it("keeps a plain catalogue preview if zoom is not opted in", () => {
    const { container } = render(<MangaCardView card={card} serial={10} />);
    expect(screen.getByText("010 / 010")).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();
    expect(container.querySelector(".card-opening-rarity-outline, .manga-reveal-halo")).toBeNull();
  });

  it("keeps the identity and serial visible if an illustration fails to load", () => {
    render(<MangaCardView card={card} serial={10} zoomable />);
    fireEvent.error(screen.getByRole("img", { name: card.name }));
    expect(screen.getByRole("status")).toHaveTextContent("Illustration indisponible");
    expect(screen.getByText("010 / 010")).toBeVisible();
  });
});
