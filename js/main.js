import*as THREE from'three';import{Track,clamp,lerp,sstep,vnoise}from'./track.js';import{LEVELS}from'./levels.js';import{Sim,DT,HC,FW}from'./physics.js';import{World}from'./world.js';import'./scenery.js';import'./features.js';import{Post,U,prep}from'./gfx.js';import{BikeRig,Crash}from'./bike.js';import{FX}from'./fx.js';import{Audio}from'./audio.js';import{prog}from'./assets.js';import{TRICKS}from'./tricks.js';
const V=THREE.Vector3,Q=THREE.Quaternion;const $=s=>document.querySelector(s);const T0=new URLSearchParams(location.search);const TEST=T0.has('test');
const SV=3,store={get(){try{const o=JSON.parse(localStorage.getItem('sendline')||'{}');return o.v===SV?o:{v:SV,tp:o.tp}}catch{return{v:SV}}},set(o){try{localStorage.setItem('sendline',JSON.stringify(o))}catch{}}};
let R;try{R=new THREE.WebGLRenderer({canvas:$('#c'),antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:TEST})}catch(e){$('#err').style.display='flex';$('#err').textContent='This game needs WebGL 2. Turn on hardware acceleration in Chrome settings and reload.';throw e}
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFShadowMap;R.toneMapping=THREE.NoToneMapping;R.outputColorSpace=THREE.LinearSRGBColorSpace;R.info.autoReset=false;R.setClearColor(0,1);
const post=new Post(R);const cam=new THREE.PerspectiveCamera(80,1.78,.05,3000);cam.rotation.order='YXZ';
const G={state:'menu',lvl:-1,tp:false,time:0,keys:{},slow:1};window.__g=G;G.R=R;G.post=post;G.cam=cam;G.THREE=THREE;G.LEVELS=LEVELS;
let audio=null;const rig=new BikeRig();let rigP=null;
// ------------------------------------------------ size and quality
const PXMAX=8.4e6;let qual=1;
function size(){const w=innerWidth,h=innerHeight;let d=Math.min(devicePixelRatio||1,2);if(TEST)d=1;const px=w*h*d*d;if(px>PXMAX)d*=Math.sqrt(PXMAX/px);const W=Math.round(w*d),H=Math.round(h*d);R.setPixelRatio(1);R.setSize(W,H,false);G.W=W;G.H=H;post.ss=Math.max(1,Math.min(1.3,Math.sqrt(PXMAX/(W*H))));post.scale=qual;post.size(W,H);cam.aspect=W/H}
addEventListener('resize',()=>{size();if(G.state==='pause')render(.001)});size();
// ------------------------------------------------ input
const K=G.keys;addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey)return;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(e.code)&&G.state!=='menu'&&G.state!=='panel')e.preventDefault();if(e.repeat)return;K.shift=e.shiftKey;const m={ArrowUp:'KeyW',ArrowDown:'KeyS',ArrowLeft:'KeyA',ArrowRight:'KeyD'};K[m[e.code]||e.code]=1;
 if(G.state==='ride'||G.state==='pause'){if(e.code==='Escape')G.state==='ride'?pause():G.ctl?pauseMenu():resume();}if(G.state==='ride'){if(e.code==='KeyC')setCam(!G.tp);if(e.code==='KeyR')G.respawn()}if(G.state==='done'&&e.code==='Enter'){start(G.lvl)}
 if(e.code==='KeyF'&&G.state!=='menu'){G.fsk=performance.now();document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.().catch(()=>{})}});
