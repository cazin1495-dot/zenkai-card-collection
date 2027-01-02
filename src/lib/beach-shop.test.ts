// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BEACH_OFFERS } from "./beach-cards";
import { beachShopSchema, readBeachShop, buyShopOrder, pendingShopOrder, type ShopOrder } from "./shop.beta2";

const mocks = vi.hoisted(()=>({rpc:vi.fn(),getSession:vi.fn()}));
vi.mock("@/integrations/supabase/client.beta2",()=>({
 getBeta2Client:()=>({rpc:mocks.rpc,auth:{getSession:mocks.getSession}})
}));
const uid = "beach-account-test";
const requestId="12345678-1234-4234-8234-123456789abc";
const order: ShopOrder={kind:"beach",cardId:"plage-001",total:7500,requestId};
const state={
 event:"plage-2027", enabled:true, open:true, opens_at:null, closes_at:null,
 server_time:"2027-01-02T00:00:00Z", coins:10000,
 offers:BEACH_OFFERS.map(({card,priceZen})=>({card_id:card.id,name:card.name,rarity:"mythique",price_zen:priceZen,on_sale:true,available:true,owned:false,already_purchased:false,affordable:true}))
};
beforeEach(()=>{
 localStorage.clear();
 mocks.rpc.mockReset();
 mocks.getSession.mockReset().mockResolvedValue({data:{session:{user:{id:uid}}},error:null});
});
afterEach(()=>localStorage.clear());
describe("RPC boutique Plage",()=>{
 it("lit les offres par le RPC Plage, pas Noel",async()=>{
  mocks.rpc.mockResolvedValue({data:state,error:null});
  expect(await readBeachShop(uid)).toEqual(state);
  expect(mocks.rpc).toHaveBeenCalledWith("beach_shop_state_v1");
 });
 it("rejette les doublons, les cartes Noel et les prix invalides",()=>{
  expect(beachShopSchema.safeParse({...state,offers:[state.offers[0],state.offers[0]]}).success).toBe(false);
  expect(beachShopSchema.safeParse({...state,offers:[{...state.offers[0],card_id:"noel-001"}]}).success).toBe(false);
  expect(beachShopSchema.safeParse({...state,offers:[{...state.offers[0],price_zen:0}]}).success).toBe(false);
 });
 it("utilise le meme identifiant lors de la reprise apres une coupure",async()=>{
  mocks.rpc.mockRejectedValueOnce(new Error("network"));
  await expect(buyShopOrder(uid,order)).rejects.toThrow("network");
  expect(pendingShopOrder(uid)).toEqual(order);
  mocks.rpc.mockResolvedValueOnce({data:{request_id:requestId,card_id:"plage-001",zen_cost:7500,coins:2500},error:null});
  await buyShopOrder(uid,order);
  expect(mocks.rpc).toHaveBeenNthCalledWith(1,"beach_shop_buy_card_v1",{_card_id:"plage-001",_expected_price:7500,_request_id:requestId});
  expect(mocks.rpc).toHaveBeenNthCalledWith(2,"beach_shop_buy_card_v1",{_card_id:"plage-001",_expected_price:7500,_request_id:requestId});
  expect(pendingShopOrder(uid)).toBeNull();
 });
 it("refuse une autre session avant toute mutation",async()=>{
  mocks.getSession.mockResolvedValue({data:{session:{user:{id:"other"}}},error:null});
  await expect(buyShopOrder(uid,order)).rejects.toThrow("Session indisponible");
  expect(mocks.rpc).not.toHaveBeenCalled();
 });
});
