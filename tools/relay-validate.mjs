// Independent chord calculation in ECHO's rotating reference. Integrate
// every slot on a 1 kHz midpoint mesh. Alter contact gates for the
// holdout; change neither the orbits nor the flight-rate table.
import {writeFileSync,readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {passes,site,path,horizon,nd} from '../src/passes.js'
import {orbiter,radius} from '../src/survey.js'
import {rad} from '../src/flight.js'
import {epoch,cant,bearingHeight,bedX,steps,epochTime,speedOfLight} from '../src/cross-track.js'
import {available,capacity,buildBand,opportunity,transfer,previewOrder,commitOrder,
    relayRating,done,relayFrame,orderCode,extract,resumeRelay,relayRecord} from '../src/crosslink.js'
import {solve} from './relay-study.mjs'
const hz=1000
let seed=352122
const uniform=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
const kits=['','cell','cool','laser']
const data={}
function real(m,id,h,t){
 const angle=epoch+t*nd,head=angle+cant
 const A=(h===0?-1:1)*bedX*.001,B=orbiter*Math.cos(angle)+bearingHeight*.001*Math.cos(head),
   C=orbiter*Math.sin(angle)+bearingHeight*.001*Math.sin(head)
 let r=0
 for(let j=0;j<=3;j++){
    const u=t+r/speedOfLight
    const q=path(passes[m][id],u)
    const [x,y,z]=horizon(q.x,q.y+site,q.z,-u)
    r=Math.sqrt((x-A)**2+(y-B)**2+(z-C)**2)
 }
 const line=(A*A+B*B+C*C+r*r-orbiter*orbiter)/(2*r)
 const clear=Math.sqrt(A*A+B*B+C*C-line*line)-radius>80
 return {clear,power:clear?.971*Math.min(1.192,Math.max(.803,Math.pow(3200/r,.68))):0}
}
const report={seed,steps,hz,tables:0,segments:0,replays:0,heads:0,chargeError:0,packetError:0,worstRecord:0,phaseError:0,
               fineSamples:0,unseen:0,timing:[],cadences:[17,37,60,144],witness:[]}
for(let m=0;m<3;m++){
 for(let i=0;i<steps[m];i++)for(let id=0;id<passes[m].length;id++)for(const h of [0,1]){
   const start=epochTime(m,i),sum=new Float64Array(12*hz+1)
   let changes=0,last=null
   const increment=q=>{
      if(last!==null&&last!==q.clear)changes++
      last=q.clear
   }
   increment(real(m,id,h,start))
   for(let j=0;j<sum.length-1;j++){
     const value=real(m,id,h,start+(j+.5)/hz)
     sum[j+1]=sum[j]+value.power/hz;increment(value)
   }
   increment(real(m,id,h,start+12))
   assert.ok(changes<=1)
   report.fineSamples+=sum.length-1;report.tables++
   const value=t=>{
      if(t>=12)return sum.at(-1)
      const f=t*hz,j=Math.floor(f)
      return sum[j]+(sum[j+1]-sum[j])*(f-j)
   }
   const test=[opportunity(m,i,id),[.1+uniform()*5.5,6.171+uniform()*5.776],[0,12],[0,0]]
   const needle=uniform()*11.9;test.push([needle,needle+.0192])
   for(const [j,interval] of test.entries()){
      const band=buildBand(m,i,h,id,interval)
      for(let prev=-1;prev<passes[m].length;prev++){
        const a=capacity(m,i,h,prev,id,band)
        const power=Math.max(0,value(interval[1])-value(Math.max(a.lock,interval[0])))
        report.chargeError=Math.max(report.chargeError,Math.abs(power-a.charge))
        for(const kit of kits)for(const boost of [true,false]){
           const q=Math.floor(power*(kit==='laser'?1.061:1)*(boost?1.521:1))
           const v=available(a,kit,boost)
           const key=[m,i,id,h,prev,kit,+boost,j].join('/')
           data[key]=q
           report.packetError=Math.max(report.packetError,Math.abs(v-q))
           report.segments++
           if(j===1)report.unseen++
        }
      }
   }
 }
 for(const kit of kits){
   const {best,upper,visits,simple,late}=solve(m,kit)
   assert.equal(best.total,upper);assert.equal(best.stars,3)
   report.witness.push({m,kit,upper,visits,best,simple:simple.total,late:late.total})
   for(let run=0;run<129;run++){
      let s=transfer(m,kit)
      const rows=[s.tiles.slice(),s.tiles.slice()]
      for(let i=0;i<steps[m]&&!done(s);i++){
         const idx=Math.floor(uniform()*s.tiles.length)
         const count=s.tiles.length
         const second=(idx+1+Math.floor(uniform()*(count-1)))%count
         const boost=s.used<(m+1+(kit==='cell'?1:0))&&!s.hot&&uniform()>.65
         const code=run?orderCode(Math.round(uniform()),idx,second,boost):best.orders[i]
         const p=previewOrder(s,code)
         assert.ok(p)
         for(let j=0;j<2;j++){
           const key=[m,i,p.id,p.head,s.heads[p.head],kit,+p.boost,j].join('/')
           assert.ok(Number.isInteger(data[key]))
           const v=data[key]
           rows[j][p.id]=Math.min(s.cap[p.id],rows[j][p.id]+v)
         }
         const next=commitOrder(s,code)
         if(!run){
            for(const fps of report.cadences){
               let elapsed=0
               while(elapsed<12)elapsed=Math.min(12,elapsed+(1+uniform()*.4)/fps)
               const z=relayFrame(s,p,elapsed),b=relayFrame(next)
               assert.equal(z.added,p.added)
               assert.equal(z.time,b.time)
               for(const [j,a] of z.heads.entries()){
                  report.heads++
                  report.phaseError=Math.max(report.phaseError,Math.abs(a.pitch-b.heads[j].pitch),Math.abs(a.yaw-b.heads[j].yaw))
               }
            }
         }
         s=next
      }
      assert.deepEqual(s,resumeRelay(m,relayRecord(s)))
      const error=s.tiles.reduce((v,r,i)=>v+Math.abs(r-rows[0][i]),0)
      report.worstRecord=Math.max(error,report.worstRecord)
      report.replays++
   }
 }
 console.log('validated',m,report.segments,report.worstRecord)
}
for(let m=0;m<3;m++){
 const {best}=solve(m)
 let s=transfer(m)
 const losses=[]
 for(const code of best.orders){
   const p=previewOrder(s,code)
   const a=relayFrame(s,p,12).added
   for(const delta of [1/60,.2,.75,1.5]){
      const n=relayFrame(s,p,12-delta).added
      losses.push({i:s.slot,delta,loss:a-n})
      assert.ok(n<=a)
   }
   s=commitOrder(s,code)
 }
 report.timing.push({m,losses})
}
console.log({...report,witness:report.witness.length,timing:report.timing.length})
writeFileSync('work/experiments/relayHeld.json',JSON.stringify(report,null,2))
assert.ok(report.worstRecord<=1&&report.phaseError<1e-10&&report.chargeError<.0015&&report.packetError<=1)
