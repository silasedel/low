import{clamp,lerp,sstep}from'./track.js';
// key code, shift?, id, label, type, points, seconds per rev / extension time
const D=(k,s,id,n,t,p,d)=>({k,s,id,n,t,p,d});
export const TRICKS=[
D('KeyJ',0,'whip','Tailwhip','spin',420,.66),D('KeyJ',1,'owhip','Opposite Whip','spin',480,.66),
D('KeyI',0,'bar','Barspin','spin',300,.46),D('KeyI',1,'obar','Opposite Barspin','spin',340,.46),
D('KeyY',0,'bflip','Bikeflip','spin',900,.86),D('KeyY',1,'cali','Cali Roll','spin',820,.80),
D('KeyG',0,'decade','Decade','spin',880,.92),D('KeyG',1,'rdecade','Reverse Decade','spin',960,.92),
D('KeyK',0,'nohand','No-Hander','hold',260,.24),D('KeyK',1,'tuck','Tuck No-Hander','hold',330,.26),
D('KeyN',0,'onehand','One-Hander','hold',120,.20),D('KeyN',1,'tobog','Toboggan','hold',240,.26),
D('KeyM',0,'xup','X-Up','hold',170,.24),D('KeyM',1,'suicide','Suicide No-Hander','hold',360,.28),
D('KeyO',0,'nofoot','No-Footer','hold',200,.24),D('KeyO',1,'nac','Nac-Nac','hold',260,.30),
D('KeyU',0,'can','Can-Can','hold',210,.28),D('KeyU',1,'nfcan','No-Foot Can','hold',320,.30),
D('KeyL',0,'super','Superman','hold',420,.36),D('KeyL',1,'seat','Superman Seat Grab','hold',620,.42),
D('KeyH',0,'table','Tabletop','hold',220,.28),D('KeyH',1,'turn','Turndown','hold',300,.30),
D('KeyP',0,'cliff','Cliffhanger','hold',560,.38),D('KeyP',1,'tsu','Tsunami','hold',680,.40),
D('KeyT',0,'rock','Rock Solid','hold',640,.40),D('KeyT',1,'cord','Cordova','hold',540,.38),
D('KeyB',0,'heel','Heel Clicker','hold',380,.32),D('KeyB',1,'indian','Indian Air','hold',460,.36),
D('KeyV',0,'lazy','Lazy Boy','hold',500,.38),D('KeyV',1,'lookb','Lookback','hold',240,.28)];
export const BYID=Object.fromEntries(TRICKS.map(t=>[t.id,t]));
const byKey={};for(const t of TRICKS)(byKey[t.k]=byKey[t.k]||[])[t.s]=t;
export class TrickState{
 constructor(){this.a={};for(const t of TRICKS)this.a[t.id]={p:0,ang:0,revs:0,on:0,hold:0,peak:0};this.lock={}}
 reset(){for(const k in this.a)Object.assign(this.a[k],{p:0,ang:0,revs:0,on:0,hold:0,peak:0});this.lock={};}
 begin(){for(const k in this.a)Object.assign(this.a[k],{revs:0,hold:0,peak:0})}
 step(dt,keys,air,ttl){const ev=[];
  for(const k in byKey){const dn=!!keys[k];if(dn&&!this.lock[k]&&air)this.lock[k]=byKey[k][keys.shift?1:0].id;if(!dn)this.lock[k]=0}
  for(const t of TRICKS){const a=this.a[t.id],want=air&&this.lock[t.k]===t.id&&ttl>.10;
   if(t.t==='spin'){
    if(!want)a.stop=0;if(want&&!a.on&&!a.stop){a.on=1;a.w=0;ev.push(['start',t])}
    if(a.on){a.w=Math.min(1,(a.w||0)+dt/.09);const v=360/t.d*a.w*(t.id==='bar'||t.id==='obar'?1:1)*1.09;a.ang+=v*dt;
     if(a.ang>=360){a.revs++;ev.push(['rev',t]);if(want&&ttl>t.d*1.0)a.ang-=360;else{a.ang=0;a.on=0;a.stop=1}}
     else if(!air&&a.ang<330)a.fail=1}
    a.p=a.on?Math.min(a.ang,360-a.ang)/180:0;
   }else{
    const sp=dt/t.d;if(want){if(a.p===0)ev.push(['start',t]);a.p=Math.min(1,a.p+sp)}else a.p=Math.max(0,a.p-sp*1.15);
    if(a.p>.72)a.hold+=dt;if(a.p>.72&&a.peak<=.72)ev.push(['ext',t]);a.peak=Math.max(a.peak,a.p)}
  }return ev}
 // how far from "back on the bike"
 open(){let m=0,w=null;for(const t of TRICKS){const a=this.a[t.id];const o=t.t==='spin'?(a.on?Math.min(a.ang,360-a.ang)/90:0):a.p*(t.id==='onehand'||t.id==='xup'||t.id==='lookb'?.7:1);if(o>m){m=o;w=t}}return[m,w]}
 done(){const r=[];for(const t of TRICKS){const a=this.a[t.id];if(t.t==='spin'?a.revs>0||a.ang>322:a.peak>.72)r.push({t,n:t.t==='spin'?a.revs+(a.ang>322?1:0):1,h:a.hold})}return r}
}
const MULT=['','','Double ','Triple ','Quad ','Quint ','Hex '];
export function score(j,run){// j:{flip,spin,tilt,T,done,q,qual,fakie}
 const el=[];const back=j.flip<0,f=Math.abs(j.flip)/6.28318,nf=Math.floor(f+.22);const sp=Math.round(Math.abs(j.spin)/3.14159)*180,off=j.tilt>.33;let lead='',tw=[];
 let pts=0;if(nf){const b=(back?800:950)*Math.pow(nf,1.95);pts+=b;el.push((back?'bf':'ff')+nf)}
 if(sp){const n=sp/180;const b=n===1?220:230*Math.pow(n,1.75);pts+=b;el.push('s'+sp)}
 if(off&&(nf||sp)){pts*=1.3;el.push('off')}
 if(nf&&sp){lead=back?(sp===180?MULT[nf]+'Flair':off?`${MULT[nf]}Cork ${sp}`:`${MULT[nf]}Backflip ${sp}`):(sp===180?MULT[nf]+'Front Flair':off?`${MULT[nf]}Cashroll ${sp>360?sp:''}`.trim():`${MULT[nf]}Frontflip ${sp}`)}
 else if(nf)lead=(off?'Off-Axis ':'')+MULT[nf]+(back?'Backflip':'Frontflip');
 else if(sp)lead=(off?'Off-Axis ':'')+sp;
 const ids={};for(const d of j.done){ids[d.t.id]=1;const b=d.t.t==='spin'?d.t.p*Math.pow(d.n,1.05):d.t.p*(.6+.8*Math.min(1.25,d.h));pts+=b;el.push(d.t.id+(d.n>1?d.n:''));tw.push(MULT[Math.min(d.n,6)]+d.t.n)}
 const has=(...a)=>a.every(x=>ids[x]),rm=(...a)=>{for(const x of a){const n=j.done.find(d=>d.t.id===x);tw=tw.filter(z=>!z.endsWith(n.t.n)||z.length>n.t.n.length+8)}};let bonus=1;
 const swap=(l,...a)=>{if(has(...a)){rm(...a);tw.unshift(l);bonus*=1.15}};
 swap('Nothing','nohand','nofoot');swap('Barwhip','bar','whip');swap('Opposite Barwhip','obar','whip');swap('Nac-Nac One-Hander','nac','onehand');swap('Superman Indian Air','super','indian');
 if(lead==='360'&&has('bar')&&tw.length===1){lead='Truckdriver';tw=[];bonus*=1.15}
 if(lead==='Backflip'&&has('whip')&&tw.length===1&&j.done[0].n===1){lead='Flipwhip';tw=[];bonus*=1.15}
 if(lead==='Backflip'&&tw.length===1&&tw[0]==='Nothing'){lead='Flip Nothing';tw=[]}
 if(lead==='Flair'&&has('whip')&&tw.length===1){lead='Flairwhip';tw=[]}
 if(j.bon){pts+=j.bon==='Fire Hoop'?900:600;el.push(j.bon);tw.push(j.bon)}
 if(!lead&&!tw.length)return null;
 const n=el.filter(e=>e!=='off').length,name=[lead,...tw].filter(Boolean).join(' + ');
 const mix=1+.65*(n-1)+.12*(n-1)*(n-1),ql={perfect:1.35,clean:1,sketchy:.55}[j.qual];
 const sig=el.slice().sort().join('|'),st=run.stale[sig]||0;run.stale[sig]=st+1;
 let P=(pts*mix*bonus+120*j.T*j.T)*ql*Math.max(.25,Math.pow(.65,st))*(j.fakie?1.1:1);
 run.chain++;const cm=1+Math.min(10,run.chain-1)*.1;P=Math.round(P*cm/10)*10;run.score+=P;run.tricks++;if(P>run.bestTrick.p)run.bestTrick={p:P,name};
 return{name,pts:P,n,stale:st,qual:j.qual,chain:cm}}
