import{fbm,vnoise,sstep,clamp,lerp,bed}from'./track.js';
const R=(len,o={})=>({type:'run',len,...o}),T=(turn,Rr,o={})=>({type:'run',turn,R:Rr,...o}),J=(th,o={})=>({type:'jump',th,...o}),B=(n,wl,A,o={})=>({type:'roll',n,wl,A,...o});
export const LEVELS=[
{id:'larchline',name:'LARCHLINE',sub:'Autumn bike park',w:2.3,grade:.075,h0:.35,bank:.85,gs:4.5,v0:3.5,mu:.95,hard:10.4,dust:[.45,.33,.21],surf:'dirt',
 layers:['forest_ground_04','forest_floor','aerial_grass_rock','rock_face_03'],lscale:[3.2,3.4,7,7],ltint:[[.98,.80,.60],[.95,.80,.62],[.86,.82,.52],[.66,.53,.40]],
 sky:1,sunUV:[.595,.234],yaw:.62,sunCol:[1,.87,.70],sunI:6.2,envI:1.0,skyI:1.25,fog:[.60,.70,.82],fogD:.0007,fogH:.012,exposure:.95,
 items:[R(9,{grade:.02,w:3}),R(15,{grade:.30,w:2.6}),R(14,{grade:.07}),B(3,11,.15),R(12),
  J(17,{name:'warm-up',R:13,clear:.45,lw:2.1}),R(16),T(58,48),R(14,{r:.35}),
  J(22,{name:'first table',R:12,clear:.7}),R(20,{r:.2}),T(-72,52),R(12),
  J(27,{name:'log gap',kind:'gap',R:10,wood:1,pit:.5,clear:.9,lw:1.5,drop:.3}),R(24,{grade:.09}),B(2,12,.2),R(8),T(44,56),R(10),
  J(29,{name:'step-down',R:11,kind:'gap',drop:2.2,pit:.2,clear:.9}),R(16),J(20,{name:'hop',R:10,clear:.5}),R(18),T(-56,50),R(20,{r:.45,grade:.10}),
  J(32,{name:'big table',R:11.5,clear:1.1,lw:2.4}),R(26),T(68,55),R(16),
  J(30,{name:'hip',R:11,hip:11,clear:1}),R(17),J(24,{name:'triple a',R:11,clear:.7}),R(14),J(28,{name:'triple b',R:11,clear:.8,kind:'gap',pit:.3}),R(22),T(-50,58),R(22,{grade:.11}),
  J(35,{name:'meadow booter',R:11,drop:1.6,kind:'gap',pit:.8,clear:1.2,lw:2.6,big:1}),R(34,{grade:.05,w:5}),R(46,{grade:-.01,w:9,mark:'finish'}),R(50,{grade:0,w:10})],
 cross(t,s,d,ad,w,yc,g,bk,x,z){const[b]=bed(d,ad,w,yc,g,bk,1.25);const o=Math.max(0,ad-w-1.2),q=sstep(0,14,o);
  const hill=d*.10*sstep(2,24,o)+fbm(x/34+3,z/34)*7*q*(1+o*.012)+fbm(x/9,z/9,3)*.9*sstep(.2,5,o)+Math.pow(Math.max(0,o-26)/40,1.3)*(d>0?16:-9);
  const edge=.13*Math.exp(-Math.pow((ad-w-.35)/.4,2))-.05*Math.exp(-(d*d)/.5);return b+hill+edge+fbm(x/2.2,z/2.2,2)*.10*sstep(w*.8,w+2,ad)},
 micro(s,d,x,z,r){return .013*vnoise(x*2.3,z*2.3)+.008*vnoise(x*6.1+9,z*6.1)+r*(.05*vnoise(x*1.7+4,z*1.7)+.05*Math.max(0,vnoise(x*3.4,z*3.4)))}},
{id:'spillway',name:'SPILLWAY',sub:'Flooded dam, blue hour',w:6.2,grade:.15,h0:-.2,bank:.6,gs:5,v0:4,mu:.62,hard:11.6,assist:.95,dust:[.55,.6,.66],surf:'wet',wet:1,
 layers:['concrete_layers_02','dirty_concrete','aerial_grass_rock','lichen_rock'],lscale:[6,5,7,6],ltint:[[.30,.32,.35],[.26,.275,.30],[.16,.20,.14],[.34,.37,.41]],
 sky:2,sunUV:[.58,.30],yaw:-.4,sunCol:[.55,.72,1],sunI:.55,envI:.58,skyI:.20,skyTint:[.50,.66,.90],fog:[.075,.115,.18],pano:{h:.44,b:-.30,rep:1,tint:[1,1,1],k:1.0,haze:.10,low:.24},fogD:.0030,fogH:.01,exposure:1.55,rain:1,night:1,
 items:[R(10,{grade:.02}),R(26,{grade:.42}),R(34,{grade:.14}),
  J(26,{name:'intake kicker',R:15,clear:1,lw:2.6,steel:1,kind:'gap',pit:0}),B(2,15,.22),T(-46,85),R(16,{obs:1}),
  J(12,{name:'stair drop',kind:'gap',R:26,drop:3.6,clear:.8,pit:0,faceh:.3}),R(24),J(12,{name:'stair drop two',kind:'gap',R:26,drop:4.2,clear:.8,pit:0,faceh:.3}),R(30,{obs:2}),T(52,80),R(14),
  J(31,{name:'pipe gap',R:14,kind:'gap',pit:1.6,clear:1.2,lw:2.6,steel:1,drop:.6,pipes:1}),R(34,{grade:.14}),B(3,16,.24),R(20,{obs:3}),
  J(34,{name:'gate booter',R:14,kind:'gap',pit:.5,clear:1.3,lw:2.8,steel:1,drop:2.5}),R(24),T(-60,82),R(26,{obs:4}),
  J(20,{name:'weir',kind:'gap',R:20,drop:5.5,clear:1,pit:.4,faceh:.6}),R(30),J(33,{name:'twin one',R:14,lw:2.6,steel:1,clear:1.1,kind:'gap'}),R(30),J(35,{name:'twin two',R:14,lw:2.6,steel:1,clear:1.2,kind:'gap',drop:1}),R(30),T(40,85),R(20,{obs:5}),
  J(37,{name:'tailrace',R:14.5,kind:'gap',pit:2.4,clear:1.5,lw:2.8,steel:1,drop:6.5,big:1,water:1}),R(40,{grade:.06}),R(56,{grade:-.02,w:9,mark:'finish'}),R(50,{grade:0,w:9})],
 cross(t,s,d,ad,w,yc,g,bk,x,z){const jw=t.a(t.w,s);const W=8.4+(jw>8?3:0);let c;// channel floor; kicker narrower than the channel
  if(jw<5){const f=1-sstep(jw,jw+.25,ad);c=lerp(Math.min(yc,g-.0),yc,f)}else c=yc;const e=clamp(d,-W-6,W+6);c+=-e*Math.tan(bk)*.7;
  const o=ad-W;if(o<=0)return c;const wall=Math.min(o,5.2)*.95;let y=c+wall;const o2=o-7.5;if(o2>0)y+=o2*.12*0+fbm(x/20,z/20)*5*sstep(0,14,o2)+Math.pow(Math.max(0,o2-3)/10,1.35)*9+fbm(x/5,z/5,3)*1.2*sstep(1,8,o2);return y},
 micro(s,d,x,z,r){return .004*vnoise(x*3,z*3)+((s%6)<.07?-.012:0)+r*.03*vnoise(x*2,z*2)}},
{id:'caldera',name:'CALDERA',sub:'Eruption at sunset',w:3.4,grade:.17,h0:.15,bank:.8,gs:7,v0:4,mu:.74,hard:13,assist:1,dust:[.16,.14,.14],surf:'ash',
 layers:['seaside_rock','red_laterite_soil_stones','forest_ground_04','rock_face_03'],lscale:[4,5,4.5,9],ltint:[[.078,.100,.150],[.17,.135,.15],[.10,.105,.135],[.13,.13,.155]],
 sky:3,sunUV:[.605,.462],yaw:1.25,sunCol:[1,.58,.33],sunI:7.5,envI:2.2,skyI:.62,skyTint:[1,.80,.72],fog:[.155,.10,.10],fogD:.0005,fogH:.0015,fogMax:.33,pano:{h:.36,b:-.36,rep:1,tint:[1,1,1],k:1.0,haze:.16,low:.16},exposure:1.22,embers:1,
 items:[R(11,{grade:.02,w:4}),R(34,{grade:.55}),R(22,{grade:.18}),
  J(31,{name:'vent',R:16,clear:1.4,lw:3,kind:'gap',pit:3,drop:1.5,river:{}}),R(34,{r:.5}),T(48,70),R(20,{grade:.2,obs:1}),
  J(8,{name:'cornice',kind:'gap',R:30,drop:8,clear:1.2,pit:0,faceh:.4,fw:.5}),B(2,14,.28),J(36,{name:'fissure',R:16,kind:'gap',pit:6,clear:1.8,lw:3,drop:3,river:{}}),R(40,{r:.6,grade:.2}),T(-62,72),R(22,{obs:2}),
  J(33,{name:'basalt hip',R:16,hip:-7,kind:'gap',pit:1,clear:1.4,drop:2}),R(26,{grade:.24,r:.4}),
  J(39,{name:'lava river',R:17,kind:'gap',pit:9,clear:2,lw:3.2,drop:7,land:40,extra:4,river:{big:1},big:1}),R(44,{grade:.16,r:.4}),T(44,75),R(26,{obs:3}),
  J(16,{name:'cliff',kind:'gap',R:26,drop:12,clear:1.4,pit:0,faceh:.4,fw:.5,Ro:34}),R(36,{r:.6,obs:4}),J(37,{name:'chimney',R:16,kind:'gap',pit:5,clear:1.8,lw:3,drop:2,river:{}}),B(2,15,.30),T(-40,80),R(44,{grade:.28}),
  J(42,{name:'caldera',R:19,kind:'gap',pit:14,clear:1.7,lw:3.6,drop:15,land:40,river:{big:1},big:1,Ro:44,extra:8}),R(50,{grade:.06,w:5}),R(60,{grade:-.02,w:10,mark:'finish'}),R(50,{grade:0,w:10})],
 cross(t,s,d,ad,w,yc,g,bk,x,z){const[b]=bed(d,ad,w,yc,g,bk,1.3);const o=Math.max(0,ad-w-1),q=sstep(0,16,o);
  let y=b+fbm(x/30,z/30)*9*q+fbm(x/7,z/7,4)*2.0*sstep(.3,7,o)-Math.pow(o/16,1.45)*2.4;return y+fbm(x/1.8,z/1.8,2)*.14*sstep(w*.7,w+2,ad)},
 micro(s,d,x,z,r){return .016*vnoise(x*1.9,z*1.9)+r*(.05*vnoise(x*1.3+4,z*1.3)+.03*vnoise(x*3.4,z*3.4))}}];
