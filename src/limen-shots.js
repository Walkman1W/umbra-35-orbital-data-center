import {vec} from './rig.js'
import {trimShot,trimSky} from './trim-shots.js'
import {dawnActuators,reference} from './horizon.js'
import {nose} from './firstlight.js'
import {limenTrack,anchors,tipMatrix} from './limen-drive.js'
import {bound,mix,ramp} from './flight.js'

export const limenCuts=[1,83,167,240,340,435,541,667]
export const limenStills=[55,128,205,314,402,513,637,709]
export const limenTitles=[
 ['舱门','Passage'],['油缸','Damper'],['导向瓣','Guide'],['迎日','First sun'],
 ['进港','Approach'],['入槽','Seat'],['锁钩','Pawl'],['靠泊','Moored']
]
export const limenEye=k=>k.rail?limenCuts.findLastIndex(t=>t<=Math.max(1,k.frame)):k.camera
export const limenPhase=f=>.156+.584*ramp(13,314,f)+.25*ramp(314,720,f)
export function limenFrame(k,reduce=false,photo=false,d=0,tilt=0,preset=-1){
  const frame=k.frame
  const phase=photo?d:limenPhase(frame)
  const camera=photo&&preset>=0?preset:limenEye(k)
  return {phase,...dawnActuators(phase),extension:0,extensionFin:0,racks:[],limen:{frame,camera,rail:k.rail&&!photo,steady:reduce,
    tilt:photo?tilt:0,clean:k.clean,command:limenTrack(frame)}}
}
const wide=16/9
function hero(aspect){
  const tall=1-ramp(.574,1.49,aspect)
  const pos=vec(-4.932,-.5184,13.9356).lerp(vec(-8.45,-.83,20.88),tall)
  const look=vec(.73783,-.13785,.303).lerp(vec(2.337,-.381,.196),tall)
  const fov=mix(35.076,52.8,tall)
  const ratio=Math.max(1,.55/aspect)
  pos.sub(look).multiplyScalar(ratio).add(look)
  return {pos,look,fov}
}
export function limenSky(aspect,tilt=0,trim=null){
  if(trim)return trimSky()
  const {pos,look}=hero(aspect)
  const tall=1-ramp(.65,1.5,aspect)
  return {frame:reference(pos,look,tilt+.017,-.131+.096*tall),
    azimuth:Math.min(.473,aspect*mix(.283,.406,tall))}
}
export function limenShot(k,aspect=wide,clean=false,w,h){
  if(k.trim)return trimShot(k,aspect,clean,w,h,nose)
  const i=k.camera,f=k.frame,c=k.command??limenTrack(f)
  const t=k.steady?0:bound((f-limenCuts[i])/((limenCuts[i+1]??721)-limenCuts[i]))
  const s=k.rail?t:(limenStills[i]-limenCuts[i])/((limenCuts[i+1]??721)-limenCuts[i])
  const u=s*.65+.35*ramp(0,1,s)
  let pos,look,fov
  const aim=(from,to,angle)=>{pos=vec(...from);look=vec(...to);fov=angle}
  switch(i){
   case 0:
     aim([-.174+.241*u,-.362+.311*u,1.08+5.31*u],[.043,-.057,-3.73],48.8)
     break
   case 1:{
     const seat=anchors[0].tip.clone().applyMatrix4(tipMatrix(c))
     const axis=anchors[0].base.clone().sub(seat).normalize()
     const centre=seat.addScaledVector(axis,mix(1.866,.967,u))
     aim([-1.93-.613*u,3.363-.861*u,3.241],centre.toArray(),39.9)
     break
   }
   case 2:
     aim([1.41-.894*u,1.676+.691*u,3.607],[c.x+.03,c.y+2.09,c.z+.061],34.3)
     break
   case 3:{
     ;({pos,look,fov}=hero(aspect))
     const a=(k.rail?1-ramp(230,314,f):0)
     pos.x+=a*1.41;pos.y+=a*.749;pos.z-=a*4.182
     look.x-=.39*a;look.y+=.271*a
     break
   }
   case 4:
     aim([-26.61+8.22*u,6.84-2.349*u,1.689+7.917*u],[0,.03,5.432+c.gap*.423],42.21)
     break
   case 5:
     aim([5.263-.938*u,-1.796-.87*u,2.761+c.gap*.276],
       [c.x+1.771,c.y-1.022,c.z+.134],37.6)
     break
   case 6:
     aim([-3.037,2.488+.36*u,c.z+.452-.175*u],[c.x-1.975,c.y+1.146,c.z+.041],21.43)
     break
   case 7:
     aim([-14.08-8.1*u,3.46+4.58*u,4.971+7.936*u],[0,0,2.267+1.07*u],43)
     break
  }
  let scale=i===3?1:Math.max(1,(i===4?1.698:i===0||i===7?1.26:.976)/aspect)
  if((i===4||i===7)&&aspect<1){
    // A wider portrait lens preserves the horizontal approach lanes
    // without sending the camera nearly 100 m away from the coupler.
    const gain=1+.78*(1-ramp(.575,1,aspect))
    fov=360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*gain)
    scale/=gain
  }
  if(!clean)scale*=1+(.127+.051*(aspect<1))
  pos.sub(look).multiplyScalar(scale).add(look)
  pos.z+=nose;look.z+=nose
  return {pos,look,fov}
}
