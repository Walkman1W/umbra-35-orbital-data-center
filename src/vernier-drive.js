// VERNIER. In the station frame the spine points along Z. Rotation of
// the power trunk is mechanically independent of the aft optical deck.
// Angles in the device controller use degrees, inputs are unit vectors.
import {rad} from './flight.js'
import {epochTime,crossFrame} from './cross-track.js'
export const position=-24.75,outer=3.288,datum=49*rad
export const elements=192,race=3.200,roller=.044
export const cageRatio=(race-roller)/(2*race)
// Absolute spin relative to the fixed housing per radian of cage travel.
// The extra -1 for the moving parent belongs in the local mesh transform.
export const spinRatio=-race/roller
export const counts=2048
export const heading=s=>Math.atan2(-s[0],s[1])/rad
export function pointTrunk(sun,initial){
 const face=heading(sun)
 // The body executes the slow part of the maneuver. Reserve some trim
 // authority for each collector. The two edge-on radiators are mirrored.
 const bus=initial-1.5+(face-initial)*.84
 const trim=face-bus
 return {bus,tilt:trim,portTrim:trim,shade:90-Math.abs(trim)*.318,deck:-bus}
}
const origins=[0,1,2].map(m=>heading(crossFrame(m,epochTime(m,0)).sun))
export const pointContact=(m,t)=>pointTrunk(crossFrame(m,t).sun,origins[m])
export function projections(angles,sun){
 const {bus,tilt,portTrim,shade}=angles
 const project=t=>-sun[0]*Math.sin(t*rad)+sun[1]*Math.cos(t*rad)
 const solar=[tilt,portTrim].map(t=>Math.abs(project(bus+t)))
 const heat=[-shade,shade].map(t=>Math.abs(project(bus+t)))
 const possible=Math.hypot(sun[0],sun[1])
 return {solar,heat,possible,collection:(solar[0]+solar[1])*.5/possible,incidence:(heat[0]+heat[1])*.5}
}
