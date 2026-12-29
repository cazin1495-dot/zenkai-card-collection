// Manga V2 — port of the approved standalone printed-page animation.
// Presentation only. The caller owns the tear timer and the draw receipt.
export function mountMangaOpening(cv, source, category, duration) {
  const c = cv.getContext("2d");
  if (!c) return () => {};
  const img = document.createElement("canvas");
  const ink = document.createElement("canvas");
  img.width = ink.width = 364;
  img.height = ink.height = 702;
  const colorCtx = img.getContext("2d");
  const inkCtx = ink.getContext("2d");
  if (!colorCtx || !inkCtx) return () => {};
const C=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),E=v=>1-(1-C(v))**3,S=v=>{v=C(v);return v*v*(3-2*v)},R=n=>{let v=Math.sin(n*127.1+311.7)*43758.5453123;return v-Math.floor(v)};
const paper='#f4f0e5',black='#141413';let W=0,H=0,dpr=1,ready=false;
const tex=document.createElement('canvas');tex.width=256;tex.height=256;const tc=tex.getContext('2d');tc.fillStyle=paper;tc.fillRect(0,0,256,256);for(let i=0;i<19000;i++){let x=R(i*3)*256,y=R(i*3+1)*256;tc.fillStyle=i%4?'rgba(26,22,17,.045)':'rgba(255,255,255,.25)';tc.fillRect(x,y,1+R(i+3),1)}
const paperPattern = c.createPattern(tex,'repeat');
function path(points){c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath()}
function poly(points,fill,stroke,width=1){path(points);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.lineJoin='miter';c.stroke()}}
function line(x,y,x2,y2,color,width=1){c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=width;c.stroke()}
function dot(x,y,r,fill){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill()}
const screens=new Map();
function screen(x,y,w,h,step=5,shade=.36){let key=step+':'+shade;if(!screens.has(key)){let tile=document.createElement('canvas');tile.width=step*2;tile.height=step*2;let g=tile.getContext('2d');g.fillStyle=black;for(let j=-1;j<3;j++){for(let i=-1;i<3;i++){g.beginPath();g.arc(i*step+step*.25+(j%2)*step*.5,j*step+step*.25,step*shade*.78,0,Math.PI*2);g.fill()}}screens.set(key,c.createPattern(tile,'repeat'))}c.fillStyle=screens.get(key);c.fillRect(x,y,w,h)}
function printImage(im,x,y,w,h){c.drawImage(im,x,y,w,h);c.save();c.globalAlpha=.13;screen(x,y,w,h,4,.34);c.restore()}
function panel(points,fn){c.save();path(points);c.clip();c.fillStyle=paper;c.fillRect(-1200,-1000,2400,2000);fn();c.restore();poly(points,null,black,4.2)}
function radial(cx,cy,extent,seed,amt=1,clock=0){for(let i=0;i<185;i++){let a=R(i+seed)*Math.PI*2;let outer=extent*(.82+.42*R(i+seed+300)),inner=82+R(i+seed+600)*190+12*Math.sin(clock*10+i*.91);let ww=(.9+R(i+seed+900)*4.3)/outer;let v=amt*(.3+.7*R(i+seed+1200));let r=outer*(1-v*.14);poly([[cx+Math.cos(a-ww)*outer,cy+Math.sin(a-ww)*outer],[cx+Math.cos(a+ww)*outer,cy+Math.sin(a+ww)*outer],[cx+Math.cos(a)*inner,cy+Math.sin(a)*inner]],black);if(i%6===0)line(cx+Math.cos(a)*r,cy+Math.sin(a)*r,cx+Math.cos(a)*(inner+18),cy+Math.sin(a)*(inner+18),'#52504b',.65)}}
function inkBurst(cx,cy,p,clock=0){if(p<=0)return;c.save();c.translate(cx,cy);c.scale(.65+.35*p+.025*Math.sin(clock*9),.35+.65*p+.025*Math.sin(clock*7));
// Jagged solid brush silhouette with a white cut-out, rather than a glow.
let outline=[];for(let i=0;i<45;i++){let a=-Math.PI+Math.PI*i/44;let r=76+R(i+720)*85+(i%2===0?78:0);outline.push([Math.cos(a)*r*.77,Math.sin(a)*r*1.72])}outline.push([90,12],[-90,12]);poly(outline,black);
let core=[];for(let i=0;i<45;i++){let a=-Math.PI+Math.PI*i/44;let r=46+R(i+720)*80+(i%2===0?64:0);core.push([Math.cos(a)*r*.7,Math.sin(a)*r*1.65])}core.push([67,9],[-67,9]);poly(core,paper);
// Strokes rising from the opening, tapered and angular, like ink on paper.
for(let i=0;i<18;i++){let x=(R(i+955)-.5)*116,y=-70-R(i+980)*205,dx=x+(R(i+1000)-.5)*110;let w=2+R(i+1100)*5;poly([[x-w,4],[x*.65-8,y*.36],[dx,y],[x*.7+7,y*.42],[x+w,4]],i%4?black:'#77736b')}
c.restore()}
function drawPack(x,y,w,h,tear,cap,colored=true){const a=colored?img:ink;let lip=y+tear*h*.077;c.save();let pts=[[x,lip]];for(let i=0;i<=16;i++)pts.push([x+i*w/16,lip+(R(i+195)-.5)*9*tear]);pts.push([x+w,y+h],[x,y+h]);path(pts);c.clip();c.drawImage(a,x,y,w,h);c.restore();if(tear>0){c.beginPath();for(let i=0;i<=16;i++){let xx=x+i*w/16,yy=lip+(R(i+195)-.5)*9*tear;i?c.lineTo(xx,yy):c.moveTo(xx,yy)}c.strokeStyle=paper;c.lineWidth=2;c.stroke()}
c.save();c.translate(x+w/2+cap*w*.67,y+h*.041-cap*h*.41);c.rotate(cap*.73);let hh=h*.077;path([[-w/2,-hh/2],[w/2,-hh/2],[w/2,hh/2],[-w/2,hh/2]]);c.clip();c.drawImage(a,-w/2,-hh/2,w,h);c.restore()}
function lettering(word,x,y,size,rot=0){c.save();c.translate(x,y);c.rotate(rot);c.transform(1,0,-.17,1,0,0);c.font=`1000 ${size}px Impact, 'Arial Black', sans-serif`;c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.lineWidth=size*.12;c.strokeStyle=black;c.strokeText(word,0,0);c.fillStyle=paper;c.fillText(word,0,0);c.lineWidth=size*.018;c.strokeStyle=black;c.strokeText(word,0,0);c.restore()}
function spread(mobile,amt,tear,cap,impact,clock){let pw=mobile?540:1000,ph=mobile?800:650;let L=-pw/2,T=-ph/2;let page=[[L,T],[L+pw,T],[L+pw,T+ph],[L,T+ph]];c.save();path(page);c.clip();c.fillStyle=paperPattern;c.fillRect(L,T,pw,ph);
const main=mobile?[[-251,-188],[251,-227],[251,379],[-251,379]]:[[-286,-306],[478,-306],[478,306],[-350,306]];
const cx=mobile?0:61,cy=mobile?25:-30,packW=mobile?150:157,packH=packW*351/182,px=cx-packW/2,py=cy-30;
// Inset 1: a macro printed crop of the sealed foil, framed diagonally.
let detail=mobile?[[-251,-380],[-9,-380],[-30,-220],[-251,-202]]:[[-480,-306],[-305,-306],[-327,-22],[-480,12]];
panel(detail,()=>{let x=mobile?-264:-540,y=mobile?-496:-459,w=mobile?280:350,h=w*351/182;printImage(ink,x,y,w,h);c.save();c.globalAlpha=.52;for(let i=0;i<30;i++){let xx=(mobile?-250:-480)+i*12;line(xx,mobile?-385:-306,xx-125,mobile?-226:-30,black,1.1)}c.restore();lettering('KRK',mobile?-134:-397,mobile?-265:-75,mobile?32:34,-.19)});
// Inset 2: the separated foil flying away against dense screentone.
let detail2=mobile?[[9,-380],[251,-380],[251,-241],[-11,-223]]:[[-480,29],[-331,-6],[-369,306],[-480,306]];
panel(detail2,()=>{let x=mobile?0:-480,y=mobile?-380:0;screen(x-12,y-10,mobile?285:200,mobile?180:330,5,.31);let fx=mobile?126:-425,fy=mobile?-304:148;c.save();c.translate(fx,fy);c.rotate(-.27+cap*.9);c.scale(mobile?1.15:1.04,mobile?1.15:1.04);c.fillStyle=black;c.fillRect(-71,-16,142,32);c.drawImage(ink,0,0,ink.width,Math.round(ink.height*.075),-69,-14,138,28);c.strokeStyle=black;c.lineWidth=3;c.strokeRect(-69,-14,138,28);c.restore();for(let i=0;i<20;i++){let xx=fx-75+R(i+70)*150,yy=fy-50+R(i+80)*100;line(xx-20,yy+22,xx,yy,black,1+R(i+85)*1.4)}});
panel(main,()=>{
const focusX=cx,focusY=py+tear*packH*.077;
// Print texture at the edges, with a bright paper-white central action field.
let minX=mobile?-251:-350,minY=mobile?-227:-306,maxX=mobile?251:478,maxY=mobile?379:306;
c.save();c.beginPath();c.rect(minX,minY,maxX-minX,maxY-minY);c.ellipse(focusX,focusY+40,mobile?183:260,mobile?254:247,0,0,Math.PI*2,true);c.clip('evenodd');screen(minX,minY,maxX-minX,maxY-minY,7,.25);c.restore();
c.save();c.globalAlpha=.65+.35*impact;radial(focusX,focusY,mobile?620:850,39,impact,clock);c.restore();
inkBurst(focusX,focusY,impact,clock);
// Ink shards: irregular printed marks, travelling away from the seam.
for(let i=0;i<34;i++){let q=C((tear-.1-R(i+135)*.23)*1.9);let a=-Math.PI+(R(i+12)*Math.PI),r=(45+R(i+65)*170)*(.25+.75*q);let x=focusX+Math.cos(a)*r,y=focusY+Math.sin(a)*r;let z=2+R(i+416)*8;poly([[x-z,y],[x+z*.8,y-z*1.6],[x+z*.4,y+z*.6],[x-z*.35,y+z]],black)}
// The real colored pack remains visible; the monochrome is only the manga effect.
c.save();c.shadowColor='#14141366';c.shadowBlur=9;c.shadowOffsetX=4;c.shadowOffsetY=6;drawPack(px,py,packW,packH,tear,cap);c.restore();
if(impact>.1){lettering('KRAK!',mobile?99:284,mobile?-110:-140,mobile?49:66,-.16);lettering('!!',mobile?-147:-177,mobile?-35:-68,mobile?57:68,-.22)}
});
// Print gutter and chapter slug; stay outside the art.
c.restore();c.strokeStyle=black;c.lineWidth=1;c.strokeRect(L+.5,T+.5,pw-1,ph-1);
}
function draw(value){if(!ready||W<=20||H<=20)return;let mobile=W/H<.96,pw=mobile?540:1000,ph=mobile?800:650;
c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#0b0b0e';c.fillRect(0,0,W,H);let sc=Math.min((W-20)/pw,(H-20)/ph);c.translate(W/2,H/2);c.scale(sc,sc);
let tear=S((value-.24)/.28),cap=E((value-.29)/.68),enter=E((value-.20)/.28),exit=S((value-1.97)/.38),power=enter*(1-exit),impact=S((value-.28)/.25);
// Normal scene under the page, preserving the existing pack geometry.
let w=mobile?150:157,h=w*351/182;let px=(mobile?0:61)-w/2,py=(mobile?25:-30)-30;drawPack(px,py,w,h,tear,cap);c.fillStyle='#d5bc83';c.font='700 11px system-ui';c.textAlign='center';c.fillText(category.toUpperCase(),mobile?0:61,py-19);
if(power>0){c.save();let p=power;c.globalAlpha=Math.min(1,p*2.7);let reveal=enter*pw*1.25,vanish=exit*pw*1.4;path([[-pw/2+vanish,-ph/2],[-pw/2+reveal,-ph/2],[Math.min(pw/2,-pw/2+reveal+pw*.13),ph/2],[-pw/2+vanish-pw*.1,ph/2]]);c.clip();spread(mobile,p,tear,cap,impact,value);c.restore()}
}

  // Use the actual mounted BoosterArtwork (including its existing fallback).
  // Reproduce its object-fit and clean-pack crop, then fit without stretching.
  function prepareArtwork() {
    if (!source.complete || !source.naturalWidth || !source.naturalHeight) return false;
    const iw = source.naturalWidth, ih = source.naturalHeight;
    const style = window.getComputedStyle(source);
    const contain = style.objectFit === "contain";
    const scale = contain ? Math.min(192 / iw, 320 / ih) : Math.max(192 / iw, 320 / ih);
    const layout = document.createElement("canvas");
    layout.width = 384; layout.height = 640;
    const g = layout.getContext("2d");
    if (!g) return false;
    const dw = iw * scale * 2, dh = ih * scale * 2;
    g.drawImage(source, (384-dw)/2, (640-dh)/2, dw, dh);
    const uncropped = contain || source.getAttribute("src") === "/pack-protagoniste-v2.webp";
    const x = uncropped ? 0 : 384*.12, y = uncropped ? 0 : 640*.068;
    const sw = uncropped ? 384 : 384*.76, sh = uncropped ? 640 : 640*.874;
    const fit = Math.min(img.width/sw,img.height/sh);
    colorCtx.clearRect(0,0,img.width,img.height);
    colorCtx.drawImage(layout,x,y,sw,sh,(img.width-sw*fit)/2,(img.height-sh*fit)/2,sw*fit,sh*fit);
    inkCtx.clearRect(0,0,ink.width,ink.height);
    // Filter drawing rather than reading pixels, so no CORS readback is needed.
    inkCtx.filter = "grayscale(1) contrast(1.55)";
    inkCtx.drawImage(img,0,0);
    inkCtx.filter = "none";
    return true;
  }
  let frame = 0, disposed = false, started = false, current = 0;
  const start = performance.now();
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  function size() {
    const rect = cv.getBoundingClientRect();
    W = rect.width; H = rect.height;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    cv.width = Math.max(1, Math.round(W*dpr));
    cv.height = Math.max(1, Math.round(H*dpr));
  }
  function stopDrawing() {
    cancelAnimationFrame(frame);
    cv.style.opacity = "0";
  }
  function fail() { stopDrawing(); disposed = true; }
  function paint(now) {
    if (disposed || !ready) return;
    try {
      current = C((now-start)/duration);
      if (current >= 1) { stopDrawing(); return; }
      // Map the approved 2.4 s demo onto the existing two-second tear.
      // Fade back to the original card-back rise before React advances.
      draw(reduced?.matches ? 1 : current*2.4);
      cv.style.opacity = String(reduced?.matches ? 1 : S(current/.065)*(1-S((current-.90)/.10)));
      if (!reduced?.matches) frame = requestAnimationFrame(paint);
    } catch { fail(); }
  }
  function begin() {
    if (disposed || started || performance.now()-start > duration*.45) return;
    try {
      if (!prepareArtwork()) return;
      ready = started = true;
      size();
      paint(performance.now());
    } catch { fail(); }
  }
  function resize() {
    if (!ready || disposed) return;
    try { size(); draw(reduced?.matches ? 1 : current*2.4); } catch { fail(); }
  }
  function motionChanged() {
    cancelAnimationFrame(frame);
    paint(performance.now());
  }
  source.addEventListener("load", begin);
  window.addEventListener("resize", resize);
  reduced?.addEventListener?.("change", motionChanged);
  begin();
  return () => {
    disposed = true;
    stopDrawing();
    source.removeEventListener("load", begin);
    window.removeEventListener("resize", resize);
    reduced?.removeEventListener?.("change", motionChanged);
  };
}
