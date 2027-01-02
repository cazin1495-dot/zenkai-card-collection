import { z } from "zod";
import { getBeta2Client } from "@/integrations/supabase/client.beta2";
const amount = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const price = amount.min(1);
export const boosterShopSchema = z.object({enabled:z.boolean(),unit_price:price,quantities:z.array(z.union([z.literal(1),z.literal(5),z.literal(10)])),stock_type:z.literal("bonus")});
export const eventShopSchema = z.object({event:z.literal("noel-2026"),enabled:z.boolean(),open:z.boolean(),opens_at:z.string().nullable(),closes_at:z.string().nullable(),server_time:z.string(),coins:amount,offers:z.array(z.object({card_id:z.string(),name:z.string(),rarity:z.literal("mythique"),price_zen:price,on_sale:z.boolean(),available:z.boolean(),owned:z.boolean(),already_purchased:z.boolean(),affordable:z.boolean()}))});
export const beachShopSchema = eventShopSchema.extend({
 event: z.literal("plage-2027"),
 offers: z.array(eventShopSchema.shape.offers.element.extend({card_id:z.string().regex(/^plage-00[1-8]$/)})).refine(
  offers => new Set(offers.map(offer => offer.card_id)).size === offers.length,
  "Offres Plage en double"
 ),
});
export type BeachShopState = z.infer<typeof beachShopSchema>;
const orderSchema = z.discriminatedUnion("kind",[
 z.object({kind:z.literal("boosters"),count:z.union([z.literal(1),z.literal(5),z.literal(10)]),total:price,requestId:z.string().uuid()}),
 z.object({kind:z.literal("christmas"),cardId:z.string().startsWith("noel-"),total:price,requestId:z.string().uuid()}),
 z.object({kind:z.literal("beach"),cardId:z.string().regex(/^plage-00[1-8]$/),total:price,requestId:z.string().uuid()}),
]);
export type ShopOrder = z.infer<typeof orderSchema>;
const key = (userId:string) => `zenkai:beta2:pending-shop:${userId}`;
export function pendingShopOrder(userId:string) {
 const raw = localStorage.getItem(key(userId));
 return raw ? orderSchema.parse(JSON.parse(raw)) : null;
}
export async function shopClient(userId:string) {
 const client=getBeta2Client();
 const result=await client.auth.getSession();
 if(result.error || result.data.session?.user.id!==userId) throw new Error("Session indisponible.");
 return client;
}
export async function readBoosterShop(userId:string) {
 const {data,error}=await (await shopClient(userId)).rpc("booster_shop_state");
 if(error) throw error;
 return boosterShopSchema.parse(data);
}
export async function readEventShop(userId:string) {
 const {data,error}=await (await shopClient(userId)).rpc("event_shop_state");
 if(error) throw error;
 return eventShopSchema.parse(data);
}
export async function readBeachShop(userId:string) {
 const {data,error}=await (await shopClient(userId)).rpc("beach_shop_state_v1");
 if(error) throw error;
 return beachShopSchema.parse(data);
}
const running = new Set<string>();
export async function buyShopOrder(userId:string,order:ShopOrder) {
 if(running.has(userId)) throw new Error("Achat en cours.");
 const checked=orderSchema.parse(order);
 running.add(userId);
 try {
  const client=await shopClient(userId);
  const saved=pendingShopOrder(userId);
  if(saved && JSON.stringify(saved)!==JSON.stringify(checked)) throw new Error("Confirme d'abord ton achat en attente.");
  localStorage.setItem(key(userId),JSON.stringify(checked));
  const result=checked.kind==="boosters" ? await client.rpc("buy_boosters",{_count:checked.count,_expected_total:checked.total,_request_id:checked.requestId}) : checked.kind==="beach" ? await client.rpc("beach_shop_buy_card_v1",{_card_id:checked.cardId,_expected_price:checked.total,_request_id:checked.requestId}) : await client.rpc("event_shop_buy_card",{_card_id:checked.cardId,_expected_price:checked.total,_request_id:checked.requestId});
  if(result.error){
   if(["P0001","22023"].includes(result.error.code)) localStorage.removeItem(key(userId));
   throw result.error;
  }
  const receipt=z.object({request_id:z.string().uuid(),zen_cost:amount,coins:amount}).passthrough().parse(result.data);
  if(receipt.request_id!==checked.requestId || receipt.zen_cost!==checked.total || (checked.kind==="boosters" ? receipt["purchased"]!==checked.count : receipt["card_id"]!==checked.cardId)) throw new Error("Reçu serveur incohérent.");
  localStorage.removeItem(key(userId));
  return receipt;
 } finally { running.delete(userId); }
}
