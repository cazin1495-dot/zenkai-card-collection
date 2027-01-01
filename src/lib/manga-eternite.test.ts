import { describe, expect, it } from "vitest";
import { MANGA_METADATA, MANGA_EVEIL_METADATA, MANGA_APOTHEOSE_METADATA, MANGA_ETERNITE_METADATA, mangaChapterOf, mangaImage } from "./manga-metadata";
import { allMangaCards, mangaPackRate, parseMangaCatalogue, parseMangaReceipt } from "./manga.beta2";
const chapters=[MANGA_METADATA,MANGA_EVEIL_METADATA,MANGA_APOTHEOSE_METADATA,MANGA_ETERNITE_METADATA];
const cards=chapters.map(c=>c[0]!);
const issue=(i:number)=>({card_id:cards[i]!.id,supply_limit:cards[i]!.supplyLimit,serial:1,booster_index:1,issue_id:`00000000-0000-4000-8000-00000000000${i+1}`});
const request={pack:"zenkai",count:1,reward:null,mangaReady:true,mangaChapters:true,mangaApotheose:true,mangaEternite:true};
const receipt={manga_cards:[issue(0)],manga_discovery_xp:15000,manga_eveil_cards:[issue(1)],manga_eveil_discovery_xp:15000,manga_apotheose_cards:[issue(2)],manga_apotheose_discovery_xp:15000,manga_eternite_cards:[issue(3)],manga_eternite_discovery_xp:15000};
const catalogue=(rank:number)=>{const cs=chapters.map(ch=>({enabled:true,rank,cards:ch.map(c=>({card_id:c.id,position:c.position,name:c.name,series:c.series,subtitle:c.subtitle,supply_limit:c.supplyLimit,image_path:mangaImage(c.id),packs:["shonen"],issued:0,serial:null}))}));return {...cs[0],eveil:cs[1],apotheose:cs[2],eternite:cs[3]};};
describe("Manga IV - contrat V3",()=>{
 it("80 références distinctes, 1040 exemplaires IV",()=>{expect(new Set(chapters.flat().map(c=>c.id)).size).toBe(80);expect(MANGA_ETERNITE_METADATA.reduce((n,c)=>n+c.supplyLimit,0)).toBe(1040);expect(mangaChapterOf(cards[3]!.id)).toBe("eternite");});
 it("quatre chapitres, 60000 XP",()=>{const r=parseMangaReceipt(receipt,request);expect(r.mangaCards.map(c=>c.card.id)).toEqual(cards.map(c=>c.id));expect(r.mangaDiscoveryXp).toBe(60000);});
 it("refuse V2, XP faux, UUID dupliqué, sidecar manquant",()=>{expect(()=>parseMangaReceipt(receipt,{...request,mangaEternite:false})).toThrow();expect(()=>parseMangaReceipt({...receipt,manga_eternite_discovery_xp:0},request)).toThrow();expect(()=>parseMangaReceipt({...receipt,manga_eternite_cards:[{...issue(3),issue_id:issue(2).issue_id}]},request)).toThrow();expect(()=>parseMangaReceipt({...receipt,manga_eternite_cards:undefined},request)).toThrow();});
 it.each([0,1,2,3,4,5])("catalogue et taux rang %i",rank=>{const c=parseMangaCatalogue(catalogue(rank),true,true,true);expect(allMangaCards(c)).toHaveLength(80);expect(mangaPackRate({...c.eternite!,rank:Math.max(0,rank-3)},"zenkai")).toBe(Math.max(0,rank-3)/50);});
 it("refuse possession avant IV et rang divergent",()=>{const c=catalogue(3);expect(()=>parseMangaCatalogue({...c,eternite:{...c.eternite!,cards:[{...c.eternite!.cards[0]!,issued:1,serial:1}]}},true,true,true)).toThrow();expect(()=>parseMangaCatalogue({...c,eternite:{...c.eternite!,rank:4}},true,true,true)).toThrow();});
});
