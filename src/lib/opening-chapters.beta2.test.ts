import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { executeBeta2Opening, acknowledgeBeta2Opening, readPendingBeta2Opening } from "./opening.beta2";
import type { Card } from "./cards";
const mocks=vi.hoisted(()=>({getSession:vi.fn(),rpc:vi.fn(),opening:vi.fn(),chapters:true}));
vi.mock("@/integrations/supabase/client.beta2",()=>({getBeta2Client:()=>({auth:{getSession:mocks.getSession},rpc:mocks.rpc})}));
vi.mock("./economy.beta2",()=>({openBeta2Boosters:mocks.opening}));
vi.mock("./manga-preview",()=>({mangaPreviewEnabled:true}));
vi.mock("./manga-chapters-gate",()=>({mangaApotheoseEnabled: false, mangaEterniteEnabled: false, get mangaChaptersEnabled(){return mocks.chapters;}}));
const userId="manga-chapters-player";
const key=`zenkai:beta2:pending-opening:${userId}`;
const card:Card={id:"test-card",name:"Test",title:"Test",description:"",rarity:"rare",sort_order:1};
function result(args:{_request_id:string}, chapters:boolean) {
 return {request_id:args._request_id,pack:"shonen",opened:1,cards:Array.from({length:5},(_,i)=>({user_card_id:`copy-${i}`,card_id:card.id,custom_transcendance:false,new_to_collection:false})),manga_cards:[],manga_discovery_xp:0,...(chapters?{manga_eveil_cards:[],manga_eveil_discovery_xp:0}:{})};
}
describe("reprise Chapitre II - RPC stable",()=>{
 beforeEach(()=>{vi.stubEnv("VITE_BETA2_MANGA_SLOTS","0");vi.resetAllMocks();localStorage.removeItem(key);mocks.chapters=true;mocks.getSession.mockResolvedValue({data:{session:{user:{id:userId}}},error:null});});
 afterEach(()=>{vi.unstubAllEnvs();localStorage.removeItem(key);});
 it("conserve le RPC chapitres et le requestId meme si le gate est coupe",async()=>{
  mocks.opening.mockRejectedValueOnce(new Error("network"));
  await expect(executeBeta2Opening(userId,"shonen",1,null,[card])).rejects.toThrow("network");
  const saved=readPendingBeta2Opening(userId)!;expect(saved.mangaChapters).toBe(true);
  mocks.chapters=false;mocks.opening.mockImplementation(async(args)=>result(args,true));
  const retry=await executeBeta2Opening(userId,"shonen",1,null,[card]);
  expect(retry.requestId).toBe(saved.requestId);
  const args={_pack:"shonen",_count:1,_request_id:saved.requestId,_use_bonus:false};
  expect(mocks.opening).toHaveBeenNthCalledWith(1,args,true,true);
  expect(mocks.opening).toHaveBeenNthCalledWith(2,args,true,true);
  acknowledgeBeta2Opening(userId,retry.requestId);expect(readPendingBeta2Opening(userId)).toBeNull();
 });
 it("ne change pas le RPC d'un ancien recu Ascension",async()=>{
  const old={requestId:"old-receipt",pack:"shonen",count:1,reward:null,useBonus:false,mangaReady:true};
  localStorage.setItem(key,JSON.stringify(old));mocks.opening.mockImplementation(async(args)=>result(args,false));
  expect((await executeBeta2Opening(userId,"shonen",1,null,[card])).mangaCards).toEqual([]);
  expect(mocks.opening).toHaveBeenCalledWith({_pack:"shonen",_count:1,_request_id:old.requestId,_use_bonus:false},true);
 });
 it("conserve la demande si le sidecar Eveil est absent",async()=>{
  mocks.opening.mockImplementation(async(args)=>result(args,false));
  await expect(executeBeta2Opening(userId,"shonen",1,null,[card])).rejects.toThrow("Ascension Manga invalide");
  expect(readPendingBeta2Opening(userId)?.mangaChapters).toBe(true);
 });
});