addEventListener('keyup',e=>{K.shift=e.shiftKey;const m={ArrowUp:'KeyW',ArrowDown:'KeyS',ArrowLeft:'KeyA',ArrowRight:'KeyD'};K[m[e.code]||e.code]=0});
const clear=()=>{for(const k in K)K[k]=0};addEventListener('blur',()=>{clear();if(G.state==='ride'&&!TEST)pause()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&G.state==='ride'&&!TEST)pause()});
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&performance.now()-(G.fsk||0)>600)pause()});
const look={x:0,y:0,on:0};const cv=$('#c');cv.addEventListener('pointerdown',e=>{look.on=1;cv.setPointerCapture(e.pointerId)});cv.addEventListener('pointermove',e=>{if(look.on){look.x=clamp(look.x-e.movementX*.0032,-2.6,2.6);look.y=clamp(look.y-e.movementY*.0032,-1.1,1.1)}});for(const n of['pointerup','pointercancel'])cv.addEventListener(n,()=>{look.on=0});cv.addEventListener('contextmenu',e=>e.preventDefault());
// ------------------------------------------------ menus
const menu=$('#menu');LEVELS.forEach((L,i)=>{const b=document.createElement('button');b.className='lv';b.innerHTML=`<i style="background-image:url(./a/menu${i+1}.webp)"></i><span><b>${L.name}</b><em>${L.sub}</em><s></s></span>`;b.onclick=()=>start(i);menu.appendChild(b)});
const bests=()=>{const s=store.get();document.querySelectorAll('.lv s').forEach((e,i)=>{const v=s[LEVELS[i].id];e.textContent=v?v.toLocaleString('en-US'):''})};bests();
const panel=(h,ps,bs)=>{const p=$('#panel');p.innerHTML='';const a=document.createElement('h2');a.textContent=h;p.append(a);for(const t of ps){const q=document.createElement('p');q.textContent=t;p.append(q)}const n=document.createElement('nav');for(const[t,f]of bs){const b=document.createElement('button');b.textContent=t;b.onclick=f;n.append(b)}p.append(n);p.classList.remove('off','ctl');G.ctl=0;n.firstChild.focus({preventScroll:true})};
const hide=()=>{$('#panel').classList.add('off');document.activeElement?.blur?.()};
function pause(){if(G.state!=='ride')return;G.state='pause';audio?.on(0);pauseMenu()}
const setCam=t=>{G.tp=t;G.cut=1;const s=store.get();s.tp=t?1:0;store.set(s)};G.tp=!!store.get().tp;
const camName=()=>'Camera: '+(G.tp?'Third person':'First person');
function pauseMenu(){panel('PAUSED',[],[['Resume',resume],['Restart',()=>start(G.lvl)],[camName(),e=>{setCam(!G.tp);e.currentTarget.textContent=camName();G.rag?rig.rag(G.rag.P,G.rag.B,!G.tp):rig.apply(G.sim,.001,{fp:!G.tp});cs.init=0;camStep(.001);render(.001)}],['Controls',controls],['Levels',toMenu]])}
const KEYS=[['Ground',[['W','Pedal'],['S','Brake'],['A D','Steer'],['Space','Hold, release to pop'],['Q','Manual'],['E','Nose manual']]],['Air',[['W','Front flip'],['S','Backflip'],['A D','Spin'],['Q E','Tilt off-axis']]],['Other',[['C','Camera'],['R','Respawn'],['F','Fullscreen'],['Esc','Pause']]]];
function controls(){panel('CONTROLS',[],[['Back',pauseMenu]]);G.ctl=1;const p=$('#panel');p.classList.add('ctl');const w=document.createElement('div');w.id='ctl';
 const tb=(h,rows,c='')=>{const t=document.createElement('table');t.className=c;const r=t.insertRow();for(const x of h){const e=document.createElement('th');e.textContent=x;r.append(e)}for(const q of rows){const r=t.insertRow();q.forEach((x,i)=>{const d=r.insertCell();if(i)d.textContent=x;else for(const k of x.split(' ')){const e=document.createElement('kbd');e.textContent=k;d.append(e)}})}return t};
 const L=document.createElement('div');for(const[h,rows]of KEYS)L.append(tb([h,''],rows));
 const by={};for(const t of TRICKS)(by[t.k]=by[t.k]||[t.k.slice(3)])[t.s+1]=t.n;
 w.append(L,tb(['Tricks','Hold','Shift + hold'],Object.values(by),'tr'));p.insertBefore(w,p.lastChild)}
function resume(){hide();clear();G.state='ride';audio?.on(1);last=performance.now()}
function toMenu(){hide();G.state='menu';$('#hud').classList.remove('on');menu.classList.remove('off');bests();audio?.on(0)}
async function start(i){if(G.busy)return;G.busy=1;try{hide();if(!audio&&!T0.has('mute')){try{audio=G.audio=new Audio()}catch{}}audio?.c.resume?.();
 if(G.lvl!==i||!G.world){const l=$('#load');l.style.backgroundImage=`url(./a/menu${i+1}.webp)`;l.querySelector('b').textContent=LEVELS[i].name;const bar=l.querySelector('u');bar.style.width='0';l.classList.add('on');G.state='load';prog.n=prog.d=0;prog.cb=f=>{bar.style.width=(f*92|0)+'%'};await new Promise(r=>setTimeout(r,TEST?0:380));await load(i);bar.style.width='100%';l.classList.remove('on')}
 menu.classList.add('off');begin()}catch(e){console.error(e);$('#load').classList.remove('on');menu.classList.remove('off');G.state='menu';G.lvl=-1;G.err=String(e&&e.stack||e);panel('LOAD FAILED',['Check your connection and try again.'],[['Retry',()=>{G.busy=0;start(i)}],['Levels',toMenu]])}G.busy=0}G.start=start;
