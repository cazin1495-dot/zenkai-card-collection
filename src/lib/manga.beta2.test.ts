import { describe, expect, it } from "vitest";
import { MANGA_METADATA, mangaImage } from "./manga-metadata";
import { eligibleMangaRequest, parseMangaCatalogue, parseMangaReceipt } from "./manga.beta2";
import { parseBeta2Opening } from "./opening.beta2";
import type { Card } from "./cards";

const card = MANGA_METADATA[6]!;
const request = { requestId: "test-request", pack: "shonen", count: 1, reward: null as string | null, mangaReady: true };
const issue = { issue_id:"00000000-0000-4000-8000-000000000001", card_id:card.id, supply_limit:card.supplyLimit, serial:10, booster_index:1 };
const receipt = { manga_cards:[issue], manga_discovery_xp:15000 };
const catalogueRow = { card_id:card.id, position:card.position, name:card.name, series:card.series, subtitle:card.subtitle,
  supply_limit:10, packs:["shonen","protagoniste"], image_path:mangaImage(card.id), issued:10, serial:10 };
const classic: Card = { id:"classic", name:"Classique", title:"Carte", description:"", rarity:"commune", sort_order:1 };

describe("Ascension Manga - contrat independant", () => {
  it("conserve le registre 20 / 1040", () => {
    expect(MANGA_METADATA).toHaveLength(20);
    expect(MANGA_METADATA.reduce((sum,c)=>sum+c.supplyLimit,0)).toBe(1040);
    expect(new Set(MANGA_METADATA.map(c=>c.id)).size).toBe(20);
  });
  it("garde les cinq classiques et la sixieme distincte sans changer les raretes", () => {
    const value = { request_id:request.requestId, pack:request.pack, opened:1, cards:Array.from({length:5},(_,i)=>({
      user_card_id:`copy-${i}`, card_id:classic.id, custom_transcendance:false, new_to_collection:false,
    })), ...receipt };
    const result = parseBeta2Opening(value, request, [classic]);
    expect(result.pulled).toHaveLength(5);
    expect(result.ghostCards).toEqual([]);
    expect(result.mangaCards).toEqual([{ issueId:issue.issue_id, card, serial:10, boosterIndex:1 }]);
    expect(result.mangaDiscoveryXp).toBe(15000);
  });
  it("conserve les anciens recus sans inventer d'obtention Manga", () => {
    expect(parseMangaReceipt({}, {...request,mangaReady:false})).toEqual({mangaCards:[],mangaDiscoveryXp:0});
    expect(()=>parseMangaReceipt(receipt,{...request,mangaReady:false})).toThrow();
    expect(()=>parseMangaReceipt({},request)).toThrow();
  });
  it.each([
    {serial:0},{serial:11},{serial:1.2},{serial:"1"},{supply_limit:50},
    {booster_index:11},{booster_index:0},{booster_index:2},
    {card_id:"unknown"},{issue_id:"invalid"}
  ])("rejette une attribution incoherente %j", patch => {
    expect(()=>parseMangaReceipt({...receipt,manga_cards:[{...issue,...patch}]},request)).toThrow();
  });
  it("refuse un XP forge, le stock incoherent ou des donnees incompletes", () => {
    expect(()=>parseMangaReceipt({...receipt,manga_discovery_xp:10000},request)).toThrow();
    expect(()=>parseMangaReceipt({manga_cards:[]},request)).toThrow();
    expect(()=>parseMangaReceipt(receipt,request,new Set([issue.issue_id]))).toThrow();
  });
  it("refuse plusieurs Manga du meme booster et deux exemplaires du meme personnage", () => {
    const repeatIssue = {...issue,issue_id:"00000000-0000-4000-8000-000000000002"};
    expect(()=>parseMangaReceipt({manga_cards:[issue,repeatIssue],manga_discovery_xp:30000},{...request,count:5})).toThrow();
    expect(()=>parseMangaReceipt({manga_cards:[issue,{...repeatIssue,booster_index:2}],manga_discovery_xp:30000},{...request,count:5})).toThrow();
  });
  it.each([
    {pack:"duo"}, {pack:"ghost"}, {reward:"rare"}, {reward:"divin_ultime"}, {reward:"sceau_secret"},
    {pack:"zenkai",useBonus:true}, {reward:"classique",useBonus:true},
  ])("refuse un pack non eligible %j", patch => {
    const req={...request,...patch};
    expect(eligibleMangaRequest(req)).toBe(false);
    expect(()=>parseMangaReceipt(receipt,req)).toThrow();
    expect(parseMangaReceipt({manga_cards:[],manga_discovery_xp:0},req).mangaCards).toEqual([]);
  });
  it.each([{pack:"sport",useBonus:true},{pack:"zenkai"},{reward:"classique"}])("accepte un pack eligible %j", patch => {
    expect(eligibleMangaRequest({...request,...patch})).toBe(true);
  });
  it("le catalogue affiche les emissions et numeros officiels, meme obtention desactivee", () => {
    const result=parseMangaCatalogue({enabled:false,rank:1,cards:[catalogueRow]});
    expect(result.cards[0]).toEqual({card,issued:10,serial:10,packs:["shonen","protagoniste"]});
  });
  it.each([{serial:11},{issued:11},{issued:9},{image_path:"https://other.invalid/image.webp"},{packs:["duo"]},{packs:["shonen","shonen"]},{name:"autre"}])("refuse une ligne de catalogue incoherente %j", patch => {
    expect(()=>parseMangaCatalogue({enabled:true,rank:1,cards:[{...catalogueRow,...patch}]})).toThrow();
  });
  it("aucune possession inventee en rang 0 ou catalogue vide", () => {
    expect(()=>parseMangaCatalogue({enabled:true,rank:0,cards:[catalogueRow]})).toThrow();
    expect(parseMangaCatalogue({enabled:false,rank:0,cards:[]})).toEqual({enabled:false,rank:0,cards:[]});
    expect(parseMangaCatalogue({enabled:true,rank:0,cards:[{...catalogueRow,serial:null}]}).cards[0]?.serial).toBeNull();
  });
});
