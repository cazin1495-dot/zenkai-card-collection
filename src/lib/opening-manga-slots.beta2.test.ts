import { describe, expect, it } from "vitest";
import { parseBeta2Opening } from "./opening.beta2";
import { MANGA_METADATA, MANGA_EVEIL_METADATA } from "./manga-metadata";
import type { Card } from "./cards";
const card: Card = {id:"classic",name:"Classic",title:"Test",description:"",rarity:"rare",sort_order:1};
const ghost: Card[] = [
  {...card,id:"g1",rarity:"legendaire"}, {...card,id:"g2",rarity:"legendaire"},
  {...card,id:"g3",rarity:"mythique"},
  {...card,id:"g4",rarity:"mythique",transcendance_series_number:"TEST-001-TR"},
  {...card,id:"g5",rarity:"secrete"},
];
const catalogue=[card,...ghost];
function fixture(count: number, a: boolean, e: boolean, bonus = false, legacy = false) {
  const request = {requestId:"slots-test",pack:"zenkai",count,reward:null,useBonus:false,mangaReady:true,mangaChapters:true};
  const issue = (m: typeof MANGA_METADATA[number], i:number) => ({card_id:m.id,supply_limit:m.supplyLimit,serial:1,booster_index:1,issue_id:`00000000-0000-4000-8000-00000000000${i}`});
  const manga_cards = a ? [issue(MANGA_METADATA[6]!,1)] : [];
  const manga_eveil_cards = e ? [issue(MANGA_EVEIL_METADATA[13]!,2)] : [];
  const n = manga_cards.length + manga_eveil_cards.length;
  const cards = Array.from({length: count*5}, (_,i)=>({user_card_id:`copy-${i}`,card_id:card.id,booster_index:Math.floor(i/5)+1,card_index:i%5+1,custom_transcendance:false,new_to_collection:false})).filter((_,i)=>legacy || i>=n);
  if (bonus) cards.push(...ghost.map((c,i)=>({user_card_id:`bonus-${i}`,card_id:c.id,booster_index:11,card_index:i+1,custom_transcendance:i===3,new_to_collection:true})));
  const value = {request_id:request.requestId,pack:request.pack,opened:count,cards,consumed_reward:null,zen_cost:count*500,stock_used:0,bonus_used:0,booster_xp:count*50,...(bonus?{ghost_pack:true}:{}),...(legacy?{}:{manga_in_slots_v1:true}),manga_cards,manga_discovery_xp:manga_cards.length*15000,manga_eveil_cards,manga_eveil_discovery_xp:manga_eveil_cards.length*15000};
  return {request,value,n};
}
function read(f: ReturnType<typeof fixture>) {return parseBeta2Opening(f.value,f.request,catalogue);}
describe("Manga dans les cinq emplacements",()=>{
  it.each([1,5,10])("respecte toutes les combinaisons en x%i", count=>{
    for (const a of [false,true]) for (const e of [false,true]) {
      const f=fixture(count,a,e), r=read(f);
      expect(r.pulled.length+r.mangaCards.length).toBe(count*5);
      expect(r.mangaCards).toHaveLength(f.n);
      expect(r.mangaDiscoveryXp).toBe(f.n*15000);
    }
  });
  it("conserve cinq bonus Ghost Pack, meme avec les deux chapitres",()=>{
    const f=fixture(10,true,true,true), r=read(f);
    expect(r.pulled).toHaveLength(53);expect(r.ghostCards.map(x=>x.card.id)).toEqual(ghost.map(x=>x.id));
    expect(r.pulled.length+r.mangaCards.length).toBe(55);
  });
  it("conserve les anciens recus additionnels",()=>{
    for(const bonus of [false,true]) {const f=fixture(10,true,true,bonus,true),r=read(f);expect(r.pulled.length+r.mangaCards.length).toBe(bonus?57:52);}
  });
  it("rejette une carte supplementaire ou un recu incomplet",()=>{
    const f=fixture(1,true,false); f.value.cards.unshift({...f.value.cards[0]!,card_index:1,user_card_id:"extra"});expect(()=>read(f)).toThrow();
    const g=fixture(1,true,false);g.value.cards.pop();expect(()=>read(g)).toThrow();
  });
  it("rejette un mauvais booster meme si le total est correct",()=>{
    const f=fixture(5,true,false);f.value.manga_cards[0]!.booster_index=2;expect(()=>read(f)).toThrow();
  });
  it("rejette les positions dupliquees et les collisions UUID",()=>{
    const f=fixture(5,true,false);f.value.cards[1]!.card_index=f.value.cards[0]!.card_index;expect(()=>read(f)).toThrow();
    const g=fixture(5,true,false);g.value.cards[0]!.user_card_id=g.value.manga_cards[0]!.issue_id;expect(()=>read(g)).toThrow();
  });
  it("rejette un Ghost Pack deplace",()=>{
    const f=fixture(10,true,true,true);f.value.cards[f.value.cards.length-1]!.card_index=4;expect(()=>read(f)).toThrow();
  });
  it("refuse le nouveau contrat sans chapitres",()=>{
    const f=fixture(1,false,false);f.request.mangaChapters=false;expect(()=>read(f)).toThrow();
  });
});
