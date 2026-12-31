// Whole calibration traces. Runs with Node only. No renderer or page code.
import {plans,hz,coolGear,canLock,step,fresh,order,error,summary,playTo,forecast,residual,angleFor,div} from '../src/zero.js'
import {outer,datum,counts} from '../src/vernier-drive.js'
import {rad} from '../src/flight.js'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

export function demonstrate(mode,method='project',mask=0,delay=0){
 const s=fresh(mode),p=plans[mode]
 let i=0
 while(!s.end){
    if(s.eco!==!!(mask&(1<<i)))order(s,3)
    const sign=Math.sign(error(s))
    order(s,sign)
    while(!s.end&&sign*(method==='late'?error(s):residual(s))>0)step(s)
    for(let j=0;j<delay&&!s.end;j++)step(s)
    order(s,0)
    while(!s.end&&s.i===i)step(s)
    i++
 }
 return s
}
const take=s=>({end:s.end,...summary(s)})
function run(){
 const kinetics={brakes:0,maxFine:0,maxIdentity:0,wrongSide:0,marks:0,maxMillimetres:0}
 const sampleHz=12000
 for(const [i,p] of plans.entries()){
   for(let n=-192;n<=192;n++){
     const s=fresh(i)
     const v=s.v=p.speed*n/192,dt=1/sampleHz,halt=forecast(s)
     let ref=s.x,u=v
     for(let k=0;k<2.01*sampleHz&&u;k++){
       const next=Math.sign(u)*Math.max(0,Math.abs(u)-p.acc*dt)
       ref+=dt*(u+next)/2
       u=next
     }
     while(!s.end&&s.v){
       const old=s.v
       step(s)
       if(old*s.v<0||Math.abs(s.v)>Math.abs(old)+1e-10)kinetics.wrongSide++
     }
     kinetics.brakes++
     kinetics.maxFine=Math.max(kinetics.maxFine,Math.abs(s.x-ref))
     kinetics.maxIdentity=Math.max(kinetics.maxIdentity,Math.abs(s.x-halt))
   }
 }
 for(let i=-counts/2;i<counts/2;i++){
    // Compare model tick centre and objective direction at the land radius.
    const phi=datum-i*2*Math.PI/counts+angleFor(i)*rad
    const arc=datum-.217/outer
    const mm=1000*outer*Math.hypot(Math.sin(phi)-Math.sin(arc),Math.cos(phi)-Math.cos(arc))
    kinetics.marks++
    kinetics.maxMillimetres=Math.max(kinetics.maxMillimetres,mm)
 }
 const cases=plans.map((p,i)=>{
   const first=demonstrate(i,'late'),second=demonstrate(i)
   let fastest
   const options=[]
   for(let k=0;k<2**p.indices.length;k++){
     const r=demonstrate(i,'project',k)
     options.push([k,r.end,r.stars,r.ticks,+r.peak.toFixed(5)])
     assert.deepEqual(playTo(i,r),r)
     if(r.stars===3&&(!fastest||r.ticks<fastest.ticks))fastest=r
   }
   const window=[1,coolGear].map(scale=>{
     const t=2*p.band/(scale*p.speed)
     return {seconds:t,atQuarter:t*4}
   })
   return {mode:i,baseline:take(first),forecast:take(second),options,window,best:fastest?take(fastest):null}
 })
 console.log(JSON.stringify({cases,kinetics},null,2))
 assert.ok(cases.every(c=>c.best&&c.best.stars===3))
 assert.ok(cases.every(c=>c.window[0].seconds<c.window[1].seconds))
 assert.ok(!kinetics.wrongSide&&kinetics.maxFine<.002&&kinetics.maxIdentity<1e-8&&kinetics.maxMillimetres<.3)
}
if(import.meta.url===pathToFileURL(process.argv[1]).href)run()
