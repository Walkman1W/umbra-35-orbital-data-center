import {plans,order,step,fresh,gauge,mark,available,hz,duties,readTape,record} from '../src/prime.js'
import {pathToFileURL} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

// Independent live command policy. No state mutations and no waits on
// plant internals. Alter first-pass braking errors per actuator.
export function trial(mode,{parallel=false,cut=true,drift=[0,0,0],load=mode===2?1:2,restore=900,check=null}={}){
 const s=fresh(mode),goal=plans[mode]
 const send=id=>order(s,id),L=s.locks
 if(load!==s.duty)send(load+3)
 send(0)
 let started=0,first=Array(3).fill(true)
 while(!s.end){
    if(cut&&mode===2&&s.ticks===restore)send(5)
    for(let i=0;i<2;i++){
       const q=L[i]
       if(s.phase!=='service'||!q.target)continue
       if(q.phase==='armed'&&(!i||parallel||L[0].phase==='clear')||q.phase==='recover'){
          send(i+1)
       }else if(q.phase==='turn'){
          const delta=first[i]?drift[i]:0
          if(q.dir*(mark(q)-q.target-delta)>=0){
            send(i+1)
            first[i]=false
          }
       }
    }
    if(s.phase==='wait'){
       started++;send(0)
    }else if(s.phase==='transfer'){
       if(s.sense*(gauge(s)-goal.pressure-(started===1?drift[2]:0))>=0)send(0)
    }
    check?.(s)
    if(!step(s))throw Error('Stopped before terminal state')
    if(s.ticks>hz*goal.seconds)throw Error('No timeout')
 }
 check?.(s)
 return s
}

function verify(){
 let steps=0,maxFluid=0,maxEnergy=0,unseated=0,illegal=0,checks=0
 function check(s){
    const j=plans[s.mode]
    steps++
    maxFluid=Math.max(maxFluid,Math.abs(s.p+s.tank-1.16))
    maxEnergy=Math.max(maxEnergy,Math.abs(s.rejected+j.capacity*(s.heat-j.initial)-s.output-2*s.ticks/hz))
    if(s.p>1e-9&&s.locks.some(l=>l.x!==0||l.v!==0))unseated++
    if(s.p>1e-9&&(available(s,1)||available(s,2)))illegal++
    if(available(s,0)&&s.phase!=='ready'&&s.locks.some(l=>l.phase!=='clear'))illegal++
    if(!(s.p>=0&&s.p<=1.097&&s.tank>=.063-1e-9&&s.tank<=1.16+1e-9))throw Error('Inventory')
    for(const q of s.locks)if(q.x<0||q.x>1||Math.abs(q.v)>.258)throw Error('Latch')
    if(Math.abs(s.lost+s.output/42-s.ticks/hz)>2e-8||!(duties[s.duty]>0))throw Error('Load')
 }
 const cases=plans.map((j,mode)=>{
    const score=[0,0,0,0],ends={ok:0,hot:0,time:0}
    const pure=[]
    for(const parallel of [false,true])for(const e of [0,-.52,.52]){
       const drift=[j.width*e,j.width*e,j.tol*e]
       const s=trial(mode,{drift,parallel,check})
       assert.equal(s.stars,3)
       pure.push({parallel,e,...record(s)})
    }
    const offsets=[-1.87,-1.15,-.76,-.53,-.1,0,.28,.55,.88,1.05,1.26,1.82]
    for(const a of offsets)for(const b of mode?offsets:[0])for(const v of offsets)for(const parallel of [false,true]){
       const s=trial(mode,{drift:[a*j.width,b*j.width,v*j.tol],parallel,check})
       score[s.stars]++;ends[s.end]++
       if(++checks%29===0)assert.deepEqual(readTape(mode,s),s)
    }
    return {mode,score,ends,pure}
 })
 assert.equal(unseated+illegal,0)
 assert.ok(maxFluid<1e-9&&maxEnergy<2e-8)
 return {steps,maxFluid,maxEnergy,unseated,illegal,checks,cases}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const r=verify()
 mkdirSync('work/experiments',{recursive:true})
 writeFileSync('work/experiments/prime-study.json',JSON.stringify(r,null,2))
 console.log(JSON.stringify({...r,cases:r.cases.map(({pure,...q})=>q)},null,2))
}
