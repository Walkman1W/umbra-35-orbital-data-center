import {bound,rad} from './flight.js'

// Educational closed, two-node heat balance. Time in seconds, temperature in
// degrees Celsius, heat flow in kW. Each fixed step straddles neither a change
// of commanded endpoints nor a change of orbit, workload or active surface.
export const tickSeconds=2,perMinute=60/tickSeconds,period=90*perMinute
export const radiatorHeat=4180,coreHeat=2160
export const conductance=[.72,1.29,1.92,2.63,3.56,4.68,6.25] // kW/K
export const normalFlow=4
export const thermalJobs=[
 // start (min), computing (kW), wet panels and angle from solar normal
 {lo:23,hi:35,rows:[[0,62,12,90],[12,100,12,90],[28,18,12,90],[44,88,12,90],[55,88,12,90],[66,21,12,90],[79,95,12,90]]},
 {lo:25,hi:33,rows:[[0,66,12,90],[9,26,12,90],[21,97,12,90],[31,91,10,86],[44,20,10,86],[55,20,10,86],[62,84,12,90],[74,35,12,90],[83,98,12,90]]}
]
export const pumpKW=u=>.26+.019*u*u*u // kW
export function heatLedger(mode=0){
 return {mode,clock:0,remainder:0,valve:normalFlow,set:normalFlow,core:29,radiator:4,high:29,low:29,
   rejected:0,absorbed:0,input:0,pump:0,good:0,changes:[],history:[[29,4,normalFlow]],peak:0}
}
const stepFlow=(pos,set)=>pos+bound(set-pos,-tickSeconds/10,tickSeconds/10)
const transfer=u=>conductance[Math.floor(u)]+(u%1)*(conductance[Math.ceil(u)]-conductance[Math.floor(u)])
export function thermalStage(s){
 const rows=thermalJobs[s.mode].rows
 let i=0
 while(i+1<rows.length&&s.clock>=rows[i+1][0]*perMinute)i++
 return i
}
// The two failed loops isolate at once. The remaining banks slew over
// one orbital minute (zero velocity at both ends of the stroke).
function shieldAt(s,i,offset=0){
 const rows=thermalJobs[s.mode].rows
 const row=rows[i],to=row[3]
 if(!i||to===rows[i-1][3])return to
 const a=bound((s.clock+offset)/perMinute-row[0])
 return rows[i-1][3]+(to-rows[i-1][3])*a*a*(3-2*a)
}
function flux(p,r,valve,row,sun,shade){
 const [,work,panels]=row
 const pump=pumpKW(valve)
 const demand=work+20+pump
 const watts=transfer(valve)*(p-r)
 const emission=panels*.04*.9*5.670374419e-8*(r+273.15)**4
 const absorbed=panels*4+(sun?panels*20*1.361*.3*Math.abs(Math.cos(shade*rad)):0)
 return {demand,pump,watts,emission,absorbed,shade}
}
export function cooling(s){
 const rows=thermalJobs[s.mode].rows,i=thermalStage(s),row=rows[i],next=rows[i+1]
 const minute=s.clock/perMinute,sun=minute<55||minute===90
 const f=flux(s.core,s.radiator,s.valve,row,sun,shieldAt(s,i))
 return {...f,minute,sun,i,row,next,slope:(f.demand-f.watts)*60/coreHeat}
}
export function turnValve(s,k){
 if(!Number.isInteger(k)||k<0||k>6||k===s.set||s.clock>=period)return false
 s.set=k
 if(s.changes.at(-1)?.[0]===s.clock)s.changes.pop()
 if((s.changes.at(-1)?.[1]??normalFlow)!==k)s.changes.push([s.clock,k])
 return true
}
// Explicit midpoint. The same exchange flux leaves the core and enters
// the radiator. No discarded surplus and no artificial temperature clamps.
function step(s,record){
 const contract=thermalJobs[s.mode]
 const i=thermalStage(s),row=contract.rows[i]
 const next=stepFlow(s.valve,s.set),dt=tickSeconds,sun=s.clock<55*perMinute
 const f=flux(s.core,s.radiator,s.valve,row,sun,shieldAt(s,i))
 const p=s.core+.5*dt*(f.demand-f.watts)/coreHeat
 const r=s.radiator+.5*dt*(f.watts+f.absorbed-f.emission)/radiatorHeat
 const g=flux(p,r,(s.valve+next)*.5,row,sun,shieldAt(s,i,.5))
 s.core+=dt*(g.demand-g.watts)/coreHeat
 s.radiator+=dt*(g.watts+g.absorbed-g.emission)/radiatorHeat
 s.valve=next
 s.clock++
 if(!record)return
 s.good+=Number(p>=contract.lo&&p<=contract.hi)
 s.high=Math.max(s.high,s.core)
 s.low=Math.min(s.low,s.core)
 s.rejected+=dt*g.emission
 s.absorbed+=dt*g.absorbed
 s.input+=dt*g.demand
 s.pump+=dt*g.pump
 s.peak=Math.max(s.peak,g.watts)
 if(s.clock%perMinute===0)s.history.push([s.core,s.radiator,s.valve])
}
export function runThermal(s,seconds){
 if(!Number.isFinite(seconds)||seconds<=0||s.clock>=period)return
 s.remainder+=seconds
 while(s.remainder+1e-8>=tickSeconds&&s.clock<period){
   s.remainder-=tickSeconds
   step(s,true)
 }
 if(Math.abs(s.remainder)<1e-8||s.clock===period)s.remainder=0
}
export function estimate(s,minutes=5,level=s.set){
 const p={...s,set:level}
 const until=Math.min(period,p.clock+Math.round(minutes*perMinute))
 while(p.clock<until)step(p,false)
 return p.core
}
export const stability=s=>s.good/period
export const grades=[.79,.90,.97]
export const thermalStars=s=>s.clock<period?0:grades.filter(q=>s.good>=q*period-1e-7).length

export function advise(s,minutes=5){
 let choice=s.set,loss=Infinity,value=s.core
 for(let k=0;k<=6;k++){
   const q=estimate(s,minutes,k),error=Math.abs(q-29)+Math.abs(k-s.set)*.018
   if(error<loss){loss=error;choice=k;value=q}
 }
 return {choice,value}
}
// A compact sequence of integer commands reconstructs the state without
// trusting physical values, achievements, or a serialized simulation object.
export function rebuild(mode,commands,end=period){
 if(!thermalJobs[mode]||!Array.isArray(commands)||commands.length>period||
    !Number.isInteger(end)||end<0||end>period)return null
 const s=heatLedger(mode)
 let last=-1
 for(const item of commands){
   if(!Array.isArray(item)||item.length!==2)return null
   const [clock,setting]=item
   if(!Number.isInteger(clock)||clock<0||clock>=period||last>=clock||!Number.isInteger(setting)||setting<0||setting>6)return null
   if(clock<=end){runThermal(s,(clock-s.clock)*tickSeconds);turnValve(s,setting)}
   last=clock
 }
 runThermal(s,(end-s.clock)*tickSeconds)
 return s
}
export function restoreLoops(data){
 return [0,1].map(mode=>{
   const log=data?.[mode]
   const s=log&&rebuild(mode,log.play)
   return s?{play:s.changes,good:s.good,stars:thermalStars(s)}:null
 })
}
