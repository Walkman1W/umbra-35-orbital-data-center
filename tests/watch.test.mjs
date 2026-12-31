import test from 'node:test'
import assert from 'node:assert/strict'
import {balance,efficiency,nCool,day,night} from '../src/berth.js'
import {dispatchWatch,review,watchCount,acceptOrder,restoreWatches,uniform,replay,undoWatch,openWatch} from '../src/watch.js'
import {alternatives,fixtures,vectors,planStudy} from '../tools/watch-study.mjs'

const close=(a,b,unit='')=>assert.ok(Math.abs(a-b)<.00001,[a,b,unit].join(' vs '))
const copy=x=>JSON.parse(JSON.stringify(x))
const bestOrders=[
 [[4,4],[4,4],[3,4],[1,4],[4,4],[4,4]],
 [[4,4,4],[4,4,4],[1,3,3],[1,4,4],[4,4,4],[3,4,4]],
 [[4,4,4],[4,4,4],[3,4,4],[1,2,4],[4,4,4],[3,4,4]],
 [[4,4,4],[4,4,4],[0,4,3],[0,4,4],[4,4,4],[3,4,4]]
]

// Independent right-half nodal balance. Each binding constraint is
// evaluated at Q=0 and Q=1. Search all crossings including both signs.
function reference(m,turn,start,orders){
 const lit=turn%2===0,mins=lit?day:night
 let isolated=-1,stressed=-1
 if(turn===3){
   isolated=m.eq.findIndex(e=>e.rad&&e.compute)
   if(isolated===-1)isolated=m.eq.findIndex(e=>e.rad)
 }
 if(turn===4)stressed=m.links.map((e,i)=>[i,Math.abs(e.daylight)/e.power]).sort((a,b)=>b[1]-a[1])[0][0]
 const o=orders.slice(),data=m.eq.map((e,i)=>{
   const it=e.compute?m.c.kw*o.shift()/4:0
   const load=2+it+(turn===5&&i===0?8:0)
   return {...e,it,load,waste:load+4/7,rad:e.rad&&i!==isolated}
 })
 const sum=(a,f)=>a.reduce((s,e)=>s+f(e),0)
 const demand=sum(data,e=>e.load),heat=sum(data,e=>e.waste)
 const fin=sum(data,e=>+e.rad),pv=sum(data,e=>+e.pv),cells=sum(data,e=>+e.battery)
 const possible=lit?m.solar*(turn===2?.62:1):0
 if(heat>fin*nCool+1e-7||lit&&demand>possible+1e-7)return null
 const limit=lit?Math.min(possible-demand,(m.cap-start)*60/mins/efficiency):0
 const choices=[0,limit]
 const lines=[]
 for(let i=0;i<6;i++){
   const right=data.slice(i+1),link=m.links[i]
   const max=(link.boost?40:0)+m.c.bus*(stressed===i?.52:1)
   const loop=sum(right,e=>(e.rad?heat/fin:0)-e.waste)
   if(Math.abs(loop)>link.thermal+1e-7)return null
   const dc=q=>sum(right,e=>e.load-(lit&&e.pv?(demand+q)/pv:0)+(e.battery?(lit?q:-demand)/cells:0))
   const denom=dc(1)-dc(0)
   if(Math.abs(denom)>1e-10)choices.push((-max-dc(0))/denom,(max-dc(0))/denom)
   lines.push({max,dc,loop})
 }
 const charge=choices.sort((a,b)=>b-a).find(q=>q>=-1e-7&&q<=limit+1e-7&&lines.every(e=>Math.abs(e.dc(q))<=e.max+1e-7))
 if(charge===undefined)return null
 let end=start,work=0
 const total=sum(data,e=>e.it)
 for(let i=0;i<mins;i++){
   end+=lit?charge*efficiency/60:-demand/60/efficiency
   if(end<m.reserve-1e-7||end>m.cap+1e-7)return null
   work+=total/60
 }
 return {end,work,charge,lines}
}
for(const held of [false,true])test('independent minute integration and both DC constraints on '+(held?'holdout hulls':'accepted designs'),()=>{
 let n=0,throttled=0,good=0,lowBound=0
 for(let mode=0;mode<4;mode++){
   const cases=held?alternatives(mode).filter((_,i)=>i%3===1):[fixtures[mode]]
   for(const design of cases){
     const m=balance(mode,design)
     assert.ok(m.valid)
     const opts=vectors(m.cpus)
     for(let turn=0;turn<watchCount;turn++){
       const levels=turn%2?[m.cap,m.cap*.819,m.reserve]:[m.dawn,(m.dawn+m.cap)/2,m.cap]
       for(const energy of levels)for(const orders of opts){
         const a=dispatchWatch(m,turn,energy,orders)
         const b=reference(m,turn,energy,orders)
         n++
         if(a.valid!==!!b)assert.fail(JSON.stringify({mode,design,turn,orders,energy,issue:a.issue,ref:b?.end}))
         if(!b)continue
         good++
         close(a.charge,b.charge,'kW')
         close(a.end,b.end,'kWh')
         close(a.work,b.work,'kWh IT')
         if(a.charge<a.dcMax-1e-6)throttled++
         if(a.lower>1e-6)lowBound++
         b.lines.forEach((e,i)=>{
            close(a.links[i].dc,e.dc(b.charge),'joint DC')
            close(a.links[i].loop,e.loop,'joint heat')
         })
       }
     }
   }
 }
 assert.ok(good>0&&throttled>0&&good<n)
 console.log({held,n,good,throttled,lowBound})
})
test('each baseline has a three-star route and its IT work differs from premium service',()=>{
 for(const [i,hull] of fixtures.entries()){
   const m=balance(i,hull)
   const plan=planStudy(m),even=planStudy(m,true)
   const run=replay(m,bestOrders[i])
   assert.equal(run.stars,3)
   assert.ok(plan.rate>even.rate)
   assert.ok(Math.abs(run.rate-plan.rate)<.0001)
   assert.ok(run.work<run.service)
   assert.equal(replay(m,Array(6).fill(uniform(m))).done,false)
   close(run.log[0].start,m.dawn)
   for(const r of run.log)assert.ok(r.end>=m.reserve-1e-7)
 }
})
test('log recovery ignores invented rewards, overlong orders, malformed controls and infeasible windows',()=>{
 const m=balance(0,fixtures[0]),real=openWatch(m)
 for(const orders of bestOrders[0]){real.draft=orders;assert.ok(acceptOrder(m,real))}
 const expected=review(m,real)
 assert.equal(expected.stars,3)
 assert.equal(acceptOrder(m,real),null)
 assert.ok(undoWatch(real))
 const forged=copy(real)
 Object.assign(forged.best,{stars:80,rate:2000,energy:2000})
 forged.best.orders.push([4,4])
 forged.energy=1e21;forged.stars=999;forged.draft=[NaN,5];forged.orders.splice(2,1,[4,-1])
 const a=restoreWatches([forged,real,{},null,forged])
 assert.equal(a.length,4);assert.equal(a[1],null);assert.equal(a[2],null)
 assert.equal(a[0].orders.length,2);assert.deepEqual(a[0].draft,[4,4])
 assert.equal(a[0].best.stars,3)
 close(a[0].best.rate,expected.rate)
 close(review(m,a[0]).energy,expected.log[1].end)
 const full=restoreWatches([{...real,orders:Array(20).fill([4,4]),best:{...real.best,orders:[]}}])[0]
 assert.equal(full.orders.length,3)
 assert.equal(full.best,null);assert.equal(acceptOrder(m,full),null)
 const invalid=balance(0,[0,0,0,0,0,0,0])
 assert.equal(openWatch(invalid),null)
 for(const a of [undefined,[],[4,4,4],[1,1.5],[0,5],['4',1],[true,1]])assert.equal(dispatchWatch(m,0,m.dawn,a),null)
 for(const n of [Infinity,NaN,-1,1000])assert.equal(dispatchWatch(m,0,n,[4,4]),null)
 assert.equal(dispatchWatch(m,6,m.dawn,[4,4]),null)
})
