import { render, screen, fireEvent, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MangaPackPreview } from "./MangaPackPreview";
import { MangaCardView } from "./MangaCards";
import { MANGA_METADATA, MANGA_EVEIL_METADATA, mangaImage } from "@/lib/manga-metadata";
import type { MangaCatalogue } from "@/lib/manga.beta2";
const a=MANGA_METADATA[6]!,e=MANGA_EVEIL_METADATA[13]!;
const data=(rank:number): MangaCatalogue=>({enabled:true,rank,cards:[{card:a,serial:null,issued:0,packs:["shonen"]}],eveil:{enabled:true,rank,cards:[{card:e,serial:null,issued:0,packs:["shonen"]}]}});
describe("Manga II affichage",()=>{
 it("masque Eveil avant Renaissance II et affiche deux sections distinctes ensuite",()=>{
  const {rerender}=render(<MangaPackPreview data={data(1)} pack="zenkai" search="" ownership="all"/>);
  expect(screen.queryByText(e.name)).toBeNull();expect(screen.getByText(a.name)).toBeVisible();
  rerender(<MangaPackPreview data={data(2)} pack="zenkai" search="" ownership="all"/>);
  expect(within(screen.getByRole("region",{name:"Cartes Manga du booster"})).getByText(/0,04 %/)).toBeVisible();
  expect(within(screen.getByRole("region",{name:"Cartes Éveil du booster"})).getByText(/0,02 %/)).toBeVisible();expect(screen.getByText(e.name)).toBeVisible();
 });
 it("conserve le cadre et le zoom pour Eveil dans le recapitulatif",()=>{
  render(<MangaCardView card={e} serial={1} zoomable summary/>);
  const button=screen.getByRole("button",{name:`Agrandir ${e.name}`});expect(button.firstElementChild).toHaveClass("aspect-[2.5/3.5]");
  fireEvent.click(button);const dialog=screen.getByRole("dialog",{name:e.name});
  expect(within(dialog).getByRole("img",{name:e.name})).toHaveAttribute("src",mangaImage(e.id));expect(within(dialog).getByText("001 / 010")).toBeVisible();
 });
});
