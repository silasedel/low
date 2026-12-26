import*as THREE from'three';
const C=THREE.ShaderChunk;
// ---- shared uniforms
export const U={time:{value:0},fogCol:{value:new THREE.Color()},fogP:{value:new THREE.Vector4()},sunDir:{value:new THREE.Vector3(0,1,0)},sunCol:{value:new THREE.Color()},camW:{value:new THREE.Vector3()},wet:{value:0},shC:{value:new THREE.Vector3()},wind:{value:new THREE.Vector2(1,0)}};
// height fog with sun in-scatter, evaluated in every material
C.fog_pars_vertex='varying vec3 vFW;';
C.fog_vertex='vFW=transpose(mat3(viewMatrix))*mvPosition.xyz;';
C.fog_pars_fragment=`varying vec3 vFW;uniform vec3 uFogCol;uniform vec4 uFogP;uniform vec3 uSunDir;uniform vec3 uSunCol;
vec3 applyFog(vec3 c,vec3 w){float D=length(w);vec3 v=w/max(D,1e-3);float k=uFogP.y*v.y*D;float h=abs(k)>1e-3?(1.-exp(-clamp(k,-6.,20.)))/k:1.;float f=1.-exp(-uFogP.x*D*clamp(h,.0,3.));f=min(f,uFogP.z);float s=max(dot(v,uSunDir),0.);
vec3 fc=uFogCol*(1.+.25*s)+uSunCol*(pow(s,8.)*.16+pow(s,60.)*.25)*uFogP.w;return mix(c,fc,f);}`;
C.fog_fragment='gl_FragColor.rgb=applyFog(gl_FragColor.rgb,vFW);';
// two nested shadow maps on one sun: map 0 = crisp, follows the bike; map 1 = wide, static scenery
const DL='#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )';const i0=C.lights_fragment_begin.indexOf(DL),i1=C.lights_fragment_begin.indexOf('#if ( NUM_RECT_AREA_LIGHTS');
C.lights_fragment_begin=C.lights_fragment_begin.slice(0,i0)+`
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
 DirectionalLight directionalLight=directionalLights[0];getDirectionalLightInfo(directionalLight,directLight);
 #if defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 1 )
 {vec3 a0=abs(vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w-.5);vec3 a1=abs(vDirectionalShadowCoord[1].xyz/vDirectionalShadowCoord[1].w-.5);
 float e0=smoothstep(.40,.49,max(a0.x,a0.y)),e1=smoothstep(.42,.5,max(max(a1.x,a1.y),a1.z)),s0=1.,s1=1.;
 if(receiveShadow){if(e0<1.){DirectionalLightShadow q=directionalLightShadows[0];s0=getShadow(directionalShadowMap[0],q.shadowMapSize,q.shadowIntensity,q.shadowBias,q.shadowRadius,vDirectionalShadowCoord[0]);}
 if(e1<1.){DirectionalLightShadow q=directionalLightShadows[1];s1=getShadow(directionalShadowMap[1],q.shadowMapSize,q.shadowIntensity,q.shadowBias,q.shadowRadius,vDirectionalShadowCoord[1]);}
 s1=mix(s1,1.,e1);directLight.color*=mix(s0,s1,e0);}}
 #endif
 #ifdef BACKLIT
 {float wr=pow(max(dot(-geometryViewDir,directLight.direction),0.),2.)*.9+.25;reflectedLight.directDiffuse+=directLight.color*material.diffuseColor*wr*RECIPROCAL_PI*BACKLIT;}
 #endif
 RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
#endif
`+C.lights_fragment_begin.slice(i1);
C.opaque_fragment=C.opaque_fragment.replace('diffuseColor.a = 1.0;','diffuseColor.a = 1.0;')+`
#ifdef MASK
 gl_FragColor.a=MASK;
#endif
`;
C.roughnessmap_fragment+=`
#ifdef WET
 roughnessFactor=mix(roughnessFactor,.12+.25*roughnessFactor,WET);diffuseColor.rgb*=mix(1.,.62,WET);
#endif
`;
export const reg=new Set();
// Prepare any material: shared uniforms, optional extra shader edits
export function prep(m,o={}){if(m.__p)return m;m.__p=1;const d=m.defines=m.defines||{};if(o.mask!==undefined)d.MASK=o.mask.toFixed(2);if(o.wet)d.WET=o.wet.toFixed(2);if(o.back)d.BACKLIT=o.back.toFixed(2);m.fog=true;
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uFogCol:U.fogCol,uFogP:U.fogP,uSunDir:U.sunDir,uSunCol:U.sunCol,uTime:U.time,uCamW:U.camW,uWind:U.wind},o.uniforms||{});if(o.edit)o.edit(s)};
 m.customProgramCacheKey=()=>(o.key||'')+JSON.stringify(d);return m}
