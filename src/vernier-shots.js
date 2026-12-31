import {vec} from './rig.js'
import {crossTake} from './cross-track.js'
import {reference,dawnActuators} from './horizon.js'
import {position,outer,datum} from './vernier-drive.js'
import {rad,bound,ramp} from './flight.js'
export const heroBearing=datum-Math.PI/2
const zen=vec(0,1,0)
const asWorld=([u,v,h],a=datum)=>vec(u*Math.sin(a)+h*Math.cos(a),-u*Math.cos(a)+h*Math.sin(a),-v)
const around=(a=datum)=>vec(outer*Math.cos(a),outer*Math.sin(a),position)
const at=(v,a)=>asWorld(v,a).add(around(a))
const E=[-1.744017,-.487902,1.802363],C=[.041884,.079793,.069299],U=[-.1587095,.97495285,.1558147]
export const vernierCuts=[1,91,175,265,339,440,523,635]
export const vernierStills=[47,133,231,309,394,488,588,688]
export const vernierEye=k=>k.rail?vernierCuts.findLastIndex(t=>t<=Math.max(k.frame,1)):k.camera
export const vernierTitles=[
 ['艉舱','Aft drum'],['卡扣','Latch'],['绕组','Coils'],['滚子','Rollers'],
 ['线束','Braid'],['读头','Sensor'],['晨光','First sun'],['共轴','Axle']
]
// A service check, independent of the attitude solution in a live pass.
// Accelerate out of rest, sweep over the datum, then settle into hold.
export const inspectionRoll=f=>-5.625+5.88*ramp(33,686,f)
export function vernierFrame(k,reduce=false,photo=false,d=0,tilt=0,preset=-1){
 const frame=k.frame,phase=photo?d:(frame-1)/720,bus=inspectionRoll(frame)
 const camera=photo&&preset>=0?preset:vernierEye(k)
 return {phase,bus,deck:-bus,...dawnActuators(phase),cross:{studio:true,bearing:true,program:true,camera,frame,tilt:photo?tilt:0,rail:k.rail&&!photo,
   heads:crossTake((frame-1)/24),active:frame<337?1:0,steady:reduce,clean:k.clean}}
}
const tracks=[
 [[-8,4.92,14],[-5.13,3.36,12.04],[0,.322,-1.94],[.12,.92,.01],27.9],
 [[-.782,.218,.861],[-.337,.248,1.018],[-.222,.209,.01],[.085,.998,0],24],
 [[-.454,.113,.682],[-.152,.101,.551],[-.211,.141,-.045],[-.11,.973,0],15.1],
 [[-.137,.101,.476],[-.197,.067,.381],[-.228,.095,-.05],[.203,.979,0],13.3],
 [[.775,.146,.729],[.508,.193,.587],[.312,.221,.048],[-.029,.99,.034],22.2],
 [[.112,-.284,.451],[.303,-.267,.437],[.232,-.015,.063],[-.1,1,0],31.4],
 null,
 [[-3.71,.538,4.708],[-5.71,1.801,7.411],[-.356,.039,-.096],[.124,.971,.03],25.4]
]
function tour(c){
 const j=c.camera
 const t=c.rail&&!c.steady?bound((c.frame-vernierCuts[j])/((vernierCuts[j+1]??721)-vernierCuts[j]-1)):
    (vernierStills[j]-vernierCuts[j])/((vernierCuts[j+1]??721)-vernierCuts[j]-1)
 const path=(a,b)=>a.map((x,i)=>x+(b[i]-x)*t)
 if(j===6){
    const d=t-65/111
    return {eye:E.map((x,k)=>x+[-.204,.203,-.153][k]*d),target:C.map((x,k)=>x+[.058,-.013,-.015][k]*d),up:U,lens:13}
 }
 const [a,b,target,up,lens]=tracks[j]
 return {eye:path(a,b),target,up,lens}
}
export function bearingPose(c,w,h,clean=false){
 if(c.program)c={...c,...tour(c)}
 const e=c.eye??E,t=c.target??C,a=c.anchor??heroBearing
 const pos=at(e,a),look=at(t,a),up=asWorld(c.up??U,a).normalize()
 const ray=look.clone().sub(pos).normalize()
 const right=ray.clone().cross(up).normalize()
 up.copy(right).cross(ray)
 const scale=c.zero&&!clean?zeroSpace(w,h).scale:(clean?1:1.118)*Math.max(1,1.467*h/w)
 const fov=2*Math.atan(Math.tan(.5*(c.lens??13)*rad)*scale)/rad
 return {pos,look,up,fov}
}
export function bearingSky(c){
 const {pos,look,up}=bearingPose({...c,program:false,eye:null,target:null,up:null,anchor:c.anchor??heroBearing},16,9,true)
 const ray=look.clone().sub(pos).normalize()
 const base=ray.clone().cross(zen).cross(ray).normalize()
 const roll=Math.atan2(ray.dot(base.clone().cross(up)),base.dot(up))
 return {frame:reference(pos,look,roll+(c.roll??.18)+(c.tilt??0),c.limb??-.106),azimuth:c.sun??.153}
}

// Physical clear space between the last cassette and the optical deck.
// OrbitControls measures azimuth from +Y when the polar axis is -Z.
export const standOff=3.48
export function handLimits(id){
 const wide=id===0
 return {
   minPolarAngle:rad*(wide?57:47),maxPolarAngle:rad*(wide?123:141),
   minAzimuthAngle:wide?-Infinity:rad*73,maxAzimuthAngle:wide?Infinity:rad*188,
   minDistance:wide?9:id===7?1.03:.202,
   rotateSpeed:wide?.43:id===7?.368:.209,
   zoomSpeed:wide?.671:.46,
   span:wide?1.19:id===7?.54:.217
 }
}
// This guard works on the hand camera only. Keep the sightline to the
// chosen detail when the wheel would otherwise enter the drive case.
export function guardBearing(eye,aim,shot){
 const i=shot.camera
 if(!i)return
 const aftMargin=.286+.404*ramp(4.78,5.31,Math.hypot(eye.x,eye.y))
 if(i!==7)eye.z=bound(eye.z,position-1.12,position+aftMargin)
 else eye.z=bound(eye.z,position-2.26,position+.69)
 const x=eye.x,y=eye.y
 if(x*x+y*y>=standOff*standOff)return
 let dx=x-aim.x,dy=y-aim.y
 const length=Math.hypot(dx,dy)
 if(length<1e-8){
   dx=Math.cos(heroBearing);dy=Math.sin(heroBearing)
 }else{dx/=length;dy/=length}
 const dot=dx*x+dy*y
 const extra=-dot+Math.sqrt(Math.max(0,dot*dot+standOff*standOff-x*x-y*y))
 eye.x=x+dx*extra;eye.y=y+dy*extra
}

export function zeroSpace(w,h){
 const slim=w>h&&h<=550,side=w>h&&(slim||w>=780)
 if(side){
    const deck=slim?bound(w*.47,256,352):bound(w*.31,344,410)
    const space=Math.max(145,w-deck-w*(slim?.034:.064))
    const band=h*(slim?.64:.766)
    return {dx:(space-w)/2,dy:h*(slim?.052:.024),scale:Math.max(.94,h*1.421/space,.742*h/band),space,band}
 }
 const panel=h<=621?264:h<=746?320:h<=845?368:403
 const start=h<=621?90:110
 const band=Math.max(h-panel-start-18,68)
 return {dx:0,dy:start+band*.5-h*.5,scale:Math.max(.94,1.48*h/w,.737*h/band),space:w,band}
}
