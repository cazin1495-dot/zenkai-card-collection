import { beforeEach, describe, expect, it, vi } from "vitest";
import { executeBeta2Opening, acknowledgeBeta2Opening, readPendingBeta2Opening } from "./opening.beta2";
import type { Card } from "./cards";
const mocks=vi.hoisted(()=>({getSession:vi.fn(),rpc:vi.fn(),opening:vi.fn(),chapters:true}));
vi.mock("@/integrations/supabase/client.beta2",()=>({getBeta2Client:()=>({auth:{getSession:mocks.getSession},rpc:mocks.rpc})}));
vi.mock("./economy.beta2",()=>({openBeta2Boosters:mocks.opening}));
vi.mock("./manga-preview",()=>({mangaPreviewEnabled:true}));
vi.mock("./manga-chapters-gate",()=>({get mangaChaptersEnabled(){return mocks.chapters;}}));
const userId="manga-chapters-player";
const key=`zenkai:beta2:pending-opening:${userId}`;
const card:Card={id:"test-card",name:"Test",title:"Test",description:"",rarity:"rare",sort_order:1};
function result(args:{_request_id:string}, chapters:boolean) {
 return {request_id:args._request_id,pack:"shonen",opened:1,cards:Array.from({length:5},(_,i)=>({user_card_id:`copy-${i}`,card_id:card.id,custom_transcendance:false,new_to_collection:false})),manga_cards:[],manga_discovery_xp:0,...(chapters?{manga_eveil_cards:[],manga_eveil_discovery_xp:0}:{})};
}
describe("reprise Chapitre II - RPC stable",()=>{
 beforeEach(()=>{vi.resetAllMocks();localStorage.removeItem(key);mocks.chapters=true;mocks.getSession.mockResolvedValue({data:{session:{user:{id:userId}}},error:null});});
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
