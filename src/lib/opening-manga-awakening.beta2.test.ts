import { describe, expect, it } from "vitest";
import { parseBeta2Opening } from "./opening.beta2";
import { MANGA_METADATA } from "./manga-metadata";
import type { Card } from "./cards";
const base: Card = {id:"c",name:"C",title:"Test",description:"",rarity:"rare",sort_order:1};
const catalogue: Card[] = [base,{...base,id:"m",rarity:"mythique"},{...base,id:"t1",rarity:"mythique",transcendance_series_number:"TEST-001-TR"},{...base,id:"t2",rarity:"mythique",transcendance_series_number:"TEST-002-TR"}];
function fixture() {
  const request = {requestId:"aw-test",pack:"zenkai",count:1,reward:null,useBonus:false,mangaReady:true,mangaChapters:true,mangaSlots:true,mangaAwakening:true};
  const meta = MANGA_METADATA.find(m=>m.supplyLimit===30)!;
  const issue = {card_id:meta.id,supply_limit:meta.supplyLimit,serial:1,booster_index:1,issue_id:"00000000-0000-4000-8000-000000000001"};
  const cards = catalogue.map((c,i)=>({user_card_id:`copy-${i}`,card_id:c.id,booster_index:1,card_index:i+1,custom_transcendance:i>=2,new_to_collection:false}));
  const guaranteed = [{kind:"mythique",slot:2,card_id:"m"},{kind:"transcendance",slot:3,card_id:"t1"},{kind:"transcendance",slot:4,card_id:"t2"},{...issue,kind:"manga",slot:5,chapter:"ascension"}];
  const value = {request_id:request.requestId,pack:request.pack,opened:1,cards,consumed_reward:null,zen_cost:500,stock_used:0,bonus_used:0,booster_xp:50,manga_in_slots_v1:true,manga_cards:[issue],manga_discovery_xp:15000,manga_eveil_cards:[],manga_eveil_discovery_xp:0,manga_awakening_v1:[{booster_index:1,guaranteed}]};
  return {request,value,guaranteed};
}
const read = (f: ReturnType<typeof fixture>) => parseBeta2Opening(f.value,f.request,catalogue);
describe("Recu serveur Manga Awakening",()=>{
  it("identifie exactement les quatre garanties",()=>{const f=fixture();expect(read(f).mangaAwakeningEvents).toEqual([{boosterIndex:1,classicCopyIds:["copy-1","copy-2","copy-3"],mangaIssueId:f.value.manga_cards[0]!.issue_id}]);});
  it("ne deduit jamais un evenement des raretes",()=>{const f=fixture();expect(parseBeta2Opening({...f.value,manga_awakening_v1:undefined},f.request,catalogue).mangaAwakeningEvents).toEqual([]);});
  it("refuse un recu evenement sans demande versionnee",()=>{const f=fixture();f.request.mangaAwakening=false;expect(()=>read(f)).toThrow();});
  it("refuse une copie de mauvaise rarete",()=>{const f=fixture();f.guaranteed[0]!.slot=1;expect(()=>read(f)).toThrow();});
  it("refuse deux transcendances identiques",()=>{const f=fixture();f.value.cards[3]!.card_id="t1";f.guaranteed[2]!.card_id="t1";expect(()=>read(f)).toThrow();});
  it("refuse une issue inconnue",()=>{const f=fixture();f.value.manga_cards[0]!.issue_id="00000000-0000-4000-8000-000000000002";expect(()=>read(f)).toThrow();});
  it("refuse une Manga limitee a 50",()=>{const f=fixture();const meta=MANGA_METADATA.find(m=>m.supplyLimit===50)!;Object.assign(f.value.manga_cards[0]!,{card_id:meta.id,supply_limit:50});Object.assign(f.guaranteed[3]!,{card_id:meta.id,supply_limit:50});expect(()=>read(f)).toThrow();});
  it("refuse un slot Manga occupe",()=>{const f=fixture();f.guaranteed[3]!.slot=1;expect(()=>read(f)).toThrow();});
  it("refuse un evenement incomplet",()=>{const f=fixture();f.guaranteed.pop();expect(()=>read(f)).toThrow();});
});
