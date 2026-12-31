// SEED / 38 · Three rigid leaves per side. SI units, seconds, radians.
// Mounting the vehicle in the chase-camera basis keeps OrbitControls
// upright without rotating the sun with the player.
import * as T from 'three'
import {bound,rad,ramp,mix} from './flight.js'
import {vec} from './rig.js'
import {reference,sunlight,solarDisc,dip} from './horizon.js'
const pi=Math.PI
export const seedView={az:9.22615161,b:11.25685161,c:4.01655115,range:8.615401218,
    fov:22.93738524,x:.160367133,y:-.297264447,phase:5.8651222525}
export const seedSize={span:.636,half:.49,root:1.056,hub:.053,mid:.235,offset:.021,axle:.65,sill:-.879,limit:70*rad}
export function seedSky(tilt=0){
 return {frame:reference(vec(0,0,1),vec(),5.834046812*rad+tilt,.0566869633),azimuth:19.2231444191*rad}
}
function chase(){
 const {az:a,b,c}=seedView
 const normal=vec(Math.sin(a*rad)*Math.cos(b*rad),Math.sin(b*rad),Math.cos(a*rad)*Math.cos(b*rad))
 const right=vec(normal.z,0,-normal.x).normalize().applyAxisAngle(normal,c*rad)
 return new T.Matrix4().makeBasis(right,normal.clone().cross(right),normal).transpose()
}
const base=chase()
export const seedAxes=()=>base.clone()
const RX=k=>new T.Matrix4().makeRotationX(k),RY=k=>new T.Matrix4().makeRotationY(k),RZ=k=>new T.Matrix4().makeRotationZ(k)
const T3=(x,y,z)=>new T.Matrix4().makeTranslation(x,y,z)
const {span,root,hub,mid,offset,axle,sill,limit}=seedSize
const dot=(x,y,z)=>x.x*y+x.y*z
const floor=Math.sin(dip)
export function earthFraction(cosine,n=72){
 // Earth is a circular cap. Integrate the projected solid angle of that
 // cap on both sides of a thin, diffuse, isothermal plate. Average the
 // absolute cosine analytically in longitude before the radial sum.
 const c=Math.min(1,Math.abs(cosine))
 const step=(1-floor)/n
 let sum=0
 for(let j=0;j<n;j++){
    const u=floor+step*(j+.5),a=u*c,b=Math.sqrt((1-u*u)*(1-c*c))
    sum+=a>=b?a:2/pi*(Math.sqrt(b*b-a*a)+a*Math.asin(a/b))
 }
 return sum*step
}
let skyTable=null
export function skyShare(cosine){
 if(!skyTable)skyTable=Float64Array.from({length:513},(_,i)=>1-earthFraction(i/512))
 const t=bound(Math.abs(cosine))*512,a=Math.min(511,Math.floor(t))
 return mix(skyTable[a],skyTable[a+1],t-a)
}
export function seedOrbit(phase,tilt=0,roll=0,pitch=0,yaw=0){
 const {frame,azimuth}=seedSky(tilt)
 const pose=base.clone().multiply(RY(yaw)).multiply(RX(pitch)).multiply(RZ(roll))
 const inverse=pose.clone().transpose()
 const ray=sunlight(frame,azimuth,phase)
 const sun=ray.clone().transformDirection(inverse)
 const up=frame.up.clone().transformDirection(inverse)
 return {pose,sun,up,ray,phase,day:solarDisc(phase)}
}
export function seekSolar(sun){
 // Double-sided cells use the nearer illuminated side. The travel stop
 // is relative to deployment, never relative to the observer.
 const a=Math.atan2(sun.y,-sun.z)
 return bound(a>pi/2?a-pi:a< -pi/2?a+pi:a,-limit,limit)
}
const SB=5.670374419e-8
export function radiatorDuty(orbit,side,angle,twist=0,temp=319){
 const {up,sun,day}=orbit
 const norm=Math.cos(twist)
 const nx=side*Math.cos(angle)*norm,ny=Math.sin(angle)*norm,nz=-Math.sin(twist)
 const sky=skyShare(dot(up,nx,ny)+up.z*nz)
 const incidence=Math.abs(dot(sun,nx,ny)+sun.z*nz)
 const flux=.86*2*SB*(temp**4-(1-sky)*255**4)-.125*1361*day*incidence
 return {angle,twist,sky,incidence,watts:flux*.532*1.292}
}
export function coldAxis(orbit,side,angle){
 const {sun}=orbit
 const dot0=side*sun.x*Math.cos(angle)+sun.y*Math.sin(angle)
 const x=Math.atan(dot0/(sun.z||1e-10))
 return bound(x,-16*rad,16*rad)
}
export function seekCold(orbit,side,spindle=true){
 let top=null
 for(let j=19;j<=62;j++){
    const a=j*rad
    let q=radiatorDuty(orbit,side,a)
    if(spindle){
       const b=radiatorDuty(orbit,side,a,coldAxis(orbit,side,a))
       if(b.watts>q.watts)q=b
    }
    if(!top||top.watts<q.watts)top=q
 }
 return top
}
export function seedEnergy(orbit,solar,fins,armed=[true,true],locked=[true,true],spins=[0,0]){
 const {sun,day}=orbit
 const units=[-1,1].map((side,i)=>{
    const cosine=Math.abs(sun.y*Math.sin(solar[i])-sun.z*Math.cos(solar[i]))
    const heat=radiatorDuty(orbit,side,fins[i],spins[i])
    // Approximate active area only. Power is inhibited before a hard lock.
    const pv=armed[i]?1361*.291*.902*3*.582*.951*day*cosine:0
    return {...heat,cosine,pv,cooling:locked[i]?heat.watts:0}
 })
 return {units,watts:units[0].pv+units[1].pv,rejection:units[0].cooling+units[1].cooling}
}
export const seedParts={SeedCab:1,SeedFoil:1,SeedMask:1,SeedBarrel:1,SeedLens:1,SeedRad:2,SeedYoke:2,SeedPost:2,
  SeedBearing:2,SeedFork:2,SeedLeaf:6,SeedLink:4,SeedTongue:4}
