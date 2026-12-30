import { describe, expect, it } from "vitest";
import { MANGA_METADATA, MANGA_EVEIL_METADATA, mangaImage } from "./manga-metadata";
import { allMangaCards, mangaEveilPackRate, mangaPackRate, parseMangaCatalogue, parseMangaReceipt } from "./manga.beta2";
const a = MANGA_METADATA[6]!, e = MANGA_EVEIL_METADATA[13]!;
const request = {pack:"zenkai",count:1,reward:null,mangaReady:true,mangaChapters:true};
const issue = (card: typeof a, suffix: string) => ({card_id:card.id,supply_limit:card.supplyLimit,serial:1,booster_index:1,issue_id:`00000000-0000-4000-8000-00000000000${suffix}`});
const receipt = {manga_cards:[issue(a,"1")],manga_discovery_xp:15000,manga_eveil_cards:[issue(e,"2")],manga_eveil_discovery_xp:15000};
const row = (card: typeof a) => ({card_id:card.id,position:card.position,name:card.name,series:card.series,subtitle:card.subtitle,supply_limit:card.supplyLimit,image_path:mangaImage(card.id),packs:["shonen"],issued:0,serial:null});
const catalogue = (rank: number) => ({enabled:true,rank,cards:[row(a)],eveil:{enabled:true,rank,cards:[row(e)]}});
describe("Manga II - contrat V3",()=>{
 it("conserve 20 references par chapitre et 1040 exemplaires",()=>{
  expect(MANGA_METADATA).toHaveLength(20); expect(MANGA_EVEIL_METADATA).toHaveLength(20);
  expect(MANGA_EVEIL_METADATA.reduce((n,c)=>n+c.supplyLimit,0)).toBe(1040);
  expect(new Set([...MANGA_METADATA,...MANGA_EVEIL_METADATA].map(c=>c.id)).size).toBe(40);
  expect(mangaImage(e.id)).toBe(`/manga/eveil/${e.id}.webp`);
 });
 it("accepte deux chapitres sur un meme booster et additionne XP",()=>{
  const got=parseMangaReceipt(receipt,request); expect(got.mangaCards.map(c=>c.card.id)).toEqual([a.id,e.id]); expect(got.mangaDiscoveryXp).toBe(30000);
 });
 it("refuse les champs Eveil sur un ancien RPC",()=>{expect(()=>parseMangaReceipt(receipt,{...request,mangaChapters:false})).toThrow();});
 it("refuse un sidecar manquant ou XP incorrect",()=>{expect(()=>parseMangaReceipt({...receipt,manga_eveil_cards:undefined},request)).toThrow();expect(()=>parseMangaReceipt({...receipt,manga_eveil_discovery_xp:0},request)).toThrow();});
 it("refuse une reference dans le mauvais chapitre",()=>{expect(()=>parseMangaReceipt({...receipt,manga_eveil_cards:[issue(a,"2")]},request)).toThrow();});
 it("refuse une collision UUID entre chapitres ou classique",()=>{expect(()=>parseMangaReceipt({...receipt,manga_eveil_cards:[issue(e,"1")]},request)).toThrow();expect(()=>parseMangaReceipt(receipt,request,new Set([issue(e,"2").issue_id]))).toThrow();});
 it("refuse deux cartes Eveil du meme booster",()=>{expect(()=>parseMangaReceipt({...receipt,manga_eveil_cards:[issue(e,"2"),issue(MANGA_EVEIL_METADATA[0]!,"3")],manga_eveil_discovery_xp:30000},{...request,count:5})).toThrow();});
 it.each([0,1,2,3,4,5])("taux independants rang %i",rank=>{const state=parseMangaCatalogue(catalogue(rank),true);expect(mangaPackRate(state,"zenkai")).toBe(rank/50);expect(mangaEveilPackRate(state,"zenkai")).toBe(Math.max(0,rank-1)/50);expect(allMangaCards(state)).toHaveLength(2);});
 it("refuse possession Eveil rang 1 et rangs divergents",()=>{const c=catalogue(1);expect(()=>parseMangaCatalogue({...c,eveil:{...c.eveil,cards:[{...row(e),issued:1,serial:1}]}},true)).toThrow();expect(()=>parseMangaCatalogue({...c,eveil:{...c.eveil,rank:2}},true)).toThrow();});
});