// ------------------------------------------------ level
async function load(i){const L=LEVELS[i];if(G.world){G.world.scene.remove(rig.root);G.world.dispose();G.world=null;R.renderLists.dispose()}
 G.lvl=i;G.L=L;const t=G.track=new Track(L);const w=new World(t,L,R);const snd=audio?audio.load([{dirt:'dirt',wet:'wet',ash:'ash'}[L.surf],'wind','hub','chain','brake','wood','amb'+L.sky,'land','landhard','crash','crowd','spray','susp','whoosh','catch',...(i?['boom']:[]),...[[],['roar','thunder'],['geyser']][i]]).catch(e=>console.warn(e)):0;
 if(!rigP)rigP=rig.load();await Promise.all([w.build(),rigP,snd]);w.scene.add(rig.root);G.world=w;G.rig=rig;G.fx=new FX(w.scene,L,w);G.sim=new Sim(t,L,w.ob);U.time.value=0;
 // warm every program and shadow before the first visible frame
 G.reset();rig.solve(G.sim,G.sim.tr,.016,{});rig.apply(G.sim,.016,{fp:1});camStep(1/60,1);w.update(G.sim.p,cam.position,1/60,G.sim.s);w.scene.traverse(o=>{if(o.isInstancedMesh&&o.visible===false)o.visible=true});const lod=w.lod;w.lod=null;R.compile(w.scene,cam);render(0);w.lod=lod;await new Promise(r=>setTimeout(r));render(0)}
