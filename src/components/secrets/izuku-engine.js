import { getZenkaiAudioContext } from "@/lib/sfx";
// Called synchronously on the actual seal-card flip or retry gesture.
export function prepareIzukuAudio() {
  const ctx = getZenkaiAudioContext();
  if (ctx && ctx.state !== 'running') {
    try { void ctx.resume().catch(() => {}); } catch { /* the engine offers a retry */ }
  }
}
export function mountIzuku(root, soundEnabled, volume, onReveal, onAudioUnavailable) {
const $=s=>root.querySelector(s), c=$('canvas'), x=c.getContext('2d'), world=$('.izuku-world');
if(!x){onReveal();return ()=>{};}
let running=false,ended=0,raf=0,disposed=false,source,gain,start=0,duration=13.916667,clock=()=>0,timer;
const particles=Array.from({length:160},()=>[Math.random()*6.283,Math.random(),Math.random()]);
let hitIndex=0;const hitTimes=[6.05,8.05];
const abort=new AbortController();
function resize(){c.width=root.clientWidth;c.height=root.clientHeight;} window.addEventListener('resize',resize);resize();
function finishVoice(){ $('.izuku-sub').textContent=''; timer=setTimeout(()=>{if(!disposed)onReveal();},800); }
const strictVoice = typeof onAudioUnavailable === 'function' && soundEnabled && volume > 0;
let failedVoice = false;
function failVoice() {
  if (disposed || failedVoice) return;
  failedVoice = true; running = false; clock = () => 0;
  try { source?.stop(); } catch { /* already stopped */ }
  source?.disconnect(); gain?.disconnect(); source = undefined; gain = undefined;
  $('.izuku-sub').replaceChildren();
  world.getAnimations().forEach(a => a.cancel());
  onAudioUnavailable();
}
async function beginSealVoice() {
  let audioTimeout;
  try {
    const ctx = getZenkaiAudioContext();
    if (!ctx) throw Error('audio context unavailable');
    // Wait for the gesture's resume and the voice decode together, not just metadata.
    const [buffer] = await Promise.race([
      Promise.all([
        (async () => {
          const response = await fetch('/secrets/izuku/voice.m4a', {signal: abort.signal});
          if (!response.ok) throw Error('audio');
          return ctx.decodeAudioData(await response.arrayBuffer());
        })(),
        ctx.state === 'running' ? Promise.resolve() : ctx.resume(),
      ]),
      new Promise((_, reject) => {
        audioTimeout = setTimeout(() => { abort.abort(); reject(Error('audio timeout')); }, 5000);
      }),
    ]);
    if (disposed) return;
    if (ctx.state !== 'running' || !(buffer.duration > 0)) throw Error('audio not ready');
    duration = buffer.duration;
    source = ctx.createBufferSource(); gain = ctx.createGain();
    source.buffer = buffer; source.connect(gain).connect(ctx.destination);
    start = ctx.currentTime; gain.gain.setValueAtTime(volume, start);
    source.start(start);
    let lastAudioTime = 0, lastProgress = performance.now();
    clock = () => {
      const elapsed = ctx.currentTime - start, now = performance.now();
      if (elapsed >= duration) return duration;
      if (elapsed > lastAudioTime) { lastAudioTime = elapsed; lastProgress = now; }
      // Do not advance the subtitles/cinematic silently after an audio interruption.
      if (ctx.state !== 'running' || now - lastProgress > 1000) { failVoice(); return 0; }
      return elapsed;
    };
    running = true;
  } catch { failVoice(); }
  finally { clearTimeout(audioTimeout); }
}
async function begin(){
 if(strictVoice){await beginSealVoice();return;}
 try { if(soundEnabled&&volume>0){const ctx=getZenkaiAudioContext();if(ctx){let audioTimeout;const buffer=await Promise.race([(async()=>{const response=await fetch('/secrets/izuku/voice.m4a',{signal:abort.signal});if(!response.ok)throw Error('audio');return await ctx.decodeAudioData(await response.arrayBuffer());})(),new Promise((_,reject)=>{audioTimeout=setTimeout(()=>{abort.abort();reject(new Error('audio timeout'));},5000);})]).finally(()=>clearTimeout(audioTimeout));if(disposed)return;duration=buffer.duration;if(ctx.state==='running'){source=ctx.createBufferSource();gain=ctx.createGain();source.buffer=buffer;source.connect(gain).connect(ctx.destination);start=ctx.currentTime;gain.gain.setValueAtTime(volume,start);source.start(start);let lastAudioTime=0,lastProgress=performance.now(),fallbackAt=null,fallbackTime=0;clock=()=>{const now=performance.now();if(fallbackAt!==null)return fallbackTime+(now-fallbackAt)/1000;const elapsed=ctx.currentTime-start;if(elapsed>lastAudioTime){lastAudioTime=elapsed;lastProgress=now;}if(ctx.state!=='running'||now-lastProgress>1000){fallbackTime=lastAudioTime;fallbackAt=now;try{source.stop();}catch{}return fallbackTime;}return elapsed;};}}}}catch{} if(disposed)return;if(!source){start=performance.now();clock=()=>(performance.now()-start)/1000;}running=true;}
function punch(t){while(hitIndex<hitTimes.length&&t>=hitTimes[hitIndex]){const i=hitIndex++;if(t-hitTimes[i]>.35)continue;const strength=i?24:15; if(!matchMedia('(prefers-reduced-motion: reduce)').matches){world.animate([{transform:`translate(${strength}px,${-strength*.5}px) scale(1.045)`,offset:0},{transform:`translate(${-strength*.7}px,${strength*.4}px) scale(1.025)`,offset:.24},{transform:`translate(${strength*.35}px,${-strength*.2}px) scale(1.01)`,offset:.43},{transform:'translate(0,0) scale(1)'}],{duration:i?440:330,easing:'ease-out'});}}for(let i=0;i<hitTimes.length;i++){const dt=t-hitTimes[i];if(dt<0||dt>.48)continue;const k=dt/.48,w=c.width,h=c.height,cx=w/2,cy=h/2,R=(.04+k*1.1)*Math.hypot(w,h);x.save();x.strokeStyle=`rgba(100,255,170,${(1-k)*.85})`;x.lineWidth=(i?13:8)*(1-k)+1;x.shadowColor='#16ff78';x.shadowBlur=22;x.beginPath();x.ellipse(cx,cy,R,R*.65,0,0,Math.PI*2);x.stroke();x.shadowBlur=0;for(let j=0;j<20;j++){const ang=j*Math.PI/10;const r=R*(.55+(j%3)*.1);x.strokeStyle=`rgba(190,255,220,${(1-k)*.6})`;x.lineWidth=2;x.beginPath();x.moveTo(cx+Math.cos(ang)*r,cy+Math.sin(ang)*r);x.lineTo(cx+Math.cos(ang)*(r+R*.24),cy+Math.sin(ang)*(r+R*.24));x.stroke()}x.restore();}}
let lastText='';function electric(t){const el=$('.izuku-sub');const text=t<.269?'':t<2.271?"Je vais en finir une bonne fois pour toutes.":t<2.84?'':t<4.97?'Transmission !':t<10.105?'':t<11.06?'Changement de vitesse…':t<11.684?'':t<13.77?'OVERDRIVE!':'';if(text!==lastText){lastText=text;el.replaceChildren();el.classList.toggle('power',text==='OVERDRIVE!');for(const word of text.split(' ')){if(!word)continue;if(el.childNodes.length)el.append(document.createTextNode(' '));const wrap=document.createElement('span');wrap.className='ink-word';for(const ch of word){const letter=document.createElement('span');letter.className='ink-letter';letter.textContent=ch;wrap.append(letter)}el.append(wrap)}}if(text){const onset=t<2.271?.269:t<4.97?2.84:t<11.06?10.105:11.684;const letters=el.querySelectorAll('.ink-letter');const duration=text==='OVERDRIVE!'?.19:Math.min(.48,letters.length*.024);const count=Math.min(letters.length,1+Math.floor(Math.max(0,t-onset)/duration*letters.length));letters.forEach((letter,i)=>letter.classList.toggle('written',i<count));if(text==='OVERDRIVE!'&&count===letters.length&&!el.dataset.impact){el.dataset.impact='1';el.animate([{scale:1,filter:'brightness(1)'},{scale:1.06,filter:'brightness(1.7)'},{scale:1,filter:'brightness(1)'}],{duration:260})}}else{delete el.dataset.impact}}function draw(now){raf=requestAnimationFrame(draw);let w=c.width,h=c.height,cx=w/2,cy=h/2,t=Math.min(duration,Math.max(0,clock())),d=duration,p=running?Math.min(1,t/d):0,after=ended?(now-ended)/1000:0;if(!ended&&t>=duration){ended=now;finishVoice();}const od=running&&t>=11.684, kBlue=od?Math.min(1,(t-11.684)/.28):0;world.classList.toggle('blue',od);x.fillStyle='#020609';x.fillRect(0,0,w,h);let g=x.createRadialGradient(cx,cy,0,cx,cy,Math.max(w,h)*.65);g.addColorStop(0,`rgba(0,${Math.floor((50+120*p)*(1-kBlue)+65*kBlue)},${Math.floor((55+100*p)*(1-kBlue)+255*kBlue)},${running?.25+.28*p:.08})`);g.addColorStop(1,'transparent');x.fillStyle=g;x.fillRect(0,0,w,h);if(!running)return;let speed=ended?.12+3.68*Math.exp(-after*3):od?3.8:p<.45?.08:p<.75?.025:1.9;for(let [ang,r,k] of particles){let q=(r+now*.0002*speed*(.4+k))%1,R=q*Math.hypot(w,h)*.6,L=(4+80*p*p)*speed*(.5+k);x.strokeStyle=`rgba(${od?(k>.6?'170,235,255':'35,135,255'):(k>.6?'160,255,255':'30,255,170')},${.12+q*.5})`;x.lineWidth=1+k*2;x.beginPath();x.moveTo(cx+Math.cos(ang)*R,cy+Math.sin(ang)*R);x.lineTo(cx+Math.cos(ang)*(R+L),cy+Math.sin(ang)*(R+L));x.stroke()}if(!ended||after<1.1){x.save();x.globalAlpha=ended?Math.max(0,1-after/1.1):1;for(let j=0;j<3+Math.floor(p*7);j++){let ang=j*2.399+Math.floor(now/110)*.73;let R=Math.min(w,h)*(.12+p*.35);x.beginPath();x.moveTo(cx+Math.cos(ang)*R*.25,cy+Math.sin(ang)*R*.25);for(let i=1;i<9;i++){let rr=R*i/8,off=Math.sin(i*9.1+j*7+Math.floor(now/100))*R*.13;x.lineTo(cx+Math.cos(ang)*rr-Math.sin(ang)*off,cy+Math.sin(ang)*rr+Math.cos(ang)*off)}x.shadowBlur=15;x.shadowColor=od?'#168cff':'#00ffc8';x.strokeStyle=od?'rgba(60,160,255,.65)':'rgba(50,255,205,.45)';x.lineWidth=3;x.stroke();x.shadowBlur=0;x.strokeStyle=od?'#d8f3ff':'#c9fff5';x.lineWidth=.8;x.stroke()}if(od){const dt=t-11.684;if(dt<.65){const f=dt/.65; x.save();x.strokeStyle=`rgba(110,200,255,${(1-f)*.8})`;x.lineWidth=5*(1-f)+1;x.shadowColor='#168cff';x.shadowBlur=22;x.beginPath();x.ellipse(cx,cy,Math.max(1,f*Math.hypot(w,h)),Math.max(1,f*Math.hypot(w,h)*.6),0,0,Math.PI*2);x.stroke();x.restore()} }x.restore();if(!ended){electric(t);punch(t);$(".izuku-sub").style.opacity=t>13.12?String(Math.max(0,1-(t-13.12)/.65)):"1"}}if(ended&&after<.65){const q=after/.65;const beam=x.createLinearGradient(w*q*1.5-w*.4,0,w*q*1.5,0);beam.addColorStop(0,'transparent');beam.addColorStop(.8,'rgba(30,130,255,.35)');beam.addColorStop(1,'rgba(170,230,255,.8)');x.fillStyle=beam;x.fillRect(0,0,w,h)}if(ended&&after<1.3){let R=after*Math.hypot(w,h);x.strokeStyle=`rgba(90,180,255,${Math.max(0,1-after/1.3)})`;x.lineWidth=8;x.beginPath();x.arc(cx,cy,R,0,Math.PI*2);x.stroke();x.fillStyle=`rgba(160,220,255,${Math.max(0,.6-after*1.2)})`;x.fillRect(0,0,w,h)}}
raf=requestAnimationFrame(draw);void begin();return ()=>{disposed=true;abort.abort();cancelAnimationFrame(raf);clearTimeout(timer);window.removeEventListener('resize',resize);try{source?.stop();}catch{}source?.disconnect();gain?.disconnect();world.getAnimations().forEach(a=>a.cancel());};
}
