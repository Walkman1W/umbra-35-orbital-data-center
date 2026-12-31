import {vec} from './rig.js'
import {dip,reference,sunRadius} from './horizon.js'
import {day,night} from './berth.js'
import {rad} from './flight.js'

// A polar commissioning pass. The neutral solar wing faces the inertial
// Sun. The local vertical makes one revolution during the test, and the
// Earth rotates by 22.5 degrees underneath. Match both contacts exactly
// to the educational 55/35-minute model using two uniform angular rates.
export function orbitFrame(minute,tilt=0,ground=true){
  const start=-dip
  const noonArc=Math.PI+2*dip
  const angle=minute<day?start+noonArc*minute/day:Math.PI+dip+(Math.PI-2*dip)*(minute-day)/night
  const longitude=117.72-minute*.25,latitude=15.25+(angle-start)/rad
  if(ground){
    // In the local-vertical camera, the orbit normal (hull +Z) stays
    // fixed and the station holds an inertial solar attitude.
    const offset=.137-tilt
    const up=vec(Math.sin(offset),Math.cos(offset),0)
    const north=vec(up.y,-up.x,0)
    const east=vec(0,0,1)
    const sun=north.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up,Math.sin(angle))
    const roll=Math.atan2(-sun.x,sun.y)/rad
    return {up,north,east,sun,longitude,latitude,roll,stellarRoll:roll*rad}
  }
  const sun=vec(0,1,0)
  const tangent=vec(-1,0,0).applyAxisAngle(sun,tilt)
  const up=tangent.clone().multiplyScalar(Math.cos(angle)).addScaledVector(sun,Math.sin(angle))
  const north=sun.clone().multiplyScalar(Math.cos(angle)).addScaledVector(tangent,-Math.sin(angle))
  const east=north.clone().cross(up).normalize()
  return {up,north,east,sun,longitude,latitude,roll:0,stellarYaw:tilt}
}
export function constructionFrame(light,tilt=0){
  const frame=reference(vec(-48.2,37,41.6),vec(0,-.5,.82),tilt+.193,-.121)
  // Detached modules are fitted in a side-lit parking attitude before
  // acquiring the Sun for the full-power test. Photo mode can go dark.
  const sun=vec(.327,.482,-.816).normalize()
  if(light<.6)sun.copy(frame.up).multiplyScalar(-.8).addScaledVector(frame.north,.6)
  return {...frame,sun,longitude:119.3,latitude:21.38}
}

// Fraction of the apparent solar disc above the solid limb. The 55/35
// dispatch schedule uses the centre crossing. Only illumination eases
// across the roughly eight seconds occupied by a full disc.
export function contactLight(frame){
  const altitude=Math.asin(Math.min(1,Math.max(-1,frame.up.dot(frame.sun))))
  const h=Math.max(-1,Math.min(1,(altitude+dip)/sunRadius))
  return (Math.acos(-h)+h*Math.sqrt(Math.max(0,1-h*h)))/Math.PI
}
// Local vertical during the separate daylight construction exercises.
// Body +Y is the nominal solar vector at the zero-error flight attitude.
// Keep a fixed sky when the player orbits a docking port or a gimbal.
export function serviceFrame(light=1,tilt=0){
  const up=vec(-.061,.951,-.291).normalize().applyAxisAngle(vec(0,1,0),tilt)
  const north=vec(0,1,0).addScaledVector(up,-up.y).normalize()
  const east=north.clone().cross(up).normalize()
  const sun=vec(0,1,0)
  if(light<.999){
    const e=light<.5?-.932:-dip
    sun.copy(up).multiplyScalar(Math.sin(e)).addScaledVector(north,Math.cos(e))
  }
  return {up,north,east,sun,longitude:112.76,latitude:24.8,roll:0}
}
