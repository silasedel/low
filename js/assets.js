import*as THREE from'three';import{GLTFLoader}from'../lib/GLTFLoader.js';
const G=new GLTFLoader(),cache=new Map();export const prog={n:0,d:0,cb:null};
const track=p=>{prog.n++;return p.then(r=>{prog.d++;prog.cb&&prog.cb(prog.d/prog.n);return r})};
const memo=(k,f)=>{if(!cache.has(k))cache.set(k,track(f()));return cache.get(k)};
export let aniso=8;
const bmp=async(u,o)=>{for(let i=0;;i++){try{const r=await fetch(u);if(!r.ok)throw new Error(r.status+' '+u);return await createImageBitmap(await r.blob(),o)}catch(e){if(i>2)throw e;await new Promise(r=>setTimeout(r,400*(i+1)))}}};
// models are GLB files stored as base64 in JSON
export const glb=n=>memo('g'+n,()=>fetch(`./a/${n}.json`).then(r=>{if(!r.ok)throw new Error(n);return r.json()}).then(([b])=>{const t=atob(b),u=new Uint8Array(t.length);for(let i=0;i<u.length;i++)u[i]=t.charCodeAt(i);return G.parseAsync(u.buffer,'./a/')}).then(g=>g.scene));
export const tex=(n,srgb=true,rep=true)=>memo('t'+n,async()=>{const b=await bmp(`./a/${n}.webp`,{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'});const t=new THREE.Texture(b);t.flipY=false;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=aniso;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.needsUpdate=true;return t});
const px=(b,S)=>{const c=new OffscreenCanvas(S,S),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(b,0,0,S,S);const d=x.getImageData(0,0,S,S).data;b.close();return d};
// four ground layers packed in an array texture
export const layers=(names,suf,S,srgb)=>track((async()=>{const out=new Uint8Array(S*S*4*names.length);let i=0;const bs=await Promise.all(names.map(n=>bmp(`./a/${n}_${suf}.webp`,{colorSpaceConversion:'none',premultiplyAlpha:'none'})));for(const b of bs){out.set(px(b,S),S*S*4*i++);await new Promise(r=>setTimeout(r))}
 const t=new THREE.DataArrayTexture(out,S,S,names.length);t.format=THREE.RGBAFormat;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=aniso;t.needsUpdate=true;t.onUpdate=()=>{t.image.data=null;t.onUpdate=null};return t})());
export const skyData=(n)=>memo('s'+n,async()=>{const b=await bmp(`./a/sky${n}.webp`,{colorSpaceConversion:'none'});const w=512,h=256,c=new OffscreenCanvas(w,h),x=c.getContext('2d');x.drawImage(b,0,0,w,h);const d=x.getImageData(0,0,w,h).data;const t=new THREE.Texture(b);t.flipY=false;t.colorSpace=THREE.NoColorSpace;t.wrapS=THREE.RepeatWrapping;t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;return{t,d,w,h}});
export const sound=(ctx,n)=>memo('a'+n,async()=>{const r=await fetch(`./a/${n}.mp3`);return ctx.decodeAudioData(await r.arrayBuffer())});
