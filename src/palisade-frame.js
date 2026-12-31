// Service channel 07 sits on the starboard side of the intake. Local X
// points aft, Y follows the curved channel and Z points away from the hub.
import {vec} from './rig.js'
export const portAngle=Math.PI/8, serviceRadius=5.86, serviceZ=29.51
export const tangents=[vec(0,0,-1),vec(-Math.sin(portAngle),Math.cos(portAngle),0),vec(Math.cos(portAngle),Math.sin(portAngle),0)]
export const seats=[[-.825,-.592],[-.825,.592],[.828,-.592],[.828,.592]]
export const devices=[[-.161,-.148,.257],[.108,-.284,.257]]
export function mountPoint(x=0,y=0,z=0){
 return vec(0,0,serviceZ).addScaledVector(tangents[0],x).addScaledVector(tangents[1],y).addScaledVector(tangents[2],serviceRadius+z)
}
export function wrap(x,y,z){
 const a=y/serviceRadius
 return mountPoint(x,(serviceRadius+z)*Math.sin(a),(serviceRadius+z)*Math.cos(a)-serviceRadius)
}
// Two interlocked stages precede the 58 degree twist. A spring tab
// must lift clear before either ferrule advances on its 26 mm guide.
export function latchPose(travel=0){
 const u=Math.max(0,Math.min(1,travel))
 const lift=Math.min(1,u*5)
 const feed=Math.min(1,Math.max(0,(u-.2)/.24))
 const turn=Math.min(1,Math.max(0,(u-.44)/.56))
 return {angle:(58-turn*58)*Math.PI/180,slide:feed*.026,lift:lift*.013}
}
