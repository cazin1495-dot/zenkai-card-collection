// Impact d'encre V3: graphical routines from the approved HTML prototype.
// No card image, sound, game state, receipt, or network access.
export function mountMangaRevealAura(canvas) {
  const c = canvas.getContext("2d");
  const parent = canvas.parentElement;
  if (!c || !parent) return () => {};
  const cx=450,cy=403,cw=356,ch=500,L=cx-cw/2,T=cy-ch/2,R=L+cw, white='#f5f2e9',black='#101015';
const clamp=(v)=>Math.max(0,Math.min(1,v)),smooth=v=>{v=clamp(v);return v*v*(3-2*v)},ease=v=>1-(1-clamp(v))**3, rnd=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)};const TAU=Math.PI*2;
function poly(points,fill,stroke,width=1){c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.lineJoin='miter';c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}}
function line(x,y,x2,y2,col,w=1){c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.strokeStyle=col;c.lineWidth=w;c.stroke()}
function dot(x,y,r,fill){c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=fill;c.fill()}
function edge(a,pad=0){let dx=Math.cos(a),dy=Math.sin(a),s=Math.min((cw/2+pad)/Math.max(Math.abs(dx),.00001),(ch/2+pad)/Math.max(Math.abs(dy),.00001));return[cx+s*dx,cy+s*dy]}
function burst(t,amp){ // sharp irregular printed silhouette, no blurred neon
  let pts=[];for(let i=0;i<176;i++){const a=i/176*TAU;let [x,y]=edge(a,5);const wob=.65+.35*Math.sin(t*5+i*.39);let len=(4+17*rnd(i+5)+(i%3===0?36*rnd(i+62):0))*amp*wob;pts.push([x+Math.cos(a)*len,y+Math.sin(a)*len]);}poly(pts,white);
  for(let i=0;i<190;i++){const a=rnd(i+233)*TAU;let [x,y]=edge(a,2);const l=(12+44*rnd(i+799))*amp*(.67+.33*Math.sin(t*5.2+i*.68));const dx=Math.cos(a),dy=Math.sin(a);const q=.4+2.2*rnd(i+17);poly([[x-dy*q,y+dx*q],[x+dx*l,y+dy*l],[x+dy*q,y-dx*q]],i%4?black:'#66635f');}
}
function rays(t,amp){for(let i=0;i<180;i++){const a=rnd(i+344)*TAU,dx=Math.cos(a),dy=Math.sin(a);let [x,y]=edge(a,16);let len=60+180*rnd(i+642),ph=(t*(.33+.18*rnd(i+10))+rnd(i+50))%1,off=12+ph*(32+60*rnd(i+123));let alpha=(.12+.78*rnd(i+15))*amp*Math.sin(Math.PI*ph);c.globalAlpha=alpha;let w=.4+2.9*rnd(i+65);let ex=x+dx*(off+len),ey=y+dy*(off+len);poly([[x+dx*off,y+dy*off],[ex-dy*w,ey+dx*w],[ex+dy*w,ey-dx*w]],white); }c.globalAlpha=1}
function screentone(x,y,rx,ry,angle,t,amp){c.save();c.translate(x,y);c.rotate(angle);for(let i=-Math.ceil(rx/6);i<=rx/6;i++)for(let j=-Math.ceil(ry/6);j<=ry/6;j++){let px=i*6+(j%2)*3,py=j*6;let d=(px/rx)**2+(py/ry)**2;if(d>=1)continue;let r=1.5*Math.pow(1-d,.55)*(.85+.15*Math.sin(t*4+i*.4+j*.7));c.globalAlpha=amp*.78;dot(px,py,r,white)}c.restore();c.globalAlpha=1}
function arc(t,phase,amp){ // dry-brush calligraphy ribbon, individual fibers move along an elliptical orbit
 const angle=-.49,rx=235,ry=105,centerY=cy+phase*78-42;
 const start=(phase===0?.12:3.1)+.15*Math.sin(t*1.6+phase),span=2.15+.12*Math.sin(t*2.7+phase);
 function point(a,dr=0){let x=(rx+dr)*Math.cos(a),y=(ry+dr*.55)*Math.sin(a);return [cx+x*Math.cos(angle)-y*Math.sin(angle),centerY+x*Math.sin(angle)+y*Math.cos(angle)]}
 for(let k=0;k<23;k++){let pts=[],n=48,shift=(k-11)*1.25,from=start+(rnd(k+phase*101)-.5)*.24,to=from+span*(.88+.12*rnd(k+9));for(let i=0;i<=n;i++){let p=i/n,a=from+(to-from)*p;let taper=Math.sin(p*Math.PI)**.56;let j=(rnd(i*7+k+phase*11)-.5)*3;pts.push(point(a,shift*amp*taper+j));}c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=k%5===0?black:white;c.lineWidth=(.45+1.6*rnd(k+6))*amp;c.globalAlpha=(.45+.55*rnd(k+22))*amp;c.stroke();}c.globalAlpha=1;
}
function shard(i,t,amp){let side=i%2?1:-1;let p=(t*.24+rnd(i+71))%1;let x=cx+side*(cw/2+28+110*p)+12*Math.sin(p*7+i),y=cy+(rnd(i+180)-.5)*460-50*p;let scale=(.65+1.1*rnd(i+1))*(.45+.55*Math.sin(Math.PI*p));let r=15+20*rnd(i+25);c.save();c.translate(x,y);c.rotate((rnd(i+53)-.5)*1.4+p*.7*side);c.scale(scale,scale);c.globalAlpha=amp*Math.sin(Math.PI*p);let pts=[[-r,-r*.52],[r*.75,-r],[r*.45,r*.46],[-r*.62,r]];poly(pts,white,black,2);c.save();c.beginPath();pts.forEach(([a,b],k)=>k?c.lineTo(a,b):c.moveTo(a,b));c.closePath();c.clip();for(let j=-r;j<r;j+=4)for(let k=-r;k<r;k+=4)dot(j+(Math.floor(k/4)%2)*2,k,.7+.6*rnd(j*k+i),black);for(let k=-r;k<r;k+=6)line(-r,k,r,k-20,black,.7);c.restore();line(-r*.7,-r*.37,r*.4,-r*.64,black,2);c.restore()}
// Hand-cut Japanese sound-effect glyphs: ド (impact) and ン, using vector contours.
const DO=[[[0,0],[24,-5],[21,47],[51,65],[39,85],[20,68],[17,132],[-5,136]],[[38,1],[52,-6],[65,14],[52,21]],[[60,-8],[74,-14],[86,6],[73,14]]];const NN=[[[0,3],[21,-2],[42,22],[22,40]],[[7,108],[47,83],[70,48],[94,1],[111,12],[92,57],[68,90],[34,125],[12,135]]];
function glyph(pts,x,y,rot,scale,alpha){c.save();c.translate(x,y);c.rotate(rot);c.scale(scale,scale);c.globalAlpha=alpha;for(const p of pts){poly(p,black,white,9);poly(p,black,null);c.save();c.beginPath();p.forEach(([a,b],k)=>k?c.lineTo(a,b):c.moveTo(a,b));c.closePath();c.clip();for(let yy=38;yy<140;yy+=4)for(let xx=-8;xx<115;xx+=4){dot(xx+((yy/4)%2)*2,yy,.3+1.25*clamp((yy-40)/95),white)}c.restore()}c.restore()}
  let width=0,height=0,scale=1,dpr=1,frame=0,lastPaint=-Infinity,disposed=false;
  const start=performance.now();
  const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
  let observer;
  function measure() {
    width=canvas.clientWidth; height=canvas.clientHeight;
    scale=parent.clientWidth/cw;
    if (!(width>0 && height>0 && scale>0)) return false;
    dpr=Math.min(window.devicePixelRatio || 1,1.5);
    const w=Math.round(width*dpr),h=Math.round(height*dpr);
    if(canvas.width!==w) canvas.width=w;
    if(canvas.height!==h) canvas.height=h;
    return true;
  }
  function draw(t) {
    if (!(width>0 && height>0 && scale>0)) return;
    t=(t%6+6)%6;
    const initial=ease(t/.45),hit=Math.exp(-(((t-.48)/.25)**2)),second=.5+.5*Math.sin(t*2.6),settle=.72+.12*second,amp=(.28+.72*initial)*(settle+.27*hit);
    c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height);
    c.setTransform(dpr*scale,0,0,dpr*scale,dpr*(width/2-cx*scale),dpr*(height/2-cy*scale));
    rays(t,amp);screentone(215,370,104,144,-.3,t,amp);screentone(700,475,105,159,.36,t,amp);screentone(450,685,180,51,0,t,.55*amp);
    for(let i=0;i<9;i++)shard(i,t,amp);arc(t,0,amp);arc(t,1,amp);
    // Keep the hand-cut lettering inside the available side gutters on phones.
    const left=cx-width/(2*scale), right=cx+width/(2*scale);
    const gutter=Math.max(0,L-left), letteringScale=Math.min(1,Math.max(0,(gutter-12)/135));
    const pop=ease((t-.16)/.27),al=pop*(.78+.22*Math.sin(t*1.8)**2);
    if(letteringScale>.10) {
      glyph(DO,Math.max(left+8,L-117*letteringScale)-3*hit,T+25+5*Math.sin(t*2),-.16,1.12*letteringScale*(.87+.13*pop+.09*hit),al);
      glyph(NN,Math.min(right-135*letteringScale-5,R+20*letteringScale),T+29+4*Math.sin(t*2+.6),.13,1.13*letteringScale*(.87+.13*pop+.09*hit),al);
    }
    burst(t,amp);
    // Transparent center: the real React card is always drawn above this canvas.
    c.save();c.globalCompositeOperation="destination-out";
    c.fillStyle="#000";c.beginPath();
    if(typeof c.roundRect === "function") c.roundRect(L,T,cw,ch,13); else c.rect(L,T,cw,ch);
    c.fill();c.restore();
    // Soften the outermost clipped rays without fading the printed rim.
    c.save();c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation="destination-in";
    const fade=Math.min(8*dpr,canvas.height/4);
    const vertical=c.createLinearGradient(0,0,0,canvas.height);
    vertical.addColorStop(0,"transparent");vertical.addColorStop(fade/canvas.height,"#000");vertical.addColorStop(1-fade/canvas.height,"#000");vertical.addColorStop(1,"transparent");
    c.fillStyle=vertical;c.fillRect(0,0,canvas.width,canvas.height);c.restore();
  }
  function stop() { if(frame) cancelAnimationFrame(frame);frame=0; }
  function fail() { stop();canvas.style.visibility="hidden"; }
  function tick(now) {
    frame=0;
    if(disposed || document.hidden || motion.matches) return;
    try {
      if(now-lastPaint>=1000/30-1) { draw((now-start)/1000);lastPaint=now; }
      frame=requestAnimationFrame(tick);
    } catch { fail(); }
  }
  function refresh() {
    stop();
    if(disposed || document.hidden) return;
    try {
      if(!measure()) return;
      draw(motion.matches?2:(performance.now()-start)/1000);
      canvas.style.visibility="visible";
      lastPaint=performance.now();
      if(!motion.matches) frame=requestAnimationFrame(tick);
    } catch { fail(); }
  }
  function cleanup() {
    disposed=true;stop();observer?.disconnect();
    window.removeEventListener("resize",refresh);
    document.removeEventListener("visibilitychange",refresh);
    motion.removeEventListener?.("change",refresh);
  }
  try {
    window.addEventListener("resize",refresh);
    document.addEventListener("visibilitychange",refresh);
    motion.addEventListener?.("change",refresh);
    if(typeof ResizeObserver!=="undefined") { observer=new ResizeObserver(refresh);observer.observe(parent);observer.observe(canvas); }
    refresh();
  } catch { cleanup();fail(); }
  return cleanup;
}