G.reset=()=>{const s=G.sim;s.run={score:0,stale:{},chain:0,tricks:0,crashes:0,bestTrick:{p:0,name:''},maxAir:0,big:0};s.spawn(4,G.L.v0||3);G.crash=null;G.rag=null;G.fin=0;G.shown=0;G.clock=0;G.cut=1;G.outT=0;G.fade=0;shake.k=0;G.fx&&(G.fx.P.length=0,G.fx.Bm=[]);look.x=look.y=0;cs.init=0;G.world.featReset();G.ex=0;G.tsT=0;G.rep=null;rec.length=0;clip=null;clipT=0};
function begin(){G.reset();clear();G.state='ride';G.world.forests?.forEach(f=>f.last.set(1e9,0,0));$('#hud').classList.add('on');$('#score').textContent='0';$('#call').className='';audio?.start(G.L);G.acc=0;last=performance.now()}
G.respawn=()=>{const s=G.sim;if(G.fin)return;const p=s.respawnPoint();s.run.chain=0;s.spawn(p.s,p.v);s.updQ();G.rag=null;G.cut=1;G.fade=1;G.outT=0;cs.init=0;shake.k=0;K.Space=0};
const wood=s=>{const t=G.track;for(const j of t.jumps)if(s>j.s0+1.5&&s<j.lip)return j.wood||j.f.big||j.f.steel||j.f.river;return 0};
const call=S=>{const c=$('#call');c.className='';void c.offsetWidth;c.querySelector('.n').textContent=S.name;const p=c.querySelector('.p');p.textContent=S.pts.toLocaleString('en-US');if(S.qual!=='clean'){const q=document.createElement('span');q.className='q';q.textContent=S.qual;p.append(q)}if(S.chain>1){const q=document.createElement('span');q.className='q';q.textContent='×'+S.chain.toFixed(1);p.append(q)}c.className='show'};
// the best trick of the run is kept and played back from outside at the finish
const rec=[];let clip=null,clipT=0;
const shake={k:0,t:0,x:0,y:0,z:0,r:0};
function events(){const s=G.sim,a=audio;for(const e of s.ev){const k=e[0];if(k==='pop'){a?.hit('susp',.6+.6*e[1],1.1);if(e[2]){a?.hit('whoosh',.55,1.15);G.fk=(G.fk||0)+4}shake.k+=.15+(e[2]?.15:0)}
  else if(k==='pump'){a?.hit('susp',.35+.6*e[1],.9);a?.hit('whoosh',.2+.4*e[1],.8);G.fk=(G.fk||0)+3.5*e[1];shake.k+=.12*e[1];G.fx.burst(s.p.clone().add(new V(0,-.7,0)),s.v,.14*e[1])}
  else if(k==='takeoff'){a?.hit('whoosh',clamp((e[1]-.5)*.35,0,.6),.95);if(e[1]>1.2)G.fx.burst(s.p.clone().add(new V(0,-.7,0)),s.v,.12)}
  else if(k==='trick'){const[,ty,t]=e;if(ty==='start')a?.hit('whoosh',t.t==='spin'?.5:.28,t.t==='spin'?1.25:1.5);else if(ty==='rev')a?.hit('catch',.6,1);else if(ty==='ext')a?.hit('susp',.18,1.6)}
  else if(k==='land'){const l=e[1],h=l.vn/(G.L.hard||10)/(s.hx||1);if(l.T>.12||h>.2){a?.hit(h>.55?'landhard':'land',clamp(.3+h*1.7,.15,2),1.08-h*.15);if(h>.3)a?.hit('susp',h*1.1,.85);if(G.L.surf==='wet'&&h>.25)a?.hit('spray',h*.8,1);shake.k+=h*1.25;G.fx.burst(s.p.clone().add(new V(0,-.7,0)),s.v,clamp(h*1.1,.05,1.1))}
   if(l.S){if(l.S.pts>=s.run.bestTrick.p&&l.T>.8){clip={T:l.T,name:l.S.name};clipT=1}call(l.S);G.lastS=l.S;const m=G.track.marks[0].s;if(l.S.pts>2500||s.s>m-70)a?.hit('crowd',clamp(l.S.pts/9000,.12,.6)*(s.s>m-120||G.track.jumps[G.track.jumps.length-1].k-20<s.s?1:.45))}}
  else if(k==='man'){call(e[1]);G.lastS=e[1];a?.hit('land',.25,1.2)}
  else if(k==='near'){call(e[1]);G.lastS=e[1];a?.hit('whoosh',.55,1.35)}
  else if(k==='mup')a?.hit('susp',.3,1.25);
  else if(k==='crash'){a?.hit('crash',.9,1);a?.hit('landhard',.8,.9);shake.k+=1.6;G.fx.burst(s.p.clone().add(new V(0,-.6,0)),s.v,1.1);if(G.L.surf==='wet')G.fx.sparks(s.p,s.v,26);if(e[1]==='lava'){G.fx.sparks(s.p,s.v,80)}
   G.rag=new Crash(s,rig,(x,z)=>{const h=G.track.at(x,z,s.s);return h},e[1]);G.rag.lava=e[1]==='lava'?s.lava(s.p):null}
 }s.ev.length=0}
