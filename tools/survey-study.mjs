// Reproduce feasibility, gimbal error, and accounting checks for TIDE.
import assert from 'node:assert/strict'
import {pass,trace,preview,playOrder,commands,gimbal,aim,Hz,
   packAction,shutter,span,jobs,delivery,passEnd,drain,batch,marks,footprint,
   period,radius,orbiter,cross,width,height,frameAt,settle,sight} from '../src/survey.js'
const tally={shots:0,queueChecks:0,checks:0,orders:0,err:0,cells:0,worstBoresight:0,universes:0,visibility:0}
const mag=p=>Math.hypot(...p),norm=p=>p.map(n=>n/mag(p))
function cart(r,phi,theta){return [r*Math.cos(phi)*Math.cos(theta),r*Math.cos(phi)*Math.sin(theta),r*Math.sin(phi)]}
function independent(u,v,t,i){
 const angle=(t-jobs[i].seconds*.5)*(2*Math.PI/period)
 const q=cart(radius,(cross+height*(v-.5))/radius,(u-.5)*width/radius)
 const o=cart(orbiter,0,angle)
 const x=q.map((n,k)=>n-o[k])
 const r=mag(x)
 const v1=o.map((n,k)=>-n/orbiter),v2=[Math.sin(angle),-Math.cos(angle),0]
 const dot=(a,b)=>a.reduce((sum,n,k)=>sum+n*b[k],0)
 const tilt=Math.acos(dot(v1,x)/r),az=Math.atan2(x[2],dot(v2,x))
 const p=norm(x)
 const b=2*dot(o,p),c=dot(o,o)-radius**2
 const length=(-b-Math.sqrt(b*b-4*c))/2
 return {az,tilt,length,r,visible:dot(q,x)<=0}
}
function checkTape(s,q){
 let lastAz=s.az,lastTilt=s.tilt
 for(let t=s.clock+1;t<=q.close;t++){
   const i=t-s.clock,a=q.az[i],b=q.tilt[i]
   assert.ok(Math.abs(a-lastAz)<gimbal.az+1e-9&&Math.abs(b-lastTilt)<gimbal.tilt+1e-9)
   if(t>=q.acquired-settle+1){
     const to=aim(q.id,t,s.mode)
     const delta=Math.max(Math.abs(a-to.az),Math.abs(b-to.tilt))
     assert.ok(to.visible&&delta<1e-8)
     tally.worstBoresight=Math.max(tally.worstBoresight,delta)
   }
   lastAz=a;lastTilt=b;tally.checks++
 }
}
function checkPlan(s,plan){
 let buffer=s.buffer,burst=s.burst
 for(let t=s.clock;t<plan.complete;t++){
    if(plan.quick&&burst&&buffer>1){burst--;buffer--}
    if(buffer>0)buffer--
    tally.queueChecks++
 }
 if(!plan.finish){
    assert.ok(plan.expose>=Math.max(plan.open,plan.acquired))
    assert.equal(plan.complete-plan.expose,shutter[plan.detail])
    buffer+=batch[plan.detail];tally.shots++
 }
 assert.ok(buffer<=span)
 assert.deepEqual([plan.buffer,plan.burst],[buffer,burst])
 const last=frameAt(s,plan,plan.complete)
 assert.deepEqual([last.buffer,last.burst],[buffer,burst])
 tally.orders++
}
function solve(mode,kit,boost,verify){
 const initial=pass(mode,kit)
 const rows=jobs[mode].rows
 const paths=[0,0,0,0],best=[null,null,null,null]
 let inspected=0
 function dfs(s,slack=1e5){
   if(s.records.length){
     const finish=preview(s,packAction(7,false,boost))
     if(verify)checkPlan(s,finish)
     const end=playOrder(s,finish)
     const {stars,score,done}=delivery(end)
     const margin=Math.min(slack,finish.complete-s.clock-s.buffer+Math.min(Math.floor(s.buffer/2),boost?s.burst:0))/Hz
     inspected++;paths[stars]++
     const cand=best[stars]
     if(!cand||cand.score<score||cand.score===score&&cand.margin<margin)
       best[stars]={play:commands(end),score,margin,count:done.size,complete:s.clock/Hz,
          route:s.records.map(q=>(q.id+1)+(q.detail?'f':'q')).join(' ')}
   }
   for(const [id,,to] of rows){
     if(s.clock+settle+shutter[0]>to*Hz)continue
     const q=trace(s,id)
     if(!q)continue
     if(verify)checkTape(s,q)
     for(const detail of [0,1]){
       const plan=preview(s,packAction(id,detail,boost),q)
       if(!plan?.ok)continue
       if(verify)checkPlan(s,plan)
       dfs(playOrder(s,plan),Math.min(slack,plan.close-plan.complete))
     }
   }
 }
 dfs(initial)
 return {mode,kit,boost,inspected,paths,best:best.slice(1)}
}
for(let mode=0;mode<jobs.length;mode++){
 for(let t=0;t<=passEnd(mode,'laser');t+=3)for(const [u,v] of [...marks,[0,0],[0,1],[1,1],[1,0],[.5,.5]]){
   const q=sight(u,v,t/Hz,mode),b=independent(u,v,t/Hz,mode)
   assert.ok(q.visible&&b.visible)
   assert.ok(Math.abs(q.az-b.az)+Math.abs(q.tilt-b.tilt)<1e-11)
   const f=footprint(b.az,b.tilt,t/Hz,mode)
   const err=1e3*Math.max(Math.abs(q.range-b.r),Math.abs(q.range-b.length),Math.abs(f.u-u)*width,Math.abs(f.v-v)*height)
   assert.ok(err<1)
   tally.err=Math.max(tally.err,err);tally.cells++
 }
 for(let k=0;k<=65536;k++){
   const t=k*period/65536
   const b=independent(.5,.5,t,mode),q=sight(.5,.5,t,mode)
   assert.equal(b.visible,q.visible)
   tally.visibility++
 }
 assert.equal(footprint(1,Math.PI/2,2,mode),null)
 assert.equal(footprint(0,Math.PI,2,mode),null)
}
const options=[]
for(const mode of [0,1,2])for(const kit of ['','cool','cell','laser'])for(const boost of [false,true]){
 if(kit&&!boost&&kit!=='laser')continue
 const row=solve(mode,kit,boost,true)
 options.push(row)
 tally.universes++
 console.error(mode,kit||'std',boost,row.paths.join(' '),JSON.stringify(row.best[2]))
}
console.log(JSON.stringify({tally,options},null,2))
if(!options.filter(o=>o.boost).every(o=>o.paths.slice(1).every(n=>n>0)&&(o.kit?true:o.best[2].margin>=.5)))process.exitCode=1
