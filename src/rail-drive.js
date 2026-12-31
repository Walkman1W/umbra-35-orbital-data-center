// R-35 / 39. The fixed datum on the roof is at the running surface,
// just starboard of the radio masts. Increasing s moves aft (-world Z).
// Coordinates are SI. Angles leaving this module are always radians.
import * as T from 'three'
import {mix,bound,ramp,rad} from './flight.js'
import {vec} from './rig.js'
import {nose} from './firstlight.js'
export const way={x:1.704,y:3.92,gauge:.870,bay:7.48,first:8.74,low:8.151,high:54.18,
 wheel:.117,keeper:.041,truck:.721,pivot:.816,boom:.538,fore:.753,lens:.108,stem:.310,glass:.2044,
 ir:1.21,top:-.097}
export const carParts={
 RailSection:13,RailReader:7,RailThermal:6,RailBuffer:2,RailTread:4,RailFollower:16,RailClaw:4,RailBody:1,
 RailTurret:1,RailBoom:1,RailFore:1,RailWrist:1,RailHead:1,RailGlass:1
}
export const bayS=i=>way.first+way.bay*i
export const carAt=s=>vec(way.x,way.y,nose-s)
export const targetAt=i=>carAt(bayS(i)).add(vec(way.ir,way.top,0))
const M=T.Matrix4
const tr=(x=0,y=0,z=0)=>new M().makeTranslation(x,y,z)
const step=v=>tr(v.x,v.y,v.z)
const yaw=a=>new M().makeRotationY(a)
const roll=a=>new M().makeRotationX(a)
const pitch=a=>roll(-a)
const at=(base,x,y,z)=>base.clone().multiply(tr(x,y,z))
const bolt=(at,j)=>vec().setFromMatrixColumn(at,j)
const pos=at=>bolt(at,3)
const supports={
 RailSection:Array.from({length:13},(_,i)=>step(carAt(bayS(i/2)))),
 RailReader:Array.from({length:7},(_,i)=>step(targetAt(i))),
 RailThermal:Array.from({length:6},(_,i)=>step(carAt(bayS(i+.5)))),
 RailBuffer:[step(carAt(6.871)).multiply(yaw(Math.PI)),step(carAt(55.489))]
}
export const stow={az:82*rad,lift:130*rad,reach:-14*rad,pan:48*rad,tilt:-6*rad}
const survey={az:90*rad,lift:74*rad,reach:-14*rad}
const pair=(a,b,t)=>a+(b-a)*bound(t)
function mount(s,{az,lift,reach}){
 const body=step(carAt(s))
 const turret=at(body,0,way.pivot,0).multiply(yaw(az))
 const boom=turret.clone().multiply(pitch(lift))
 const fore=at(boom,0,0,way.boom).multiply(pitch(reach-lift))
 const anchor=pos(at(fore,0,0,way.fore))
 return {body,turret,boom,fore,anchor}
}
// Exact yaw correction for the visible camera, 108 mm left of the wrist
// centreline. Solve the forward intersection, not the mirror solution.
export function aimFor(s,target,rig=survey){
 const {anchor}=mount(s,rig)
 const v=target.clone().sub(anchor)
 const ground=Math.hypot(v.x,v.z)
 const horizontal=Math.sqrt(Math.max(0,ground*ground-way.lens*way.lens))
 const pan=Math.atan2(v.x,v.z)+Math.atan2(way.lens,horizontal)
 const tilt=Math.atan2(v.y,horizontal)
 return {pan,tilt,range:Math.hypot(horizontal,v.y)-way.stem-way.glass,reachable:ground>way.lens}
}
export function railCommand(s,bay=0,arm=0,da=0,de=0){
 const t=bound(arm),aim=aimFor(s,targetAt(bay))
 return {s,az:pair(stow.az,survey.az,t),lift:pair(stow.lift,survey.lift,t),
   reach:pair(stow.reach,survey.reach,t),
   pan:pair(stow.pan,bound(aim.pan+da,-.64,3.46),ramp(.187,.98,t)),
   tilt:pair(stow.tilt,bound(aim.tilt+de,-1.433,.376),ramp(.313,1,t))}
}
export function carPose(command){
 const {s,pan,tilt}=command
 const {body,turret,boom,fore,anchor}=mount(s,command)
 const wrist=step(anchor).multiply(yaw(pan)).multiply(pitch(tilt))
 const head=at(wrist,0,0,way.stem)
 const pupil=at(head,-way.lens,0,.192)
 const sensor=pos(at(head,-way.lens,0,way.glass))
 const dirs=bolt(head,2),right=bolt(head,0),up=bolt(head,1)
 const spin=roll(-(s-way.first)/way.wheel),pinch=roll((s-way.first)/way.keeper)
 const tread=[],followers=[],claws=[]
 // +Y and -Y tangency mean opposite signs on the two running faces.
 for(const i of [-1,1])for(const j of [-1,1]){
   const keel=at(body,i*way.gauge/2,0,j*way.truck)
   tread.push(at(keel,0,way.wheel,0).multiply(spin))
   claws.push(keel)
   for(const side of [-1,1])for(const u of [-.061,.044]){
      followers.push(at(keel,side*.064,-.097,u).multiply(pinch))
   }
 }
 return {anchor,sensor,dirs,right,up,joints:{
   ...supports,RailTread:tread,RailFollower:followers,RailClaw:claws,RailBody:[body],RailTurret:[turret],
   RailBoom:[boom],RailFore:[fore],RailWrist:[wrist],RailHead:[head],RailGlass:[pupil]
 }}
}
// Sensor residual in normalized pinhole coordinates, usable for a sight
// and for radiometric fall-off without a dependency on the player's view.
export function sensorError(pose,target){
 const v=target.clone().sub(pose.sensor),z=v.dot(pose.dirs),range=v.length()
 const x=v.dot(pose.right),y=v.dot(pose.up)
 return {x,y,z,range,angle:Math.atan2(Math.hypot(x,y),z)}
}
