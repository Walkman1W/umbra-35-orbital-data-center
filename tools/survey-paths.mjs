// Feed the full 20 Hz camera tape to Blender in radians, including
// continuous tracking orders while waiting for each clear interval.
import {pass,preview,playOrder,trace,jobs,frameAt} from '../src/survey.js'
import {writeFileSync} from 'node:fs'
const plans=[[3,7,19],[11,3,5,15,19],[3,7,9,13,25,23,19]]
const samples=[]
for(const [mode,codes] of plans.entries()){
 let s=pass(mode)
 for(const code of codes){
   const plan=preview(s,code)
   if(!plan.ok)throw new Error('No shot in this window')
   for(let at=s.clock;at<=plan.complete;at++){
      const q=frameAt(s,plan,at)
      samples.push([q.az,q.tilt,mode,at,code])
   }
   s=playOrder(s,plan)
 }
}
const rad=Math.PI/180
const measured=samples.length
for(let az=24;az<=156;az+=2)for(let tilt=10;tilt<=30;tilt++)samples.push([az*rad,tilt*rad,-1,az,tilt])
const output=process.argv[2]||'work/surveyTape.json'
writeFileSync(output,JSON.stringify(samples))
console.log('tracked',measured,'sweep',samples.length-measured,'total',samples.length)
