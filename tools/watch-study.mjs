// Development only, never imported by the game. Enumerate discrete actions
// and merge states with equal stored energy and identical remaining events.
import {balance,contracts,BRIDGE} from '../src/berth.js'
import {dispatchWatch,shiftRate,watchCount,uniform,replay} from '../src/watch.js'
import {pathToFileURL} from 'node:url'
export const fixtures=[
 [13,14,0,0,13,6,0],[30,13,30,13,13,6,0],
 [30,13,6,13,14,29,6],[29,6,29,26,12,29,6]
]
export function alternatives(mode){
 const plan=fixtures[mode],out=[]
 const seen=new Set([plan.join()])
 function check(a){
   if(seen.has(a.join()))return
   seen.add(a.join())
   const m=balance(mode,a)
   if(m.valid)out.push(a)
 }
 for(let j=0;j<7;j++)for(let k=j+1;k<7;k++)for(const mask of [3,4,8,12,15]){
   if(k===6&&mask&8&&(plan[j]&8))continue
   const a=plan.slice(),x=(a[j]^a[k])&mask
   a[j]^=x;a[k]^=x
   check(a)
   for(let i=0;i<6;i++)if(balance(mode,a).links[i].over)a[i]|=BRIDGE
   check(a)
 }
 for(let i=0;i<7;i++)for(const extra of [4,8,16,2]){
   if(i===6&&extra>=8||extra===2&&plan[i]&3)continue
   const a=plan.slice()
   a[i]|=extra;check(a)
 }
 return out
}
export function vectors(n){
 return Array.from({length:5**n},(_,idx)=>Array.from({length:n},(_,k)=>4-Math.floor(idx/5**k)%5))
}
export function planStudy(m,flat=false){
 const options=flat?[4,3,2,1,0].map(x=>uniform(m,x)):vectors(m.cpus)
 let states=[{energy:m.dawn,service:0,orders:[]}]
 let checked=0,counts=[]
 for(let step=0;step<watchCount;step++){
   const next=new Map()
   for(const {energy,service,orders} of states){
     for(const order of options){
       ++checked
       const r=dispatchWatch(m,step,energy,order)
       if(!r.valid)continue
       const id=Math.round(r.end*1e7),sum=service+r.service
       const prev=next.get(id)
       if(prev&&prev.service>=sum-1e-8)continue
       next.set(id,{energy:r.end,service:sum,orders:[...orders,order]})
     }
   }
   states=[...next.values()]
   counts.push(states.length)
 }
 const item=states.sort((a,b)=>b.service-a.service||b.energy-a.energy)[0]
 if(!item)return {checked,counts,rate:0}
 const {orders,energy,service}=item
 const show=x=>+x.toFixed(4)
 const result=replay(m,orders)
 return {checked,counts,rate:show(shiftRate(m,service)),stars:result.stars,orders,energy:show(energy),work:show(result.work)}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const wide=process.argv.includes('holdout')
 for(const mode of contracts.keys()){
   const tests=wide?alternatives(mode):[fixtures[mode]]
   for(const design of tests){
     const m=balance(mode,design)
     const full=replay(m,Array(watchCount).fill(uniform(m)))
     const best=planStudy(m),flat=planStudy(m,true)
     console.log(JSON.stringify({mode,design,mass:m.mass,full:full.step,best,flat:flat.rate}))
   }
 }
}