describe("Manga Slots - routage persistant",()=>{
 beforeEach(()=>{
  vi.resetAllMocks();localStorage.removeItem(key);mocks.chapters=true;
  vi.stubEnv("VITE_BETA2_MANGA_SLOTS","1");
  mocks.getSession.mockResolvedValue({data:{session:{user:{id:userId}}},error:null});
 });
 afterEach(()=>{vi.unstubAllEnvs();localStorage.removeItem(key);});
 it("memorise le nouveau RPC avant le premier appel et le conserve apres desactivation",async()=>{
  mocks.opening.mockRejectedValueOnce(new Error("network"));
  await expect(executeBeta2Opening(userId,"shonen",1,null,[card])).rejects.toThrow("network");
  const saved=readPendingBeta2Opening(userId)!;
  expect(saved).toMatchObject({mangaReady:true,mangaChapters:true,mangaSlots:true});
  vi.stubEnv("VITE_BETA2_MANGA_SLOTS","0");mocks.chapters=false;
  mocks.opening.mockImplementation(async(args)=>({
   ...result(args,true),manga_in_slots_v1:true,
   cards:result(args,true).cards.map((c,i)=>({...c,booster_index:1,card_index:i+1}))
  }));
  const r=await executeBeta2Opening(userId,"shonen",1,null,[card]);
  expect(r.requestId).toBe(saved.requestId);
  expect(r.pulled).toHaveLength(5);
  const args={_pack:"shonen",_count:1,_request_id:saved.requestId,_use_bonus:false};
  expect(mocks.opening).toHaveBeenNthCalledWith(1,args,true,true,true);
  expect(mocks.opening).toHaveBeenNthCalledWith(2,args,true,true,true);
  acknowledgeBeta2Opening(userId,r.requestId);
  expect(readPendingBeta2Opening(userId)).toBeNull();
 });
 it("laisse les demandes Chapitres historiques sur leur RPC",async()=>{
  const old={requestId:"old-chapters",pack:"shonen",count:1,reward:null,useBonus:false,mangaReady:true,mangaChapters:true};
  localStorage.setItem(key,JSON.stringify(old));
  mocks.opening.mockImplementation(async(args)=>result(args,true));
  const r=await executeBeta2Opening(userId,"shonen",1,null,[card]);
  expect(r.requestId).toBe(old.requestId);
  expect(mocks.opening).toHaveBeenCalledWith({_pack:"shonen",_count:1,_request_id:old.requestId,_use_bonus:false},true,true);
  expect(readPendingBeta2Opening(userId)).toEqual(old);
 });
 it("n'active pas Slots si le gate Chapitres est coupe",async()=>{
  mocks.chapters=false;
  mocks.opening.mockImplementation(async(args)=>result(args,false));
  await executeBeta2Opening(userId,"shonen",1,null,[card]);
  const saved=readPendingBeta2Opening(userId)!;
  expect(saved.mangaSlots).toBeUndefined();
  expect(mocks.opening).toHaveBeenCalledWith({_pack:"shonen",_count:1,_request_id:saved.requestId,_use_bonus:false},true);
 });
 it.each([ {mangaSlots:"true",mangaChapters:true}, {mangaSlots:true,mangaChapters:false} ])("refuse les marqueurs incoherents %j",async(fields)=>{
  localStorage.setItem(key,JSON.stringify({requestId:"bad-slots",pack:"shonen",count:1,reward:null,useBonus:false,mangaReady:true,...fields}));
  expect(()=>readPendingBeta2Opening(userId)).toThrow("Demande en attente invalide.");
  await expect(executeBeta2Opening(userId,"shonen",1,null,[card])).rejects.toThrow("Une ouverture reste a confirmer");
  expect(mocks.opening).not.toHaveBeenCalled();expect(mocks.rpc).not.toHaveBeenCalled();
 });
 it("conserve une demande Slots si le nouveau RPC est indisponible",async()=>{
  const error={code:"42501",message:"Permission denied"};
  mocks.opening.mockRejectedValueOnce(error);
  await expect(executeBeta2Opening(userId,"shonen",1,null,[card])).rejects.toEqual(error);
  expect(readPendingBeta2Opening(userId)?.mangaSlots).toBe(true);
  expect(mocks.opening).toHaveBeenCalledTimes(1);
 });
});
