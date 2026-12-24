import { useEffect, useRef, type RefObject, type CSSProperties } from "react";
import { createDragonRenderer } from "./dragon-fire-renderer-v4.js";
export function DragonBreath({ target }: {target: RefObject<HTMLDivElement | null>}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas=ref.current;
    if(!canvas) return;
    let render: ReturnType<typeof createDragonRenderer>;
    try { render=createDragonRenderer(canvas); } catch { return; }
    if(!render) return;
    const start=performance.now();let frame=0;let alive=true;
    function draw(now:number){
      if(!alive||!canvas||!render)return;
      const box=canvas.getBoundingClientRect(),art=target.current?.getBoundingClientRect();
      if(box.width>0&&box.height>0&&art){
        const scale=Math.min(1,850/Math.max(box.width,box.height));
        const w=Math.max(1,Math.round(box.width*scale)),h=Math.max(1,Math.round(box.height*scale));
        if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
        render((now-start)/1000,(art.left+art.width*.5-box.left)*w/box.width,(art.top+art.height*.46-box.top)*h/box.height,art.width*.46*w/box.width);
        canvas.dataset["rendered"]="true";
      }
      frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);
    return ()=>{alive=false;cancelAnimationFrame(frame);};
  },[target]);
  return <div className="dragon-fire-layer" aria-hidden="true"><div className="dragon-fire-fallback"/><canvas ref={ref} className="dragon-fire-canvas"/><div className="dragon-fire-embers">{Array.from({length:36},(_,i)=><i key={i} style={{"--x":`${12+(i*37%76)}%`,"--dx":`${(i*67%230)-115}px`,"--d":`${.8+(i%12)*.17}s`,"--dur":`${.55+(i%7)*.12}s`,"--s":`${2+i%4}px`} as CSSProperties}/>)}</div></div>;
}
