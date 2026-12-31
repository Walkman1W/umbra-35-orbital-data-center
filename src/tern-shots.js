import {vec} from './rig.js'
import {ramp} from './flight.js'
import {dawnActuators,solarDisc,reference} from './horizon.js'
import {fromTern} from './tern-drive.js'
export const ternCuts=[1,78,164,252,329,397,484,635]
export const ternStills=[43,137,207,281,352,447,564,687]
export const ternTitles=[
 ['分离','Release'],['导航镜','Navigator'],['识别码','Call sign'],['管线','Umbilical'],
 ['金毯','Blanket'],['制动','Braking'],['燕鸥','Tern'],['舱门','Seal']
]
export const ternEye=k=>k.rail?ternCuts.findLastIndex(t=>t<=Math.max(1,k.frame)):k.camera
export const ternPhase=f=>.235+.394*ramp(1,421,f)+.165*ramp(422,720,f)
export function ternFrame(k,reduce=false,photo=false,d=0,tilt=0,preset=-1){
 const frame=k.frame,phase=photo?d:ternPhase(frame)
 const camera=photo&&preset>=0?preset:ternEye(k)
 return {phase,day:solarDisc(phase),...dawnActuators(phase),tern:{frame,camera,rail:k.rail&&!photo,steady:reduce,
   tilt:photo?tilt:0,clean:k.clean}}
}
const position=(x,y,z)=>fromTern(x,y,z)
export function ternShot(k,aspect,clean=true){
 const j=k.camera,f=k.frame
 const t=ramp(ternCuts[j],ternCuts[j+1]||720,f)
 const q=k.rail&&!k.steady?t-.5:0
 let pos,look,fov
 const set=(p,c,v)=>{pos=position(...p);look=position(...c);fov=v}
 switch(j){
  case 0:set([10.6-6.8*q,8.22+2.63*q,25.4-3.72*q],[0,.25,9.3+q],29);break
  case 1:set([1.49+.75*q,3.91+.21*q,-1.38],[.05,2.509,1.052],24);break
  case 2:set([7.19+q*.48,6.514-.692*q,6.311+q*2.2],[2.371,2.43,8.238],32);break
  case 3:set([1.533+q*.349,6.6,5.174+q*4.54],[0,3.483,7.328+q*4.537],28.3);break
  case 4:set([5.14+q*1.9,4.124-q*1.46,7.92-.73*q],[2.504,2.31,6.476],30);break
  case 5:set([1.847+q*.931,5.142+q*.461,.41],[.011,4.042,3.752],23);break
  case 6:{
    pos=vec(-.285017+4.21*q,.0908056+1.57*q,54.6700917+5.73*q)
    look=vec(-.285017+1.22*q,.0908056+.5*q,0)
    fov=10
    break
  }
  default:set([.953-3.397*q,1.331+1.507*q,-10.483-3.402*q],[.11,0,.347],34)
 }
 const ratio=Math.max(1,(j===6?1.772:j===0?1.59:j===2?1.28:1.012)/aspect)
 const portrait=1-ramp(.577,1.51,aspect)
 // At 10 degrees, stepping back four times puts every detail far from
 // the eye. Widen the gate in portrait instead, keeping orbit sensitivity.
 if(j===6)fov=360/Math.PI*Math.atan(Math.tan(Math.PI*fov/360)*ratio)
 else pos.sub(look).multiplyScalar(ratio).add(look)
 if(!clean){
   const ease=j===6?.13:j===0?.11:.06
   fov=360/Math.PI*Math.atan(Math.tan(Math.PI*fov/360)*(1+ease*(1-portrait*.716)))
 }
 return {pos,look,fov}
}
export function ternSky(aspect,tilt=0){
 const q=1-ramp(.64,1.554,aspect)
 const {pos,look}=ternShot({frame:564,camera:6},aspect)
 const frame=reference(pos,look,tilt+.174,.031-.012*q)
 return {frame,azimuth:-.154+.024*q}
}
