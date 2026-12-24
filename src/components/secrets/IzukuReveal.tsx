import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IzukuCard } from "./IzukuCard";
import { mountIzuku, prepareIzukuAudio } from "./izuku-engine.js";
import "./izuku-reveal.css";
type Props = { soundEnabled: boolean; volume: number; onDone: () => void; strictSealAudio?: boolean };
export function IzukuReveal({soundEnabled,volume,onDone,strictSealAudio=false}:Props){
 const root=useRef<HTMLDivElement>(null), done=useRef(onDone), settings=useRef({soundEnabled,volume});
 const [revealed,setRevealed]=useState(false);
 const [audioBlocked,setAudioBlocked]=useState(false);
 const [attempt,setAttempt]=useState(0);
 done.current=onDone;
 function retryVoice(){
   if(!audioBlocked)return;
   prepareIzukuAudio();
   setAudioBlocked(false);setRevealed(false);setAttempt(n=>n+1);
 }
 useEffect(()=>{if(!root.current)return;const previous=document.body.style.overflow;document.body.style.overflow="hidden";const cleanup=mountIzuku(root.current,settings.current.soundEnabled,settings.current.volume,()=>setRevealed(true),strictSealAudio?()=>setAudioBlocked(true):undefined);return()=>{cleanup();document.body.style.overflow=previous;};},[attempt,strictSealAudio]);
 useEffect(()=>{if(!revealed||!root.current)return;for(const video of root.current.querySelectorAll<HTMLVideoElement>(".izuku-reveal-card video")){video.muted=true;video.defaultMuted=true;video.playsInline=true;void video.play()?.catch(()=>{});}},[revealed]);
 return createPortal(<div ref={root} className="izuku-stage" role="dialog" aria-modal="true" aria-label="Révélation secrète"><div className="izuku-world"><canvas aria-hidden/><div className="izuku-sub"/><div className="izuku-reveal-card" style={{opacity:revealed?1:0,animation:revealed?undefined:"none"}} aria-hidden={!revealed}><IzukuCard/><div className="izuku-form">OVERDRIVE</div></div></div>{audioBlocked&&!revealed&&<div role="status" className="fixed inset-x-4 top-1/2 z-50 mx-auto flex max-w-sm -translate-y-1/2 flex-col items-center gap-3 rounded-xl border border-emerald-400/40 bg-black/95 p-5 text-center text-white"><p>Le son de la cinématique n’a pas pu démarrer ou a été interrompu.</p><button type="button" className="rounded-lg bg-emerald-500 px-4 py-3 font-bold text-black" onClick={retryVoice}>Relancer la cinématique avec le son</button></div>}<button type="button" className="izuku-skip" onClick={()=>done.current()}>{revealed?"Continuer":"Passer"}</button></div>,document.body);
}
