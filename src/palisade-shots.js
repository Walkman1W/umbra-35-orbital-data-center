import {vec} from './rig.js'
import {ramp} from './flight.js'
import {dawnActuators,solarDisc} from './horizon.js'
import {dawnShot} from './shots.js'
import {primeShot} from './prime-shots.js'
import {mountPoint} from './palisade-frame.js'

export const plateCuts=[1,85,164,248,332,436,515,611]
export const plateStills=[42,123,205,296,381,479,570,680]
export const plateTitles=[
  ['前环','Collar'],['检修口','Panel 07'],['回收','Recover'],['回液','Return'],
  ['供液','Supply'],['搭扣','Clamps'],['复压','Refill'],['全景','Dawn']
]
export const plateEye=k=>k.rail?plateCuts.findLastIndex(v=>v<=Math.max(1,k.frame)):k.camera
export function plateTrack(f){
 const a=ramp(251,309,f)*(1-ramp(448,479,f))
 const b=ramp(338,393,f)*(1-ramp(400,431,f))
 return {turn:[a,b],level:3*(1-ramp(177,236,f)+ramp(524,596,f))}
}
export const platePhase=f=>.472+.388*ramp(-74,737,f)
export function plateFrame(k,reduce=false,photo=false,d=0,tilt=0,preset=-1){
 const frame=k.frame,phase=photo?d:platePhase(frame)
 const camera=photo&&preset>=0?preset:plateEye(k)
 return {phase,day:solarDisc(phase),...dawnActuators(phase),palisade:{frame,camera,rail:k.rail&&!photo,
    steady:reduce,tilt:photo?tilt:0,clean:k.clean,...plateTrack(frame)}}
}
export function plateShot(k,aspect,clean=true,w,h){
 if(k.prime)return primeShot(k,aspect,clean,w,h)
 const j=k.camera
 const u=ramp(plateCuts[j],plateCuts[j+1]||720,k.frame)
 const q=k.rail&&!k.steady?u-.5:0
 let pos,look,fov
 const set=(p,t,v)=>{pos=mountPoint(...p);look=mountPoint(...t);fov=v}
 switch(j){
   case 0:
     pos=vec(11.180449+1.89*q,5.342425+.39*q,43.851803-2.56*q)
     look=vec(4.073885+.82*q,.271544+1.03*q,29.430919-1.937*q)
     fov=26.689632
     break
   case 1:
     // Sweep a little behind the cover and then look down on both lines.
     set([-.424+.73*q,-.156+.54*q,2.39-.31*q],[.055,-.057,.197],34.6)
     break
   case 2:set([.209+.17*q,-.646+.19*q,.922-.14*q],[.32,-.312,.182],29);break
   case 3:set([.105-.39*q,-.225+.079*q,.936+.114*q],[-.123,-.127,.293],25);break
   case 4:set([.335-.52*q,-.618+.172*q,.996+.197*q],[.119,-.275,.303],24);break
   case 5:set([-.265+.186*q,.294+.31*q,1.071-.148*q],[-.034,.356+.202*q,.306],25);break
   case 6:set([.176-.277*q,-.828+.251*q,1.429+.37*q],[.006,-.172,.273],31.75);break
   default:return dawnShot('vista',aspect,k.rail&&!k.steady?.621+.646*q:null,true,true)
 }
 // A longer working distance in portrait preserves the moving tab tips.
 const space=Math.max(1,(j===0?1.395:j===1?1.381:j===6?1.315:1.025)/aspect)
 pos.sub(look).multiplyScalar(space).add(look)
 if(!clean){
   const gain=j===0?1.11:j===1?1.175:1.12
   fov=360/Math.PI*Math.atan(Math.tan(Math.PI*fov/360)*gain)
 }
 return {pos,look,fov}
}
