import{Vector3 as V3,Quaternion as Q4}from'three';
import{PH,pedalAcc,clamp,lerp,sstep}from'./track.js';import{TrickState,score}from'./tricks.js';
export const WB=1.27,HC=.74,DT=1/240;const X=new V3(1,0,0),Y=new V3(0,1,0),Z=new V3(0,0,1),UP=new V3(0,1,0);
const a1=new V3(),a2=new V3(),a3=new V3(),a4=new V3(),q1=new Q4(),q2=new Q4(),q3=new Q4();
export const FW=(q,o)=>o.set(0,0,-1).applyQuaternion(q);
const q9=new V3();
const STK=['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE'];
export class Sim{
 constructor(track,L,ob){this.t=track;this.L=L;this.ob=ob||[];this.p=new V3();this.v=new V3();this.q=new Q4();this.n=new V3(0,1,0);this.tr=new TrickState();this.ev=[];this.mo=new V3();this.mn=0;this.ms=0;this.run={score:0,stale:{},chain:0,tricks:0,crashes:0,bestTrick:{p:0,name:''},maxAir:0,big:0};this.spawn(4,L.v0||3)}
 spawn(s,v){const t=this.t,o=t.pos(s,0);this.s=s;this.psi=o.h;const y=t.height(s,0,o.x,o.z),y2=t.height(s+.6,0,o.x,o.z),y0=t.height(Math.max(0,s-.6),0,o.x,o.z);this.th=Math.atan2(y2-y0,1.2);this.p.set(o.x,y+HC*Math.cos(this.th)-.05,o.z);
  this.v.set(Math.sin(o.h)*Math.cos(this.th),Math.sin(this.th),-Math.cos(o.h)*Math.cos(this.th)).multiplyScalar(v);this.wth=0;this.r=0;this.lean=0;this.mode='ground';this.mn=this.ms=0;this.mo.set(0,0,0);this.cf=this.cr=.05;this.pre=0;this.crouch=0;this.steer=0;this.airT=0;this.nair=0;this.ttl=9;this.skid=0;this.fakie=0;this.revert=0;this.tr.reset();this.flip=this.spin=this.tilt=0;this.wf=this.ws=0;this.imp=0;this.crank=0;this.wheel=0;this.off=0;this.popT=9;this.flow=0;this.pumpT=0;this.lt=9;this.brk=0;this.ped=0;this.mode='ground';this.updQ();this.land=null;this.dead=0;this.bon=0;this.bst=0;this.rumble=0;this.N=PH.g;this.slip=0;this.tlift=0}
 updQ(){this.q.setFromAxisAngle(Y,-this.psi);q1.setFromAxisAngle(X,this.th);q2.setFromAxisAngle(Z,-this.lean);this.q.multiply(q1).multiply(q2)}
 hgt(x,z,det=0){const h=this.t.at(x,z,this.s,det);return h}
 step(raw){const h=DT;if(this.mode==='crash')return;
  // a key carried across a takeoff or landing keeps quiet until it is pressed again
  const kt=this.kt||(this.kt={}),lk=this.lk||(this.lk={}),md=this.mode;if(md!==this.pmd){if(md==='air'){for(const k of STK)lk[k]=kt[k]>.32?1:0;this.mini=this.T0<.85}else if(this.pmd==='air')for(const k of STK)lk[k]=raw[k]&&k!=='KeyW'?(k==='KeyA'||k==='KeyD'?.4:9):0;this.pmd=md}
  let keys=raw;if(md==='air'&&this.mini)keys={};else if(STK.some(k=>lk[k])){keys={...raw};for(const k of STK)if(lk[k]){if(!raw[k])lk[k]=0;else{keys[k]=0;if(md==='ground'){lk[k]-=h;if(lk[k]<0)lk[k]=0}}}}
  for(const k of STK)kt[k]=raw[k]?(kt[k]||0)+h:0;
  const st=(keys.KeyD?1:0)-(keys.KeyA?1:0);this.steer+=clamp(st-this.steer,-h*(st?8.5:10),h*(st?8.5:10));
  this.clk=(this.clk||0)+h;if(keys.Space){this.pre=Math.min(1,this.pre+h/.38);this.hold=(this.hold||0)+h}
  const rel=!keys.Space&&this.wasSp;this.wasSp=!!keys.Space;this.popT+=h;
  if(rel){this.popq=this.pre;this.popT=0;this.pre=0;this.hold=0}
  this.crouch+=((keys.Space?1:0)-this.crouch)*Math.min(1,h*(keys.Space?9:16));
  if(this.mode==='ground'){this.ground(h,keys,rel);this.manual(h,keys)}else{this.air(h,keys,rel);this.mo.multiplyScalar(Math.exp(-h*7))}
  this.wheel+=this.v.length()*h/.378;}
 // manuals: an upside-down pendulum balanced by tapping the key. mn = nose angle, + is front wheel up
 manual(h,keys){const up=keys.KeyQ?1:keys.KeyE?-1:0;let a=this.mn;
  if(!this.ms){if(up&&this.mode==='ground'&&this.cf>0&&this.cr>0&&this.v.length()>5){this.ms=up;this.mt=0;this.mw=0;this.ev.push(['mup'])}else{if(a){this.mn=a*Math.exp(-h*9);if(Math.abs(this.mn)<.004)this.mn=0;this.mq()}return}}
  const g=this.ms,b=g>0?.56:.44,on=up===g;let x=a*g;const J=this.nextJump(),near=J&&J.lip-this.s<9&&J.lip>this.s;
  let ac=5.5*(x-b)+(on&&!near?4.2+9*Math.max(0,1-x/b):-4.2);if(keys.KeyS&&g>0)ac-=9;this.mw+=(ac-this.mw*3.2)*h;x+=this.mw*h;if(x>b*.55)this.mt+=h;
  if(x>b+.52){this.mn=x*g;this.mq();this.ms=0;return this.doCrash('loop')}
  if(x<=0||this.mode!=='ground'){x=Math.max(0,x);const D=this.mt;this.ms=0;if(D>.7){const r=this.run,cm=1+Math.min(10,r.chain)*.1,P=Math.round((130*D+70*D*D)*(g<0?1.35:1)*cm/10)*10;r.score+=P;r.chain++;this.ev.push(['man',{name:g>0?'Manual':'Nose Manual',pts:P,qual:'clean',chain:cm,T:D}])}}
  this.mn=x*g;this.mq()}
 mq(){const a=this.mn;if(!a){this.mo.set(0,0,0);return}const L=WB/2*Math.sign(a);const r0=q9.set(0,-HC,L).applyQuaternion(this.q);const ox=r0.x,oy=r0.y,oz=r0.z;q2.setFromAxisAngle(X,a);this.q.multiply(q2);r0.set(0,-HC,L).applyQuaternion(this.q);this.mo.set(ox-r0.x,oy-r0.y,oz-r0.z)}
 ground(h,keys,rel){const p=this.p,v=this.v,t=this.t;this.s=t.locate(p.x,p.z,this.s);this.d=t.ld;
  const sp=Math.sin(this.psi),cp=Math.cos(this.psi),ct=Math.cos(this.th),sn=Math.sin(this.th),L=WB/2;
  // f forward, u up (pitch plane)
  const fx=sp*ct,fy=sn,fz=-cp*ct,ux=-sp*sn,uy=ct,uz=cp*sn;
  let Nsum=0,tq=0,cf=0,cr=0,nx=0,ny=0,nz=0;const w=this.wth;
  for(let i=0;i<2;i++){const e=i?-1:1,wx=p.x+fx*L*e-ux*HC,wy=p.y+fy*L*e-uy*HC,wz=p.z+fz*L*e-uz*HC;
   const hc=this.hgt(wx,wz,1),ha=this.hgt(wx+sp*.16,wz-cp*.16,1),hb=this.hgt(wx-sp*.16,wz+cp*.16,1),hl=this.hgt(wx+cp*.35,wz+sp*.35),hr=this.hgt(wx-cp*.35,wz-sp*.35);
   let gy=Math.max(hc,(ha+hb)/2-.01),df=clamp((ha-hb)/.32,-1.2,1.2),dl=clamp((hl-hr)/.7,-1.2,1.2);
   let mx=-df*sp-dl*cp,my=1,mz=df*cp-dl*sp;const il=1/Math.hypot(mx,my,mz);mx*=il;my*=il;mz*=il;
   let c=(gy-wy)*my;if(c>.9)c=.9;const vwx=v.x+ux*L*e*w,vwy=v.y+uy*L*e*w,vwz=v.z+uz*L*e*w,rate=-(vwx*mx+vwy*my+vwz*mz);
   if(c>0){let N=84*c+330*c*c+(c>.4?2500*(c-.4):0);if(rate>0)N+=Math.min(rate*9,PH.g*2.6+c*30);else{const lim=PH.g*.62;if(N>lim)N=lim+(N-lim)*(1-clamp(-rate/1.1,0,1)*.93)}if(N<.01)N=.01;Nsum+=N;tq+=N*(my*ct+(mx*ux+mz*uz))*L*e/.30;nx+=mx*N;ny+=my*N;nz+=mz*N;if(i)cr=c;else cf=c}
   else{const q=.02;nx+=mx*q;ny+=my*q;nz+=mz*q}
   if(!i){this.gf=-c}else this.gr=-c}
  const il=1/Math.hypot(nx,ny,nz);nx*=il;ny*=il;nz*=il;this.n.set(nx,ny,nz);this.cf=cf;this.cr=cr;this.N+=(Nsum-this.N)*Math.min(1,h*40);
  // contact accelerations
  v.x+=nx*Nsum*h;v.y+=(ny*Nsum-PH.g)*h;v.z+=nz*Nsum*h;
  const contact=Nsum>.3;const both=cf>0&&cr>0;
  this.wth+=tq*h;this.wth*=Math.exp(-h*(both?7:(cr>0||cf>0)?9:2.5));
  if(!both&&cr>0&&this.gf>0)this.wth*=Math.exp(-h*6);// rider keeps the nose up as the front leaves the lip
  this.th+=this.wth*h;
  // rolling frame on the surface
  let ddot=sp*nx-cp*nz,tx=sp-nx*ddot,ty=-ny*ddot,tz=-cp-nz*ddot;const tl=1/Math.hypot(tx,ty,tz);tx*=tl;ty*=tl;tz*=tl;
  const rx=ty*nz-tz*ny,ry=tz*nx-tx*nz,rz=tx*ny-ty*nx;let vf=v.x*tx+v.y*ty+v.z*tz,vl=v.x*rx+v.y*ry+v.z*rz;const sgn=1;
  const vv=Math.max(1,Math.abs(vf));
  const offT=clamp((Math.abs(this.d)-t.a(t.w,this.s)-1.2)/2,0,1);this.off=offT;
  if(contact){const gn=Math.min(Nsum,PH.g*3.2);let mu=this.L.mu*(1-.25*offT);
   let af=0;const br=keys.KeyS?1:0;this.brk+=(br-this.brk)*Math.min(1,h*12);const pedalling=keys.KeyW&&!this.ms&&!br&&!keys.Space;this.ped+=((pedalling&&vv<PH.vp?1:0)-this.ped)*Math.min(1,h*7);
   if(pedalling)af+=pedalAcc(vf);af-=PH.crr*PH.g*(1+offT*5)*Math.sign(vf)*Math.min(1,Math.abs(vf))+PH.kd*vf*Math.abs(vf)*(1+offT*1.2);
   // trail flow: small pull toward the speed the line was built for
   const J=this.nextJump();if(!br){const e=t.vn[Math.min(t.n-1,Math.round(this.s*10))]-vf,near=J&&J.lip-this.s<34&&J.lip>this.s;if(near){if(Math.abs(e)<vf*.4)af+=clamp(e*1.2,-4.5,1.8)}else if(e<-.5&&!(this.pumpT>0))af+=clamp((e+.5)*.55,-3.2,0)}
   const braking=br*mu*gn*.72;if(br)af-=Math.min(braking,Math.abs(vf)/h*.5)*Math.sign(vf);
   const latMax=mu*gn*1.3*(br&&Math.abs(this.steer)>.3?.52:1);let al=clamp(-vl*26,-latMax,latMax);this.slip+=(((Math.abs(vl)>.35?Math.abs(vl):0)+(br&&vv>3?1.2:0))-this.slip)*Math.min(1,h*12);
   v.x+=(tx*af+rx*al)*h;v.y+=(ty*af+ry*al)*h;v.z+=(tz*af+rz*al)*h;
   // steering
   const kap=t.a(t.k,this.s),bk=Math.abs(t.a(t.bank,this.s))>.05;const lim=Math.min(2.4,(mu*PH.g*1.22+(bk?4:0))/vv*(br?1.6:1));
   let des=this.steer*lim;const he=Math.atan2(Math.sin(t.a(t.h,this.s)-this.psi),Math.cos(t.a(t.h,this.s)-this.psi));const free=1-Math.min(1,Math.abs(this.steer)*1.0);
   const as=this.L.assist??.86;des+=kap*vf*as*(Math.sign(kap)===Math.sign(this.steer)?free*.5+.5:1)+free*clamp(he*1.7-clamp(this.d,-4,4)*.075,-.6,.6)*(offT<.5?1:.25)*(this.auto??1);
   this.r+=(des-this.r)*Math.min(1,h*(vv>8?10:12));
  }else{this.r*=Math.exp(-h*1.5);this.slip*=Math.exp(-h*10);this.ped*=Math.exp(-h*10)}
  this.psi+=this.r*h;const spd=Math.hypot(v.x,v.z);
  const tlean=contact?Math.atan2(spd*this.r,PH.g)*.92+this.steer*.05:this.lean*.98;this.wl=(this.wl||0)+((tlean-this.lean)*70-(this.wl||0)*13)*h;this.lean+=this.wl*h;this.lean=clamp(this.lean,-1,1);
  // pop
  this.flow=(this.flow||0)*Math.exp(-h*.16);
  // pump: load the bike down the back of a roller or through a dip, let it go and it surges forward
  let pumped=0;if(rel&&contact&&this.popq>.15){const J=this.nextJump(3),dl=J?(J.lip-this.s)/Math.max(3,vf):9;if(dl>.5||dl<-.1){const y=q=>t.a(t.y,clamp(this.s+q,0,t.len-1)),cv=(y(2.2)+y(-2.2)-2*y(0))/4.84,dn=Math.sin(-this.th)-(t.a(t.y,Math.max(0,this.s-12))-t.a(t.y,Math.min(t.len-1,this.s+12)))/24;const q=clamp(Math.max(cv*14,dn*4.5,this.lt<.5?.8:0),0,1);if(q>.22){pumped=1;const g=q*(.45+.55*this.popq)*(vv>PH.vp+9?.5:1);v.x+=tx*1.9*g;v.y+=ty*1.9*g;v.z+=tz*1.9*g;this.flow=Math.min(1,this.flow+.34*g);this.pumpT=1.4;this.popI=0;this.ev.push(['pump',g])}}}this.pumpT=(this.pumpT||0)-h;this.lt=(this.lt||0)+h;
  if(rel&&!pumped&&(contact||this.gr<.12)){const J=this.nextJump(3),dl=J?(J.lip-this.s)/Math.max(3,vf):9;let k=this.popq*(dl<.26&&dl>-.1?1:dl<.5?.72:.62);const pw=2.0*k;this.popI=pw;v.x+=nx*pw*.55;v.y+=ny*pw*.55+pw*.45;v.z+=nz*pw*.55;this.popGood=dl<.26&&dl>-.1&&this.popq>.6;this.ev.push(['pop',k,this.popGood])}
  p.x+=v.x*h;p.y+=v.y*h;p.z+=v.z*h;this.crank+=this.ped*h*Math.min(10,2.5+vf*.55);
  this.updQ();
  if(!contact){this.nair+=h;if(this.nair>.035){const gap=Math.min(this.gf,this.gr);if(gap>.05){const T=this.predict();if(T>.36)this.takeoff(T,keys)}}}else this.nair=0;
  if(contact)this.collide();
  if(Math.abs(this.d)>(this.L.outD||15)&&contact)this.ev.push(['out']);
  if(this.lava(p))this.doCrash('lava')}
 lava(p){for(const r of this.t.rivers)if(this.s>r.s0-3&&this.s<r.s1+3&&p.y-HC*.6<r.y)return r;return null}
 nextJump(back=0){const s=this.s;for(const j of this.t.jumps)if(j.lip>s-back)return j;return null}
 predict(){let x=this.p.x,y=this.p.y,z=this.p.z,vx=this.v.x,vy=this.v.y,vz=this.v.z,s=this.s,T=0;const h=.03;for(;T<7;T+=h){const q=Math.hypot(vx,vy,vz)*PH.kair;vx-=vx*q*h;vz-=vz*q*h;vy-=(PH.g+vy*q)*h;x+=vx*h;y+=vy*h;z+=vz*h;const g=this.t.at(x,z,s);s=this.t.ls;if(y-HC*.92<g&&T>.06)break}this.t.ls=this.s;this.ls=s;return T}
 takeoff(T,keys){this.mode='air';this.bon=0;this.bst=0;this.hx=1;this.airT=0;this.ttl=T;this.T0=T;this.flip=this.spin=this.tilt=0;this.off0=0;this.base=this.th+(this.mn||0);this.mn=0;this.psi0=this.psi;this.lean0=this.lean;this.tr.begin();
  // straighten towards the line a little
  const J=this.nextJump(6);this.J=J&&Math.abs(J.lip-this.s)<8?J:null;const a=this.t.a(this.t.h,this.s),hv=Math.atan2(this.v.x,-this.v.z);let e=Math.atan2(Math.sin(a-hv),Math.cos(a-hv));if(this.J&&!this.J.f.hip)e-=clamp(this.d*.025,-.09,.09);e*=.62;const c=Math.cos(e),s=Math.sin(e),vx=this.v.x,vz=this.v.z;this.v.x=vx*c-vz*s;this.v.z=vx*s+vz*c;
  if(this.J&&Math.abs(this.J.lip-this.s)<3.5){const sp=this.v.length(),want=sp*Math.sin(this.J.th/57.3)+.35+(this.popT<.4?(this.popI||0):0);if(this.v.y<want)this.v.y=lerp(this.v.y,want,.92);T=this.predict();this.ttl=this.T0=T}
  this.vhead=Math.atan2(this.v.x,-this.v.z);const pre=this.popT<.3?1:.35;const kq=k=>keys[k]&&(this.kt[k]||0)<=.32&&T>.85?1:0,f=kq('KeyW')-kq('KeyS'),sp=kq('KeyD')-kq('KeyA');this.wf=f*2.2*pre;this.ws=sp*2.2*pre;this.p0y=this.p.y;this.ev.push(['takeoff',T]);this.maxTilt=0;this.nose=this.wth*.35;
  // a full pop off the edge turns into height, more so when you pumped your way in
  if(this.J&&this.popT<.4&&this.popGood&&T>.95&&Math.abs(this.J.lip-this.s)<3.5){this.boost(1.5+1.3*this.flow);this.flow*=.4}}
 // an updraft: more height and hang time, same landing spot
 boost(dv){const v=this.v,o=v.clone();this.predict();const s1=this.ls;let k=1;v.y+=dv;for(let i=0;i<5;i++){v.x=o.x*k;v.z=o.z*k;this.predict();k*=clamp((s1+1.5-this.s)/Math.max(4,this.ls-this.s),.6,1.15)}k=clamp(k,.5,1);const T=this.predict();v.copy(o);this.bst=.32;this.hx+=dv*.13;this.bv=dv/.32;this.bk=Math.log(k)/.32;this.ttl=T;this.T0=Math.max(this.T0,this.airT+T)}
 air(h,keys,rel){const p=this.p,v=this.v,t=this.t;this.airT+=h;if(this.bst>0){this.bst-=h;v.y+=this.bv*h;const e=Math.exp(this.bk*h);v.x*=e;v.z*=e}
  if(rel&&this.airT<.14){v.y+=1.25*this.popq;this.ev.push(['pop',.5])}
  const q=v.length()*PH.kair;v.x-=v.x*q*h;v.z-=v.z*q*h;v.y-=(PH.g+v.y*q)*h;p.x+=v.x*h;p.y+=v.y*h;p.z+=v.z*h;this.s=t.locate(p.x,p.z,this.s);this.d=t.ld;
  {const a=t.a(t.h,this.s),rx=Math.cos(a),rz=Math.sin(a),vd=v.x*rx+v.z*rz,w=clamp(clamp(-this.d*.55,-2,2)-vd,-1,1)*2.2*h;v.x+=rx*w;v.z+=rz*w;this.vhead=Math.atan2(v.x,-v.z)}
  if((this.tk=(this.tk||0)+1)%12===0&&!(this.bst>0))this.ttl=this.predict();else this.ttl-=h;
  const f=(keys.KeyW?1:0)-(keys.KeyS?1:0),sp=(keys.KeyD?1:0)-(keys.KeyA?1:0),tl=(keys.KeyE?1:0)-(keys.KeyQ?1:0);
  const MF=6.9,MS=6.9;const go=(w,i,M,ac)=>{if(i){const k=Math.sign(w)===i?1:1.9;return clamp(w+i*ac*k*h,-M,M)}return w*Math.exp(-h*7.5)};
  this.wf=go(this.wf,f,MF,17);this.ws=go(this.ws,sp,MS,17);this.flip+=this.wf*h;this.spin+=this.ws*h;
  const idle=!f&&!sp;const T2=6.28318;const nf=Math.round(this.flip/T2)*T2,ns=Math.round(this.spin/3.14159)*3.14159;
  // tilt only matters while rotating; it swings the axis and fades back when idle
  if(tl)this.tilt=clamp(this.tilt+tl*h*2.6,-.85,.85);else if(idle)this.tilt*=Math.exp(-h*1.6);if(Math.abs(this.flip-nf)>1||Math.abs(this.spin-ns)>1)this.maxTilt=Math.max(this.maxTilt,Math.abs(this.tilt));
  // the rider brings it round when it is already close
  if(idle){const ef=this.flip-nf,es=this.spin-ns;const k=(this.ttl<.55?1.5:.7);if(Math.abs(ef)<.62)this.flip-=clamp(ef,-k*h,k*h);if(Math.abs(es)<.62)this.spin-=clamp(es,-k*h,k*h)}
  const lt=Math.atan(-(this.J?this.J.land:this.L.grade)),va=Math.atan2(v.y,Math.hypot(v.x,v.z));const goal=lerp(clamp(va,-.75,.9),lt,this.ttl<.6?.6:.2);this.base+=(goal-this.base)*h*(this.ttl<.5?3.2:1.15)+this.nose*h;this.nose*=Math.exp(-h*3);
  this.lean0*=Math.exp(-h*2.2);
  const hd=this.psi0;const da=Math.atan2(Math.sin(this.vhead-hd),Math.cos(this.vhead-hd));this.psi0+=da*Math.min(1,h*2);
  // orientation: heading * tilt * spin * flip * tilt^-1 * base pitch
  this.q.setFromAxisAngle(Y,-this.psi0);q1.setFromAxisAngle(Z,-this.tilt);this.q.multiply(q1);q2.setFromAxisAngle(Y,-this.spin);this.q.multiply(q2);q2.setFromAxisAngle(X,-this.flip);this.q.multiply(q2);q1.invert();const live=clamp(Math.max(Math.abs(this.flip-nf),Math.abs(this.spin-Math.round(this.spin/T2)*T2))*1.2,0,1);this.q.multiply(q1);
  // idle tilt becomes a stylish lean
  q3.setFromAxisAngle(Z,-(this.tilt*(1-live)*.75+this.lean0));this.q.multiply(q3);q2.setFromAxisAngle(X,this.base);this.q.multiply(q2);
  for(const e of this.tr.step(h,keys,true,this.ttl))this.ev.push(['trick',...e]);
  // contact
  const F=FW(this.q,a1),U=a2.set(0,1,0).applyQuaternion(this.q);let hit=0;
  for(const e of[1,-1]){const x=p.x+F.x*WB/2*e-U.x*HC,y=p.y+F.y*WB/2*e-U.y*HC,z=p.z+F.z*WB/2*e-U.z*HC;const g=this.hgt(x,z);if(g>y)hit=1}
  {const x=p.x+U.x*.95,y=p.y+U.y*.95,z=p.z+U.z*.95;if(this.hgt(x,z)>y-.12)hit=2}
  this.cf=this.cr=0;this.gf=this.gr=1;
  if(hit&&this.airT<.08)hit=0;
  if(hit)this.touch(F,U);else if(this.lava(p))this.doCrash('lava');else if(this.airT>.1)this.collide()}
 touch(F,U){const p=this.p,v=this.v,e=.3;const g=this.hgt(p.x,p.z);const vh=Math.hypot(v.x,v.z)||1,dx=v.x/vh,dz=v.z/vh;const ha=this.hgt(p.x+dx*.6,p.z+dz*.6),hb=this.hgt(p.x-dx*.6,p.z-dz*.6),hl=this.hgt(p.x-dz*e,p.z+dx*e),hr=this.hgt(p.x+dz*e,p.z-dx*e);
  const n=a3.set(0,1,0);const df=(ha-hb)/1.2,dl=clamp((hl-hr)/(2*e),-.6,.6);n.set(-df*dx+dl*dz,1,-df*dz-dl*dx).normalize();if(df>1.1)return this.doCrash('case');
  const vn=-(v.x*n.x+v.y*n.y+v.z*n.z),R=a4.crossVectors(F,U);const pe=Math.asin(clamp(F.dot(n),-1,1)),re=Math.asin(clamp(R.dot(n),-1,1));
  let ye=Math.atan2(F.x*dz*-1+F.z*dx,F.x*dx+F.z*dz);let fk=Math.abs(ye)>Math.PI/2;if(fk)ye-=Math.sign(ye)*Math.PI;const inv=U.dot(n)<.3;const[op,ot]=this.tr.open();const D=57.3;
  const E={pitch:Math.abs(pe)*D/(pe>0?52:44),roll:Math.abs(re)*D/42,yaw:Math.abs(ye)*D/46,trick:op/.62,hard:vn/(this.L.hard||10.2)/(this.hx||1)};if(inv)E.pitch=3;
  const m=Math.max(E.pitch,E.roll,E.yaw,E.trick);const why=Object.entries(E).sort((a,b)=>b[1]-a[1])[0][0];this.E=E;
  if(m>1||E.hard>1){return this.doCrash(why)}
  const done=this.tr.done();const qual=m<.3&&E.hard<.72?'perfect':m<.64&&E.hard<.9?'clean':'sketchy';const T=this.airT;
  this.run.maxAir=Math.max(this.run.maxAir,T);const S=score({flip:this.flip,spin:this.spin,tilt:this.maxTilt,T,done,qual,fakie:fk,bon:this.bon},this.run);this.bon=0;this.bst=0;
  this.mode='ground';this.lt=0;this.nair=0;this.psi=Math.atan2(F.x,-F.z);if(fk){this.psi+=Math.PI;this.revert=1}this.th=Math.asin(clamp(fk?-F.y:F.y,-1,1));this.lean=clamp(Math.asin(clamp(-R.y,-1,1))*(fk?-1:1)*.7,-.8,.8);this.wl=0;this.wth=0;this.r=0;this.tr.reset();this.imp=vn;
  const pen=qual==='sketchy'?.82:qual==='perfect'?1.02:1;v.multiplyScalar(pen);// keep the bike from being buried on contact
  const w=this.hgt(p.x,p.z);if(p.y<w+HC*.8)p.y=w+HC*.8;this.updQ();this.land={qual,vn,T,E,S,fk};this.ev.push(['land',this.land]);this.flip=this.spin=this.tilt=0}
 collide(){const p=this.p,s0=this.cs0??this.s;this.cs0=this.s;for(const o of this.ob){if(Math.abs(o.s-this.s)>4)continue;const dx=p.x-o.x,dz=p.z-o.z;if(!o.brush&&s0<o.s&&this.s>=o.s&&this.s-s0<1&&this.clk>(this.cct||0)&&p.y-HC-.05<o.y+o.h){const g=Math.sqrt(dx*dx+dz*dz)-o.r-.28,V=this.v.length();if(g>=0&&g<.5&&V>9){this.cct=this.clk+1.5;const r=this.run,cm=1+Math.min(10,r.chain)*.1,P=Math.round((90+260*(1-g/.5)*V/20)*cm/10)*10;r.score+=P;this.ev.push(['near',{name:'Close Call',pts:P,qual:'clean',chain:cm}])}}if(dx*dx+dz*dz<(o.r+.28)**2&&p.y-HC-.05<o.y+o.h){if(o.brush){this.v.multiplyScalar(.985);this.ev.push(['brush']);continue}return this.doCrash('hit')}}}
 doCrash(why){if(this.mode==='crash')return;this.why=why;this.wasAir=this.mode==='air';this.mode='crash';this.run.crashes++;this.run.chain=0;this.ev.push(['crash',why])}
 respawnPoint(){// far enough back to reach design speed
  let j=null;for(const k of this.t.jumps)if(k.e>this.s-6){j=k;break}if(!j||this.s<j.s0-60)return{s:Math.max(4,this.s-12),v:7};const s=Math.max(4,j.s0-30);return{s,v:this.t.vn[Math.round(s*10)]*.96}}
}
