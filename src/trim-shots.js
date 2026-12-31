import * as T from 'three'
import {vec} from './rig.js'
import {bound,mix,ramp,rad} from './flight.js'
import {command,hz,pose,holdTicks,jetPower} from './trim.js'
import {reference,solarDisc,dawnActuators} from './horizon.js'
import {nozzles} from './tern-drive.js'

const jets=nozzles()
export function trimScene(k,reduce=false){
 const {s,camera,free}=k.trim
 const phase=.348+.62*bound(s.ticks/(23*hz)),p=pose(s)
 const frame=s.contact?530+166*bound((s.ticks-s.contact)/holdTicks):mix(340,530,1-bound(s.gap/13.2))
 return {phase,...dawnActuators(phase),day:solarDisc(phase),extension:0,extensionFin:0,racks:[],
    limen:{frame,camera:4+camera,rail:!free,steady:reduce,tilt:0,clean:k.clean,command:command(s,p),
      trim:{camera,mode:s.mode,ticks:s.ticks,gas:s.gas,bank:k.trim.bank||0,free:!!free,burns:jets.map(j=>jetPower(s,j)),stage:!!s.contact,
        signal:s.end&&s.end!=='ok'?-1:s.contact?2:p.offset<=.095&&p.angle<=.78?1:0}}}
}
// Match the side console or the bottom console. Compute the projection
// offset and the visible gate in the same pixel space.
export function trimSpace(w,h,clean=false){
 if(clean)return {dx:0,dy:0,room:w/h,tall:1}
 const side=w>h&&(w>=780||h<=550)
 if(side){
    const slim=h<=550
    const right=slim?bound(.44*w,240,332)+18:bound(.304*w,302,398)+bound(w*.028,14,48)+8
    return {dx:-right*.5,dy:slim?0:2,room:(w-right)/h,tall:bound(1-(slim?111:196)/h,.56,.986)}
 }
 const base=Math.min(338,h*.538)
 const top=h<680?99:127
 const height=h-base-top
 return {dx:0,dy:(top-base)*.5,room:.98*w/h,tall:Math.max(.185,height/h)}
}
const orientation=vec(-1,.292,-.257).normalize()
export function trimSky(){
 const pos=orientation.clone()
 return {frame:reference(pos,vec(),-.195,-.024),azimuth:-.144}
}
export function trimShot(k,aspect,clean,w,h,nose){
 const c=k.command,t=k.trim
 const {room,tall}=trimSpace(w||aspect*720,h||720,clean)
 const attitude=new T.Quaternion().setFromEuler(new T.Euler(c.shipRX,c.shipRY,0))
 const seal=vec(c.shipX,c.shipY,nose+c.shipZ)
 const fixed=vec(c.x,c.y,nose+c.z)
 const mounted=p=>p.applyQuaternion(attitude).add(seal)
 // Near the last hold, come in just far enough to see the spring claws.
 const approach=k.steady?0:ramp(3.08,.23,c.gap)
 function orbit(dir,aim,width,height,angle){
   const spread=Math.max(width/room,height/tall)
   const distance=Math.max(8.2,Math.min(84,spread/(2*Math.tan(angle*rad/2))))
   const fov=2*Math.atan(spread/(2*distance))/rad
   return {pos:dir.clone().setLength(distance).add(aim),look:aim,fov}
 }
 switch(t.camera){
    case 1:{
       // Flight camera on an external standoff above the equipment rail.
       const pos=mounted(vec(.16,6.19,16.25)),look=fixed.clone().add(vec(0,1.56,0))
       const r=Math.max(1,.83/room,.557/tall)
       return {pos,look,fov:2*Math.atan(Math.tan(25*rad)*Math.min(2.42,r))/rad}
    }
    case 2:{
       // Boresight of the +Y camera. The housing is a real mesh at
       // y=2.566 m, at the top of the forward seal. Its field follows
       // the ship even when the capture head moves independently.
       const pos=mounted(vec(0,2.566,.759))
       const look=mounted(vec(0,2.566,.759-c.gap-1.07))
       return {pos,look,fov:Math.min(102,61+23*ramp(2.56,.37,c.gap)+12*(1-tall))}
    }
    case 3:{
       const dir=vec(.783,.342,.273)
       const point=fixed.clone().lerp(seal,.49)
       point.y+=.57
       return orbit(dir,point,c.gap+11.68,7.35,33)
    }
    default:{
       const point=fixed.clone().lerp(seal,.54)
       point.z+=mix(3.69,.13,approach)
       point.y+=.34
       return orbit(orientation,point,c.gap+mix(25.96,11.73,approach),mix(11.57,7.425,approach),31.6)
    }
 }
}
