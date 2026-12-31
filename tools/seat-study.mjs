// Qualification for the final approach. No graphical clock, no rendering.
// Each stop is re-integrated from a small synthetic state with constant force.
import {strict as assert} from 'node:assert'
import {masses,force,speeds,seatHeight,stroke,tickRate,newSlide,predictStop,
 change,strokeStep,suggestion,seated,rateGrade,catchLoad} from '../src/seating.js'
import {pathToFileURL} from 'node:url'
export function study(){
 const stats={cases:0,ramps:0,stops:0,uneven:0,limit:0,velocity:0,gap:0,partition:0,braking:0,coast:0,manual:{}}
 for(const item of Object.keys(masses)){
   const a=force/masses[item]
   for(const v of [-.092,-.071,-.0333,-.022,-.00001,0,.001,.0131,.024,.031,.2,.334,.4688,.549,.56]){
     for(const level of [0,1,2,3]){
       const desired=speeds[level],sign=Math.sign(desired-v)
       const ramp=(desired-v)/(sign*a)||0
       for(const frames of [1,2,3,4,7,11,15,24,30,45,50,60,90,120,149,150,160,204,245,279,300]){
         const s={...newSlide(),v,gap:1.49}
         change(s,level)
         const other={...s}
         const dt=frames/tickRate,t=Math.min(ramp,dt)
         const terminal=v+sign*a*t
         const gap=1.49-v*t-sign*.5*a*t*t-desired*(dt-t)
         strokeStep(s,item,dt)
         const edges=[0,.0041,.1732,.41598,.59032,.84278,.99,1]
         for(let k=1;k<edges.length;k++)strokeStep(other,item,dt*(edges[k]-edges[k-1]))
         stats.partition=Math.max(stats.partition,Math.abs(s.gap-other.gap),Math.abs(s.v-other.v))
         stats.uneven++
         if(gap<=0||gap>=stroke){stats.limit++;assert.equal(s.v,0);assert.ok(s.guard||s.gap===stroke);continue}
         stats.cases++
         stats.velocity=Math.max(stats.velocity,Math.abs(s.v-terminal))
         stats.gap=Math.max(stats.gap,Math.abs(s.gap-gap))
         if(t===dt)stats.ramps++
         const expected=gap-terminal*Math.abs(terminal)/(2*a)
         stats.coast=Math.max(stats.coast,Math.abs(expected-predictStop(s,item)))
         if(expected<=0||expected>=stroke)continue
         change(s,0)
         strokeStep(s,item,3)
         stats.braking=Math.max(stats.braking,Math.abs(s.gap-expected))
         assert.equal(s.v,0)
         stats.stops++
       }
     }
   }
   const routes=[]
   for(const [assisted,res] of [[false,1],[true,1],[true,30],[false,30]]){
     const s=newSlide()
     function pulse(level,ticks){
       change(s,level)
       while(ticks>0){
         const part=Math.min(ticks,12)
         strokeStep(s,item,part/tickRate)
         ticks-=part
       }
     }
     const approach=res===1?4.0:3.75
     if(assisted){
       // Sample the guide at pilot decision intervals. A human can time
       // the last brake inside the suggested zone using the numeric gauge.
       for(let k=0;k<6500&&!seated(s);k++){
          let gear=suggestion(s,item)
          if(gear===0&&s.v===speeds[1]&&predictStop(s,item)>seatHeight+speeds[1]*res/(2*tickRate))gear=1
          pulse(gear,res)
       }
     }else{
       pulse(2,approach*tickRate)
       const coast=predictStop(s,item)
       const reduce=(speeds[2]-speeds[1])/a
       const duration=reduce+(coast-seatHeight)/speeds[1]
       pulse(1,Math.round(duration*tickRate/res)*res)
       pulse(0,2*tickRate)
     }
     assert.ok(catchLoad(s),JSON.stringify({item,assisted,res,s}))
     assert.ok(rateGrade(s)>=(res===1?3:2))
     routes.push({assisted,res,mm:s.gap*1e3,seconds:s.elapsed/tickRate,grade:rateGrade(s),taps:s.taps})
   }
   stats.manual[item]=routes
 }
 for(const key of ['braking','coast','velocity','gap','partition'])assert.ok(stats[key]<1e-5,key)
 return stats
}
if(pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(study(),null,2))
