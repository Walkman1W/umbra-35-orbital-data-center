// A/B stop prediction for TRIM. Same exact last partial tick under
// a fixed, uninterrupted deceleration. Measures the function only.
import {stopAxis,acc,hz,top,delta,travel} from '../src/trim.js'
import {mkdirSync,writeFileSync} from 'node:fs'
import {cpus,arch,platform} from 'node:os'
import {performance} from 'node:perf_hooks'
import assert from 'node:assert/strict'
function reference(x,v){
 while(v!==0){
    const d=delta(v,0)
    x+=travel(v,d)
    v+=d
 }
 return x
}
// A separate numerical reference uses trapezoids at a 2441 us interval.
// Include a reversal before braking for half of the held-out points.
function verify(x,v,t,jitter){
 const maxdt=1/409.7
 let w=t,i=0
 while(w>0){
    const h=Math.min(w,maxdt)
    const next=v+Math.max(-acc*h,Math.min(acc*h,jitter-v))
    x+=h*(v+next)*.5
    v=next
    w-=h;i++
 }
 const end=[x,v]
 while(Math.abs(v)>1e-13){
    const h=Math.min(maxdt,Math.abs(v)/acc)
    const next=v-Math.sign(v)*acc*h
    x+=h*(v+next)*.5
    v=next
 }
 return [x,...end,i]
}
const p95=l=>l.slice().sort((a,b)=>a-b)[Math.ceil(l.length*.95)-1]
const median=l=>l.slice().sort((a,b)=>a-b)[Math.floor(l.length/2)]
function run(which){
 const range=which?2047:1200
 const n=range*2+1
 const xs=new Float64Array(n),vs=new Float64Array(n)
 let a=0,b=0,j=0,turns=0
 for(let i=-range;i<=range;i++){
    const pos=Math.sin(23.1346*i+.754)*2.1
    const v=which?top*Math.sin(3.09175*i+.234):top*i/range
    const t=which&&i%2?Math.abs(Math.cos(i*1.53))*1.7:0
    const [x,q,w]=verify(pos,v,t,-v)
    if(v*w<0)turns++
    a=Math.max(a,Math.abs(reference(q,w)-x))
    b=Math.max(b,Math.abs(stopAxis(q,w)-x))
    xs[j]=q;vs[j++]=w
 }
 assert.ok(a<1e-5&&b<1e-5)
 let proof=0
 const batch=fn=>{
    const start=performance.now()
    let s=0
    for(let i=0;i<48;i++)for(let k=0;k<n;k++)s+=fn(xs[k],vs[k])
    const end=performance.now()
    proof+=s
    return end-start
 }
 const rows={tick:[],closed:[]}
 // Mirror the order and alternate the first member of the pair.
 for(let i=-4;i<13;i++)for(const name of i%2?['closed','tick']:['tick','closed']){
    const elapsed=batch(name==='tick'?reference:stopAxis)
    if(i>=0)rows[name].push(elapsed)
 }
 const summary={}
 for(const [k,l] of Object.entries(rows))summary[k]={median:median(l),p95:p95(l)}
 return {name:which?'withheld':'uniform',n,turns,maxError:[a,b],batch:n*48,proof,summary,ms:rows}
}
const result={node:process.version,cpu:cpus()[0].model,arch:arch(),platform:platform(),acc,hz,sets:[run(false),run(true)]}
mkdirSync('work/experiments',{recursive:true})
writeFileSync('work/experiments/trim-lab.json',JSON.stringify(result,null,2)+'\n')
for(const r of result.sets)console.log(r.name,r.n,r.turns,r.maxError,r.summary)
