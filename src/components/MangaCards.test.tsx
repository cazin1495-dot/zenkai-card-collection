import { CARD_BACK_BY_PACK } from "@/lib/cards";
import { waitFor, render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { MangaRewardCards } from "./MangaCards";
import { MANGA_METADATA } from "@/lib/manga-metadata";
describe("revelation Manga independante",()=>{
  it("affiche le numero puis rejoint automatiquement le recapitulatif",async () =>{
    const onDone=vi.fn();
    render(<MangaRewardCards cards={[{card:MANGA_METADATA[6]!,serial:10,boosterIndex:1,issueId:"test"}]} onDone={onDone}/>);
    expect(screen.queryByText("010 / 010")).not.toBeInTheDocument();
    expect(screen.queryByText("Roronoa Zoro")).not.toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
    expect(document.querySelector(".manga-reveal-halo")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", {name: "Retourner la carte Manga"}));
    expect(document.querySelector(".manga-reveal-arrival")).not.toBeNull();
    expect(screen.getByText("010 / 010")).toBeVisible();
    expect(screen.getByText("Roronoa Zoro")).toBeVisible();
    expect(screen.queryByRole("button",{name:/vendre|recycler|échanger/i})).not.toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1), { timeout: 2000 });
    expect(onDone).toHaveBeenCalledTimes(1);
  });
  it("aucune carte a reveler lorsqu'aucune attribution n'a eu lieu",()=>{
    render(<MangaRewardCards cards={[]} onDone={vi.fn()}/>);
    expect(screen.queryByRole("region",{name:"Ascensions Manga obtenues"})).not.toBeInTheDocument();
  });
});

describe("Manga reveal effects", () => {
  const card = {card:MANGA_METADATA[6]!,serial:10,boosterIndex:1,issueId:"test"};
  it("keeps summary free of reveal effects", () => {
    const {container} = render(<MangaRewardCards cards={[card]} />);
    expect(screen.getByText("010 / 010")).toBeVisible();
    expect(container.querySelector(".manga-reveal-halo, .manga-reveal-arrival")).toBeNull();
  });
  it("requires every Manga card to be revealed", () => {
    const onDone = vi.fn();
    render(<MangaRewardCards cards={[card,{...card,issueId:"test2",serial:9}]} onDone={onDone}/>);
    fireEvent.click(screen.getByRole("button",{name:"Retourner la carte Manga"}));
    expect(screen.getByText("010 / 010")).toBeVisible();
    expect(screen.queryByText("009 / 010")).not.toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button",{name:"Retourner la carte Manga"}));
    expect(screen.getByText("009 / 010")).toBeVisible();
    expect(onDone).not.toHaveBeenCalled();
  });
});


describe("official Manga card backs", () => {
  it.each(Object.entries(CARD_BACK_BY_PACK))("uses the official back for %s", (_pack, image) => {
    const card = {card:MANGA_METADATA[6]!,serial:10,boosterIndex:1,issueId:"back-test"};
    const {container} = render(<MangaRewardCards cards={[card]} backImage={image} onDone={vi.fn()} />);
    const button = screen.getByRole("button", {name:"Retourner la carte Manga"});
    expect(button.querySelector("img")).toHaveAttribute("src", image);
    expect(button.querySelector(".card-opening-rarity-outline[data-card-rarity=manga]")).toBeInTheDocument();
    expect(screen.queryByText("Roronoa Zoro")).not.toBeInTheDocument();
    fireEvent.click(button);
    expect(container.querySelector(".manga-reveal-back")).toBeNull();
    expect(container.querySelector(".card-opening-rarity-outline[data-card-rarity=manga]")).toBeNull();
    expect(screen.getByText("Roronoa Zoro")).toBeVisible();
  });
});
