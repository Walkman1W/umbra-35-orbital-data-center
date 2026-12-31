// Chapter 4 / last 2.525 m of the manipulator's approach.
// A bounded velocity servo in the socket frame. +v is towards the tray.
// These are worksite game values, independent of orbit propagation.
import {bound,mix,ramp} from './flight.js'
export const stroke=2.525,tickRate=120,seatHeight=.020,band=.007
export const speeds=[0,.024,.56,-.092]
export const masses={ai:1360,cell:1660,cool:1210,laser:1030}
export const force=548
export function newSlide(){return {
 gap:stroke,v:0,gear:0,elapsed:0,fraction:0,go:false,slow:false,
 guard:false,taps:0,stops:0,help:false,notice:'',success:false
}}
const accel=item=>force/(masses[item]??masses.ai)
export function predictStop(s,item){
 return s.gap-s.v*Math.abs(s.v)/(2*accel(item))
}
export function inRange(s){
 return !!s&&Math.abs(s.gap-seatHeight)<=band+1e-9
}
export function seated(s){return inRange(s)&&s.v===0&&!s.guard&&s.gear===0}
export function rateGrade(s){
 return !s.success?0:1+Number(!s.stops)+Number(!s.stops&&Math.abs(s.gap-seatHeight)<=.00200001)
}
export function suggestion(s,item){
 if(s.guard)return 3
 if(seated(s))return 0
 const coast=predictStop(s,item)
 if(coast>seatHeight+.27)return 2
 if(s.v<0&&coast>seatHeight-.007)return 0
 if(s.v>0&&coast<seatHeight+.005)return 0
 if(coast<seatHeight-band)return 3
 return 1
}
export function change(s,k){
 if(s.success||!Number.isInteger(k)||!(k in speeds))return false
 // A protective stop requires positive retraction before a new descent.
 if(s.guard&&k!==3){s.notice='raise';return false}
 if(s.gear!==k)s.taps++
 s.gear=k;s.notice=''
 s.go=k!==0||s.v!==0
 return true
}
export function strokeStep(s,item,seconds){
 if(!s.go||s.success||!(seconds>0)||!Number.isFinite(seconds))return
 const total=s.fraction+seconds*tickRate
 const n=Math.min(1200,Math.floor(total+1e-8))
 s.fraction=bound(total-Math.floor(total+1e-8))
 const step=1/tickRate,limit=accel(item)
 for(let i=0;i<n&&s.go;i++){
   const desired=speeds[s.gear],dv=desired-s.v
   const t=Math.min(step,Math.abs(dv)/limit)
   const end=Math.abs(dv)<=step*limit+1e-12?desired:s.v+Math.sign(dv)*t*limit
   s.gap-=t*(s.v+end)*.5+(step-t)*end
   s.elapsed++
   s.v=end
   if(s.gap<=0){
     s.gap=0;s.v=0;s.go=false;s.gear=0
     s.stops++;s.guard=true;s.notice='stop'
   }else if(s.gap>=stroke&&s.v<0){
     s.gap=stroke;s.v=0;s.gear=0;s.go=false;s.notice='top'
   }else if(s.gear===0&&s.v===0)s.go=false
   if(s.gap>=.033)s.guard=false
 }
}
export function catchLoad(s){
 if(s.success)return false
 if(!seated(s)){
    s.notice=s.guard?'raise':s.v!==0||s.gear!==0?'hold':'miss'
    return false
 }
 s.success=true;s.notice='';s.go=false
 return true
}
export function resumeSlide(v){
 if(!v||typeof v!=='object'||!Number.isFinite(v.gap)||v.gap<0||v.gap>stroke||
  !Number.isFinite(v.v)||v.v<speeds[3]||v.v>speeds[2]||!Number.isInteger(v.gear)||!(v.gear in speeds))return null
 const s=newSlide()
 for(const k of ['elapsed','stops','taps'])if(Number.isSafeInteger(v[k])&&v[k]>=0&&v[k]<=1e8)s[k]=v[k]
 for(const k of ['slow','help'])s[k]=v[k]===true
 Object.assign(s,{gap:v.gap,v:v.v,gear:v.gear,guard:v.gap<.033&&(v.guard===true||v.gap===0)})
 if(s.guard&&s.gear!==3){s.v=0;s.gear=0}
 s.success=!!v.success&&seated(s)
 return s
}

export const armStations=[10.38,3.92,-2.54]
// The load transfers to all four pawls before opening. The wrist never
// lifts a partially engaged finger through the mushroom-shaped flange.
export function manipulator(op){
 const which=op?.installed?.length??-1
 const holds=which>=0&&which<2&&!!op.item
 const u=holds&&op.locked?bound(op.action):0
 const slot=armStations[holds?which:0]
 const drop=ramp(.016,.491,u),lock=ramp(.499,.621,u),release=ramp(.64,.799,u),lift=ramp(.813,1,u)
 const down=holds?op.slide?.gap??stroke:0
 const height=holds?3.125+down*(1-drop):4.33
 const x=holds?op.x*(1-drop):1.35
 const z=slot+(holds?op.z*(1-drop):0)
 const y=height+2.8+1.75*lift
 const angle=holds?op.yaw*(1-drop)*Math.PI/180:0
 return {which,holds,u,slot,x,y,z,height,angle,drop,lock,release,lift,opening:holds?release:1}
}
export const latchTime=op=>op?.slide?.success?3.45:4.35
export const jawAngle=.371
export const anchor=[-3.35,3.47,3.92]
export const trackOffset=(j,amount)=>[j*mix(2.336,2.216,amount),.383]
