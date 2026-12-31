// Independent rotation by quaternions. Compare in kilometres, rad/s and
// km/s. Report slot envelopes separately from the actual follower rates.
import * as T from 'three'
import {strict as assert} from 'node:assert'
import {passes,endTime,site,latitude,shortest,contact,path,dawnCross} from '../src/passes.js'
import {orbiter,period,Hz} from '../src/survey.js'
import {rad} from '../src/flight.js'
import {writeFileSync} from 'node:fs'
const inertialAxis=new T.Vector3(0,Math.sin(latitude),-Math.cos(latitude)),ground=new T.Vector3(0,site,0)
function reference(o,now){
 const t=now-o.time,h=o.peak*rad
 // Intersect the assigned peak ray with the orbital shell.
 const d=-site*Math.sin(h)+Math.sqrt(orbiter**2-(site*Math.cos(h))**2)
 const r=new T.Vector3(Math.sin(o.azimuth*rad)*Math.cos(h),Math.sin(h),Math.cos(o.azimuth*rad)*Math.cos(h))
 const pole=r.multiplyScalar(d).add(ground)
 const axis=new T.Vector3().crossVectors(new T.Vector3(0,1,0),pole).normalize().multiplyScalar(o.direction)
 const p=pole.applyQuaternion(new T.Quaternion().setFromAxisAngle(new T.Vector3().crossVectors(pole,axis).normalize(),t*2*Math.PI/period))
   .applyQuaternion(new T.Quaternion().setFromAxisAngle(inertialAxis,-t*2*Math.PI/86164)).sub(ground)
 return {range:p.length(),alt:Math.asin(p.y/p.length()),az:Math.atan2(p.x,p.z),p}
}
const result={Hz,samples:0,slotSamples:0,positionMetres:0,angularRate:0,angle:0,radialRate:0,rows:[]}
const delta=.01
for(const [mode,list] of passes.entries()){
 for(const o of list){
   let low=90,high=-90,velocity=0,slots=[],last=-2,profile=[]
   for(let j=0;j<=endTime(mode)*Hz;j++){
       const t=j/Hz
       const r=path(o,t),p=reference(o,t),a=reference(o,t-delta),b=reference(o,t+delta)
       result.samples++
       result.positionMetres=Math.max(result.positionMetres,1000*Math.abs(p.range-r.range),p.p.distanceTo(new T.Vector3(r.x,r.y,r.z))*1000)
       result.angle=Math.max(result.angle,Math.abs(shortest(p.az-r.az)),Math.abs(p.alt-r.alt))
       result.angularRate=Math.max(result.angularRate,Math.abs(shortest(b.az-a.az)/(delta*2)-r.azSpeed),Math.abs((b.alt-a.alt)/(delta*2)-r.altSpeed))
       result.radialRate=Math.max(result.radialRate,Math.abs((b.range-a.range)/(delta*2)-r.radial))
       if(t<o.open||t>=o.close)continue
       const q=contact(o,t,dawnCross(mode))
       result.slotSamples++
       low=Math.min(low,q.alt/rad);high=Math.max(high,q.alt/rad)
       velocity=Math.max(velocity,Math.abs(q.azSpeed/rad))
       const stage=q.margin>=6?2:q.margin>=0?1:0
       if(stage!==last){
          if(slots.length)slots.at(-1).end=t
          slots.push({start:t,end:o.close,stage})
          last=stage
       }
       if(j%(10*Hz)===0)profile.push([t,q.az/rad,q.alt/rad,q.margin].map(Math.round))
   }
   const points=[low,high,velocity].map(v=>+v.toFixed(3))
   console.log(mode,o.id,points.join('/'),slots.map(s=>s.start+['x','+','#'][s.stage]).join(' '))
   result.rows.push({mode,id:o.id,low,high,velocity,slots,profile})
 }
}
const {positionMetres:m,angularRate:a,angle:h,radialRate:v}=result
console.log(result.samples,'samples',m,'m',a,'rad/s',h,'rad',v,'km/s')
assert.ok(m<.001&&a<1e-6&&h<1e-9&&v<1e-6)
writeFileSync(process.argv[2]??'work/experiments/skyTrack.json',JSON.stringify(result,null,2))