// ------------------------------------------------ camera
const cs={init:0,p:new V(),q:new Q(),tp:new V(),tl:new V(),yaw:0,ph:0};const qA=new Q(),qB=new Q(),vA=new V(),vB=new V();const XX=new V(1,0,0),YY=new V(0,1,0),ZZ=new V(0,0,1);
function camStep(dt,force){const s=G.sim,sp=s.v.length();if(!look.on){const k=Math.exp(-dt*7);look.x*=k;look.y*=k}
 // shake: rough ground, impacts, wind buffeting
 const g=s.mode==='ground'&&(s.cf>0||s.cr>0);const rum=g?clamp(sp/20,0,1)*(.30+.9*G.track.a(G.track.rough,s.s)+.9*(s.off||0))*(G.L.surf==='wet'?.45:1):0;const wind=clamp((sp-9)/22,0,1)*.24;shake.k*=Math.exp(-dt*6.5);shake.k=Math.min(shake.k,2);const a=rum*.55+wind*.5+shake.k;shake.t+=dt*(g?17:11);const T=shake.t;const n=(k,f=1)=>vnoise(T*f+k*17.3,k*5.1);shake.x=a*.012*n(1);shake.y=a*.017*n(2,1.2);shake.r=a*.016*n(3,.9);shake.p=a*.020*n(4,1.1);shake.yw=a*.012*n(5,.8);
 const asp=cam.aspect;G.fk=(G.fk||0)*Math.exp(-dt*3.2);let hf=(G.tp?106:136)+clamp((sp-9)/14,0,1)*(G.tp?5:4)+G.fk;if(asp<1.2)hf*=.82;cam.fov=2*Math.atan(Math.tan(hf*Math.PI/360)/asp)*180/Math.PI;cam.near=G.tp?.12:.045;
 if(G.rag&&!G.tp){const r=G.rag;const h=rig.headP,hq=rig.headQ.clone().multiply(qA.setFromAxisAngle(YY,Math.PI));{const hv=Math.atan2(-r.B.v.x,-r.B.v.z);if(cs.cr!==1)cs.chy=hv;hq.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.25,cs.chy,0,'YXZ')),.30+.35*clamp((r.t-.5)/1.2,0,1))}const k=force||cs.cr!==1?1:1-Math.exp(-dt*11);cs.cr=1;cs.q.slerp(hq,cs.init?k*.75:1);cs.p.lerp(h.clone().add(vA.set(0,.15,-.23).applyQuaternion(hq)),cs.init?.55:1);const gy=G.track.at(cs.p.x,cs.p.z,s.s)+.24;if(cs.p.y<gy)cs.p.y=gy;cam.position.copy(cs.p);cam.quaternion.copy(cs.q);cs.init=1;cs.dpq=null;return cam.updateMatrixWorld()}
 cs.cr=0;
 if(!G.tp){// helmet mounted
  qA.setFromAxisAngle(YY,rig.yaw||0);const bodyQ=s.q.clone().multiply(qA);const e=rig.eye.clone();const W=e.applyQuaternion(bodyQ).add(rig.root.position);
  // on the ground the head stays calmer than the bike
  let q=bodyQ;if(s.mode==='ground'){const k=1-Math.exp(-dt*(cs.gt=Math.min(30,(cs.gt||30)+dt*60)));cs.dpq=cs.dpq?cs.dpq.slerp(bodyQ,force?1:Math.min(1,k*.62)):bodyQ.clone();q=cs.dpq.clone()}else{cs.dpq=cs.dpq?cs.dpq.slerp(bodyQ,force?1:1-Math.exp(-dt*34)):bodyQ.clone();q=cs.dpq.clone()}
  const air=s.mode==='air';let lp=0,ly=0;if(air){const wf=s.wf/7,left=s.ttl;lp=wf<0?.30*-wf:-.16*wf;ly=-clamp(s.ws/7,-1,1)*.30;if(left<.7)lp*=.6}else{ly=-clamp(s.r*.30,-.28,.28)}
  cs.lp=lerp(cs.lp||0,lp,1-Math.exp(-dt*6));cs.ly=lerp(cs.ly||0,ly,1-Math.exp(-dt*5));const pit=rig.eyeP+cs.lp+shake.p+(s.mode==='ground'?clamp(-s.th,-.3,.5)*.18-(s.mn||0)*(s.mn>0?.72:.25):0);
  q.multiply(qA.setFromAxisAngle(YY,cs.ly+look.x+shake.yw));q.multiply(qA.setFromAxisAngle(XX,pit+look.y));q.multiply(qA.setFromAxisAngle(ZZ,shake.r+(s.mode==='ground'?s.lean*.45:0)));
  cam.quaternion.copy(q);const bob=clamp((s.cf+s.cr)/2-.08,0,.4);cs.bob=lerp(cs.bob||0,bob,1-Math.exp(-dt*30));cam.position.copy(W).add(vA.set(shake.x,shake.y,0).applyQuaternion(q));cs.init=1;const gy=G.track.at(cam.position.x,cam.position.z,s.s)+.16;if(cam.position.y<gy)cam.position.y=gy}
 else{const src=G.rag?G.rag.P.hip:s.p;const v=G.rag?G.rag.B.v:s.v;const hd=Math.atan2(v.x,-v.z);const want=v.length()>1.5?hd:cs.yaw;const dy=Math.atan2(Math.sin(want-cs.yaw),Math.cos(want-cs.yaw));cs.yaw+=(cs.init?dy*(1-Math.exp(-dt*(s.mode==='air'?1.4:4))):dy);const pt=clamp(v.y/Math.max(6,Math.hypot(v.x,v.z)),-.8,.7);cs.ph=cs.init?lerp(cs.ph,pt,1-Math.exp(-dt*2.2)):pt;const d=G.rag?4.6:3.7+clamp(sp/30,0,1)*1.0,h=1.25-cs.ph*1.5;const yw=cs.yaw+look.x;const T=vA.copy(src);T.y+=.42;if(!cs.init)cs.tl.copy(T);else{cs.tl.lerp(T,1-Math.exp(-dt*26));cs.tl.x=lerp(cs.tl.x,T.x,.6);cs.tl.z=lerp(cs.tl.z,T.z,.6)}
  const c=vB.set(cs.tl.x-Math.sin(yw)*d,cs.tl.y+Math.max(.35,h+look.y*2.4),cs.tl.z+Math.cos(yw)*d);let gy=-1e9;for(const f of[0,.35,.7]){const x=lerp(c.x,cs.tl.x,f),z=lerp(c.z,cs.tl.z,f);gy=Math.max(gy,G.track.at(x,z,s.s)+.55*(1-f))}if(c.y<gy)c.y=gy;cam.position.copy(c);cam.lookAt(cs.tl.x+Math.sin(yw)*1.4,cs.tl.y+.30,cs.tl.z-Math.cos(yw)*1.4);cam.rotateX(shake.p*.45);cam.rotateZ(shake.r*.5);cs.init=1}
 cam.updateMatrixWorld()}
