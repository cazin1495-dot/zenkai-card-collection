import { describe,it,expect,vi,beforeEach } from "vitest";
import { parseRenaissanceQuote,readRenaissanceQuote,renaissanceQuoteQuery } from "./renaissance-quote.beta2";
const m=vi.hoisted(()=>({getSession:vi.fn(),rpc:vi.fn()}));
vi.mock("@/integrations/supabase/client.beta2",()=>({getBeta2Client:()=>({auth:{getSession:m.getSession},rpc:m.rpc})}));
const fixture=()=>({preview_only:true,execution_enabled:false,xp:0,bonus_vip:0,copies_invalides:0,rang_suivant:1,conditions_remplies:true,copies_total:2,copies_sacrifiables:1,copies_protegees:1,copies_verrouillees:0,zen_total:4,zen_creditable:3,zen_differe:1,groupes:[{category:"classic",rarity:"commune",copies:1,locked_copies:0,invalid_prices:0,zen:4},{category:"event",rarity:"mythique",copies:1,locked_copies:0,invalid_prices:0,zen:0}]});
const session=(id:string)=>({data:{session:{user:{id}}},error:null});
beforeEach(()=>{m.getSession.mockReset().mockResolvedValue(session("a"));m.rpc.mockReset().mockResolvedValue({data:fixture(),error:null});});
describe("Devis Renaissance V4",()=>{
 it("valide le devis",()=>expect(parseRenaissanceQuote(fixture()).zen_total).toBe(4));
 it.each(["commune","non_commune","rare","epique","legendaire","mythique","duo","transcendance"])("valide un favori protégé %s sans Zen",rarity=>{
   const f=fixture(); f.groupes[1]={...f.groupes[1]!,category:"favorite",rarity};
   expect(parseRenaissanceQuote(f)).toMatchObject({copies_protegees:1,copies_sacrifiables:1,zen_total:4});
 });
 it("rejette un favori rémunéré",()=>{const f=fixture();f.groupes[1]={...f.groupes[1]!,category:"favorite",zen:1};expect(()=>parseRenaissanceQuote(f)).toThrow();});
 it("rejette une Secrète reclassée favorite",()=>{const f=fixture();f.groupes[1]={...f.groupes[1]!,category:"favorite",rarity:"secrete"};expect(()=>parseRenaissanceQuote(f)).toThrow();});
 it("valide un devis sans sacrifice lorsque tout est protégé",()=>{
   const f=fixture();
   const q=parseRenaissanceQuote({...f,copies_sacrifiables:0,copies_protegees:2,conditions_remplies:false,zen_total:0,zen_creditable:0,zen_differe:0,groupes:[{...f.groupes[0]!,category:"favorite",zen:0},f.groupes[1]!]});
   expect(q.copies_protegees).toBe(2); expect(q.conditions_remplies).toBe(false);
 });
 it.each([{execution_enabled:true},{preview_only:false},{xp:1},{bonus_vip:1},{copies_invalides:1},{copies_total:3},{zen_total:5},{zen_differe:2},{copies_protegees:0},{rang_suivant:6},{copies_verrouillees:1}])("rejette une incohérence %#",patch=>expect(()=>parseRenaissanceQuote({...fixture(),...patch})).toThrow());
 it("rejette une compensation protégée",()=>{const f=fixture();f.groupes[1]!.zen=1;expect(()=>parseRenaissanceQuote(f)).toThrow();});
 it("rejette un groupe répété",()=>{const f=fixture();f.groupes.push(f.groupes[0]!);expect(()=>parseRenaissanceQuote(f)).toThrow();});
 it("appelle uniquement la RPC sans argument",async()=>{await readRenaissanceQuote("a");expect(m.rpc).toHaveBeenCalledExactlyOnceWith("renaissance_quote_v4");});
 it("refuse un autre compte",async()=>{await expect(readRenaissanceQuote("b")).rejects.toThrow();expect(m.rpc).not.toHaveBeenCalled();});
 it("refuse un changement de session",async()=>{m.getSession.mockResolvedValueOnce(session("a")).mockResolvedValueOnce(session("b"));await expect(readRenaissanceQuote("a")).rejects.toThrow();});
 it("isole les caches",()=>{expect(renaissanceQuoteQuery("a").queryKey).not.toEqual(renaissanceQuoteQuery("b").queryKey);expect(renaissanceQuoteQuery("a").retry).toBe(false);});
});