export function seedPose(k){
 const orbit=seedOrbit(k.phase??seedView.phase,k.tilt,k.roll,k.pitch,k.yaw)
 const native=orbit.pose
 const joints={},add=(key,m)=>{(joints['Seed'+key]??=[]).push(m)}
 for(const key of ['Cab','Foil','Mask'])add(key,native)
 const optical=native.clone().multiply(T3(0,0,.949)).multiply(RY(k.pan||0)).multiply(RX(k.nod||0)).multiply(T3(0,0,-.949))
 add('Barrel',optical);add('Lens',optical)
 const solar=[],thermal=[],spins=[],latch=[],fix=[]
 const auto=k.track??0
 for(const [j,s] of [-1,1].entries()){
   const wing=bound(k.wings?.[j]??1),cold=bound(k.rads?.[j]??1)
   const sRoll=wing<1?0:bound(k.solar?.[j]??auto*seekSolar(orbit.sun),-limit,limit)
   const goal=auto?seekCold(orbit,s):null
   const target=k.cool?.[j]??(auto?mix(43*rad,goal.angle,auto):43*rad)
   const rRoll=mix(-82*rad,bound(target,19*rad,62*rad),ramp(0,.73,cold))
   const detent=coldAxis(orbit,s,43*rad)
   const swivel=(k.turn?.[j]??(auto?mix(detent,goal.twist,auto):detent))*ramp(.81,1,cold)
   const extend=.103*ramp(.66,.96,cold)
   const motion=native.clone().multiply(T3(s*axle,sill,0)).multiply(RZ(s*rRoll))
   add('Yoke',motion)
   add('Post',motion.clone().multiply(T3(0,-.0421,0)).scale(vec(1,(.0018+extend)/.05,1)))
   spins.push(swivel)
   solar.push(sRoll);thermal.push(rRoll);latch.push(wing===1);fix.push(cold===1)
   add('Rad',motion.clone().multiply(T3(0,-extend,0)).multiply(RY((j?0:pi)+s*swivel)))
   const shaft=native.clone().multiply(T3(s*root,hub,mid)).multiply(RX(sRoll)).multiply(RZ(j?0:pi))
   add('Bearing',shaft)
   const a=pi/2*(1-wing)
   let leaf=shaft.clone().multiply(RY(a))
   add('Fork',leaf)
   for(let i=0;i<3;i++){
      add('Leaf',leaf)
      if(i<2){
         // Adjacent folds alternate across the front and rear offsets.
         // Two barrels on one leaf straddle a tongue on its neighbour.
         const sign=i===0?1:-1,reverse=i===0?0:pi
         const pivot=leaf.clone().multiply(T3(span,0,offset*sign))
         add('Link',pivot.clone().multiply(RX(reverse)))
         const next=pivot.clone().multiply(RY(-2*a*sign))
         add('Tongue',next.clone().multiply(RX(reverse)))
         leaf=next.multiply(T3(0,0,-offset*sign))
      }
   }
 }
 return {joints,solar,thermal,spins,latch,fix,orbit,energy:seedEnergy(orbit,solar,thermal,latch,fix,spins)}
}
export function seedMotion(f){
 // Release the radiator keepers first. Both solar shafts are pinned until
 // the individual leaf locks engage. Sun seeking follows the proof pose.
 const open=ramp(75,298,f),trim=ramp(598,703,f)
 const settle=1-ramp(1,292,f)
 return {wings:[open,ramp(141,367,f)],rads:[ramp(26,149,f),ramp(59,174,f)],track:trim,
    pitch:.164*settle,roll:-.071*settle,yaw:-.621*settle,
    pan:.026*Math.sin(.042*(f-401))*ramp(355,395,f)*(1-ramp(408,467,f)),nod:.014*ramp(664,718,f)}
}
