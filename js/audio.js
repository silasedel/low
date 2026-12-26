import{sound}from'./assets.js';import{clamp}from'./track.js';
const LEN={dirt:8.7,wet:8.7,ash:8.7,wind:8.7,hub:4.7,chain:4.7,wood:4.7,brake:2.7,amb1:13.7,amb2:13.7,amb3:13.7,roar:8.7};
export class Audio{
 constructor(){const C=window.AudioContext||window.webkitAudioContext;this.c=new C();this.m=this.c.createGain();this.m.gain.value=.0;const k=this.c.createDynamicsCompressor();k.threshold.value=-14;k.ratio.value=5;k.attack.value=.004;this.m.connect(k);k.connect(this.c.destination);this.b={};this.l={};this.muted=false}
 async load(names){await Promise.all(names.map(async n=>{this.b[n]=await sound(this.c,n)}))}
 loop(n){if(this.l[n])return this.l[n];const s=this.c.createBufferSource(),g=this.c.createGain(),f=this.c.createBiquadFilter();f.type='lowpass';f.frequency.value=20000;s.buffer=this.b[n];s.loop=true;s.loopStart=.15;s.loopEnd=.15+LEN[n];g.gain.value=0;s.connect(f);f.connect(g);g.connect(this.m);s.start(0,.15+Math.random()*2);return this.l[n]={s,g,f}}
 set(n,v,r=1,f=20000){const l=this.l[n];if(!l)return;const t=this.c.currentTime;l.g.gain.setTargetAtTime(v,t,.045);l.s.playbackRate.setTargetAtTime(r,t,.05);l.f.frequency.setTargetAtTime(f,t,.05)}
 hit(n,v=1,r=1,pan=0){if(!this.b[n]||v<=.005)return;const s=this.c.createBufferSource(),g=this.c.createGain(),p=this.c.createStereoPanner();s.buffer=this.b[n];s.playbackRate.value=r*(.95+Math.random()*.1);g.gain.value=v;p.pan.value=pan;s.connect(g);g.connect(p);p.connect(this.m);s.start()}
 start(L){for(const k in this.l){this.l[k].s.stop()}this.l={};this.L=L;for(const n of[this.sf={dirt:'dirt',wet:'wet',ash:'ash'}[L.surf],'wind','hub','chain','brake','wood','amb'+L.sky,...(L.rain?['roar']:[])])this.loop(n);this.on(1)}
 on(v){this.vol=v;this.m.gain.setTargetAtTime(this.muted?0:v*.9,this.c.currentTime,.12)}
 frame(sim,o){const sp=sim.mode==='crash'?0:sim.v.length(),g=sim.mode==='ground'&&sim.N>.5,k=clamp(sp/22,0,1);const wood=o.wood?1:0;const load=clamp(sim.N/12,.3,1.6);
  this.set(this.sf,g?(.10+.75*Math.pow(k,1.2))*load*(wood?.35:1)*(sp>.6?1:sp/.6):0,.72+.55*k+Math.min(.2,sim.slip*.06),1400+k*15000);this.set('wood',g&&wood?.9*Math.min(1,sp/9):0,.75+.5*k);
  const air=sim.mode==='air';const wv=sim.mode==='crash'?.05:clamp(Math.pow(sp/26,1.8)*(air?1.25:.9),0,1.15);this.set('wind',.03+wv*.85,.75+.55*k+(air?.06:0),900+k*14000);
  this.set('hub',(sim.ped<.3&&sp>1&&sim.mode!=='crash')?(air?.30:.15)*(1-sim.ped)*(1-.3*k):0,clamp(.55+sp/17,.5,1.9));this.set('chain',g?sim.ped*.34:0,clamp(.6+sp/16,.6,1.4));this.set('brake',g&&sim.brk>.2&&sp>1?.42*sim.brk*Math.min(1,sp/5):0,.82+.28*k);
  if(this.L.rain)this.set('roar',clamp((o.roar||0)*1.25,0,1.2),.9+.2*(o.roar||0),900+(o.roar||0)*9000);this.set('amb'+this.L.sky,this.L.rain?.5:.34,1)}
}
