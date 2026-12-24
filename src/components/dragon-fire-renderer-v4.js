export function createDragonRenderer(canvas) {
 const ctx=canvas.getContext('2d'); if(!ctx)return null;
 const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
 const smooth=(a,b,x)=>{let k=clamp((x-a)/(b-a));return k*k*(3-2*k)};
 const rnd=n=>{let v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v)};
 const hash=(x,y,s)=>rnd(x*19.31+y*73.19+s*41.7);
 const noise=(x,y,s)=>{let X=Math.floor(x),Y=Math.floor(y),a=x-X,b=y-Y;a=a*a*(3-2*a);b=b*b*(3-2*b);return (hash(X,Y,s)*(1-a)+hash(X+1,Y,s)*a)*(1-b)+(hash(X,Y+1,s)*(1-a)+hash(X+1,Y+1,s)*a)*b};
 const fbm=(x,y,s)=>.56*noise(x,y,s)+.28*noise(x*2.15+11,y*2.15,s+3)+.16*noise(x*4.4,y*4.4+7,s+9);
 const sprites=Array.from({length:12},(_,s)=>{
  const c=document.createElement('canvas');c.width=100;c.height=140;const g=c.getContext('2d');const data=g.createImageData(100,140);
  for(let y=0;y<140;y++)for(let x=0;x<100;x++){
   const u=x/99*2-1,v=y/139;const n=fbm(u*3.4,v*6,s);const n2=fbm(u*6+5,v*10,s+15);
   const bend=(fbm(v*4,s*.2,s+8)-.5)*.8;
   const width=.16+.72*Math.sin(Math.PI*Math.pow(v,.85));
   const shape=1-Math.abs(u-bend)/width;const core=clamp(shape+(n-.5)*1.3);
   const envelope=smooth(0,.22,v)*(1-smooth(.73,1,v));
   const a=smooth(.03,.46,core)*envelope*(.35+.65*n2);
   const temp=clamp(core*.65+n*.65-.12);const i=(y*100+x)*4;
   data.data[i]=255;data.data[i+1]=Math.round(20+220*smooth(.12,.89,temp));data.data[i+2]=Math.round(3+150*smooth(.65,1,temp));data.data[i+3]=Math.round(a*218);
  }
  g.putImageData(data,0,0);return c;
 });
 function blob(x,y,r,alpha,hot){if(r<1||alpha<=0)return;const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,hot?'rgba(255,215,100,.42)':'rgba(145,20,0,.24)');g.addColorStop(.35,hot?'rgba(255,94,5,.25)':'rgba(80,10,0,.14)');g.addColorStop(1,'rgba(180,20,0,0)');ctx.globalAlpha=alpha;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);}
 function sprite(id,x,y,w,h,ang,a){if(a<=0||w<1)return;ctx.save();ctx.translate(x,y);ctx.rotate(ang);ctx.globalAlpha=clamp(a);ctx.drawImage(sprites[id%sprites.length],-w/2,-h/2,w,h);ctx.restore();}
 return function draw(t,tx,ty,r){
  const W=canvas.width,H=canvas.height;ctx.clearRect(0,0,W,H);
  const power=smooth(.35,.8,t)*(1-smooth(3.2,4.0,t));
  if(power<=0)return;
  const startY=H*1.12, distance=startY-ty;
  // Far-end impact glow grows only after the first flame reaches the seal.
  const hit=smooth(.91,1.36,t)*(1-smooth(3.35,4.05,t));
  ctx.globalCompositeOperation='source-over';blob(tx,ty,r*2.5,hit,true);blob(tx,ty,r*1.6,hit,true);
  // Flow away from the viewer: perspective shrinks each individual flame as it advances.
  const jet=[];
  for(let i=0;i<115;i++){
   const age=((t-.35)*1.63+i/115)%1.21;const born=t-.35-age/1.63;
   if(born<0||born>3.1||age<0||age>1.16)continue;
   const p=clamp(age/1.02),s=rnd(i+5),s2=rnd(i+40),s3=rnd(i+73);
   const width=(Math.min(W*.48,H*.55)*(1-p)+r*.32*p);
   const off=(s*2-1)*width*(.63+.37*Math.sin(i*1.9+t*7+p*8));
   const x=tx+off+Math.sin(p*7+t*4+i)*width*.15;
   const y=startY-distance*p+(s2-.5)*r*.34*p;
   const scale=(1-p)*Math.min(W*.38,H*.42)+p*r*.68;
   const a=power*smooth(0,.085,age)*(1-smooth(.94,1.16,age))*(.48+.38*s3);
   jet.push({p,i,x,y,w:scale*(.52+s2*.65),h:scale*(1.15+s3*.8),ang:Math.atan2(tx-x,distance*(1-p)+r*.4)*.65+(s3-.5)*.8,a});
  }
  // Paint distant flames first, so nearby flames overlap them naturally.
  jet.sort((a,b)=>b.p-a.p);
  for(const z of jet) sprite(z.i,z.x,z.y,z.w,z.h,z.ang,z.a);
  // Flames splash outward and rise around the relic, without any fragmentation.
  for(let i=0;i<52;i++){
   const a=((t*1.75+i/52)%1),ang=i*2.399963,reach=r*(.18+a*1.28),s=rnd(i+212);
   const x=tx+Math.cos(ang)*reach, y=ty+Math.sin(ang)*reach*.78-a*r*.48;
   const sz=r*(.48+s*.78)*(1-a*.47);
   sprite(i+5,x,y,sz*.78,sz*1.38,Math.cos(ang)*.95,hit*smooth(0,.09,a)*(1-smooth(.48,1,a))*.85);
  }
  ctx.globalCompositeOperation='lighter';
  for(let i=0;i<36;i++){
   const p=(t*1.36+i/36)%1, born=t-.35-p/1.36;if(born<0||born>3.2)continue;
   const spread=(1-p)*Math.min(W*.45,H*.5)+p*r*.35;
   const x=tx+(rnd(i+100)*2-1)*spread, y=startY-distance*p;
   const a=power*(1-p)*.65;ctx.globalAlpha=a;ctx.strokeStyle='#ffb43c';ctx.lineWidth=1.1+(1-p)*1.4;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(x-tx)*.055,y+8+(1-p)*18);ctx.stroke();
  }
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 };
}
