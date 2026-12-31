import {thermalJobs,rebuild,stability} from '../src/thermostat.js'
import {pathToFileURL} from 'node:url'

export const plans=[
 [[14,5],[21,6],[28,1],[42,3],[49,4],[63,3],[70,1],[77,3],[84,4]],
 [[7,2],[14,1],[21,4],[28,5],[42,3],[49,1],[56,2],[63,4],[70,3],[84,4]]
].map(a=>a.map(([m,k])=>[m*30,k]))
// Independent quarter-second RK4. Within a step, use the heat source,
// circuit count and contact state of that interval at both endpoints.
export function reference(mode,commands){
 const rows=thermalJobs[mode].rows
 let p=29,r=4,u=4,goal=4,stage=0,cmd=0
 const result=[[p,r,u]]
 const K=[.72,1.29,1.92,2.63,3.56,4.68,6.25]
 for(let tick=0;tick<21600;tick++){
   if(commands[cmd]?.[0]*8===tick)goal=commands[cmd++][1]
   if(rows[stage+1]&&rows[stage+1][0]*240===tick)stage++
   const [start,it,n,tilt]=rows[stage]
   const prev=stage?rows[stage-1][3]:tilt
   const motor=Math.sign(goal-u)*Math.min(.025,Math.abs(goal-u))
   function f(x,y,t){
     const z=u+t*motor
     const a=Math.min(1,(tick+t)/240-start)
     const theta=tilt+(prev-tilt)*(1-a)*(1-a)*(1+2*a)
     const solar=tick<13200?8.166*Math.sin((90-theta)*Math.PI/180):0
     const i=Math.min(5,Math.floor(z))
     const flux=(K[i]*(1-(z-i))+K[i+1]*(z-i))*(x-y)
     return [(it+20.26+.019*z*z*z-flux)/2160,
       (flux+n*(4+solar)-n*.036*5.670374419e-8*(y+273.15)**4)/4180]
   }
   const a=f(p,r,0),b=f(p+a[0]/8,r+a[1]/8,.5)
   const c=f(p+b[0]/8,r+b[1]/8,.5),d=f(p+c[0]/4,r+c[1]/4,1)
   p+=(a[0]+2*b[0]+2*c[0]+d[0])/24
   r+=(a[1]+2*b[1]+2*c[1]+d[1])/24
   u=Math.abs(goal-u-motor)<1e-9?goal:u+motor
   if((tick+1)%240===0)result.push([p,r,u])
 }
 return result
}
export function study(seed=35,runs=48){
 let maxCore=0,maxRad=0,residual=0,travel=0,count=0
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const stats=[]
 for(const mode of [0,1]){
   const cards=[plans[mode],...Array.from({length:7},(_,k)=>[[0,k]])]
   for(let i=0;i<runs;i++){
     const orders=[]
     for(let j=0;j<2700;j+=1+Math.floor(rand()*155))orders.push([j,Math.floor(rand()*7)])
     cards.push(orders)
   }
   for(const [j,play] of cards.entries()){
     const exact=reference(mode,play)
     const s=rebuild(mode,play)
     for(const [i,[p,r,v]] of exact.entries()){
       maxCore=Math.max(maxCore,Math.abs(s.history[i][0]-p))
       maxRad=Math.max(maxRad,Math.abs(s.history[i][1]-r))
       travel=Math.max(travel,Math.abs(s.history[i][2]-v))
       count++
     }
     const err=(s.core-29)*2160+(s.radiator-4)*4180-s.input-s.absorbed+s.rejected
     residual=Math.max(residual,Math.abs(err))
     if(j<8)stats.push({mode,control:j?j-1:'sequence',stability:stability(s),min:s.low,max:s.high,changes:s.changes.length})
   }
 }
 return {count,maxCore,maxRad,residual,travel,stats}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 console.log(JSON.stringify({primary:study(200612,48),holdout:study(351101,8)},null,2))
}
