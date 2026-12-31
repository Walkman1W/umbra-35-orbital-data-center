// FAR SHORE / commissioning. kW, kWh, minutes. Each bay boundary carries
// the signed imbalance on its port side. All loads survive curtailment.
// An infeasible orbit is a forecast only. Trip at the first violation.
import {bound} from './flight.js'
import {CPU,CELL,PV,RAD,BRIDGE,safeDesign,bays,nSolar,nCool,cellSize,guard,efficiency} from './berth.js'

export const voyages=[
 {id:'SAT 01',name:['河口测绘','Estuary'],plan:[14,0,4,9,0,2,1],source:6,bay:1,
  kw:32,bus:46,cold:36,storage:3.6,order:55,goal:65,pv:-1,rad:-1,port:3},
 {id:'SAT 02',name:['海岸监测','Coastwatch'],plan:[2,13,6,1,4,9,0],source:0,bay:4,
  kw:27,bus:42,cold:33,storage:4.2,order:72,goal:75,pv:-1,rad:1,port:5},
 {id:'SAT 03',name:['晨昏交接','Terminator'],plan:[14,13,0,13,14,1,0],source:5,bay:2,
  kw:34,bus:36,cold:31,storage:3.6,order:91,goal:103,pv:3,rad:1,port:8}
]
export const gear=[PV,RAD,BRIDGE],packs=[[2,1,1],[1,2,1],[1,1,3]]
export const spans=[25,30,15,10,10],marks=[0,25,55,70,80,90]
export const names=[['展翼包','Solar'],['低温包','Cooling'],['母线包','Bus']]
export const shifts=[['晨光','Dawn'],['强光','Noon'],['入影','Ingress'],['夜班','Night'],['下传','Return']]
export const targets=m=>bays.filter(i=>!(voyages[m].plan[i]&3))
export const transit=(m,bay)=>({source:voyages[m].source,bay,plan:voyages[m].plan.slice()})
export function settled(m,bay){
 const {source,plan}=transit(m,bay)
 if(!targets(m).includes(bay))return null
 plan[bay]|=plan[source]&3
 plan[source]&=~3
 return plan
}
export const reserve=(base,plan,pack)=>gear.map((bit,j)=>packs[pack][j]-plan.reduce((z,v,i)=>z+Number(!!((v^base[i])&bit)),0))
export function validLayout(m,pack,bay,plan){
 if(!voyages[m]||!packs[pack]||!Array.isArray(plan)||plan.length!==7)return false
 const base=settled(m,bay)
 return !!base&&safeDesign(plan).every((v,i)=>v===plan[i]&&(v&3)===(base[i]&3)&&(v&base[i])===base[i])&&
     reserve(base,plan,pack).every(v=>v>=0)
}
export const validLevels=x=>Array.isArray(x)&&x.length===5&&spans.every((_,i)=>Number.isInteger(x[i])&&x[i]>=0&&x[i]<=5)
export const dayKit=(job,i)=>({pv:i===1?job.pv:-1,rad:i===2?job.rad:-1})
const epsilon=1e-7
const mask=(v,b)=>Number(!!(v&b))