// ------------------------------------------------ frame
const sunN=new THREE.Vector4(),sunC=new THREE.Color();
function render(dt){const w=G.world,L=G.L;cam.updateProjectionMatrix();cam.updateMatrixWorld();const p=post.project(w.sun.clone().multiplyScalar(900).add(cam.position),cam);let vis=0;if(p&&!L.night){vis=clamp(1.25-Math.max(Math.abs(p.x),Math.abs(p.y)),0,1);}sunN.set(p?p.x:0,p?p.y:0,0,vis*(L.flare??1));sunC.setRGB(...L.sunCol).multiplyScalar(L.sunI*.9);const sp=G.sim.v.length();const k=dt>0?clamp((1/60)/dt,.25,2):1;
 R.info.reset();post.render(w.scene,cam,{cut:G.cut,mb:(G.tp?.42:.50+clamp(sp/28,0,1)*.45)*(G.rag?.42:1)*k,mbh:0,ev:L.exposure*(1+.8*Math.max(0,(G.ex||0)-.72)/.28*(L.id==='caldera'?1:0)),drops:L.rain&&!G.tp?.85:0,flash:G.flash||0,sun:sunN,sunC,fade:clamp(G.fade||0,0,1),fish:1,bl:L.bloom??.16,wetk:L.wet?1:0,sat:L.sat??1.1,con:L.con??1.14});G.cut=0}
