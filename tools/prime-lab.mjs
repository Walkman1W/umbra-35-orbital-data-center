// Thermal balance for an isolated branch. kW = kJ/s. The reference
// uses midpoint substeps, distinct from either production candidate.
import {cpus} from 'node:os'
import {performance} from 'node:perf_hooks'
import {mkdirSync,writeFileSync} from 'node:fs'
const dt=1/60
const loads=[.38,.68,1]
function schedule(random){
 let seed=35071
 function next(){seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
 return Array.from({length:random?59:36},(_,j)=>{
   const heat=new Float64Array(2400)
   let q=0
   for(let i=0;i<heat.length;i++){
     if(random?next()<.011:i%400===0)q=loads[random?Math.floor(next()*3):(j+i/400)%3]
     heat[i]=2+42*q
   }
   const c=random?27+next()*17:[31,36,42][j%3],k=random?.61+next()*.68:[.79,.86,1.13][j%3]
   const start=random?37+next()*11:38+Math.floor(j/3)
   return {c,k,start,heat,euler:dt/c,exact:-Math.expm1(-dt*k/c)/k}
 })
}
function evaluate(series){
 const err={euler:0,exact:0,closure:0,breaks:0}
 for(const {c,k,start,heat,euler,exact} of series){
    let a=start,b=start,r=start,net=0
    const h=dt/32
    for(const q of heat){
       const d=(q-k*(b-26))*exact
       net+=d*c
       b+=d
       a+=(q-k*(a-26))*euler
       for(let u=0;u<32;u++){
          const m=r+.5*h*(q-k*(r-26))/c
          r+=h*(q-k*(m-26))/c
       }
       err.euler=Math.max(err.euler,Math.abs(a-r))
       err.exact=Math.max(err.exact,Math.abs(b-r))
       err.closure=Math.max(err.closure,Math.abs(c*(b-start)-net))
       if((a>58)!==(b>58))err.breaks++
    }
 }
 return err
}
function run(set,method){
   let sum=0
   const t=performance.now()
   for(let j=0;j<37;j++)for(let i=0;i<set.length;i++){
      const row=set[i],k=row.k
      const c=row[method],Q=row.heat
      let T=row.start
      for(let f=0;f<Q.length;f++)T+=(Q[f]-k*(T-26))*c
      sum+=T
   }
   return {elapsed:performance.now()-t,sum}
}
function test(held){
 const set=schedule(held)
 const err=evaluate(set)
 const names=['euler','exact']
 const times={euler:[],exact:[]}
 let check=0
 for(let p=0;p<17;p++)for(let j=0;j<2;j++){
    const method=names[(j+p)%2]
    const trial=run(set,method)
    if(p>3)times[method].push(trial.elapsed)
    check+=trial.sum
 }
 const metrics={}
 for(const method of names){
    const sorted=[...times[method]].sort((a,b)=>a-b)
    metrics[method]={median:sorted[6],p95:sorted[12]}
 }
 return {held,tracks:set.length,steps:set.length*2400*37,err,check,metrics,times}
}
const record={cpu:cpus()[0].model,node:process.version,platform:process.platform,spec:'60 Hz / 40 s · kJ / K',sets:[test(false),test(true)]}
mkdirSync('work/experiments',{recursive:true})
writeFileSync('work/experiments/prime-lab.json',JSON.stringify(record,null,2))
console.log(record.sets.map(t=>[t.steps,t.err,t.metrics]))
