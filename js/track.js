// Track geometry: a centre line in (s = distance along, d = metres to the right) space plus an analytic height field.
export const PH={g:9.81,kd:.0040,crr:.022,ped:3.1,vp:15,kair:.0011};
export const clamp=(x,a,b)=>x<a?a:x>b?b:x,lerp=(a,b,t)=>a+(b-a)*t,sstep=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
export function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const P=new Uint8Array(512);{const r=rng(7),a=[...Array(256).keys()];for(let i=255;i>0;i--){const j=r()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}for(let i=0;i<512;i++)P[i]=a[i&255]}
export function vnoise(x,y){const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,u=fx*fx*fx*(fx*(fx*6-15)+10),v=fy*fy*fy*(fy*(fy*6-15)+10),X=xi&255,Y=yi&255;
 const h=(a,b)=>P[P[a&255]+(b&255)]/127.5-1;return lerp(lerp(h(X,Y),h(X+1,Y),u),lerp(h(X,Y+1),h(X+1,Y+1),u),v)}
export function fbm(x,y,o=4){let a=.5,s=0;for(let i=0;i<o;i++){s+=a*vnoise(x,y);const t=x*1.6-y*1.2;y=x*1.2+y*1.6;x=t+13.7;a*=.5}return s}
export const DS=.1;
export const pedalAcc=v=>v<4?PH.ped:Math.max(0,PH.ped*(1-(v-4)/(PH.vp-4)));