function logic(dt){const s=G.sim,keys={...K};G.clock+=dt;const m=G.track.marks[0].s;
 if(!G.fin&&s.s>m&&s.mode!=='crash'){G.fin=1;G.finT=0;audio?.hit('crowd',.8,1)}
 if(G.fin){G.finT+=dt;for(const k in keys)keys[k]=0;if(s.v.length()>.5&&s.s>m+12)keys.KeyS=1;if(G.finT>2.6&&!G.shown){G.shown=1;finish()}}
 if(G.rag){const r=G.rag;r.step(dt);for(const[v,p]of r.hits.splice(0)){if(v>1.6&&r.t-(r.lh||-1)>.09){r.lh=r.t;audio?.hit(v>4?'landhard':'land',clamp(v*.10,.05,.7),.9);G.fx.burst(p,r.B.v,clamp(v*.05,.05,.4))}}shake.k=Math.max(shake.k,.25*Math.exp(-r.t));if(r.lava){G.flash=Math.min(1.4,r.t*5);for(const k of r.K){const o=r.O[k];if(r.P[k].y<r.lava.y+.05){o.lerp(r.P[k],.25)}}}if(r.t>(r.lava?1.0:2.1)){G.fade=Math.min(1,(G.fade||0)+dt*7);if(G.fade>=1){G.flash=0;G.respawn()}}}
 else{G.flash=0;G.fade=Math.max(0,(G.fade||0)-dt*4);G.acc=(G.acc||0)+dt;let n=0;while(G.acc>=DT&&n<40&&s.mode!=='crash'){s.step(keys);G.acc-=DT;n++}if(s.ev.some(e=>e[0]==='out')){G.outT+=dt;if(G.outT>.9)G.respawn()}else if(s.mode==='ground')G.outT=0;if(s.mode==='air'&&s.airT>9)G.respawn();
  if(s.mode==='ground'&&!G.fin&&s.v.length()<.35&&!keys.KeyS&&Math.abs(s.d)>5){G.stT=(G.stT||0)+dt;if(G.stT>1.5){G.stT=0;G.respawn()}}else G.stT=0}
 rig.solve(s,s.tr,dt,{wob:s.mode==='ground'?shake.r*1.2:0});
 if(!G.rag)rig.apply(s,dt,{fp:!G.tp});events();if(G.rag){rig.rag(G.rag.P,G.rag.B,!G.tp)}
 if(!G.rag)G.fx.wheel(s,dt);if(G.L.rain)G.fx.rainStep(s,cam.position,dt,G.world);if(G.L.rain&&!G.rag){const n=G.fx.jets(dt,G.track,s.s);if(n>.93&&!G.jw){G.jw=1;audio?.hit('spray',.9,.8)}else if(n<.5)G.jw=0}if(G.L.id==='caldera'){const d=G.fx.bombs(s.p,dt,G.track,s.s);if(d){const k=clamp(1.15-d/110,0,1);audio?.hit('landhard',k*.9,.45);audio?.hit('crash',k*.35,.4);shake.k=Math.max(shake.k,k*.75)}}G.world.featStep(dt,s,G);if(s.mode==='crash'&&!G.rag){events();if(G.rag)rig.rag(G.rag.P,G.rag.B,!G.tp)}if(G.world.er)G.world.er.value=G.ex||0;G.ex=Math.max(0,(G.ex||0)-dt*.16);if(!G.rag)record(s,dt);G.fx.update(dt);
 camStep(dt);G.world.update(G.rag?G.rag.P.hip:s.p,cam.position,dt,s.s);audio?.frame(s,{wood:wood(s.s),roar:G.world.lv||0});if(G.scoreS!==s.run.score){G.scoreS=s.run.score;$('#score').textContent=s.run.score.toLocaleString('en-US')}}
function finish(){const r=G.sim.run,b=store.get(),id=G.L.id,old=b[id]||0,nb=r.score>old;if(nb){b[id]=r.score;store.set(b)}G.state='done';$('#hud').classList.remove('on');const ps=[nb&&old?`New best. Old best ${old.toLocaleString('en-US')}`:nb?'New best':`Best ${old.toLocaleString('en-US')}`];if(r.bestTrick.p)ps.push(`${r.bestTrick.name}  ${r.bestTrick.p.toLocaleString('en-US')}`);const bs=[['Ride again',()=>start(G.lvl)]];if(G.lvl<2)bs.push([LEVELS[G.lvl+1].name,()=>start(G.lvl+1)]);bs.push(['Levels',toMenu]);panel(r.score.toLocaleString('en-US'),ps,bs);if(clip?.f)G.rep={f:clip.f,i:0,t:0,w:.5,n:0}}
function record(s,dt){const a={};for(const k in s.tr.a){const q=s.tr.a[k];if(q.p||q.on)a[k]={p:q.p,on:q.on,ang:q.ang}}rec.push({dt,a,p:s.p.clone(),q:s.q.clone(),v:s.v.clone(),mo:s.mo.clone(),cf:s.cf,cr:s.cr,crouch:s.crouch,th:s.th,lean:s.lean,steer:s.steer,r:s.r,s:s.s,mode:s.mode,airT:s.airT,mn:s.mn,wf:s.wf,ws:s.ws,wheel:s.wheel,crank:s.crank});let T=0;if(rec.length>720)rec.shift();
 if(clipT>0){clipT-=dt;if(clipT<=0){let i=rec.length-1;const need=clip.T+1.9;while(i>0&&T<need)T+=rec[i--].dt;clip.f=rec.slice(i)}}}
