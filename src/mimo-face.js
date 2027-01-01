// MOTE-07 / MIMO. The face is an output device. This module reads a
// controller sample but has no writable reference to a mission or log.
// All clocks are in seconds. Angles are in radians. The same glyphs are
// exported to the Blender character sheets and the in-game OLED.
export const display=Object.freeze({w:32,h:22,originX:15,originY:3,pitch:.01435,y:.123})
export const palette=Object.freeze([0x000000,0x41ffee,0xff9151,0xffb02f,0x73ffd9,0xa0fffa,0x44cbd3])
export const moods=Object.freeze(['watch','puzzled','focus','fly','alert','seat','proud','sleep','charge','wake','test','coast'])
const saturate=t=>Math.max(0,Math.min(1,t))
export const ease=t=>{t=saturate(t);return t*t*t*(10+t*(-15+6*t))}
const glide=(t,l,h)=>ease((t-l)/(h-l))
const window=(t,l,m,n,h)=>glide(t,l,m)*(1-glide(t,n,h))
// A presentation cycle in the existing deck view. With the panels shut,
// every external manipulator, including the pincers, is below the skin.
// Park fingers before closing. Never vary the volume of a wrist or hook.
export const cycleTime=18
export function berthMotion(t,reduced=false){
 const a=reduced?8:((t%cycleTime)+cycleTime)%cycleTime
 const unroll=window(a,.46,2.79,13.41,15.93)
 const feed=window(a,2.8,5.16,11.09,13.38)
 const shut=window(a,5.22,6.16,10.02,11.02)
 const settle=window(a,5.37,6.77,9.7,10.83)
 const sleep=window(a,7.31,7.66,9.06,9.49)
 return {unroll,feed,shut,settle,sleep,t:a}
}
// Body acting lives only in the existing wingtip portrait and the
// post-flight shot. Flight and progress use their own clocks.
// Crossfades lead the pixel changes slightly, like a physical gesture.
export function portraitMotion(t,finished=false,still=false){
 const phase=still?0:((t%16)+16)%16
 const q=phase*Math.PI/8
 const curious=finished?0:window(phase,1.72,2.9,3.934,4.867)
 const surge=finished?0:window(phase,4.23,5.679,6.313,7.931)
 const drift=finished?0:window(phase,7.89,8.89,9.326,10.447)
 const yawn=finished?0:window(phase,10.32,12.245,13.678,14.432)
 const proud=finished?1:0
 const tilt=.021*Math.sin(2*q)+.172*curious-.172*surge-.156*drift+.229*yawn+.069*proud
 const nod=.104*yawn-.057*surge-.041*curious-.054*proud
 return {phase,curious,surge,drift,yawn,proud,tilt,nod}
}
// Momentary glints travel along an otherwise black scanner slit.
// The viewer's camera index never selects a success or a fault.
export const probeGain=t=>window(((t+1.238)%7.76+7.76)%7.76,1.174,1.326,1.405,1.758)
const primary=k=>{
 const d=k.berth
 if(k.error||k.over||k.fast)return 'alert'
 if(k.complete)return 'proud'
 if(k.wrench){
   if(k.status==='release')return 'test'
   if(k.status==='coast')return 'coast'
   if(k.aligned||k.ready)return 'seat'
   return 'focus'
 }
 if(d&&d.settle>.68)return d.sleep>.24?'sleep':'charge'
 if(d)return d.t>=10&&d.unroll>.15?'wake':'watch'
 if(k.status==='stowed'){
   if(Number.isFinite(k.wake))return k.wake<.11?'sleep':k.wake<.79?'wake':'fly'
   if(Number.isFinite(k.reserve)&&!k.brief)return 'watch'
   const beat=k.acting?.phase??k.tick%16
   return beat<2?'watch':beat<5?'puzzled':beat<7?'fly':beat<10?'wake':beat<12?'coast':beat<14?'sleep':'wake'
 }
 if(k.status==='test'||k.status==='return')return 'test'
 if(k.locked||k.service||k.status==='brake')return 'focus'
 if(k.ready)return 'seat'
 if(k.live&&k.speed>.24)return 'fly'
 return 'puzzled'
}
export function expression(k){
 const mood=primary(k)
 const t=k.berth?.t??k.acting?.phase??k.tick??0
 const period=k.berth?6:k.acting?16/3:5.782
 const beat=((t+.533)%period+period)%period
 const blink=!k.steady&&!k.service&&!k.error&&mood!=='sleep'&&
   (beat>=1.937&&beat<2.044||beat>4.76&&beat<=4.86||beat>4.989&&beat<=5.075)
 const power=mood==='sleep'?.372:mood==='wake'?.825:1
 const peek=!k.steady&&['watch','puzzled','fly','sleep'].includes(mood)
 const look=Math.sin((k.berth?Math.PI/3:k.acting?Math.PI/4:.918)*t)
 const shift=peek&&!blink&&mood!=='sleep'?(look>.77?1:look<-.81?-1:0):0
 return {mood,blink,shift,power,probe:k.steady?0:probeGain(k.berth?(t+.84)*7.76/9:k.acting?(t+1.04)*7.76/8:t)}
}
export function glyph({mood,blink=false,shift=0}){
 const cells=new Map()
 const amber=mood==='alert',color=amber?3:mood==='proud'||mood==='charge'?4:mood==='seat'?5:mood==='sleep'?6:1
 function dot(x,y,c=color){cells.set(x+64*y,[x,y,c])}
 function line(x,y,a,b,c=color){
   const n=Math.max(1,Math.abs(a-x),Math.abs(b-y))
   for(let i=0;i<=n;i++)dot(x+Math.round((a-x)*i/n),y+Math.round((b-y)*i/n),c)
 }
 for(const s of [-1,1]){
   const x=s*5+shift
   const at=(i,y)=>dot(x+i*s,y)
   const run=(i,j,y)=>line(x+s*i,y,x+s*j,y)
   const drop=(i,y0,y1)=>line(x+s*i,y0,x+s*i,y1)
   // Three apricot pixels per cheek and a small raised centre pixel.
   line(s*8,0,s*10,0,2);dot(s*9,1,2)
   if(blink||mood==='sleep'){
     run(-1,2,3);at(3,4)
     if(mood==='sleep')at(-2,4)
   }else if(mood==='proud'||mood==='charge'){
     at(-2,3);at(-1,4);run(0,1,5);at(2,4);at(3,3)
   }else if(mood==='puzzled'||mood==='wake'){
     run(0,1,2);run(0,1,5);drop(-1,3,4);drop(2,3,4)
     if(mood==='puzzled'){run(-1,0,s<0?8:7);at(1,s<0?9:8);at(2,s<0?9:8)}
   }else if(mood==='coast'){
     run(-1,2,4);run(-1,2,3)
   }else{
     drop(0,2,mood==='fly'?6:5);drop(1,2,mood==='fly'?6:5)
     if(mood==='focus'||mood==='seat'){
       run(-2,-1,7);at(0,8);at(1,9)
     }
     if(amber){run(-2,-1,9);at(0,8);at(1,8)}
     if(mood==='test'){run(-2,0,7);at(1,8)}
   }
 }
 switch(mood){
   case 'alert':
     for(let i=-3;i<=3;i++)dot(i,Math.abs(i)%2?0:1)
     for(const [x,y] of [[9,6],[9,5],[8,4],[9,4],[10,4],[9,3]])dot(x,y,1)
     break
   case 'puzzled':case 'wake':
     line(-1,1,1,1);line(-1,-1,1,-1);dot(-1,0);dot(1,0);break
   case 'fly':case 'proud':
     line(-2,1,2,1);dot(-2,0);dot(2,0);line(-1,-1,1,-1);break
   case 'watch':case 'focus':case 'coast':
     line(-1,0,1,0);break
   default:
     line(-1,-1,1,-1);dot(-2,0);dot(2,0)
 }
 return Array.from(cells.values())
}
export function ledgerFace(k,sig){
 const face=expression(k)
 const energy=k.status==='stowed'&&Number.isFinite(k.reserve)
 const measure=k.wrench&&k.locked
 // Eight discrete segments at the inside top edge of the visor. Only
 // show a readout when there is actual telemetry to put in it.
 return {...face,scale:(energy||measure)?sig.ring:null,source:energy?'charge':measure?'torque':''}
}