export class Track{
 constructor(def){
  this.def=def;const y=[],k=[],w=[],rough=[],kind=[];// per DS
  this.jumps=[];this.marks=[];this.rivers=[];this.L=def;
  let cy=0,sl=0,v=def.v0||3;const vs=[];let pedal=1;
  const S=()=>y.length*DS;
  const push=(yy,o={})=>{y.push(yy);k.push(o.k||0);w.push(o.w||def.w);rough.push(o.r||0);kind.push(o.t||0);cy=yy;
   // 1-D nominal rider: pedals until ~cruise
   const a=-PH.g*Math.sin(Math.atan(o.sl??sl))-PH.kd*v*v-PH.crr*PH.g+(pedal?pedalAcc(v):0);v=Math.sqrt(Math.max(4,v*v+2*a*DS));vs.push(v)};
  const curve=(to,R,o)=>{// circular transition of slope angle from sl to `to`
   let a=Math.atan(sl);const b=Math.atan(to),sg=Math.sign(b-a);const n=Math.max(1,Math.ceil(R*Math.abs(Math.sin(b)-Math.sin(a))/DS));
   for(let i=1;i<=n;i++){const sn=lerp(Math.sin(a),Math.sin(b),i/n),t=Math.tan(Math.asin(sn));push(cy+(sl+t)/2*DS,{...o,sl:t});sl=t}};
  const run=(len,o)=>{for(let i=0;i<len/DS;i++)push(cy+sl*DS,o)};
  const turn=(deg,R,o)=>{const L=Math.abs(deg)*Math.PI/180*R,e=Math.min(14,L*.4),n=Math.round((L+e)/DS);for(let i=0;i<n;i++){const s=i*DS,f=Math.min(sstep(0,e,s),1-sstep(L,L+e,s));push(cy+sl*DS,{...o,k:Math.sign(deg)/R*f})}};
  for(const f of def.items){const o={w:f.w,r:f.r,t:f.t};
   if(f.grade!==undefined&&f.type!=='jump')curve(-f.grade,f.R0||22,o);
   if(f.type==='run')f.turn?turn(f.turn,f.R||55,o):run(f.len,o);
   else if(f.type==='roll'){const n=f.n||3,wl=f.wl||9,A=f.A||.32,L=n*wl;for(let s=DS;s<=L+1e-6;s+=DS){const b=sl;push(cy+b*DS+A*(Math.cos((s-DS)/wl*6.28318)-Math.cos(s/wl*6.28318)),o)}}
   else if(f.type==='jump'){
    const g0=sl,th=Math.tan(f.th*Math.PI/180),J={i:this.jumps.length,s0:S(),name:f.name,kind:f.kind||'table',th:f.th,f};
    curve(th,f.R||12,{...o,w:f.lw||f.w});if(f.flat)run(f.flat,{...o,w:f.lw});
    J.lip=S();J.y=cy;J.v=v;J.h=cy-(y[Math.max(0,Math.round(J.s0/DS)-1)]+g0*(J.lip-J.s0));
    // nominal flight (no pop, slight pump) and hot flight (pop + fast)
    const fly=(v0,up)=>{let vx=v0*Math.cos(f.th*Math.PI/180),vy=v0*Math.sin(f.th*Math.PI/180)+up,x=0,yy=0;const P=[];for(let t=0;t<9;t+=.01){const q=Math.hypot(vx,vy);vx-=PH.kair*q*vx*.01;vy-=(PH.g+PH.kair*q*vy)*.01;x+=vx*.01;yy+=vy*.01;P.push([x,yy,vy/vx,t,Math.hypot(vx,vy)])}return P};
    const nom=fly(v,.35),hot=fly(v*1.04+.3,2.35),drop=f.drop||0,cl=f.clear??1.1;
    let q=nom.find(p=>p[2]<0&&p[1]<=-drop+cl)||nom[nom.length-1];const xk=q[0];
    const land=f.land?Math.tan(f.land*Math.PI/180):clamp(-q[2]*.86,.22,.72);
    // knuckle -> landing slope, long enough for the hot rider
    const yk=J.y-drop,ykn=yk;let hx=hot.find(p=>p[0]>xk-1.5&&p[1]<=ykn-J.y-land*(p[0]-xk));const ls=Math.max(7,(hx?hx[0]-xk:20)*1.0+(f.extra??4));
    const nomL=nom.find(p=>p[0]>xk-1.5&&p[1]<=ykn-J.y-land*(p[0]-xk));J.T=nomL?nomL[3]:0;J.gap=xk;J.nl=nomL?nomL[0]:xk;J.hot=hx?hx[3]:0;J.vl=nomL?nomL[4]:v;
    const oo={...o,k:f.hip?f.hip/57.3/(xk+ls):0,w:f.landw||Math.max(def.w,4.2)};const back=.5,kn=3.2;
    const y0=cy,pit=f.pit||0,s0g=S();
    for(let x=DS;x<xk-kn*.5;x+=DS){const u=x/(xk-kn*.5);let yy;
     if(J.kind==='table'){const b=y0-Math.min(.35,J.h*.35);yy=lerp(b,yk,sstep(0,1,u));if(x<back)yy=lerp(y0,b,x/back)}
     else{const base=lerp(y0-J.h*1.0,yk-(f.faceh||Math.max(1.2,J.h*.8)),u),bot=base-pit*Math.pow(Math.sin(Math.PI*clamp(u*1.0,0,1)),.55);
      yy=bot;if(x<1.1)yy=lerp(y0,bot,Math.pow(x/1.1,.5));const e=(xk-kn*.5-x);const fw=f.fw||1.6;if(e<fw)yy=Math.max(yy,lerp(yk-.02,bot,Math.pow(e/fw,.75)))}
     push(yy,{...oo,sl:0,t:J.kind==='table'?o.t:9});}
    if(pit&&J.kind!=='table'&&f.river)this.rivers.push({s0:s0g+1,s1:S()-1,y:Math.min(...y.slice(Math.round(s0g/DS)))+ (f.lv||1.4),...f.river});
    // rounded knuckle
    const n=Math.round(kn/DS);sl=0;for(let i=1;i<=n;i++){const t=-land*i/n;push(cy+(sl+t)/2*DS,{...oo,sl:t});sl=t}
    v=J.vl*.985;const dk=0;J.k=S();run(ls,oo);J.e=S();v=J.vl;
    curve(-(f.out??def.grade),f.Ro||26,oo);J.end=S();J.land=land;this.jumps.push(J);
    if(f.wood)J.wood=1;
   }
   if(f.mark)this.marks.push({s:S(),m:f.mark});
  }
  const n=this.n=y.length;this.len=n*DS;this.y=Float64Array.from(y);this.k=Float64Array.from(k);this.vn=vs;
  const sm=(a,sig)=>{// 3x box blur
   let b=Float64Array.from(a),r=Math.max(1,Math.round(sig/DS));for(let p=0;p<3;p++){const c=new Float64Array(n);let q=0;for(let i=-r;i<=r;i++)q+=b[clamp(i,0,n-1)];for(let i=0;i<n;i++){c[i]=q/(2*r+1);q+=b[clamp(i+r+1,0,n-1)]-b[clamp(i-r,0,n-1)]}b=c}return b};
  this.w=sm(w,1.2);this.rough=sm(rough,2);this.kind=kind;this.g=sm(this.y,def.gs||4.5);
  // plan view
  const X=this.x=new Float64Array(n),Z=this.z=new Float64Array(n),H=this.h=new Float64Array(n);let h=def.h0||0,x=0,z=0;
  for(let i=0;i<n;i++){H[i]=h;X[i]=x;Z[i]=z;const hm=h+k[i]*DS/2;x+=Math.sin(hm)*DS;z-=Math.cos(hm)*DS;h+=k[i]*DS}
  // banking follows curvature and speed
  this.bank=sm(Array.from({length:n},(_,i)=>{const kk=k[i];return Math.abs(kk)>.004&&!(kind[i]===9)?Math.atan(clamp(kk*vs[i]*vs[i]/9.81,-.75,.75))*(def.bank??.75):0}),2.2);
  // coarse grid for nearest lookups
  this.grid=new Map();for(let i=0;i<n;i+=20){const q=(Math.round(X[i]/40))+','+(Math.round(Z[i]/40));if(!this.grid.has(q))this.grid.set(q,[]);this.grid.get(q).push(i)}
 }
 a(arr,s){const f=clamp(s/DS,0,this.n-1.001),i=f|0;return arr[i]+(arr[i+1]-arr[i])*(f-i)}
 pos(s,d=0,out={}){const e=s<0?s:s>this.len-DS*2?s-(this.len-DS*2):0,h=this.a(this.h,s);out.x=this.a(this.x,s)+Math.cos(h)*d+Math.sin(h)*e;out.z=this.a(this.z,s)+Math.sin(h)*d-Math.cos(h)*e;out.h=h;return out}
 locate(x,z,s){// refine (s,d) from a hint
  for(let i=0;i<4;i++){const h=this.a(this.h,s),dx=x-this.a(this.x,s),dz=z-this.a(this.z,s),t=dx*Math.sin(h)-dz*Math.cos(h),d=dx*Math.cos(h)+dz*Math.sin(h);const st=t/Math.max(.25,1-this.a(this.k,s)*d);
   if((s<=0&&st<0)||(s>=this.len-.3&&st>0)){this.ld=d;this.over=t;return s=clamp(s,0,this.len-.3),s}
   s=clamp(s+clamp(st,-30,30),0,this.len-.3);this.ld=d;this.over=0;if(Math.abs(st)<.004)break}
  return s}
 nearest(x,z){let b=1e18,bi=0;const n=this.n;for(let i=0;i<n;i+=40){const q=(x-this.x[i])**2+(z-this.z[i])**2;if(q<b){b=q;bi=i}}const s=this.locate(x,z,bi*DS);return s}
 // height in track space, `x,z` world (for noise)
 height(s,d,x,z,detail=0){const D=this.def,yc=this.a(this.y,s),g=this.a(this.g,s),w=this.a(this.w,s),ad=Math.abs(d),bk=this.a(this.bank,s);
  let y=D.cross(this,s,d,ad,w,yc,g,bk,x,z);if(detail){const r=this.a(this.rough,s);y+=D.micro(s,d,x,z,r)}return y}
 at(x,z,hint,detail=0){const s=this.locate(x,z,hint);this.ls=s;const h=this.height(s,this.ld,x,z,detail);return this.over?h+(this.over<0?-this.over*.02:0):h}
}
// shared profile helper: track bed with side slopes falling to the natural line g
export function bed(d,ad,w,yc,g,bk,side=1.5){
 const t=clamp(d,-w-2.5,w+2.5),berm=bk?-t*Math.tan(bk)*(1)+(Math.sign(t)!==Math.sign(bk)?Math.pow(Math.abs(t)/w,3)*Math.abs(bk)*1.2:0):0;
 const e=yc-g,run=Math.max(.8,Math.abs(e)*side),f=1-sstep(0,1,(ad-w)/run);
 return [g+e*f+berm*(1-sstep(w+2.2,w+9,ad)),f]}
