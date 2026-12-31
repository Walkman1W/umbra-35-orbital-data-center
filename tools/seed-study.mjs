import {pathToFileURL} from 'node:url'
import {rad} from '../src/flight.js'
import {seedOrbit,seekCold,seekSolar,skyShare,earthFraction} from '../src/seed-drive.js'
// Independent reference using a 0.1 degree shaft sweep and a dense integral.
// Same direct light and local vertical for both versions of the hardware.
export function evaluate(hold=false){
 let cases=0,clipped=0,solar=0,optimal=0,worst=0,fixed=0,twist=0,p0=0,p1=0,least=1e9,approx=0
 const orbitCount=hold?141:81
 for(let j=0;j<orbitCount;j++){
    const t=j/(orbitCount-1),phase=.18+t*6
    const h=hold?2.713:0
    const o=seedOrbit(phase,hold?-.055:.0,.3*Math.sin(19*t+h),
       (hold?1.45:1.194)*Math.cos(12.51*t+h),(hold?1.09:.923)*Math.sin(8.4*t+h))
    const {sun,day}=o
    const trig=a=>Math.abs(sun.y*Math.sin(a)-sun.z*Math.cos(a))
    const a=seekSolar(sun)
    const ideal=Math.hypot(sun.y,sun.z)
    const k=trig(a)
    if(k<ideal-1e-6)clipped++
    let brute=-1
    for(let i=-700;i<=700;i++)brute=Math.max(brute,trig(i*.1*rad))
    worst=Math.max(worst,Math.abs(brute-k))
    solar+=k*day;optimal+=trig(0)*day
    for(const side of [-1,1]){
       const u=seekCold(o,side,false)
       const v=seekCold(o,side,true)
       least=Math.min(least,v.watts-u.watts)
       p0+=u.watts;p1+=v.watts
       fixed+=u.incidence*day;twist+=v.incidence*day
       cases++
    }
 }
 for(let i=0;i<561;i++){
    const cosine=(i+(hold?.371:.0))/561
    approx=Math.max(approx,Math.abs(skyShare(cosine)+earthFraction(cosine,8192)-1))
 }
 const normalize=x=>x/cases
 return {orbitCount,cases,clipped,pvFixed:optimal/orbitCount,pvTracking:solar/orbitCount,
   cosineMaxVsSweep:worst,skyMax:approx,incidence:[normalize(fixed),normalize(twist)],
   wattsPerFin:[normalize(p0),normalize(p1)],minGain:least}
}
if(typeof process!=='undefined'&&process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify({base:evaluate(),held:evaluate(true)},null,2))
