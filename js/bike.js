import*as THREE from'three';import{glb}from'./assets.js';import{prep}from'./gfx.js';import{HC,WB}from'./physics.js';import{TRICKS}from'./tricks.js';import{clamp,lerp,sstep}from'./track.js';
const V=THREE.Vector3,Q=THREE.Quaternion,M4=THREE.Matrix4;const X=new V(1,0,0),Y=new V(0,1,0),Z=new V(0,0,1);
const v=(x,y,z)=>new V(x,y,z);const PIV=v(0,1.057,-.311),AX=v(0,1,.4).normalize();// steering axis
const BB=v(0,.353,.171);const E2=x=>x*x*(3-2*x);
// orthonormal frame quaternion: +Y along dir, +Z toward pole
const fr=(dir,pole,o)=>{const y=dir.clone().normalize(),z=pole.clone().addScaledVector(y,-pole.dot(y));if(z.lengthSq()<1e-8)z.set(0,0,1).addScaledVector(y,-y.z);z.normalize();const x=new V().crossVectors(y,z);return(o||new Q()).setFromRotationMatrix(new M4().makeBasis(x,y,z))};
// 2-bone solve: returns elbow position
export const ik=(a,b,l1,l2,pole)=>{const d=b.clone().sub(a),D=d.length(),k=D>(l1+l2)*.999?D/((l1+l2)*.999):1;l1*=k;l2*=k;const n=d.multiplyScalar(1/Math.max(D,1e-4)),c=clamp((l1*l1+D*D-l2*l2)/(2*l1*Math.max(D,.02)),-1,1);const p=pole.clone().addScaledVector(n,-pole.dot(n)).normalize();return a.clone().addScaledVector(n,l1*c).addScaledVector(p,l1*Math.sqrt(1-c*c))};
const NC={value:0},nearCut=s=>{s.uniforms.uNC=NC;s.fragmentShader=s.fragmentShader.replace('#include <clipping_planes_pars_fragment>','#include <clipping_planes_pars_fragment>\nuniform float uNC;').replace('#include <clipping_planes_fragment>','if(dot(vViewPosition,vViewPosition)<uNC*uNC)discard;')};
export class BikeRig{
 async load(wet){const[b,r,g,o]=await Promise.all(['bike','rider','glove','open'].map(glb));
  this.root=new THREE.Group();this.body=new THREE.Group();this.root.add(this.body);// root = rider frame (bike origin at rest)
  const fix=(o,mask,rider)=>o.traverse(m=>{if(!m.isMesh)return;m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;if(m.material.__p)return;const mt=m.material;mt.side=THREE.FrontSide;if(mt.name==='gloss'){mt.roughness=Math.max(.25,mt.roughness*.8)}if(rider){mt.metalness=0;mt.roughness=Math.max(.7,mt.roughness)}for(const k of['map','normalMap','roughnessMap'])if(mt[k])mt[k].anisotropy=8;prep(mt,rider?{mask:0,key:'rd',edit:nearCut}:{mask:0,key:'bk'});m.onBeforeShadow=farSkip;m.onAfterShadow=farBack});
  const far=c=>c.right>50;const farSkip=(r,o,c,sc,ge)=>{if(sc.right>50){ge.__dr=ge.drawRange.count;ge.drawRange.count=0}},farBack=(r,o,c,sc,ge)=>{if(ge.__dr!==undefined){ge.drawRange.count=ge.__dr;ge.__dr=undefined}};
  this.bike=b;fix(b,0);this.root.add(b);const n=this.n={};b.traverse(o=>{if(o.name&&!n[o.name])n[o.name]=o});for(const k of['steer','swing','wheelF','wheelR','crank','pedalL','pedalR','frame','bars','forkL'])n[k].__p=n[k].position.clone();
  // rider
  this.rg=r;let sk;r.updateMatrixWorld(true);r.traverse(o=>{if(o.isSkinnedMesh)sk=o});const S=this.sk=sk.skeleton;this.rest=S.bones.map(b=>b.matrixWorld.clone());this.ibm=S.boneInverses.map((m,i)=>new M4().multiplyMatrices(this.rest[i],m));this.bi={};S.bones.forEach((b,i)=>{this.bi[b.name]=i});this.rp={};for(const b of S.bones)this.rp[b.name]=new V().setFromMatrixPosition(b.matrixWorld);const rr=[];r.traverse(o=>{if(o.name&&!this.rp[o.name])this.rp[o.name]=new V().setFromMatrixPosition(o.matrixWorld)});
  this.D=S.bones.map(()=>new M4());const D=this.D,ibm=this.ibm,tmp=new M4();S.update=function(){for(let i=0;i<D.length;i++){tmp.multiplyMatrices(D[i],ibm[i]);tmp.toArray(this.boneMatrices,i*16)}if(this.boneTexture)this.boneTexture.needsUpdate=true};
  const g0=sk.geometry,si=g0.attributes.skinIndex,sw=g0.attributes.skinWeight,ix=g0.index;const limb=new Set(['LeftArm','LeftForeArm','LeftHand','RightArm','RightForeArm','RightHand','LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase','RightUpLeg','RightLeg','RightFoot','RightToeBase'].map(k=>this.bi[k]));const arm=new Set(['LeftArm','LeftForeArm','LeftHand','RightArm','RightForeArm','RightHand'].map(k=>this.bi[k]));
  const w=i=>{let b=0,q=-1;for(let k=0;k<4;k++){const x=sw.getComponent(i,k);if(x>q){q=x;b=si.getComponent(i,k)}}return b};const hd=new Set(['Head','head_end','headfront'].map(k=>this.bi[k]));const A=[],B=[],Hd=[];for(let i=0;i<ix.count;i+=3){const a=ix.getX(i),b=ix.getX(i+1),c=ix.getX(i+2);const l=limb.has(w(a))+limb.has(w(b))+limb.has(w(c));(l>=3?A:hd.has(w(a))||hd.has(w(b))||hd.has(w(c))?Hd:B).push(a,b,c)}
  const mk=(I)=>{const g=new THREE.BufferGeometry();for(const k in g0.attributes)g.setAttribute(k,g0.attributes[k]);g.setIndex(I);const m=new THREE.SkinnedMesh(g,sk.material.clone());m.bindMode='detached';m.bind(S,new M4());m.bindMatrixInverse.identity();m.frustumCulled=false;m.matrixAutoUpdate=false;this.body.add(m);return m};
  this.limbs=mk(A);this.torso=mk(B);this.headM=mk(Hd);fix(this.limbs,0,1);fix(this.torso,0,1);fix(this.headM,0,1);this.headMt=this.headM.material;this.ghost=prep(new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}),{key:'ghost'});this.torsoM=this.torso.material;
  const get=(s,nm)=>{let q;s.traverse(o=>{if(o.isMesh)q=o});return q};const gm=get(g),om=get(o);const mir=(m,k)=>{const h=new THREE.Group(),q=new THREE.Mesh(m.geometry.clone(),m.material);if(k){const gg=q.geometry;gg.scale(-1,1,1);const I=gg.index.array;for(let i=0;i<I.length;i+=3){const t=I[i];I[i]=I[i+1];I[i+1]=t}}h.add(q);this.body.add(h);fix(h,0,1);return h};
  this.gl=[mir(gm,0),mir(gm,1)];this.op=[mir(om,0),mir(om,1)];
  this.bq=new Q();this.bp=new V();this.st=0;this.off=[0,0];this.cam=new V();this.camQ=new Q();this.crouch=0;this.vy=0;this.pose=null;this.sm={};this.lookX=0;this.t=0;return this}
 // blended trick targets -> everything needed to pose
 solve(sim,tr,dt,o){this.t+=dt;const a=tr.a,P=k=>a[k].p?E2(a[k].p):0;
  const comp=clamp(((sim.cf||0)+(sim.cr||0))/2-.10,0,.8),cr=this.crouch=lerp(this.crouch,sim.crouch*.55+comp*1.1,1-Math.exp(-dt*(comp>.2?40:16)));
  const air=sim.mode==='air';this.airB=lerp(this.airB||0,air?1:0,1-Math.exp(-dt*7));const ab=this.airB;const lean=sim.lean||0,th=sim.th||0;
  // neutral attack position
  const H=v(0,1.10-.30*cr+.02*ab,.40+.16*cr),N=v(0,1.51-.36*cr-.05*ab,.13-.07*cr);
  const pitch=air?0:clamp(-th,-.5,.6);H.z+=pitch*.34;H.y-=Math.max(0,pitch)*.10;N.z+=pitch*.16;// weight shifts back on steeps
  if(!air){H.x-=lean*.10;N.x+=-lean*.05;}
  const br=v(0,0,0),bt=v(0,0,0);let steer=(air?0:sim.steer*.10+sim.r*.05)+(o.wob||0);const bq=new Q();const hand=[v(0,0,0),v(0,0,0)],ho=[0,0],foot=[v(0,0,0),v(0,0,0)],fo=[0,0];let yaw=0,look=0,lookY=0;
  const H1=(i,w,x,y,z)=>{if(w<=0)return;ho[i]=Math.max(ho[i],w);hand[i].lerp(v(x,y,z),w/Math.max(w,ho[i]))};const F1=(i,w,x,y,z)=>{if(w<=0)return;fo[i]=Math.max(fo[i],w);foot[i].lerp(v(x,y,z),w/Math.max(w,fo[i]))};
  const both=(f,w,x,y,z)=>{f(0,w,-x,y,z);f(1,w,x,y,z)};
  const addRot=(ax,ang,piv)=>{const q=new Q().setFromAxisAngle(ax,ang);bq.premultiply(q);bt.sub(piv).applyQuaternion(q).add(piv)};
  const spin=(k)=>{const s=a[k];return s.on?s.ang/57.29578:0};
  // ---- spins
  for(const[k,sg]of[['whip',1],['owhip',-1]]){const g=spin(k);if(!g)continue;const e=Math.min(1,Math.min(g,6.283-g)/.6);addRot(AX,sg*g,PIV);steer-=sg*g;both(F1,e,.17,.93-.05*Math.sin(g/2),.34);H.y+=.10*e;H.z-=.06*e}
  for(const[k,sg]of[['bar',1],['obar',-1]]){const g=spin(k);if(!g)continue;const e=Math.min(1,Math.min(g,6.283-g)/.55);steer+=sg*g;both(H1,e,.43,1.37,-.20);H.z-=.06*e;addRot(X,.10*e,BB)}
  for(const[k,sg]of[['bflip',1],['cali',-1]]){const g=spin(k);if(!g)continue;const e=Math.min(1,Math.min(g,6.283-g)/.7);const ax=k==='bflip'?Z:v(.15,.35,.9).normalize();addRot(ax,sg*g,v(0,.72,0));const s=Math.sin(g/2);bt.y-=.40*s;bt.z-=.30*s;both(H1,e,.50,1.38,-.15);both(F1,e,.24,.95,.62);H.y+=.22*e;H.z+=.22*e;N.y+=.10*e}
  for(const[k,sg]of[['decade',1],['rdecade',-1]]){const g=spin(k);if(!g)continue;const e=Math.min(1,Math.min(g,6.283-g)/.6);yaw+=sg*g;addRot(AX,-sg*g,PIV);steer+=sg*g;both(F1,e,.15,1.02,.72);H.y+=.16*e;H.z+=.10*e}
  // ---- grabs and extensions
  let w;
  if(w=P('nohand')){both(H1,w,.62,1.52,-.60);N.y+=.07*w;N.z+=.03*w}
  if(w=P('tuck')){both(H1,w,.74,1.24,.40);H.z-=.22*w;H.y-=.10*w;N.z-=.04*w;addRot(X,.42*w,BB)}
  if(w=P('onehand')){H1(1,w,.62,1.62,-.60)}
  if(w=P('tobog')){H1(0,w,-.10,.98,.24);steer+=.95*w;addRot(X,.38*w,BB);N.x-=.05*w}
  if(w=P('xup')){steer+=2.15*w;addRot(X,.12*w,BB)}
  if(w=P('suicide')){both(H1,w,.52,1.02,.66);N.y+=.10*w;N.z-=.10*w;H.z-=.18*w}
  if(w=P('nofoot')){both(F1,w,.70,.74,-.26);H.y+=.05*w;H.z+=.06*w}
  if(w=P('nac')){F1(1,w,-.52,.78,.62);H.x-=.10*w;addRot(Z,-.34*w,BB);steer+=.25*w}
  if(w=P('can')){F1(1,w,-.50,.92,-.10);H.x-=.05*w;H.z+=.08*w;addRot(Z,-.24*w,BB)}
  if(w=P('nfcan')){F1(1,w,-.62,.94,-.12);F1(0,w,-.78,.76,.08);H.x-=.08*w;addRot(Z,-.26*w,BB)}
  const S=Math.max(P('super'),P('seat'),P('indian'),P('rock'));
  if(S){H.lerp(v(0,1.46,.72),S);N.lerp(v(0,1.56,.24),S);both(F1,S,.13,1.62,1.48);bt.z-=.10*S;bt.y-=.04*S;addRot(X,.16*S,BB);lookY-=.10*S}
  if(w=P('seat')){H1(1,w,.05,1.04,.10);steer-=.2*w;addRot(X,.34*w,PIV)}
  if(w=P('indian')){const s=Math.sin(this.t*7)*.34*w;foot[0].add(v(.10*w+.20*w,s*.9+.10,-.05));foot[1].add(v(-.10*w-.20*w,-s*.9-.06,0))}
  if(w=P('rock')){both(H1,w,.62,1.62,-.52);bt.z-=.20*w;bt.y-=.10*w}
  if(w=P('table')){addRot(v(0,.25,1).normalize(),1.22*w,v(0,.95,.05));steer+=.55*w;H.x-=.10*w;H.y+=.06*w;bt.y+=.08*w}
  if(w=P('turn')){addRot(v(0,.35,1).normalize(),-1.05*w,v(0,.95,.05));steer-=1.0*w;H.x+=.12*w;bt.y+=.06*w}
  if(w=P('lookb')){addRot(AX,.72*w,PIV);steer+=1.05*w;addRot(Z,.20*w,BB);H.x+=.08*w;look+=.55*w}
  if(w=P('cliff')){H.lerp(v(0,1.66,.10),w);N.lerp(v(0,2.12,.18),w);both(F1,w,.17,1.0,-.18);both(H1,w,.50,2.34,-.14);lookY-=.38*w}
  if(w=P('tsu')){H.lerp(v(0,2.02,.02),w);N.lerp(v(0,1.64,.08),w);both(F1,w,.12,2.52,.52);lookY-=.25*w}
  if(w=P('cord')){H.lerp(v(0,1.34,.02),w);N.lerp(v(0,1.62,.46),w);both(F1,w,.19,1.03,-.24);lookY+=.18*w;addRot(X,.20*w,BB)}
  if(w=P('heel')){const c=Math.max(0,Math.sin(this.t*9))*.07;both(F1,w,.09+c,1.36,-.60);H.z+=.10*w;H.y-=.05*w;N.z+=.08*w}
  if(w=P('lazy')){H.lerp(v(0,1.00,.34),w);N.lerp(v(0,1.30,.70),w);both(F1,w,.20,1.20,-.36);both(H1,w,.36,1.62,.90);addRot(X,.22*w,BB);lookY+=.10*w}
  if(sim.mn){const m=sim.mn;H.z+=m*(m>0?.42:.25);H.y-=Math.abs(m)*.10;N.z+=m*.22}
  // natural bar wiggle / tuck in the air
  if(air){const q=sim.airT||0;addRot(X,.05*Math.sin(q*2.1),BB);const k=clamp(Math.abs(sim.wf||0)/7,0,1),d=Math.sign(sim.wf||0);this.tk=lerp(this.tk||0,k*d,1-Math.exp(-dt*6));H.z+=-.10*Math.max(0,-this.tk)+.06*Math.max(0,this.tk);H.y-=.07*Math.abs(this.tk);N.z+=.10*Math.max(0,-this.tk)-.07*Math.max(0,this.tk);N.y-=.05*Math.abs(this.tk);const sw=clamp((sim.ws||0)/7,-1,1);this.sw=lerp(this.sw||0,sw,1-Math.exp(-dt*6));steer+=.18*this.sw;N.x+=.05*this.sw}else{this.tk*=Math.exp(-dt*8);this.sw*=Math.exp(-dt*8)}
  Object.assign(this,{H,N,hand,ho,foot,fo,yaw,look:look,lookY,steer,S});this.bt=bt;this.bqt=bq;this.lf=[P('onehand'),0]}
 // place bike parts; fp = first person
 apply(sim,dt,o={}){const n=this.n,fp=o.fp;const U=v(0,1,0).applyQuaternion(sim.q);this.root.position.copy(sim.p).addScaledVector(U,-HC).add(sim.mo);this.root.quaternion.copy(sim.q);if(this.yaw)this.root.quaternion.multiply(new Q().setFromAxisAngle(Y,this.yaw));this.body.position.set(0,0,0);this.body.quaternion.identity();
  if(sim.revert){}
  const b=this.bike;b.quaternion.copy(this.bqt);b.position.copy(this.bt);
  const cf=clamp(sim.cf||0,0,.19),cr=clamp(sim.cr||0,0,.19);this.sf=lerp(this.sf||0,cf,1-Math.exp(-dt*60));this.sr=lerp(this.sr||0,cr,1-Math.exp(-dt*60));
  const q=new Q().setFromAxisAngle(AX,this.steer);n.steer.quaternion.copy(q);n.forkL.position.copy(n.forkL.__p).addScaledVector(AX,this.sf);n.swing.rotation.x=-this.sr/.46*1;n.wheelF.rotation.x=-sim.wheel;n.wheelR.rotation.x=-sim.wheel;
  n.crank.rotation.x=-(sim.crank||0);n.pedalL.rotation.x=(sim.crank||0);n.pedalR.rotation.x=(sim.crank||0);
  this.root.updateMatrixWorld(true);const inv=new M4().copy(this.root.matrixWorld).invert();
  const loc=(o,x=0,y=0,z=0)=>v(x,y,z).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
  const barsQ=new Q().setFromRotationMatrix(new M4().multiplyMatrices(inv,n.bars.matrixWorld));
  const grip=[loc(n.bars,-.328,.029,.034),loc(n.bars,.328,.029,.034)];const ped=[loc(n.pedalL,-.0,.03,0),loc(n.pedalR,0,.03,0)];
  // rider body
  const H=this.H,N=this.N;const D=this.D,rp=this.rp,bi=this.bi;const fw=v(0,0,-1);const up=N.clone().sub(H).normalize();const fd=v(0,0,-1);const chest=fr(up,fd),pel=fr(up.clone().lerp(Y,.25).normalize(),fd);const inR=fr(Y,Z);const setD=(k,p,q,s=1)=>{const m=D[bi[k]],r=rp[k];m.compose(p,q,v(s,s,s));m.multiply(new M4().makeTranslation(-r.x,-r.y,-r.z))};
  const rq=(q)=>q.clone().multiply(inR.clone().invert());const cq=rq(chest),pq=rq(pel);
  const setL=(k,p,q,s,to)=>{const m=D[bi[k]],r=rp[k],d=rp[to].clone().sub(r).normalize(),e=s-1;m.compose(p,q,v(1,1,1));m.multiply(new M4().set(1+e*d.x*d.x,e*d.x*d.y,e*d.x*d.z,0,e*d.x*d.y,1+e*d.y*d.y,e*d.y*d.z,0,e*d.x*d.z,e*d.y*d.z,1+e*d.z*d.z,0,0,0,0,1));m.multiply(new M4().makeTranslation(-r.x,-r.y,-r.z))};
  const L0=rp.neck.y-rp.Hips.y,Ln=N.distanceTo(H),ss=clamp(Ln/L0,.92,1.12);
  const pos={};const put=(k,par,q)=>{const d=rp[k].clone().sub(rp[par]).applyQuaternion(q);pos[k]=pos[par].clone().add(d)};
  pos.Hips=H.clone();setD('Hips',pos.Hips,pq);put('Spine02','Hips',pq);setD('Spine02',pos.Spine02,pq.clone().slerp(cq,.4));put('Spine01','Spine02',pq.clone().slerp(cq,.4));setD('Spine01',pos.Spine01,pq.clone().slerp(cq,.8));put('Spine','Spine01',cq);setD('Spine',pos.Spine,cq);put('neck','Spine',cq);
  const hq=rq(fr(v(0,1,-.12+.5*this.lookY*0),v(Math.sin(this.look)*1,.10+this.lookY,-1).applyAxisAngle(Y,0)));const headUp=fr(v(0,1,-.25).lerp(up,.35).normalize(),v(-Math.sin(this.look),-.18+this.lookY*.5,-1));const hdq=rq(headUp);
  setD('neck',pos.neck,cq.clone().slerp(hdq,.5));put('Head','neck',cq.clone().slerp(hdq,.5));setD('Head',pos.Head,hdq);if(bi.head_end!==undefined)setD('head_end',pos.Head.clone().add(rp.head_end.clone().sub(rp.Head).applyQuaternion(hdq)),hdq);if(bi.headfront!==undefined)setD('headfront',pos.Head.clone().add(rp.headfront.clone().sub(rp.Head).applyQuaternion(hdq)),hdq);
  // arms
  this.handW=[];const sd=[['Left',-1],['Right',1]];sd.forEach(([s,g],i)=>{put(s+'Shoulder','Spine',cq);setD(s+'Shoulder',pos[s+'Shoulder'],cq);put(s+'Arm',s+'Shoulder',cq);let sh=pos[s+'Arm'].clone();const ar=1;
   if(fp){const c=this.fpS=v(g*.215,-.17,.17).applyQuaternion(new Q().setFromUnitVectors(Y,up).slerp(new Q(),.65));sh=N.clone().add(c)}
   const w=E2(clamp(this.ho[i],0,1));const free=this.hand[i];const gp=grip[i],gq=new Q();const mid=v(0,.10*Math.sin(w*Math.PI),.04*Math.sin(w*Math.PI));const hc=gp.clone().lerp(free,w).add(mid);
   // wrist: rotate about the bar so the forearm stays straight
   let pole=v(g*.85,-.35+.25*w,.30);const l1=.256*ar,l2=.256*ar;let el=ik(sh,hc.clone().add(v(0,.03,.09)),l1,l2,pole);
   const barX=v(1,0,0).applyQuaternion(barsQ);let zz=el.clone().sub(hc);zz.addScaledVector(barX,-zz.dot(barX)*.72).normalize();const xo=barX.clone().addScaledVector(zz,-barX.dot(zz)).normalize();const yy=new V().crossVectors(zz,xo);gq.setFromRotationMatrix(new M4().makeBasis(xo,yy,zz));// +z of the hand points up the forearm
   gq.multiply(new Q().setFromAxisAngle(X,.18));
   const fz=el.clone().sub(hc).normalize(),fx=v(1,0,0).addScaledVector(fz,-fz.x).normalize();if(Math.abs(fz.x)>.8)fx.set(0,-g,0).addScaledVector(fz,g*fz.y).normalize();const fq=new Q().setFromRotationMatrix(new M4().makeBasis(fx,new V().crossVectors(fz,fx),fz));if(Math.abs(fz.x)<=.8)fq.multiply(new Q().setFromAxisAngle(Z,g*.35));
   const open=w>.30;const G=this.gl[i],O=this.op[i];G.visible=!open;O.visible=open;const hqz=gq.clone().slerp(fq,sstep(.05,.45,w));const K=open?O:G;K.position.copy(hc);K.quaternion.copy(hqz);
   const wr=(open?v(0,.008,.095):v(-.025*-g*-1,.0216,.096)).applyQuaternion(hqz).add(hc);if(!open)wr.copy(v(g<0?-.025:.025,.0216,.096).applyQuaternion(hqz).add(hc));
   el=ik(sh,wr,l1,l2,pole);
   const rs=rp[s+'Arm'],re=rp[s+'ForeArm'],rh=rp[s+'Hand'];const rpl=re.clone().sub(rs.clone().lerp(rh,.5));// rest elbow direction
   const nrm=(a,e,b)=>{const u=e.clone().sub(a),w=b.clone().sub(e);const c=new V().crossVectors(u,w);return c.lengthSq()<1e-6?null:c.normalize()};const n0=nrm(rs,re,rh),n1=nrm(sh,el,wr)||new V().crossVectors(wr.clone().sub(sh),pole).normalize();
   const qa=fr(el.clone().sub(sh),n1).multiply(fr(re.clone().sub(rs),n0).invert()),qf=fr(wr.clone().sub(el),n1).multiply(fr(rh.clone().sub(re),n0).invert());
   const s1=el.distanceTo(sh)/re.distanceTo(rs),s2=wr.distanceTo(el)/rh.distanceTo(re);setL(s+'Arm',sh,qa,s1,s+'ForeArm');
   // roll the sleeve with the wrist
   setL(s+'ForeArm',el,qf,s2,s+'Hand');setD(s+'Hand',wr,qf);this.handW[i]=hc});
  // legs
  sd.forEach(([s,g],i)=>{put(s+'UpLeg','Hips',pq);const hp=pos[s+'UpLeg'],w=E2(clamp(this.fo[i],0,1));const pd=ped[i].clone();pd.y+=.0;const ank0=pd.clone().add(v(g*.012,.118,.075));const ank=ank0.lerp(this.foot[i],w);const l1=rp[s+'Leg'].distanceTo(rp[s+'UpLeg']),l2=rp[s+'Foot'].distanceTo(rp[s+'Leg']);const pole=v(g*.42,.35,-1);const kn=ik(hp,ank,l1,l2,pole);
   const f=v(g*.10,0,-1);const q1=fr(kn.clone().sub(hp),pole).multiply(fr(rp[s+'Leg'].clone().sub(rp[s+'UpLeg']),Z).invert()),q2=fr(ank.clone().sub(kn),pole).multiply(fr(rp[s+'Foot'].clone().sub(rp[s+'Leg']),Z).invert());const s1=kn.distanceTo(hp)/l1,s2=ank.distanceTo(kn)/l2;
   setL(s+'UpLeg',hp,q1,s1,s+'Leg');setL(s+'Leg',kn,q2,s2,s+'Foot');const sole=new Q().setFromAxisAngle(Y,Math.PI-g*.16*-1);const tilt=new Q().setFromAxisAngle(X,-.10);const fqa=tilt.multiply(sole);const fqb=q2.clone();const qF=fqa.slerp(fqb,w*.75);setD(s+'Foot',ank,qF);const tp=ank.clone().add(rp[s+'ToeBase'].clone().sub(rp[s+'Foot']).applyQuaternion(qF));setD(s+'ToeBase',tp,qF)});
  NC.value=0;this.torso.material=fp?this.ghost:this.torsoM;this.headM.material=fp?this.ghost:this.headMt;
  // camera on the helmet/chin
  const cN=N.clone();this.eye=v(cN.x*1.05,cN.y+.105,cN.z-.005);this.eyeP=-.335+this.lookY-.10*this.S;}
 // ragdoll drive: J = joint positions in world space
 rag(J,B,fp){NC.value=fp?.19:0;this.torso.material=this.torsoM;this.headM.material=fp?this.ghost:this.headMt;const D=this.D,rp=this.rp,bi=this.bi;this.root.position.set(0,0,0);this.root.quaternion.identity();this.bike.position.copy(B.p).add(v(0,-.62,0).applyQuaternion(B.q));this.bike.quaternion.copy(B.q);this.n.steer.quaternion.setFromAxisAngle(AX,B.steer);this.n.wheelF.rotation.x=-B.wheel;this.n.wheelR.rotation.x=-B.wheel;this.n.forkL.position.copy(this.n.forkL.__p);this.n.swing.rotation.x=0;
  const setD=(k,p,q,s=1)=>{const m=D[bi[k]],r=rp[k];m.compose(p,q,v(s,s,s));m.multiply(new M4().makeTranslation(-r.x,-r.y,-r.z))};const inR=fr(Y,Z).invert();const lr=J.sR.clone().sub(J.sL),up=J.neck.clone().sub(J.hip),fwd=new V().crossVectors(up,lr);const lr2=J.hR.clone().sub(J.hL),f2=new V().crossVectors(up,lr2);const cq=fr(up,fwd).multiply(inR),pq=fr(up,f2).multiply(inR);
  const pos={Hips:J.hip.clone()};const put=(k,par,q)=>{pos[k]=pos[par].clone().add(rp[k].clone().sub(rp[par]).applyQuaternion(q));return pos[k]};setD('Hips',pos.Hips,pq);const m1=pq.clone().slerp(cq,.4),m2=pq.clone().slerp(cq,.8);setD('Spine02',put('Spine02','Hips',pq),m1);setD('Spine01',put('Spine01','Spine02',m1),m2);setD('Spine',put('Spine','Spine01',cq),cq);put('neck','Spine',cq);const hq=fr(J.head.clone().sub(J.neck),fwd).multiply(inR);setD('neck',pos.neck,cq.clone().slerp(hq,.5));setD('Head',put('Head','neck',hq),hq);for(const k of['head_end','headfront'])if(bi[k]!==undefined)setD(k,put(k,'Head',hq),hq);
  for(const[s,g,a]of[['Left',-1,'L'],['Right',1,'R']]){setD(s+'Shoulder',put(s+'Shoulder','Spine',cq),cq);const sh=put(s+'Arm',s+'Shoulder',cq),wr=J['w'+a],pole=lr.clone().multiplyScalar(g*.6).addScaledVector(fwd,-.7);const el=ik(sh,wr,.256,.256,pole);const rs=rp[s+'Arm'],re=rp[s+'ForeArm'],rh=rp[s+'Hand'];const n0=new V().crossVectors(re.clone().sub(rs),rh.clone().sub(re)).normalize(),n1=new V().crossVectors(el.clone().sub(sh),wr.clone().sub(el));if(n1.lengthSq()<1e-6)n1.crossVectors(wr.clone().sub(sh),pole);n1.normalize();
   setD(s+'Arm',sh,fr(el.clone().sub(sh),n1).multiply(fr(re.clone().sub(rs),n0).invert()));const qf=fr(wr.clone().sub(el),n1).multiply(fr(rh.clone().sub(re),n0).invert()),s2=wr.distanceTo(el)/rh.distanceTo(re);setD(s+'ForeArm',el,qf,s2);setD(s+'Hand',wr,qf,s2);const i=g<0?0:1;this.gl[i].visible=false;const O=this.op[i];O.visible=true;const fz=el.clone().sub(wr).normalize(),fx=n1.clone().multiplyScalar(1);const x=fx.addScaledVector(fz,-fx.dot(fz)).normalize();O.quaternion.setFromRotationMatrix(new M4().makeBasis(x,new V().crossVectors(fz,x),fz));O.position.copy(wr).addScaledVector(fz,-.095);
   const hp=put(s+'UpLeg','Hips',pq),an=J['f'+a],l1=rp[s+'Leg'].distanceTo(rp[s+'UpLeg']),l2=rp[s+'Foot'].distanceTo(rp[s+'Leg']),pl=f2.clone().normalize(),kn=ik(hp,an,l1,l2,pl);setD(s+'UpLeg',hp,fr(kn.clone().sub(hp),pl).multiply(fr(rp[s+'Leg'].clone().sub(rp[s+'UpLeg']),Z).invert()));const q2=fr(an.clone().sub(kn),pl).multiply(fr(rp[s+'Foot'].clone().sub(rp[s+'Leg']),Z).invert());setD(s+'Leg',kn,q2);setD(s+'Foot',an,q2);setD(s+'ToeBase',an.clone().add(rp[s+'ToeBase'].clone().sub(rp[s+'Foot']).applyQuaternion(q2)),q2)}
  this.root.updateMatrixWorld(true);this.headQ=hq;this.headP=pos.Head.clone()}
}
// ---------------------------------------------------------------- crash simulation
export class Crash{
 constructor(sim,rig,hgt,why){this.h=hgt;this.t=0;this.why=why;const v0=sim.v.clone(),q=sim.q.clone(),o=rig.root.position.clone();const W=(p)=>p.clone().applyQuaternion(q).add(o);const w=new V(-(sim.wf||0)*.6,-(sim.ws||0)*.6,0).applyQuaternion(q);const c=sim.p.clone();
  const n=new V(0,1,0);{const e=.4,a=hgt(c.x+e,c.z),b=hgt(c.x-e,c.z),d=hgt(c.x,c.z+e),f=hgt(c.x,c.z-e);n.set((b-a)/(2*e),1,(f-d)/(2*e)).normalize()}
  const vn=v0.dot(n);const rv=v0.clone();if(vn<0)rv.addScaledVector(n,-vn*1.12);if(why==='hit'||why==='case')rv.multiplyScalar(.62);const fwd=v0.clone().normalize();
  const H=rig.H,N=rig.N;const P={hip:W(H),neck:W(N),head:W(N.clone().add(v(0,.22,-.05))),sL:W(N.clone().add(v(-.18,-.05,0))),sR:W(N.clone().add(v(.18,-.05,0))),hL:W(H.clone().add(v(-.11,-.05,0))),hR:W(H.clone().add(v(.11,-.05,0))),wL:W(rig.handW[0]),wR:W(rig.handW[1]),fL:W(v(-.2,.45,.2)),fR:W(v(.2,.45,.2)),kL:W(v(-.2,.75,-.05)),kR:W(v(.2,.75,-.05))};
  this.P=P;this.K=Object.keys(P);this.V={};const dt=1/240;const tip=new V().crossVectors(Y,fwd);for(const k of this.K){const r=P[k].clone().sub(c);const u=rv.clone().add(new V().crossVectors(w,r)).add(new V().crossVectors(tip,r).multiplyScalar(-Math.min(3.2,v0.length()*.18)*-1));u.y+=1.0+Math.random()*.8;u.x+=(Math.random()-.5)*1.4;u.z+=(Math.random()-.5)*1.4;this.V[k]=u}
  this.O={};for(const k of this.K)this.O[k]=P[k].clone().addScaledVector(this.V[k],-dt);
  const C=(a,b,d,s=1)=>[a,b,d??P[a].distanceTo(P[b]),s];this.C=[C('hip','neck',.46),C('neck','head',.24),C('sL','sR',.37),C('neck','sL',.19),C('neck','sR',.19),C('hip','sL',.46),C('hip','sR',.46),C('hL','hR',.2),C('hip','hL',.11),C('hip','hR',.11),C('neck','hL',.48),C('neck','hR',.48),C('hL','kL',.37),C('kL','fL',.35),C('hR','kR',.37),C('kR','fR',.35),C('sL','wL',.40,.12),C('sR','wR',.40,.12),C('head','sL',.32,.6),C('head','sR',.32,.6)];
  this.R={hip:.15,neck:.12,head:.15,sL:.10,sR:.10,hL:.12,hR:.12,wL:.05,wR:.05,fL:.07,fR:.07,kL:.07,kR:.07};
  // bike: rigid body
  this.B={p:c.clone().add(v(0,-.12,0).applyQuaternion(q)),q:q.clone().multiply(rig.bqt),v:rv.clone().multiplyScalar(.9).add(v((Math.random()-.5)*2.4,1.2+Math.random()*1.6,(Math.random()-.5)*2.4)),w:w.clone().add(tip.clone().multiplyScalar(-(2+Math.random()*4))).add(v((Math.random()-.5)*5,(Math.random()-.5)*7,(Math.random()-.5)*5)),steer:0,wheel:sim.wheel};
  this.pts=[v(0,-.62,.636),v(0,-.62,-.634),v(0,-.25,1.0),v(0,-.25,-1.0),v(-.4,.48,-.3),v(.4,.48,-.3),v(0,.32,.35),v(-.2,-.25,.17),v(.2,-.25,.17),v(0,.05,-.634),v(0,.05,.636)];this.hits=[];this.sp=v0.length()}
 step(dt){this.t+=dt;const n=new V(),d=new V();this.acc=(this.acc||0)+dt;const h=1/240;while(this.acc>h){this.acc-=h;
   for(const k of this.K){const p=this.P[k],o=this.O[k];d.copy(p).sub(o).multiplyScalar(.9996);d.y-=9.81*h*h;const L=d.length();if(L>.12)d.multiplyScalar(.12/L);o.copy(p);p.add(d)}
   for(let i=0;i<5;i++){for(const[a,b,l,s]of this.C){const A=this.P[a],B=this.P[b];d.copy(B).sub(A);const L=d.length()||1e-4;if(s<1&&L<l*1.25&&L>.15)continue;d.multiplyScalar((L-l)/L*.5*(s<1?.5:1));A.add(d);B.sub(d)}
    for(const[a,b,m]of[['kL','kR',.16],['fL','fR',.16],['wL','wR',.2],['wL','hip',.22],['wR','hip',.22],['head','hip',.42],['head','wL',.46],['head','wR',.46],['head','kL',.42],['head','kR',.42],['head','fL',.5],['head','fR',.5],['kL','neck',.30],['kR','neck',.30],['fL','hip',.32],['fR','hip',.32]]){const A=this.P[a],B=this.P[b];d.copy(B).sub(A);const L=d.length()||1e-4;if(L<m){d.multiplyScalar((L-m)/L*.5);A.add(d);B.sub(d)}}}
   for(const k of this.K){const p=this.P[k],o=this.O[k],r=this.R[k],g=this.h(p.x,p.z);const pen=g+r-p.y;if(pen>0){const e=.12;const gx=(this.h(p.x-e,p.z)-this.h(p.x+e,p.z))/(2*e),gz=(this.h(p.x,p.z-e)-this.h(p.x,p.z+e))/(2*e);n.set(gx,1,gz).normalize();d.copy(p).sub(o);const vn=d.dot(n);if(vn<-.012&&(k==='hip'||k==='head'||k==='sL'||k==='sR'))this.hits.push([-vn*240,p.clone()]);p.addScaledVector(n,pen*n.y);d.addScaledVector(n,-vn);const fr=k==='wL'||k==='wR'?.985:.976;d.multiplyScalar(fr);o.copy(p).sub(d).addScaledVector(n,vn*.18)}}
   const B=this.B;B.v.y-=9.81*h;B.p.addScaledVector(B.v,h);const wl=B.w.length();if(wl>1e-4){B.q.premultiply(new Q().setFromAxisAngle(n.copy(B.w).multiplyScalar(1/wl),wl*h)).normalize()}B.w.multiplyScalar(1-.25*h);
   for(const a of this.pts){const r=a.clone().applyQuaternion(B.q),x=B.p.x+r.x,y=B.p.y+r.y,z=B.p.z+r.z,g=this.h(x,z);if(y<g){const e=.12;n.set((this.h(x-e,z)-this.h(x+e,z))/(2*e),1,(this.h(x,z-e)-this.h(x,z+e))/(2*e)).normalize();const u=new V().crossVectors(B.w,r).add(B.v),un=u.dot(n);B.p.addScaledVector(n,(g-y)*.35);if(un<0){const I=.16,rn=new V().crossVectors(r,n),k=1/(1+rn.lengthSq()/I),j=-un*1.38*k;const t=u.clone().addScaledVector(n,-un),tl=t.length();const im=n.clone().multiplyScalar(j);if(tl>.01)im.addScaledVector(t,-Math.min(.55*j,tl*k*.5)/tl);B.v.add(im);B.w.add(new V().crossVectors(r,im).multiplyScalar(1/I));if(-un>2)this.hits.push([-un*.8,new V(x,y,z)]);if(B.w.length()>16)B.w.setLength(16)}}}
   B.wheel+=h*18*Math.exp(-this.t);B.steer+=(Math.sin(this.t*5+1)*.9-B.steer)*h*2}}
}
