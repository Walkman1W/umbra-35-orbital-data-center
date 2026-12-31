import {writeFileSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {pack} from './limen-study.mjs'
import {solveLimen,tipMatrix} from '../src/limen-drive.js'
import {fresh,arm,mid,order,step,pose,command,hz,holdTicks,record} from '../src/trim.js'
import {rad} from '../src/flight.js'

// These scenarios use only buttons, in 60 Hz pilot ticks. Every
// observation is made after consuming packets at the current time.
export const tapes=[[[425,0,0],[640,0,8]],[[236,0,0],[492,1,0],[707,1,8]],[[0,0,1],[0,0,1],[0,0,-2],[217,0,0],[228,1,-1],[228,1,-1],[228,1,2],[395,1,0],[776,1,8]]]
export function fly(i,tape=tapes[i],inspect=null){
 const s=fresh(i)
 let j=0
 while(!s.end){
   while(j<tape.length&&tape[j][0]===s.ticks){
      assert.ok(order(s,tape[j][1],tape[j][2]))
      j++
   }
   inspect?.(s)
   step(s)
 }
 inspect?.(s)
 return s
}
export function study(){
 const metrics={poses:0,rods:0,minOverlap:4,maxLength:0,trajectories:[],variation:[]}
 const extras=[]
 function check(s,store){
    const c=command(s)
    const {legs}=solveLimen(c)
    for(const leg of legs){
       metrics.minOverlap=Math.min(metrics.minOverlap,leg.engaged)
       metrics.maxLength=Math.max(metrics.maxLength,leg.length)
       metrics.rods++
    }
    metrics.poses++
    if(store){
       extras.push({...pack(c),seal:tipMatrix({x:c.shipX,y:c.shipY,z:c.shipZ,rx:c.shipRX,ry:c.shipRY}).elements})
    }
 }
 for(let i=0;i<3;i++){
    const s=fly(i,tapes[i],v=>check(v,v.ticks%127===0||v.contact&&[0,59,68,88,120,162].includes(v.ticks-v.contact)))
    assert.equal(s.stars,3)
    metrics.trajectories.push(record(s))
    const variation={count:0,ok:0,high:0,end:{}}
    for(let a=-38;a<=38;a+=2)for(let b=-60;b<=60;b+=4){
       const q=tapes[i].map(([at,bank,n])=>[at+(n===0?a:n===8?b:0),bank,n]).sort((x,y)=>x[0]-y[0])
       const c=fly(i,q)
       variation.count++
       if(c.end==='ok')variation.ok++
       if(c.stars===3)variation.high++
       variation.end[c.end]=(variation.end[c.end]||0)+1
    }
    metrics.variation.push(variation)
 }
 // Traverse large and small angular limits, around all three pawls.
 const envelope=[
   [1.069,.263,6.72,0],[1.081,1.92,6.7,0],[.649,.234,1.38,0],[.32,.181,1.02,0],
   [.32,.163,.94,.19],[.32,.163,.94,.376],[.32,.163,.94,.452],[.32,.163,.94,.592],
   [.32,.163,.94,.727],[.32,.163,.94,.869],[.32,.163,.94,.98]]
 for(const [distance,offset,angle,u] of envelope)for(let i=0;i<24;i++){
    const q=Math.PI*i/12,a=q+Math.PI*2*(i%5)/5
    const ux=Math.sin(angle*rad)*Math.cos(q),uy=Math.sin(angle*rad)*Math.sin(q)
    const x=offset*Math.cos(a)-mid*ux,y=offset*Math.sin(a)-mid*uy
    const s=fresh(2)
    s.gap=distance
    s.contact=u?1:0;s.ticks=s.contact+Math.round(u*holdTicks)
    for(const [j,b] of s.belts.entries()){
       const sign=j?-1:1
       Object.assign(b,{x:x+sign*arm*.5*ux,y:y+sign*arm*.5*uy,vx:0,vy:0})
    }
    assert.ok(Math.abs(offset-pose(s).offset)<.000001)
    check(s,true)
 }
 metrics.samples=extras.length
 return {metrics,extras}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const {metrics,extras}=study()
 mkdirSync('work/experiments',{recursive:true})
 writeFileSync('work/trimTake.json',JSON.stringify({extras}))
 writeFileSync('work/experiments/trim-study.json',JSON.stringify(metrics,null,2)+'\n')
 console.log(metrics.poses,metrics.minOverlap,metrics.samples,metrics.variation)
}
