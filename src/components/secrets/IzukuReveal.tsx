import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IzukuCard } from "./IzukuCard";
import { mountIzuku } from "./izuku-engine.js";
import "./izuku-reveal.css";
type Props = { soundEnabled: boolean; volume: number; onDone: () => void };
export function IzukuReveal({soundEnabled,volume,onDone}:Props){
 const root=useRef<HTMLDivElement>(null), done=useRef(onDone), settings=useRef({soundEnabled,volume});
 const [revealed,setRevealed]=useState(false);done.current=onDone;
 useEffect(()=>{if(!root.current)return;const previous=document.body.style.overflow;document.body.style.overflow="hidden";const cleanup=mountIzuku(root.current,settings.current.soundEnabled,settings.current.volume,()=>setRevealed(true));return()=>{cleanup();document.body.style.overflow=previous;};},[]);
 useEffect(()=>{if(!revealed||!root.current)return;for(const video of root.current.querySelectorAll<HTMLVideoElement>(".izuku-reveal-card video")){video.muted=true;video.defaultMuted=true;video.playsInline=true;void video.play()?.catch(()=>{});}},[revealed]);
 return createPortal(<div ref={root} className="izuku-stage" role="dialog" aria-modal="true" aria-label="Révélation secrète"><div className="izuku-world"><canvas aria-hidden/><div className="izuku-sub"/><div className="izuku-reveal-card" style={{opacity:revealed?1:0,animation:revealed?undefined:"none"}} aria-hidden={!revealed}><IzukuCard/><div className="izuku-form">OVERDRIVE</div></div></div><button type="button" className="izuku-skip" onClick={()=>done.current()}>{revealed?"Continuer":"Passer"}</button></div>,document.body);
}
