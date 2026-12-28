import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { MangaRewardCards } from "./MangaCards";
import { MANGA_METADATA } from "@/lib/manga-metadata";
describe("revelation Manga independante",()=>{
  it("affiche le numero et permet de confirmer explicitement le recu",()=>{
    const onDone=vi.fn();
    render(<MangaRewardCards cards={[{card:MANGA_METADATA[6]!,serial:10,boosterIndex:1,issueId:"test"}]} onDone={onDone}/>);
    expect(screen.getByText("010 / 010")).toBeVisible();
    expect(screen.getByText("Roronoa Zoro")).toBeVisible();
    expect(screen.queryByRole("button",{name:/vendre|recycler|échanger/i})).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:"Continuer vers le récapitulatif"}));
    expect(onDone).toHaveBeenCalledTimes(1);
  });
  it("aucune carte a reveler lorsqu'aucune attribution n'a eu lieu",()=>{
    render(<MangaRewardCards cards={[]} onDone={vi.fn()}/>);
    expect(screen.queryByRole("region",{name:"Ascensions Manga obtenues"})).not.toBeInTheDocument();
  });
});
