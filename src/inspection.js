// Dawn patrol. This clock owns no save data. Each scene reconstructs a
// valid take, then asks the flight renderer for the corresponding hardware.
// Times and cuts on an integer 24 Hz grid, mechanics at their native rates.
import {bound,mix,ramp} from './flight.js'
import {sequenceIndex} from './prologue.js'
import {dawnActuators,solarDisc} from './horizon.js'
import {blackStart,advanceBus,command} from './blackstart.js'
import {stepHz,playRoll} from './blanket.js'
import {arrayFrame} from './array-actions.js'
import {rebuild,perMinute} from './thermostat.js'
import {loopFrame} from './thermal-actions.js'
import {coldMotion} from './cold-actions.js'
import {flightAt,decodeFlight} from './recorder.js'
import {motePhase} from './mote.js'
import {handoff,aimHead,steer,advanceOptics,beacon} from './handoff.js'

export const patrolDuration=60
export const patrolChapters=[0,5,20,27.5,35,47.5,52.5]
export const entrances=['dispatchBoot:0','dispatchSail:0','dispatchLoop:1','dispatchRack:0','dispatchMote:1','dispatchBeam:0','sunrise']
export const patrolCuts=[
 [0,'wake'],[120,'leader'],[180,'inductor'],[242,'tape'],[302,'blanket'],[428,'deployed'],
 [480,'valve'],[562,'braid'],[606,'return'],[660,'drawer'],[728,'chip'],[778,'stow'],
 [840,'skating'],[904,'braking'],[982,'approach'],[1018,'fingers'],[1078,'clearance'],
 [1140,'acquire'],[1204,'transfer'],[1260,'horizon']
]
const marks=patrolCuts.map(v=>v[0]/24)
const impulse=[[0,1],[.2,1],[.4,1],[.56,3],[.76,3],[.96,3],[2.37,9],[10.68,1],[10.88,1],[11.08,1],[11.71,3],[19.45,9],
  [27.76,1],[27.96,1],[28.16,1],[29.94,3],[36.53,9]]
const route=decodeFlight(1,impulse)
const release=[[7,2],[12,0],[21,3],[29,0],[32.5,4]].map(([t,n])=>[stepHz*t,n])
const heat=[[7,2],[14,1],[21,4],[28,5]].map(([m,n])=>[m*perMinute,n])
const horizon=(d,phase)=>Object.assign(d,{phase,day:solarDisc(phase)},dawnActuators(phase))
export const solarClock=t=>Math.max(0,(t-5)*2.58)
export const droneClock=t=>31.98+(t-35)
export const rackClock=t=>(t-27.5)*1.08
export function inspectionFrame(rawTime,d={}){
 const seconds=bound(Number.isFinite(rawTime)?rawTime:0,0,patrolDuration)
 const chapter=sequenceIndex(seconds,patrolChapters)
 const i=sequenceIndex(seconds,marks),key=patrolCuts[i][1]
 const t=seconds-patrolChapters[chapter]
 const p=(seconds-marks[i])/((marks[i+1]??patrolDuration)-marks[i])
 const preview={inspection:true,chapter,key,seconds,index:i,p,elapsed:0}
 const shot={preview,view:'sunrise',quality:d.quality??2,stats:!!d.stats,freeze:!!d.freeze,reduce:!!d.reduce,
   focus:['collar','solar','thermal','compute','vista','network','vista'][chapter],
   film:0,load:84,panels:12,failed:false,racks:['ai','cell',''],bus:0}
 switch(chapter){
   case 0:{
     const a=blackStart()
     command(a,'clock')
     for(const [at,cmd] of [[0,'pump'],[.695,'port'],[1.354,'starboard']]){
       if(t>=at){advanceBus(a,at-a.seconds);command(a,cmd)}
     }
     advanceBus(a,t-a.seconds)
     shot.restart=a
     return horizon(shot,a.seconds/30)
   }
   case 1:{
     const q=solarClock(seconds)*stepHz
     const a=playRoll(0,release,Math.floor(q))
     if(!a.notice)a.x+=a.v*(q-a.steps)/stepHz
     const state=arrayFrame({a,clean:true,eye:[2,1,2,0,3][i-1],preview:false})
     return Object.assign(shot,state)
   }
   case 2:{
     // First a 1 -> 4 command, then the 31 min radiator isolation.
     // Interpolate the physical valve between two 2 s simulation ticks.
     const minutes=i===8?30.93+.701*t-.701*5.25:20.916+t*.181
     const ticks=minutes*perMinute,whole=Math.floor(ticks)
     const s=rebuild(1,heat,whole),after=rebuild(1,heat,whole+1)
     const state=loopFrame({s,eye:[0,1,2][i-6],clean:true,trace:false,distance:0},false)
     const next=loopFrame({s:after},false)
     state.thermo.minute=minutes
     state.thermo.valve=mix(s.valve,after.valve,ticks-whole)
     state.shade=mix(state.shade,next.shade,ticks-whole)
     return Object.assign(shot,{phase:.787},state)
   }
   case 3:{
     const age=rackClock(seconds)
     const event=age<3.24?'open':age<4.86?'fix':'close'
     const u=event==='open'?age/3.24:event==='fix'?(age-3.24)/1.62:(age-4.86)/3.24
     const motion=coldMotion(event,bound(u))
     shot.cold={stage:'work',selected:2,eye:i===10?2:0,offline:2,failed:-1,loads:[3,4,0,3],shoe:2,
       extension:event==='fix'?1:motion.extension,lever:event==='fix'?1:motion.lever,
       clean:true,reseat:motion.reseat}
     return horizon(shot,.706+.026*t)
   }
   case 4:{
     const a=flightAt(route,droneClock(seconds),[0,1,0,1,0][i-12])
     shot.mote=a
     return horizon(shot,motePhase(a))
   }
   case 5:{
     const a=handoff()
     steer(a,'play')
     const stamp=t*1.61
     const n=Math.floor(stamp*120+1e-8)
     for(let j=0;j<n;j++){
       const look=beacon(a)
       aimHead(a,look.x,look.y)
       advanceOptics(a,1/120)
       if(j===719)steer(a,'send')
     }
     shot.handoff=a
     shot.transmitting=!!a.active
     return horizon(shot,.733+t*.037)
   }
   default:return horizon(shot,mix(.487,.98,t/7.5))
 }
}

