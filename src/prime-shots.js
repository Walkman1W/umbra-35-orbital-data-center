import {mountPoint,devices,latchPose} from './palisade-frame.js'
import {dawnActuators,solarDisc} from './horizon.js'
import {bound,rad} from './flight.js'
import {trimSpace} from './trim-shots.js'
import {dawnShot} from './shots.js'
import {hz,plans,duties} from './prime.js'

export function primeScene(k,reduce=false){
 const {s,camera,free}=k.prime
 const phase=.598+.28*bound(s.ticks/(24*hz))
 const turn=s.locks.map(l=>l.x)
 return {phase,...dawnActuators(phase),day:solarDisc(phase),load:100*duties[s.duty],extension:1,extensionFin:1,
   palisade:{frame:1+Math.min(719,Math.round(.4*s.ticks)),camera:[6,3,4,7][camera],rail:!free,tilt:0,clean:k.clean,steady:reduce,
    turn,level:3*s.p,prime:{camera,mode:s.mode,ticks:s.ticks,limit:plans[s.mode].limit,heat:s.heat,pressure:s.p,duty:s.duty,
      flow:s.flow,tank:s.tank,status:s.phase,latches:s.locks.map(l=>l.phase),end:s.end,stars:s.stars}}}
}
export function primeSpace(w,h,clean=false){
 const a=trimSpace(w,h,clean)
 if(!clean&&w<=h){
    const top=h<680?110:124
    const base=(h<=646||w<360?249:278)+53
    a.tall=Math.max(.166,(h-top-base)/h)
    a.dy=(top-base)*.5
 }
 return a
}
export function primeShot(k,aspect,clean,w,h){
 const {room,tall}=primeSpace(w||aspect*720,h||720,clean)
 const i=k.prime.camera
 if(i===3){
    const view=dawnShot('vista',Math.max(.32,room/tall),null,true,true)
    const ang=view.fov*rad
    view.fov=Math.min(105,2/rad*Math.atan(Math.tan(ang/2)/tall))
    return view
 }
 const slot=i===1?0:1
 const [x,y]=devices[slot]
 const look=i===0?mountPoint(.019,-.19,.29):mountPoint(x+.037,y-.011,.301)
 const pos=i===0?mountPoint(-.224,-.545,1.332):mountPoint(x+(slot?.32:-.248),y-.23,.997)
 const spread=i===0?Math.max(.876/room,.564/tall):Math.max(.431/room,.347/tall)
 const dir=pos.clone().sub(look)
 const distance=Math.max(dir.length(),spread/1.43)
 pos.copy(dir.setLength(distance)).add(look)
 return {pos,look,fov:2/rad*Math.atan(spread/(2*distance))}
}
export function tabPoint(i,turn){
 const [x,y,z]=devices[i],{angle,lift,slide}=latchPose(turn)
 return mountPoint(x+Math.sin(angle)*(.122+lift),y+slide-.049,z+Math.cos(angle)*(.122+lift))
}
export function primeMarkers(k,cam,w,h){
 if(!k.rail||k.clean||k.prime.camera!==0)return
 for(let i=0;i<2;i++){
   const el=document.getElementById('pmLatch'+i)
   if(!el)continue
   const ndc=tabPoint(i,k.turn[i]).project(cam)
   el.style.transform=`translate(${.5*w*(ndc.x+1)}px,${.5*h*(1-ndc.y)}px)`
 }
}
