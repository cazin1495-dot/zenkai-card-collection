import { z } from "zod";
import { readSecretQuests, type SecretQuestId } from "./quests";
import { shopClient } from "./shop.beta2";
export async function readBeta2Secrets(userId:string){
 const {data,error}=await (await shopClient(userId)).rpc("secret_state");
 if(error)throw error;
 return readSecretQuests(data);
}
export async function readBeta2ProfileAlbums(userId:string){
 const {data,error}=await (await shopClient(userId)).rpc("album_state");
 if(error)throw error;
 return z.array(z.object({series:z.string(),claimed:z.boolean()})).parse(data).filter(a=>a.claimed).map(a=>a.series);
}
export async function claimBeta2BrowserSecret(userId:string,id:"word"|"konami"|"clicker",sequence:string[]){
 const {data,error}=await (await shopClient(userId)).rpc("claim_browser_secret",{_secret:id,_sequence:sequence});
 if(error)throw error;
 return z.object({id:z.literal(id),awarded:z.boolean(),zen:z.number().int().nonnegative(),xp:z.number().int().nonnegative()}).parse(data);
}

export async function acknowledgeBeta2SecretReveal(userId:string,id:SecretQuestId){
 const {data,error}=await (await shopClient(userId)).rpc("acknowledge_secret_reveal",{_secret:id});
 if(error)throw error;
 return z.literal(true).parse(data);
}