export const keepNormal=s=>{s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')};
const VS='out vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const fs=(u,f,def={})=>new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,uniforms:u,vertexShader:VS,fragmentShader:'precision highp float;in vec2 v;layout(location=0) out vec4 o;\n'+f,depthTest:false,depthWrite:false,defines:def,blending:THREE.NoBlending});
const u=v=>({value:v});
export class Post{
 constructor(r){this.r=r;this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);this.sc=new THREE.Scene();this.q=new THREE.Mesh(new THREE.PlaneGeometry(2,2));this.q.frustumCulled=false;this.sc.add(this.q);this.sc.matrixAutoUpdate=false;this.scale=1;this.ss=1.3;this.prev=new THREE.Matrix4();this.first=1;
  this.down=fs({t:u(null),px:u(new THREE.Vector2()),first:u(0)},`uniform sampler2D t;uniform vec2 px;uniform float first;vec3 S(vec2 d){vec3 c=min(texture(t,v+d*px).rgb,vec3(60.));if(any(isnan(c)))c=vec3(0.);if(first>.5){float l=max(c.r,max(c.g,c.b));c*=1./(1.+l*.06);}return c;}
  void main(){vec3 a=S(vec2(-1,-1))+S(vec2(1,-1))+S(vec2(-1,1))+S(vec2(1,1));vec3 b=S(vec2(-2,-2))+S(vec2(2,-2))+S(vec2(-2,2))+S(vec2(2,2));vec3 c=S(vec2(-2,0))+S(vec2(2,0))+S(vec2(0,2))+S(vec2(0,-2));o=vec4(a*.125+S(vec2(0))*.125+c*.0625+b*.03125,1.);}`);
  this.up=fs({t:u(null),b:u(null),px:u(new THREE.Vector2()),k:u(.6)},`uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 c=vec3(0);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=texture(t,v+vec2(x,y)*px).rgb*w;}o=vec4(texture(b,v).rgb+c/16.*k,1.);}`);
  this.ao=fs({d:u(null),px:u(new THREE.Vector2()),nf:u(new THREE.Vector2()),tn:u(new THREE.Vector2()),fr:u(0)},`uniform sampler2D d;uniform vec2 px,nf,tn;uniform float fr;float Z(vec2 p){float z=texture(d,p).r;return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));}
  vec3 P(vec2 p){ivec2 ts=textureSize(d,0);ivec2 q=clamp(ivec2(p*vec2(ts)+.25),ivec2(0),ts-1);float zz=texelFetch(d,q,0).r;float z=nf.x*nf.y/(nf.y-zz*(nf.y-nf.x));p=(vec2(q)+.5)/vec2(ts);return vec3((p*2.-1.)*tn*z,-z);}
  void main(){vec3 p=P(v);float z=-p.z;if(z>70.){o=vec4(1);return;}vec3 r=P(v+vec2(px.x,0)),l=P(v-vec2(px.x,0)),t=P(v+vec2(0,px.y)),b=P(v-vec2(0,px.y));vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l,dy=abs(t.z-p.z)<abs(p.z-b.z)?t-p:p-b;vec3 n=normalize(cross(dx,dy));
  float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283,occ=0.;float R=mix(.35,1.6,clamp(z/14.,0.,1.));for(int i=0;i<10;i++){float f=(float(i)+.5)/10.;float an=a+float(i)*2.39996;vec2 q=v+vec2(cos(an),sin(an))*sqrt(f)*R/z/tn*.5;vec3 e=P(q)-p;float d2=dot(e,e);occ+=max(dot(e,n)-.012*z-.004,0.)/(d2+.02*R)*smoothstep(R*R*1.4,0.,d2);}
  o=vec4(clamp(1.-occ*.30*R,0.,1.),z/80.,0,1);}`);
  this.aob=fs({t:u(null),px:u(new THREE.Vector2())},`uniform sampler2D t;uniform vec2 px;void main(){vec2 c=texture(t,v).rg;float s=0.,w=0.;for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){vec2 q=texture(t,v+vec2(x,y)*px).rg;float k=exp(-abs(q.g-c.g)*80./(c.g*80.*.08+.05));s+=q.r*k;w+=k;}o=vec4(s/w,c.g,0,1);}`);
  this.ssr=fs({t:u(null),c:u(null),d:u(null),nf:u(new THREE.Vector2()),tn:u(new THREE.Vector2()),iv:u(new THREE.Matrix4()),px:u(new THREE.Vector2()),time:U.time},`uniform sampler2D t,c,d;uniform vec2 nf,tn,px;uniform mat4 iv;uniform float time;float Z(vec2 p){float z=texture(d,p).r;return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));}vec3 P(vec2 p){float z=Z(p);return vec3((p*2.-1.)*tn*z,-z);}
  float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float nz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y)-.5;}
  void main(){float a=texture(t,v).a;float w=(1.-a)/.2;if(a<.79||w<.03){o=vec4(0);return;}vec3 p=P(v);if(-p.z>140.){o=vec4(0);return;}vec2 e=px*2.;vec3 r=P(v+vec2(e.x,0)),l=P(v-vec2(e.x,0)),tt=P(v+vec2(0,e.y)),b=P(v-vec2(0,e.y));vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l,dy=abs(tt.z-p.z)<abs(p.z-b.z)?tt-p:p-b;vec3 n=normalize(cross(dx,dy));vec3 W=(iv*vec4(p,1.)).xyz;
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec2 rp=vec2(nz(W.xz*3.1+vec2(0.,time*2.2)),nz(W.xz*3.4+vec2(7.,time*2.)))*.05+vec2(nz(W.xz*11.+time*3.),nz(W.xz*12.-time*3.))*.035;n=normalize(n+mat3(transpose(mat3(iv)))*vec3(rp.x,0.,rp.y)*mix(2.,1.,w)+n*0.);
  vec3 V=normalize(p),R=reflect(V,n);float F=.03+.97*pow(1.-clamp(dot(-V,n),0.,1.),5.);if(R.y<-.2&&R.z>0.){o=vec4(0);return;}float s=.35+.02*-p.z,q=s*(.3+j);vec3 C=vec3(0);float hit=0.;for(int i=0;i<26;i++){vec3 k=p+R*q;if(k.z>-.05)break;vec2 uv=k.xy/(-k.z*tn)*.5+.5;if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.)break;float z=Z(uv);float g=-k.z-z;if(g>0.&&g<s*2.2+.4){float ed=smoothstep(0.,.08,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));C=min(texture(c,uv).rgb,vec3(14.));hit=ed;break;}q+=s;s*=1.17;}
  o=vec4(C*hit*F*w,-p.z/80.);}`);
  this.ssb=fs({t:u(null),px:u(new THREE.Vector2())},`uniform sampler2D t;uniform vec2 px;void main(){vec4 c=texture(t,v);vec3 s=vec3(0);float w=0.;for(int y=-4;y<=4;y++)for(int x=-1;x<=1;x++){vec4 q=texture(t,v+vec2(float(x)*1.2,float(y)*1.6)*px);float k=exp(-float(y*y)*.09-float(x*x)*.5)*step(.0001,q.a);s+=q.rgb*k;w+=k;}o=vec4(c.a>0.?s/max(w,1e-3):vec3(0),1.);}`);
  this.comp=fs({r:u(null),wetk:u(0),t:u(null),d:u(null),b:u(null),a:u(null),res:u(new THREE.Vector2()),tn:u(new THREE.Vector2()),kf:u(new THREE.Vector3()),nf:u(new THREE.Vector2()),inv:u(new THREE.Matrix4()),pvp:u(new THREE.Matrix4()),mb:u(.6),mbh:u(0),ev:u(1),bl:u(.09),tint:u(new THREE.Color(1,1,1)),lift:u(new THREE.Color(0,0,0)),sat:u(1.05),con:u(1.05),time:U.time,drops:u(0),flash:u(0),sun:u(new THREE.Vector4()),sunC:u(new THREE.Color()),desat:u(0),fish:u(1)},`
  uniform sampler2D t,d,b,a,r;uniform float wetk;uniform vec2 res,tn,nf;uniform vec3 kf;uniform mat4 inv,pvp;uniform float mb,mbh,time,bl,sat,con,drops,flash,desat,fish;uniform float ev;uniform vec3 tint,lift,sunC;uniform vec4 sun;
  float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}vec2 h2(vec2 p){return vec2(h1(p),h1(p+17.3));}
  // output position -> source uv: cylindrical-stereographic bend like a real wide lens
  vec2 lens(vec2 q){vec2 e=q*kf.xy;float r=length(e);if(r<1e-4||fish<.5)return .5+.5*q;float th=2.*atan(r*.5);vec2 dir=e/r;return .5+.5*dir*tan(min(th,1.45))/tn;}
  float LZ(float z){return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));}
  vec3 agx(vec3 v){const mat3 I=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);const mat3 O=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
   v=I*v;v=clamp((log2(max(v,1e-10))+12.47393)/(4.026069+12.47393),0.,1.);vec3 x2=v*v,x4=x2*x2;v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
   v=pow(max(v,0.),vec3(1.16));float l=dot(v,vec3(.2126,.7152,.0722));v=l+1.22*(v-l);v=O*v;return pow(max(v,0.),vec3(2.2));}
  void main(){vec2 q=v*2.-1.;float asp=res.x/res.y;
   vec2 dr=vec2(0);float dm=0.;if(drops>0.){for(int k=0;k<2;k++){float s=k==0?5.:9.;vec2 g=v*vec2(asp,1.)*s;vec2 id=floor(g);vec2 rn=h2(id+float(k)*31.);float life=fract(time*.09*(.4+rn.x)+rn.y);vec2 c=.2+.6*h2(id+floor(time*.09*(.4+rn.x)+rn.y)*7.);c.y-=life*life*.15;vec2 f=fract(g)-c;float rr=(.06+.12*rn.x)*step(.55,h1(id+floor(time*.09*(.4+rn.x)+rn.y)*3.+float(k)))*drops*smoothstep(1.,.7,life);float L=length(f*vec2(1.,.85));float m=rr>.001?clamp(1.-L/rr,0.,1.):0.;m=m*(2.-m);dr+=f*m*2.6/s;dm=max(dm,m);}}
   vec2 uv=lens(q-dr*2.);float z=texture(d,uv).r;vec4 c0=texture(t,uv);
   // camera motion blur by reprojection
   vec4 w=inv*vec4(uv*2.-1.,z*2.-1.,1.);w/=w.w;vec4 pp=pvp*w;vec2 vel=(uv-(pp.xy/pp.w*.5+.5));if(pp.w<=0.)vel=vec2(0);vel*=mb;float self=step(c0.a,.75);vel*=mix(1.,mbh,self);float vl=length(vel*vec2(asp,1.));vel*=min(1.,.085/max(vl,1e-5));
   vec2 ca=(uv-.5)*dot(uv-.5,uv-.5)*.0042;vec3 jq=fract(vec3(gl_FragCoord.xyx+fract(time)*71.)*.1031);jq+=dot(jq,jq.yzx+33.33);float jit=fract((jq.x+jq.y)*jq.z);vec3 acc=vec3(0),wt=vec3(0);const int N=16;float zc=LZ(z);
   for(int i=0;i<N;i++){float f=(float(i)+jit)/float(N)-.5;vec2 p=clamp(uv+vel*f,vec2(.001),vec2(.999));vec4 s=texture(t,p);float ss=step(s.a,.75);float k=mix(1.-ss,1.,self)*1.+.0001;
    s.rgb=min(s.rgb,vec3(80.));vec3 e=vec3(k);acc.g+=s.g*k;wt.g+=k;acc.r+=texture(t,p+ca).r*k;wt.r+=k;acc.b+=texture(t,p-ca).b*k;wt.b+=k;}
   vec3 c=acc/wt;if(any(isnan(c)))c=vec3(0);
   float ao=texture(a,uv).r;c*=mix(vec3(1),mix(vec3(ao),vec3(1),clamp(c*.25,0.,1.)),smoothstep(70.,40.,zc));
   if(wetk>0.)c+=texture(r,uv).rgb*wetk;vec3 B=texture(b,uv).rgb*.22;c+=(B-c*.0)*bl;
   // veiling glare + faint ghosts
   if(sun.w>0.){vec2 sp=sun.xy,dv=(q-sp)*vec2(asp,1.);float L=length(dv);c+=sunC*sun.w*(.035/(L*L*6.+.35)+.012*exp(-L*1.3));for(int i=0;i<4;i++){float fi=float(i);vec2 g=q+sp*(.35+.38*fi);float rr=length(g*vec2(asp,1.));float rad=.05+.045*fi;c+=sunC*sun.w*vec3(.8+.2*sin(fi*2.),.62,.6+.3*cos(fi*1.7))*.0045*smoothstep(rad,rad*.85,rr);}}
   
   c*=ev*tint;c=c+lift;c=agx(c);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat*(1.-desat));c=pow(max(c,0.),vec3(1./2.2));c=mix(vec3(.5),c,con);c=clamp(c,0.,1.);
   float vg=dot(q*vec2(.72,.62),q*vec2(.72,.62));c*=1.-.42*vg*vg-.10*vg;c+=flash*vec3(.5,.07,.03)*vg;
   o=vec4(c,1.);}`);
  this.fin=fs({t:u(null),px:u(new THREE.Vector2()),time:U.time,sh:u(.55),fade:u(0)},`uniform sampler2D t;uniform vec2 px;uniform float time,sh,fade;float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  void main(){vec3 c=texture(t,v).rgb,n=texture(t,v+vec2(0,px.y)).rgb,s=texture(t,v-vec2(0,px.y)).rgb,e=texture(t,v+vec2(px.x,0)).rgb,w=texture(t,v-vec2(px.x,0)).rgb;vec3 mn=min(c,min(min(n,s),min(e,w))),mx=max(c,max(max(n,s),max(e,w)));vec3 am=sqrt(clamp(min(mn,1.-mx)/max(mx,vec3(1e-3)),0.,1.));vec3 k=-am*mix(.125,.2,sh)*sh;c=clamp((c+(n+s+e+w)*k)/(1.+4.*k),0.,1.);
  float g=h(gl_FragCoord.xy+fract(time*7.3)*911.)-.5,l=dot(c,vec3(.33));c+=g*mix(.034,.010,l);o=vec4(c*(1.-fade),1.);}`);
 }
 size(w,h){this.W=w;this.H=h;const r=this.r,s=this.ss*this.scale,sw=Math.round(w*s),sh=Math.round(h*s);if(this.rt&&this.rt.width===sw&&this.rt.height===sh)return;this.dispose();const H=THREE.HalfFloatType,L=THREE.LinearFilter;
  this.rt=new THREE.WebGLRenderTarget(sw,sh,{type:H,samples:this.msaa??4,minFilter:L,magFilter:L,depthTexture:new THREE.DepthTexture(sw,sh,THREE.UnsignedIntType)});
  const mk=(a,b,t=H)=>new THREE.WebGLRenderTarget(Math.max(1,a|0),Math.max(1,b|0),{type:t,depthBuffer:false,minFilter:L,magFilter:L});this.bl=[];for(let i=1;i<=6;i++)this.bl.push(mk(sw>>i,sh>>i));this.bu=[];for(let i=1;i<=5;i++)this.bu.push(mk(sw>>i,sh>>i));
  this.ao1=mk(sw/2,sh/2,THREE.UnsignedByteType);this.ao2=mk(sw/2,sh/2,THREE.UnsignedByteType);this.ldr=mk(w,h,THREE.UnsignedByteType);this.r1=mk(sw/2,sh/2);this.r2=mk(sw/2,sh/2);this.first=1}
 dispose(){for(const t of[this.rt,this.ao1,this.ao2,this.ldr,this.r1,this.r2,...(this.bl||[]),...(this.bu||[])])if(t){t.depthTexture&&t.depthTexture.dispose();t.dispose()}}
 pass(m,t){this.q.material=m;this.r.setRenderTarget(t);this.r.render(this.sc,this.cam)}
 render(scene,cam,o){const r=this.r;r.setRenderTarget(this.rt);r.clear();r.render(scene,cam);r.shadowMap.needsUpdate=false;
  const D=this.down.uniforms;let src=this.rt;for(let i=0;i<6;i++){D.t.value=src.texture;D.px.value.set(1/src.width,1/src.height);D.first.value=i?0:1;this.pass(this.down,this.bl[i]);src=this.bl[i]}
  let up=this.bl[5];const P=this.up.uniforms;for(let i=4;i>=0;i--){P.t.value=up.texture;P.b.value=this.bl[i].texture;P.px.value.set(1/up.width,1/up.height);P.k.value=.85;this.pass(this.up,this.bu[i]);up=this.bu[i]}
  const tv=Math.tan(cam.fov*Math.PI/360),tn=new THREE.Vector2(tv*cam.aspect,tv);const A=this.ao.uniforms;A.d.value=this.rt.depthTexture;A.px.value.set(1/this.rt.width,1/this.rt.height);A.nf.value.set(cam.near,cam.far);A.tn.value.copy(tn);this.pass(this.ao,this.ao1);this.aob.uniforms.t.value=this.ao1.texture;this.aob.uniforms.px.value.set(1/this.ao1.width,1/this.ao1.height);this.pass(this.aob,this.ao2);
  if(o.wetk){const Q=this.ssr.uniforms;Q.t.value=this.rt.texture;Q.c.value=this.bl[1].texture;Q.d.value=this.rt.depthTexture;Q.nf.value.set(cam.near,cam.far);Q.tn.value.copy(tn);Q.iv.value.copy(cam.matrixWorld);Q.px.value.set(1/this.rt.width,1/this.rt.height);this.pass(this.ssr,this.r1);this.ssb.uniforms.t.value=this.r1.texture;this.ssb.uniforms.px.value.set(1/this.r1.width,1/this.r1.height);this.pass(this.ssb,this.r2);this.comp.uniforms.r.value=this.r2.texture}
  const vp=new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);if(this.first||o.cut){this.prev.copy(vp);this.first=0}
  const c=this.comp.uniforms;c.t.value=this.rt.texture;c.d.value=this.rt.depthTexture;c.b.value=this.bu[0].texture;c.a.value=this.ao2.texture;c.res.value.set(this.W,this.H);c.tn.value.copy(tn);c.nf.value.set(cam.near,cam.far);c.inv.value.copy(vp).invert();c.pvp.value.copy(this.prev);
  // fit: horizontal edge of the output reaches the edge of the source frustum
  const ex=this.fit(tn.x,cam.aspect),ey=ex/cam.aspect;c.kf.value.set(ex,ey,0);for(const k in o)if(c[k]&&k!=='sun'&&k!=='sunC')c[k].value=o[k];if(o.sun)c.sun.value.copy(o.sun);if(o.sunC)c.sunC.value.copy(o.sunC);
  this.pass(this.comp,this.ldr);const F=this.fin.uniforms;F.t.value=this.ldr.texture;F.px.value.set(1/this.W,1/this.H);F.fade.value=o.fade||0;this.pass(this.fin,null);this.prev.copy(vp)}
 // widest output whose corners still land inside the source frustum
 fit(tx,asp){if(this.fk===tx+asp)return this.fe;const m=Math.hypot(1,1/asp);let a=.1,b=2;for(let i=0;i<30;i++){const e=(a+b)/2;if(Math.tan(2*Math.atan(e*m/2))/m>tx*.998||e*m>1.9)b=e;else a=e}this.fk=tx+asp;return this.fe=a}
 // world -> output ndc through the lens
 project(v,cam){const p=v.clone().project(cam);if(p.z>1)return null;const tv=Math.tan(cam.fov*Math.PI/360),tx=tv*cam.aspect;const x=p.x*tx,y=p.y*tv,r=Math.hypot(x,y),th=Math.atan(r),R=2*Math.tan(th/2),k=r>1e-5?R/r:1,ex=this.fit(tx,cam.aspect);return new THREE.Vector2(x*k/ex,y*k/(ex/cam.aspect))}
}