const RS={tr:{a:{}},p:new V(),q:new Q(),v:new V(),mo:new V()},NO={p:0,on:0,ang:0},rc={a:0,p:new V()};
function replay(dt){const r=G.rep,F=r.f;if(r.w>0){r.w-=dt;G.fade=clamp(1-r.w/.35,0,1);if(r.w<=0){r.i=0;r.t=0;r.n++;G.cut=1;r.a0=r.n%3;G.rag=null;G.fx.P.length=0}else return logic(dt),render(dt)}
 G.fade=Math.max(0,(G.fade||0)-dt*2.5);const h=dt*(.5);r.t+=h;while(r.i<F.length-2&&r.t>F[r.i+1].dt){r.t-=F[r.i+1].dt;r.i++}const A=F[r.i],B=F[r.i+1],k=clamp(r.t/B.dt,0,1);
 for(const x of['cf','cr','crouch','th','lean','steer','r','s','airT','mn','wf','ws','wheel','crank'])RS[x]=lerp(A[x],B[x],k);RS.mode=A.mode;RS.p.lerpVectors(A.p,B.p,k);RS.q.slerpQuaternions(A.q,B.q,k);RS.v.copy(A.v);RS.mo.lerpVectors(A.mo,B.mo,k);for(const t of TRICKS){const x=A.a[t.id]||NO,y=B.a[t.id]||NO,o=RS.tr.a[t.id]=RS.tr.a[t.id]||{};o.p=lerp(x.p,y.p,k);o.on=x.on;o.ang=y.ang<x.ang?y.ang:lerp(x.ang,y.ang,k)}
 rig.solve(RS,RS.tr,h,{});rig.apply(RS,h,{fp:0});G.fx.update(h);
 const u=r.i/F.length,hd=Math.atan2(RS.v.x,-RS.v.z);if(r.i<2&&r.t<.02)rc.h=hd;const yw=(rc.h??hd)+[2.2-2.1*u,-2.3+1.7*u,.35+1.3*u][r.a0||0],D=[4.6,5.4,4.2][r.a0||0],q=RS.p;const x=q.x-Math.sin(yw)*D,z=q.z+Math.cos(yw)*D;let y=q.y+[.5,-.7,1.5][r.a0||0];for(let i=1;i<=6;i++){const u=i/6,g=G.track.at(q.x+(x-q.x)*u,q.z+(z-q.z)*u,RS.s)+.25+.35*u;y=Math.max(y,q.y+(g-q.y)/u*(u>.3?1:0)-(u>.3?0:99))}if(r.i<2&&r.t<.02)rc.y=y-q.y;rc.y=(rc.y??0)+(y-q.y-(rc.y??0))*Math.min(1,dt*6);y=Math.max(q.y+rc.y,G.track.at(x,z,RS.s)+.4);cam.position.set(x,y,z);cam.fov=2*Math.atan(Math.tan(82*Math.PI/360)/cam.aspect)*57.29578;cam.near=.12;cam.lookAt(q.x,q.y+.25,q.z);const rt=cam.aspect>1.2?.16:0;cam.rotateY(rt);cam.updateMatrixWorld();
 G.world.update(RS.p,cam.position,h,RS.s);const tp=G.tp;G.tp=true;render(dt);G.tp=tp;if(r.i>=F.length-3)r.w=.35}G.replay=replay
let last=performance.now(),ft=16,cnt=0,lastQ=0;
function loop(now){requestAnimationFrame(loop);const d=(now-last)/1000;last=now;if(TEST&&!G.live)return;if(G.state!=='ride'&&G.state!=='done')return;if(!G.world)return;const dt=clamp(d,.001,.05);
 // dynamic resolution keeps the frame time under a refresh
 ft=lerp(ft,d*1000,.05);cnt++;if(false){if(ft>19.5&&qual>.55){qual=Math.max(.55,qual-.08);lastQ=now;post.scale=qual;post.size(G.W,G.H)}else if(ft<17.2&&qual<1&&now-lastQ>7000&&!G.qmax){qual=Math.min(1,qual+.05);lastQ=now;post.scale=qual;post.size(G.W,G.H);G.qmax=(G.qup=(G.qup||0)+1)>6}}
 G.ft=ft;if(G.state==='done'&&G.rep)return replay(dt);G.tsT=Math.max(0,(G.tsT||0)-dt);const sl=G.state==='ride'&&!G.rag?1-.55*sstep(0,.35,G.tsT)*sstep(1.5,1.3,G.tsT):1;logic(dt*sl);render(dt)}
requestAnimationFrame(loop);
G.adv=(T,fps=60,draw=true)=>{const n=Math.max(1,Math.round(T*fps));for(let i=0;i<n;i++){logic(1/fps);if(draw&&i>=n-2)render(1/fps)}};G.render=render;G.size=size;G.setQ=q=>{qual=q;size()};G.rigR=rig;G.toMenu=toMenu;G.shake=shake;G.look=look;G.cs=cs;
if(TEST)document.body.classList.add('test');G.ready=1;
