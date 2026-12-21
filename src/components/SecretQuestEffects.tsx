import { playZenkaiSound } from "@/lib/sfx";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  creditPendingSecrets,
  SECRET_QUESTS,
  unlockSecret,
  type SecretQuestId,
} from "@/lib/quests";

import { KONAMI, WORD } from "@/lib/browser-secret-sequences";
import { MobileSecretConsole, type MobileSecretUnlock } from "./MobileSecretConsole";

import { useAuth } from "@/hooks/use-auth";
import { useSecretQuests } from "@/hooks/use-secret-quests";
import { useQueryClient } from "@tanstack/react-query";
import { claimBeta2BrowserSecret, acknowledgeBeta2SecretReveal } from "@/lib/secrets.beta2";
// Only presentation history is stored locally. Supabase remains authoritative for rewards.
function secretRevealStorageKey(userId: string) {
  return `zenkai:beta2-secret-reveals:v1:${userId}`;
}
function readSeenSecrets(userId: string): SecretQuestId[] {
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(secretRevealStorageKey(userId)) ?? "[]");
    return Array.isArray(raw) ? SECRET_QUESTS.map(q => q.id).filter(id => raw.includes(id)) : [];
  } catch {
    return [];
  }
}
function rememberSeenSecrets(userId: string, ids: Set<SecretQuestId>) {
  try {
    window.localStorage.setItem(secretRevealStorageKey(userId), JSON.stringify([...ids]));
  } catch {
    // The in-memory history still prevents repeats while this account is mounted.
  }
}
function OnlineSecretEffects(){
 const {session}=useAuth();
 const userId=session?.user.id??"";
 return userId ? <OnlineAccountSecretEffects key={userId} userId={userId}/> : null;
}
function OnlineAccountSecretEffects({userId}:{userId:string}){
 const qc=useQueryClient();
 const {state,error}=useSecretQuests();
 const mobileUnlock=useRef<MobileSecretUnlock>(()=>{});
 const seen=useRef<Set<SecretQuestId>|null>(null);
 const acknowledged=useRef(new Set<SecretQuestId>());
 const [queue,setQueue]=useState<SecretQuestId[]>([]);
 const confirmedReveals=useRef(new Set<SecretQuestId>());
 const closingReveal=useRef(false);
 const [openingActive,setOpeningActive]=useState(false);
 const visibleSecret=openingActive?undefined:queue[0];
 const soundedSecret=useRef<SecretQuestId|undefined>(undefined);
 useEffect(()=>{
  if(visibleSecret && soundedSecret.current!==visibleSecret){
   soundedSecret.current=visibleSecret;
   playZenkaiSound("coin");
  }
 },[visibleSecret]);
 useEffect(()=>{
  let previous=false;
  const refresh=()=>{
   const active=!!document.querySelector("[data-opening-phase=opening],[data-opening-phase=tearing],[data-opening-phase=reveal]");
   if(active===previous)return;
   previous=active;
   setOpeningActive(active);
  };
  refresh();
  const observer=new MutationObserver(refresh);
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["data-opening-phase"]});
  return ()=>observer.disconnect();
 },[]);
 useEffect(()=>{
  if(!state||error)return;
  const initialized=seen.current!==null;
  const previous=new Set<SecretQuestId>([...(seen.current??[]),...readSeenSecrets(userId)]);
  const next=new Set(state.claimed);
  const fresh=initialized?[...next].filter(id=>!previous.has(id)):[];
  // Claims are permanent: a stale/incomplete response must never erase the history.
  const merged=new Set<SecretQuestId>([...previous,...next]);
  // RPC eligibility uses only claims confirmed by the server, not browser storage.
  seen.current=new Set<SecretQuestId>([...(seen.current??[]),...next]);
  rememberSeenSecrets(userId,merged);
  const pending=(state.pending_reveals??[]).filter(id=>!confirmedReveals.current.has(id));
  if(fresh.length||pending.length){setQueue(old=>[...new Set([...old,...fresh,...pending])]);}
 },[state,error,userId]);
 useEffect(()=>{
  if(!userId)return;
  let keys:string[]=[];let clicks=0;let alive=true;
  const running=new Set<string>();
  async function unlock(id:"word"|"konami"|"clicker",sequence:string[]){
   if(!seen.current||seen.current.has(id)||acknowledged.current.has(id)||running.has(id))return;
   running.add(id);
   try{await claimBeta2BrowserSecret(userId,id,sequence);if(!alive)return;acknowledged.current.add(id);await Promise.all(["beta2-secrets","game","profile","beta2-missions"].map(key=>qc.invalidateQueries({queryKey:[key,userId]})));}
   catch{if(alive&&!acknowledged.current.has(id))toast.error("Succès secret non confirmé.");}finally{running.delete(id);}
  }
  mobileUnlock.current=(id,sequence)=>{void unlock(id,sequence);};
  function onKey(e:KeyboardEvent){
   if(e.isComposing||e.ctrlKey||e.altKey||e.metaKey||(e.target instanceof Element&&e.target.closest("[data-secret-console],input,textarea,select,[contenteditable]:not([contenteditable='false']),[role='textbox']"))){keys=[];return;}
   if(e.repeat)return;keys=[...keys,e.key.toLowerCase()].slice(-KONAMI.length);
   if(keys.slice(-WORD.length).join(",")===WORD.join(","))void unlock("word",WORD);
   if(keys.join(",")===KONAMI.join(","))void unlock("konami",KONAMI);
  }
  function onClick(e:MouseEvent){if(e.target instanceof Element&&e.target.closest("[data-secret-logo]")){if(++clicks===10){clicks=0;void unlock("clicker",Array(10).fill("logo"));}}else clicks=0;}
  window.addEventListener("keydown",onKey);window.addEventListener("click",onClick);
  return ()=>{alive=false;mobileUnlock.current=()=>{};window.removeEventListener("keydown",onKey);window.removeEventListener("click",onClick);};
 },[userId,qc]);
 async function closeOnlineReveal(){
  const id=visibleSecret;
  if(!id||closingReveal.current)return;
  closingReveal.current=true;
  try{
   if(state?.pending_reveals?.includes(id)){
    await acknowledgeBeta2SecretReveal(userId,id);
    confirmedReveals.current.add(id);
    void qc.invalidateQueries({queryKey:["beta2-secrets",userId]});
   }
   setQueue(old=>old.filter(item=>item!==id));
  }catch{toast.error("Confirmation impossible. Reessaie.");}
  finally{closingReveal.current=false;}
 }
 return <>
  <MobileSecretConsole key={userId} enabled={!!userId && !!state && !error} onUnlock={(id,sequence)=>mobileUnlock.current(id,sequence)}/>
  <SecretReveal queue={openingActive?[]:queue} onClose={()=>{void closeOnlineReveal();}} online/>
 </>;
}
export function SecretQuestEffects(){return import.meta.env.MODE==="beta2"?<OnlineSecretEffects/>:<LegacySecretEffects/>;}
function LegacySecretEffects() {
  const [queue, setQueue] = useState<SecretQuestId[]>([]);
  const mobileUnlock = useRef<MobileSecretUnlock>(() => {});
  useEffect(() => {
    try {
      creditPendingSecrets();
    } catch {
      toast.error("Crédit des anciens succès secrets impossible. Vérifie le stockage local.");
    }
    let keys: string[] = [];
    let logoClicks = 0;
    const unlock = (id: SecretQuestId) => {
      try {
        unlockSecret(id);
      } catch {
        toast.error("Succès secret indisponible. Vérifie le stockage local.");
      }
    };
    mobileUnlock.current = (id) => unlock(id);
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        event.isComposing ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        (target instanceof Element &&
          target.closest(
            "[data-secret-console], input, textarea, select, [contenteditable]:not([contenteditable='false']), [role='textbox']",
          ))
      ) {
        keys = [];
        return;
      }
      if (event.repeat) return;
      keys = [...keys, event.key.toLowerCase()].slice(-KONAMI.length);
      if (keys.slice(-WORD.length).join(",") === WORD.join(",")) unlock("word");
      if (keys.join(",") === KONAMI.join(",")) unlock("konami");
    };
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest("[data-secret-logo]")) {
        logoClicks++;
        if (logoClicks === 10) {
          unlock("clicker");
          logoClicks = 0;
        }
      } else {
        logoClicks = 0;
      }
    };
    const onUnlock = (event: Event) => {
      if (!(event instanceof CustomEvent)) return;
      const quest = SECRET_QUESTS.find((item) => item.id === event.detail);
      if (quest) setQueue((current) => [...current, quest.id]);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("click", onClick);
    window.addEventListener("zenkai:secret-unlocked", onUnlock);
    return () => {
      mobileUnlock.current = () => {};
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("click", onClick);
      window.removeEventListener("zenkai:secret-unlocked", onUnlock);
    };
  }, []);
  return <>
    <MobileSecretConsole enabled onUnlock={(id,sequence)=>mobileUnlock.current(id,sequence)}/>
    <SecretReveal queue={queue} onClose={()=>setQueue(old=>old.slice(1))}/>
  </>;
}
function SecretReveal({queue,onClose,online=false}:{queue:SecretQuestId[],onClose:()=>void,online?:boolean}){
  const currentId = queue[0];
  const quest = SECRET_QUESTS.find((item) => item.id === currentId);
  if (!quest) return null;
  return (
    <div
      key={quest.id}
      className="secret-reveal pointer-events-auto fixed inset-0 z-[1100] grid cursor-pointer place-items-center bg-black/92 px-4 backdrop-blur-sm"
    >
      <button
        type="button"
        aria-label="Fermer la révélation"
        className="absolute inset-0 w-full cursor-pointer"
        onClick={(event) => {
          event.stopPropagation();
          onClose();
        }}
      />
      <div
        role="status"
        aria-live="polite"
        className="secret-reveal-plaque pointer-events-none relative w-full max-w-xl rounded-2xl border-2 border-yellow-300 bg-gradient-to-br from-violet-950 via-black to-amber-950 p-7 text-center shadow-[0_0_45px_rgba(168,85,247,0.65),inset_0_0_32px_rgba(253,224,71,0.15)] sm:p-10"
      >
        <p className="text-xs font-black tracking-[0.2em] text-violet-200 sm:text-sm">
          ✦ MISSION SECRÈTE ACCOMPLIE ✦
        </p>
        <p className="mt-4 font-display text-2xl font-black text-yellow-300 [text-shadow:0_0_18px_rgba(253,224,71,0.8)] sm:text-4xl">
          {quest.name}
        </p>
        <p className="mt-3 text-sm text-violet-200">{quest.action}</p>
        <div className="mt-4 rounded-xl border border-yellow-300/60 bg-amber-400/15 px-4 py-3 text-amber-100">
          <p className="text-sm font-bold text-amber-100">
            {online ? "Succès confirmé par le serveur : " : "Récompenses créditées : "}
            <span className="text-lg font-black text-yellow-200">
              +{quest.zen.toLocaleString("fr-FR")} Zen · +{quest.xp} XP
            </span>
          </p>
          {"title" in quest && (
            <p className="mt-1 text-sm font-bold">Titre débloqué : {quest.title}</p>
          )}
        </div>
        <p className="secret-reveal-hint mt-3 text-xs text-violet-200">
          Clique n'importe où pour continuer
        </p>
        <span aria-hidden="true" className="absolute left-4 top-4 text-yellow-300">
          ✦
        </span>
        <span aria-hidden="true" className="absolute bottom-4 right-4 text-violet-300">
          ✦
        </span>
      </div>
    </div>
  );
}
