import { beforeEach, describe, expect, it, vi } from "vitest";
import { executeBeta2Opening, acknowledgeBeta2Opening, readPendingBeta2Opening } from "./opening.beta2";
import type { Card } from "./cards";
const mocks=vi.hoisted(()=>({getSession:vi.fn(),rpc:vi.fn(),opening:vi.fn(),gate:true}));
vi.mock("@/integrations/supabase/client.beta2",()=>({getBeta2Client:()=>({auth:{getSession:mocks.getSession},rpc:mocks.rpc})}));
vi.mock("./economy.beta2",()=>({openBeta2Boosters:mocks.opening}));
vi.mock("./manga-preview",()=>({get mangaPreviewEnabled(){return mocks.gate;}}));
const userId="manga-player";
const key=`zenkai:beta2:pending-opening:${userId}`;
const card:Card={id:"test-card",name:"Test",title:"Test",description:"",rarity:"rare",sort_order:1};
function result(args:{_request_id:string}, v6:boolean) {
  return {request_id:args._request_id,pack:"shonen",opened:1,cards:Array.from({length:5},(_,i)=>({user_card_id:`copy-${i}`,card_id:card.id,custom_transcendance:false,new_to_collection:false})),
    ...(v6?{manga_cards:[],manga_discovery_xp:0}:{})};
}
describe("reprise Manga - RPC stable",()=>{
  beforeEach(()=>{
    vi.resetAllMocks();localStorage.removeItem(key);mocks.gate=true;
    mocks.getSession.mockResolvedValue({data:{session:{user:{id:userId}}},error:null});
  });
  it("garde RPC Manga et identifiant si le gate change apres reponse perdue",async()=>{
    mocks.opening.mockRejectedValueOnce(new Error("network"));
    await expect(executeBeta2Opening(userId,"shonen",1,null,[card])).rejects.toThrow("network");
    const saved=readPendingBeta2Opening(userId)!;
    expect(saved.mangaReady).toBe(true);
    mocks.gate=false;
    mocks.opening.mockImplementation(async (args)=>result(args,true));
    const retry=await executeBeta2Opening(userId,"shonen",1,null,[card]);
    expect(retry.requestId).toBe(saved.requestId);
    expect(mocks.opening).toHaveBeenNthCalledWith(1,{_pack:"shonen",_count:1,_request_id:saved.requestId,_use_bonus:false},true);
    expect(mocks.opening).toHaveBeenNthCalledWith(2,{_pack:"shonen",_count:1,_request_id:saved.requestId,_use_bonus:false},true);
    acknowledgeBeta2Opening(userId,retry.requestId);
    expect(readPendingBeta2Opening(userId)).toBeNull();
  });
  it("reprend un ancien recu via ancien RPC lorsque le gate vient d'etre active",async()=>{
    const old={requestId:"old-receipt",pack:"shonen",count:1,reward:null,useBonus:false};
    localStorage.setItem(key,JSON.stringify(old));
    mocks.opening.mockImplementation(async(args)=>result(args,false));
    expect((await executeBeta2Opening(userId,"shonen",1,null,[card])).mangaCards).toEqual([]);
    expect(mocks.opening).toHaveBeenCalledWith({_pack:"shonen",_count:1,_request_id:old.requestId,_use_bonus:false});
  });
  it("garde la demande en cas de reponse Manga invalide",async()=>{
    mocks.opening.mockImplementation(async(args)=>result(args,false));
    await expect(executeBeta2Opening(userId,"shonen",1,null,[card])).rejects.toThrow("Ascension Manga invalide");
    expect(readPendingBeta2Opening(userId)?.mangaReady).toBe(true);
    expect(mocks.opening).toHaveBeenCalledTimes(1);
  });
});