import {sailPoint,sailShot} from './array-rig.js'
import {thermalShot} from './manifold.js'
import {moteReelShot} from './mote-rig.js'
import {coldShot} from './cold-rig.js'
import {dawnReel,dawnShot} from './shots.js'
import {vec} from './rig.js'
// All moves are made in object space. Geometry, shadows and surface
// reflections pass through the normal rendering and metering chain.
export function inspectionLens(d,aspect){
 const {p,key}=d.preview
 const q=p*.464+ramp(0,1,p)*.536
 const h=q-.5
 if(d.sail){
   if(key==='leader'){
     return {pos:sailPoint(d.sail.x,[2.033-.561*q,5.186-.417*q,1.426-.543*q]),
       look:sailPoint(d.sail.x,[-.512,1.646+.312*q,-.281]),
       fov:360/Math.PI*Math.atan(Math.tan(38.8*Math.PI/360)*Math.max(1,1.29/aspect))}
   }
   const shot=sailShot(d.sail,aspect,true)
   if(key==='inductor'){
     shot.pos.x+=.307*h;shot.pos.z+=.094*h
     shot.look.y+=.018*h
   }else if(key==='tape'){
     shot.fov*=1-.095*q
   }else if(key==='blanket'){
     shot.pos.y+=.13-.204*q
     shot.pos.z+=.136-.091*q
   }
   return shot
 }
 if(d.thermo){
   const shot=thermalShot(d.thermo,aspect,true)
   if(key==='valve'){
     shot.pos.z+=.36*h
     shot.pos.y+=.233*h
     shot.fov*=1.08-.162*q
   }else if(key==='braid'){
     shot.pos.y+=.371*h;shot.pos.x+=.118*h
   }else{
     const a=dawnShot('thermal',aspect)
     a.pos.z-=6.4*q;a.look.z-=6.4*q
     a.pos.x+=1.1-1.92*q;a.pos.y-=2.67
     a.look.y-=.96
     return a
   }
   return shot
 }
 if(d.cold){
   const shot=coldShot(d.cold,aspect,true)
   if(key==='chip'){
     shot.pos.z+=.134*h
     shot.fov*=.967-.081*q
   }else{
     const dx=key==='drawer'?.98-.84*q:-.11-.82*q
     shot.pos.z+=dx
     shot.look.z+=.23*dx
   }
   return shot
 }
 if(d.mote)return moteReelShot(d.mote,aspect,key,q)
 if(key==='wake')return dawnReel(mix(.009,.188,q),aspect,true)
 if(key==='horizon')return dawnReel(mix(.481,1,q),aspect,true)
 if(key==='acquire'){
   const a=dawnShot('network',aspect)
   a.pos.x+=1.386*h;a.pos.y+=.673*h
   a.look.x+=1.26*h
   return a
 }
 const look=vec(.142+.16*h,.025,-29.613)
 const pos=vec(-1.932+.994*q,.959-.485*q,-41.965-.534*q)
 pos.sub(look).multiplyScalar(Math.max(1,1.53/aspect)).add(look)
 return {pos,look,fov:36.47}
}
