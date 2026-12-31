// Pre-pass intersatellite geometry. The same ECI reference epoch and
// KITE trajectories are used by passes.js. Distances km, angles radians.
// A light-time solution aims at the receiver's arrival position.
import {rad,bound} from './flight.js'
import {radius,orbiter} from './survey.js'
import {passes,nd,spin,latitude,horizon,dawnCross,sunrise} from './passes.js'
export const speedOfLight=299792.458
export const bearingHeight=.437,bedX=4.41,bedZ=-29.28
export const epoch=-.35,cant=12.83*rad
export const beaconLead=6
export const periodTicks=12,steps=[7,10,12]
export const epochTime=(mode,i)=>periodTicks*(i-steps[mode])-beaconLead
// Each peak position was authored in ECHO's rotating basis at peak
// elevation. Transform *both* orbital vectors back to epoch t=0 first.
const vectors=new Map(passes.flat().map(o=>[o,[horizon(...o.pole,-o.time),horizon(...o.track,-o.time)]]))
export function carrier(o,t){
 const a=nd*(t-o.time)
 const cs=Math.cos(a)*orbiter,sn=Math.sin(a)*orbiter
 const [p,f]=vectors.get(o)??[horizon(...o.pole,-o.time),horizon(...o.track,-o.time)]
 return [cs*p[0]+sn*f[0],cs*p[1]+sn*f[1],cs*p[2]+sn*f[2]]
}
export function frameBasis(t){
 const a=epoch+t*nd
 return {a,sy:Math.sin(a+cant),cy:Math.cos(a+cant),z:orbiter*Math.sin(a),y:orbiter*Math.cos(a)}
}
const star=m=>sunrise(-dawnCross(m))
export function beam(mode,id,t,head=0){
 const target=passes[mode][id]
 const {sy,cy,z,y}=frameBasis(t)
 const x0=(head?bedX:-bedX)*.001,y0=y+bearingHeight*.001*cy,z0=z+bearingHeight*.001*sy
 let dt=0,dx=0,dy=0,dz=0,range=0
 for(let step=0;step<3;step++){
   const [X,Y,Z]=carrier(target,t+dt)
   dx=X-x0;dy=Y-y0;dz=Z-z0
   range=Math.hypot(dx,dy,dz)
   dt=range/speedOfLight
 }
 const along=-dy*sy+dz*cy,above=dy*cy+dz*sy
 const yaw=Math.atan2(dx,along),pitch=Math.atan2(-above,Math.hypot(dx,along))
 const fraction=bound(-(dx*x0+dy*y0+dz*z0)/(range*range))
 const clearance=Math.hypot(x0+dx*fraction,y0+dy*fraction,z0+dz*fraction)-radius
 const [a,b,c]=star(mode)
 const delta=Math.acos(bound((dx*a+dy*b+dz*c)/range,-1,1))
 return {yaw,pitch,range,clearance,delta,delay:dt,sky:clearance>80&&delta>18*rad}
}
// Local model +Z faces away from the optical deck. +X is west. Ground
// coordinates use the fictitious ECHO longitude and latitude at t=0.
export function crossFrame(mode,t){
 const {sy,cy,a}=frameBasis(t),[x,y,z]=star(mode)
 const s=Math.sin(cant),c=Math.cos(cant)
 return {up:[0,c,s],north:[0,-s,c],east:[-1,0,0],
   sun:[-x,cy*y+sy*z,sy*y-cy*z],stellarPitch:a+cant,
   latitude:(latitude-a)/rad,longitude:117.72-spin*t/rad}
}

export const jointRate=14.6*rad,jointAccel=10*rad
export const settle=.55
export function bearing(mode,id,t,h){
 return id<0?{yaw:0,pitch:0}:beam(mode,id,t,h)
}
export function slewSeconds(mode,index,h,from,to){
 if(from===to)return 0
 const t=epochTime(mode,index)
 const a=bearing(mode,from,t,h),b=bearing(mode,to,t,h)
 // Both tracks move during a change. Give the larger move and the
 // higher-rate axis the full smoothstep ramp. Acquisition is separate.
 const delta=Math.max(Math.abs(a.yaw-b.yaw),Math.abs(a.pitch-b.pitch))
 return Math.max(.4,1.5*delta/jointRate,Math.sqrt(6*delta/jointAccel))
}
export function point(mode,index,h,from,to,elapsed){
 const t=epochTime(mode,index)+elapsed
 const duration=slewSeconds(mode,index,h,from,to)
 const u=duration?bound(elapsed/duration):1
 const v=u*u*(3-2*u)
 const a=bearing(mode,from,t,h),b=bearing(mode,to,t,h)
 return {yaw:a.yaw+(b.yaw-a.yaw)*v,pitch:a.pitch+(b.pitch-a.pitch)*v,
          duration,ready:to>=0&&(!duration||elapsed>=duration+settle)&&b.sky}
}
// Thirty-second joint take. Two complete slots and two partial slots.
// The artwork composition at the end follows the two active trunnions.
const score=[[2,3],[3,0],[1,2]]
export function crossTake(seconds){
 const t=bound(seconds,0,30)-2
 const n=Math.floor(t/12)
 return [0,1].map(h=>point(2,3+Math.max(n,0),h,score[n-1]?.[h]??-1,score[n]?.[h]??-1,t-12*n))
}
