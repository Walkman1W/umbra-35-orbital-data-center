import {crossTake,beam,steps,epochTime,point,periodTicks,settle} from '../src/cross-track.js'
import {rad} from '../src/flight.js'
import {passes} from '../src/passes.js'
import {fit,terminalLayout} from './cross-fit.mjs'
import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const {eye,target,up,fov}=terminalLayout(fit())
const frames=Array.from({length:720},(_,i)=>crossTake(i/24))
mkdirSync('work/experiments',{recursive:true})
writeFileSync('work/crossTravel.json',JSON.stringify({eye,target,up,fov,frames}))
let count=0,largest=0,peak=0,acceleration=0,step=0,offset=0,gap=Infinity
const Hz=60
for(const [m,tracks] of passes.entries()){
 for(let i=0;i<steps[m];i++)for(let h=0;h<2;h++){
    const ids=[-1,...tracks.keys()]
    for(const a of ids)for(const b of ids){
      let prev=null,dv=null
      const first=point(m,i,h,a,b,0).duration
      largest=Math.max(largest,first)
      gap=Math.min(gap,periodTicks-first-settle)
      for(let k=0;k<=Hz*periodTicks;k++){
         const t=k/Hz
         const {yaw,pitch,ready}=point(m,i,h,a,b,t)
         if(prev){
           const dx=(yaw-prev[0])*Hz/rad,dy=(pitch-prev[1])*Hz/rad
           peak=Math.max(peak,Math.abs(dx),Math.abs(dy))
           if(dv)acceleration=Math.max(acceleration,Hz*Math.abs(dx-dv[0]),Hz*Math.abs(dy-dv[1]))
           dv=[dx,dy]
         }
         prev=[yaw,pitch];count++
         assert.ok(yaw>=-38*rad&&yaw<=50*rad&&Math.abs(pitch)<=10*rad)
         if(ready){
            const trg=beam(m,b,epochTime(m,i)+t,h)
            offset=Math.max(offset,Math.abs(yaw-trg.yaw),Math.abs(pitch-trg.pitch))
            assert.ok(trg.sky&&t+1e-7>=first+(a===b?0:settle))
         }
      }
      if(i+1<steps[m])for(const c of ids){
         const p=point(m,i+1,h,b,c,0)
         step=Math.max(step,Math.abs(prev[0]-p.yaw),Math.abs(prev[1]-p.pitch))
      }
    }
 }
}
const report={count,largest,peak,acceleration,step,offset,gap}
console.log(report)
writeFileSync('work/experiments/crossSlew.json',JSON.stringify(report,null,2))
assert.ok(gap>.8&&step<1e-9&&offset<1e-9&&peak<16&&acceleration<12)