// Prefix fractions also define the exact affine transfer for arbitrary
// battery state. Fractions at the seventh boundary sum to one.
export function grid(m,plan){
 const job=voyages[m],nodes=[]
 let cpu=0,cells=0,wings=0,fins=0
 for(const v of plan){
    cpu+=Number((v&3)===CPU);cells+=Number((v&3)===CELL)
    wings+=mask(v,PV);fins+=mask(v,RAD)
    nodes.push({cpu,cells,wings,fins,bus:job.bus+40*mask(v,BRIDGE),cold:job.cold+32*mask(v,BRIDGE)})
 }
 if(!cpu||!cells||!fins||!wings)throw RangeError('No live bus')
 const cap=cells*cellSize,min=cells*guard
 const rating=cpu*job.kw
 const states=spans.map((span,i)=>{
    const {pv,rad}=dayKit(job,i)
    const dark=i>=2
    const n=wings-Number(pv>=0&&!!(plan[pv]&PV)),r=fins-Number(rad>=0&&!!(plan[rad]&RAD))
    const solar=dark?0:n*nSolar,cool=r*nCool
    const cuts=nodes.slice(0,6).map((q,j)=>({
      n:(q.wings-Number(pv>=0&&j>=pv&&!!(plan[pv]&PV)))/n,
      r:(q.fins-Number(rad>=0&&j>=rad&&!!(plan[rad]&RAD)))/r,
      c:q.cells/cells,k:q.cpu*job.kw,base:2*(j+1),aux:4*(j+1)/7,bus:q.bus,cold:q.cold}))
    const choices=[]
    for(let l=0;l<=5;l++){
       const duty=l/5,compute=rating*duty,draw=compute+14,waste=draw+4,work=compute*span/60
       // Symmetric pack current limits while charging, SOC protection cuts
       // positive current to zero at saturation, excess sunlight is spilled.
       const charge=Math.min(solar-draw,cells*20)
       const rate=charge<0?charge/efficiency:charge*efficiency
       const heat=(waste-cool)*span/60
       let peak=0,rest=0,link=-1,idleLink=-1,hot=false,idleHot=false
       for(let j=0;j<6;j++){
          const q=cuts[j],load=q.k*duty+q.base
          const cooling=Math.abs(load+q.aux-q.r*waste)/q.cold
          const running=Math.abs(q.n*(draw+charge)-q.c*charge-load)/q.bus
          const full=Math.abs(q.n*draw-load)/q.bus
          if(Math.max(cooling,running)>peak){peak=Math.max(cooling,running);link=j;hot=cooling>running}
          if(Math.max(cooling,full)>rest){rest=Math.max(cooling,full);idleLink=j;idleHot=cooling>full}
       }
       choices.push({i,l,span,dark,pv,rad,solar,cool,work,compute,draw,waste,charge,rate,heat,
         peak,rest,link,idleLink,hot,idleHot})
    }
    return choices
 })
 return {m,job,plan,cap,min,rating,wings,fins,states}
}
function block(g,q,b,h,minutes=q.span){
 const pre=q.rate<=0||b<g.cap-epsilon
 const post=q.rate>0&&b+q.rate*minutes/60>g.cap+epsilon
 const full=post&&(!pre||q.rest>q.peak)
 const peak=full?q.rest:q.peak,link=full?q.idleLink:q.link,hot=full?q.idleHot:q.hot
 const raw=b+q.rate*minutes/60
 const energy=Math.min(g.cap,raw),heat=Math.max(0,h+q.heat*minutes/q.span)
 const work=q.compute*minutes/60
 const spill=Math.max(0,(q.solar-q.draw-q.charge)*minutes/60)+Math.max(0,raw-g.cap)/efficiency
 const faults=[]
 const add=(kind,minute)=>faults.push({kind,at:marks[q.i]+bound(minute,0,minutes),link,hot})
 if(pre&&q.peak>1+epsilon)add(q.hot?'pipe':'wire',0)
 else if(post&&q.rest>1+epsilon)add(q.idleHot?'pipe':'wire',60*(g.cap-b)/q.rate)
 if(energy<g.min-epsilon)add('reserve',q.rate<0&&b>=g.min?60*(g.min-b)/q.rate:0)
 if(heat>g.job.storage+epsilon)add('thermal',q.heat>0?q.span*(g.job.storage-h)/q.heat:0)
 return {...q,energy,heat,work,spill,peak,link,hot,fault:faults.sort((a,b)=>a.at-b.at)[0]||null}
}
export function simulate(g,levels,minute=90){
 let energy=g.min,heat=0,work=0,peak=0,tank=0,spill=0,first=null,worst=null
 const rows=[]
 for(const [i,n] of levels.entries()){
    const q=g.states[i][n],span=bound(minute-marks[i],0,q.span)
    if(i&&span<=0)break
    const r=block(g,q,energy,heat,span)
    energy=r.energy;heat=r.heat;work+=r.work;spill+=r.spill
    if(r.peak>peak){worst=r;peak=r.peak}
    tank=Math.max(tank,heat)
    if(!first&&r.fault)first={i,...r.fault}
    rows.push({...r,done:work})
 }
 if(!first&&minute>=90&&work<g.job.order-epsilon)first={i:4,kind:'quota',at:90}
 return {rows,energy,heat,work,spill,peak,tank,worst,first,ok:!first&&minute>=90,slack:energy-g.min}
}

// Exact discrete dispatch. Visit high duty first and prune only when even
// full draw in every remaining window cannot match the incumbent.
export function schedule(g){
 let best=null,work=-1,leaves=0,calls=0,peak=2,thermal=Infinity
 const levels=[0,0,0,0,0]
 function run(i,b,h,w,p,tank){
    calls++
    if(i===5){
       leaves++
       if(w>work+epsilon||Math.abs(w-work)<epsilon&&(p<peak-epsilon||Math.abs(p-peak)<epsilon&&tank<thermal-epsilon)){
          best=levels.slice();work=w;peak=p;thermal=tank
       }
       return
    }
    for(let n=5;n>=0;n--){
       const q=g.states[i][n]
       const sum=w+q.work
       if(sum+g.rating*(90-marks[i+1])/60<work-epsilon)break
       const raw=b+q.rate*q.span/60
       if(raw<g.min-epsilon)continue
       const heat=Math.max(0,h+q.heat)
       if(heat>g.job.storage+epsilon)continue
       const pre=q.rate<=0||b<g.cap-epsilon
       const post=q.rate>0&&raw>g.cap+epsilon
       const ratio=Math.max(pre?q.peak:0,post?q.rest:0)
       if(ratio>1+epsilon)continue
       levels[i]=n
       run(i+1,Math.min(g.cap,raw),heat,sum,Math.max(p,ratio),Math.max(tank,heat))
    }
 }
 run(0,g.min,0,0,0,0)
 return {best,work,peak,thermal,leaves,calls,ok:work>=g.job.order-epsilon}
}
export function* layouts(m,pack,bay,partial=settled(m,bay)){
 const base=settled(m,bay)
 if(!base)return
 const stock=reserve(base,partial,pack),plan=partial.slice()
 function* install(j,a,left=stock[j]){
    if(j===3){yield plan.slice();return}
    const bit=gear[j]
    if(left)for(let i=a;i<(j?6:7);i++){
       if(plan[i]&bit)continue
       plan[i]|=bit
       yield* install(j,i+1,left-1)
       plan[i]&=~bit
    }
    yield* install(j+1,0)
 }
 yield* install(0,0)
}
export function recommendation(m,pack,bay,partial,firstWin=false){
 let best=null,steps=0
 const base=settled(m,bay)
 for(const plan of layouts(m,pack,bay,partial)){
    steps++
    const trial=schedule(grid(m,plan))
    if(!trial.best)continue
    const unused=reserve(base,plan,pack).reduce((n,v,i)=>n+v*(i===2?1:2),0)
    if(!best||trial.work>best.work+epsilon||Math.abs(trial.work-best.work)<epsilon&&
      (unused>best.unused||unused===best.unused&&trial.peak<best.peak))best={...trial,plan,unused}
    if(firstWin&&best?.ok)break
 }
 return best&&{...best,steps}
}
