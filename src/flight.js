// Deterministic simulation shared by the flight director, map, builder and tests.
// All flight profile values (other than the energy model) are game parameters.
import {predict} from './physics.js'

export const bound=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
export const mix=(a,b,k)=>a+(b-a)*k
export const ease=x=>bound(x)**2*(3-2*bound(x))
export const ramp=(a,b,x)=>ease((x-a)/(b-a))
export const round=n=>Math.round(n*10000)/10000
export const rad=Math.PI/180
export const parts=['cell','cool','laser']
export const stops=[11,17.5,22,30]
export function launchState(){
  return {stage:0,time:-3,go:false,hold:false,throttle:100,stress:0,loss:0,assist:false,used:false,accuracy:0,miss:false,aborts:0}
}
export function flightData(s){
  const t=Math.max(0,s.time)
  const throttle=s.throttle*.01
  const q=54*Math.exp(-(((t-7.65)/2.16)**2))*throttle**2
  const velocity=t<11?1.9*(t/11)**1.42:t<17.5?mix(1.9,4.37,(t-11)/6.5):t<22?mix(4.37,6.18,(t-17.5)/4.5):mix(6.18,8.28,(t-22)/8)
  const speed=velocity-s.loss*.01
  const alt=t<11?64*(t/11)**2.12:t<17.5?mix(64,139,(t-11)/6.5):t<22?mix(139,230,(t-17.5)/4.5):mix(230,475,(t-22)/8)
  return {q,alt,speed,trim:t>=22?bound((speed-6.18)/2.1):0,good:Math.abs(speed-7.67)<=.22+1e-9}
}
export function burn(s,delta){
  if(!s.go||s.hold||s.miss||s.stage>=4)return
  // Fixed max integration interval avoids missed pressure peaks on slower GPUs.
  for(let time=delta;time>1e-7;time-=1/60){
    const step=Math.min(time,1/60,stops[s.stage]-s.time)
    s.time+=step
    if(s.time>=stops[s.stage]-1e-7)s.time=stops[s.stage]
    if(s.assist){s.used=true;s.throttle=s.time>=4.3&&s.time<10?70:100}
    const {q,speed}=flightData(s)
    s.stress=bound(s.stress+Math.max(0,q-32)*step*2.56,0,100)
    if(s.stage===1)s.loss+=Math.max(0,95-s.throttle)*step*.115
    if(s.time>=22&&((s.assist&&speed>=7.67)||s.time>=30)){
      if(s.assist)return latch(s)
      s.miss='speed'
    }
    if(s.stress>=100)s.miss='stress'
    if(s.time===stops[s.stage]||s.miss){
      s.go=false
      s.hold=true
      break
    }
  }
}
export function latch(s){
  if(s.miss||s.stage>=4)return
  if(s.stage===3){
    const {speed,good}=flightData(s)
    s.go=false
    s.hold=true
    if(!good){s.miss='speed';return}
    s.accuracy=Math.abs(speed-7.67)
  }else if(!s.hold)return
  s.stage++
  s.go=s.stage<4
  s.hold=s.stage===4
}
export function repeatBurn(s){
  const n=s.aborts+1,assist=s.assist
  if(s.miss==='speed')Object.assign(s,{time:22,miss:false,stage:3,hold:false,go:true})
  else Object.assign(s,launchState())
  Object.assign(s,{aborts:n,assist})
}
export function deployState(){
  return {pv:0,fin:0,busy:'',yaw:-15,roll:10,shade:40}
}
// Deployment uses the same staggered extension law as the visible motors.
export const arrayRoll=(progress,i)=>ease(progress*1.56-i*.092)
export const radiatorFold=(progress,i)=>ease(progress*1.3-i*.15)
export function attitude(s){
  const bus=s.yaw-25
  const solarGain=bound(Math.cos((bus+s.roll)*rad))
  const left=Math.abs(Math.cos((bus+s.shade)*rad))
  const right=Math.abs(Math.cos((bus-s.shade)*rad))
  // One illuminated face of each 5×4 m panel absorbs 30% of an assumed
  // 1361 W/m² direct beam. The base model already includes diffuse heating.
  const absorbed=12*5*4*1.361*.30*(left+right)/2
  return {bus,solarGain,absorbed,left,right}
}
export function geometry(s){
  const pose=attitude(s)
  let active=0,panels=0
  for(let i=0;i<7;i++)active+=2*arrayRoll(s.pv,i)
  // Isolate each rotary union until both its leaves have latched.
  for(let i=0;i<3;i++)if(radiatorFold(s.fin,i)===1)panels+=4
  const p=active*16.38*pose.solarGain
  const cooling=(predict().rejected-pose.absorbed)*panels/12
  const ready=s.pv===1&&s.fin===1&&p>=227&&cooling>=140
  return {p,cooling,ready,...pose}
}
export function armState(){
  return {installed:[],item:'ai',x:-1.5,z:.9,yaw:-30,action:0,locked:false,moves:0,assist:false,slide:null,landed:[]}
}
export function aligned(s){return Math.abs(s.x)<.082&&Math.abs(s.z)<.082&&Math.abs(s.yaw)<3}
export function nextArm(s){
  s.installed.push(s.item)
  if(!s.landed)s.landed=[]
  s.landed.push(s.slide?.success?{gap:s.slide.gap,elapsed:s.slide.elapsed,stops:s.slide.stops,success:true}:null)
  Object.assign(s,{slide:null,action:0,locked:false,item:'',x:1.32,z:-1.12,yaw:45})
}
// Operate a live 90-minute orbit. Starting at 52 kWh reproduces the lab
// case. A capacitor carries 9 kWh, a pump adds heat transport. Only a
// sustained powered transmission can deliver the last packet before LOS.
export const open=72,close=86
export const linkPower=18
export const duration=mod=>mod==='laser'?2:5
export function orbitState(mod='',pose=null){
  const q=mod==='cell'?61:52
  const orientation=pose&&geometry(pose).ready?{yaw:pose.yaw,roll:pose.roll,shade:pose.shade}:{yaw:25,roll:0,shade:90}
  return {mod,orientation,time:0,battery:q,load:100,work:0,panels:12,hot:0,worst:0,high:0,low:q,tx:0,sending:false,step:0,rate:1,go:false,trace:[q]}
}
export function telemetry(s){
  const day=s.time<55||s.time>=90
  const {solarGain,absorbed}=attitude(s.orientation)
  const solar=day?196.56*solarGain:0
  const link=s.sending&&s.time>=open&&s.time<close&&s.tx<duration(s.mod)
  const bus=s.load+20+(link?linkPower:0)
  const heat=predict({panels:s.panels}).rejected+(s.mod==='cool'?18:0)-(day?absorbed*s.panels/12:0)
  const margin=heat-(bus+10)
  const net=solar-bus
  return {solar,day,link,bus,margin,net,absorbed:day?absorbed*s.panels/12:0,rate:net>=0?net*.95:net/.95}
}
export function integrate(s,minutes,trace=true){
  const end=bound(s.time+minutes,s.time,90)
  while(end-s.time>1e-8){
    const a=telemetry(s)
    const dt=Math.min(end-s.time,Math.floor(s.time+1e-8)+1-s.time,a.link?duration(s.mod)-s.tx:Infinity)
    s.work+=s.load*dt/60
    s.battery=bound(s.battery+a.rate*dt/60,0,130)
    s.low=Math.min(s.low,s.battery)
    // Thermal buffer in kWh, margins refill it up to the design limit.
    s.hot=Math.max(0,s.hot-a.margin*dt/60)
    s.high=Math.max(s.high,s.hot)
    s.worst=Math.min(s.worst,a.margin)
    if(a.link)s.tx=Math.min(duration(s.mod),s.tx+dt)
    s.time+=dt
    if(Math.abs(s.time-Math.round(s.time))<1e-7)s.time=Math.round(s.time)
    if(s.tx>duration(s.mod)-1e-7){s.tx=duration(s.mod);s.sending=false}
    if(s.time>=close)s.sending=false
    if(trace&&Number.isInteger(s.time))s.trace[s.time]=s.battery
  }
  return s
}
const pauses=[35,55,72,86,90]
export function advance(s,minutes){
  if(!s.go||s.time>=90)return false
  const target=pauses[s.step]
  integrate(s,Math.min(minutes,target-s.time))
  if(s.time>=target-1e-7){
    s.go=false
    s.step++
    // A protective valve disconnects one pair. Operator can override.
    if(s.time===35)s.panels=Math.min(10,s.panels)
    return true
  }
  return false
}
export function forecast(s){
  let p={...s,trace:[...s.trace]}
  if(p.time<open)integrate(p,open-p.time)
  if(p.time<close&&p.tx<duration(p.mod))p.sending=true
  return integrate(p,90-p.time)
}
export function verdict(s){
  const flags=[s.battery>=52-1e-6&&s.low>=52-1e-6,s.high<2-1e-9,s.work>=135-1e-6,s.tx>=duration(s.mod)]
  return {flags,win:flags.every(Boolean)}
}

// Mission 06. An Earth-centred local arc. Lat/lon in degrees. Edge range
// and the chord's distance to the origin both limit straight optical links.
export const sites=[
 // code, longitude from map centre, latitude, deployment cost, sector
 ['U', -50,  3,0,0],
 ['A', -27, 21,2,0],
 ['B', -24,-12,2,0],
 ['C',   0, 37,3,1],
 ['D',   3,  7,3,0],
 ['E',  -1,-34,2,2],
 ['F',  24,-13,2,0],
 ['G',  33, 20,2,0],
 ['H',  54, -2,3,3],
 ['J',  27, 45,2,0],
 ['K',  34,-38,2,0]
]
export const nodePos=sites.map(([,lon,lat])=>[Math.sin(lon*rad)*Math.cos(lat*rad),Math.sin(lat*rad),Math.cos(lon*rad)*Math.cos(lat*rad)])
export function separation(a,b){
  return Math.acos(bound(nodePos[a].reduce((n,v,i)=>n+v*nodePos[b][i],0),-1,1))/rad
}
export function visibleEdge(a,b,mod=''){
  const angle=separation(a,b)
  return a!==b&&angle<=(mod==='laser'?36:32)&&Math.cos(angle*rad/2)*1.067>1
}
export const networkState=(mod='')=>({mod,built:[0],pick:1,linked:false,time:0})
export function topology(s){
  let cost=0,sectors=0
  const edges=[],reachable=new Set([0])
  const access=id=>s.built.some(n=>reachable.has(n)&&visibleEdge(n,id,s.mod))
  for(const k of s.built){
    cost+=sites[k][3]
    for(const j of s.built)if(j<k&&visibleEdge(k,j,s.mod))edges.push([k,j])
  }
  // Walk the built subgraph. The route does not depend on purchase order.
  for(const k of reachable)for(const n of s.built){
    if(!reachable.has(n)&&visibleEdge(k,n,s.mod))reachable.add(n)
  }
  for(const k of reachable)if(sites[k][4])sectors++
  const funds=17-cost
  const available=sites.map((v,i)=>!s.built.includes(i)&&access(i)&&v[3]<=funds)
  return {edges,funds,sectors,available,access,win:sectors===3}
}

// At most seven optional relays. Price connected supersets once per link
// range. The console reports supply and undo distance, never a build order.
const completions=new Map()
function extensions(mod){
  const range=mod==='laser'?36:32
  if(completions.has(range))return completions.get(range)
  const required=sites.reduce((mask,s,i)=>!i||s[4]?mask|1<<i:mask,0)
  const candidates=[]
  for(let mask=required;mask<(1<<sites.length);mask++){
    if((mask&required)!==required)continue
    const built=sites.flatMap((_,i)=>mask&(1<<i)?[i]:[])
    const n=topology({mod,built})
    if(n.win)candidates.push({mask,cost:17-n.funds})
  }
  candidates.sort((a,b)=>a.cost-b.cost)
  completions.set(range,candidates)
  return candidates
}
export function routeBudget(s){
  const plans=extensions(s.mod)
  let mask=s.built.reduce((m,i)=>m|(1<<i),0)
  const cost=m=>plans.find(v=>(v.mask&m)===m).cost
  const total=cost(mask),after=cost(mask|(1<<s.pick))
  let undo=0
  while(cost(mask)>17&&undo<s.built.length-1)mask&=~(1<<s.built[s.built.length-1-undo++])
  return {total,undo,after}
}

// Free construction contracts: module effects stack, no flight time required.
export const blueprints=[
  // IT demand ceiling, min work, required heat margin, sunrise reserve, mass limit, fee
  [100,120,3,56,38,6],
  [100,142,12,63,48,8],
  [120,150,25,54,43,12],
  [135,135,41,62,39,16],
  [150,216,15,60,51,22]
]
export const kit=['ai','cell','cool','solar']
export function yardState(){return {wings:5,fins:2,racks:['ai','',''],it:85,contract:0,finished:[],history:[]}}
export function designStats(s){
  const count=type=>s.racks.filter(x=>x===type).length
  const cpu=90+(s.contract>=3?60:30)*count('ai')
  const max=Math.min(cpu,blueprints[s.contract][0])
  const solar=2*s.wings*(16.38+Math.max(0,s.contract-1)*1.5+count('solar')*1.9)
  const cap=130+count('cell')*36
  const demand=s.it+20
  const excess=solar-demand
  const full=Math.min(cap,52+excess*(excess>=0?.95:1/.95)*55/60)
  const dawn=Math.max(0,full-demand*35/60/.95)
  const margin=s.fins*4*predict().rejected/12+count('cool')*(s.contract===4?46:32)-demand-10
  const work=s.it*1.5
  const mass=6+s.wings*3+s.fins*4+count('ai')*4+count('cell')*5+count('cool')*3+count('solar')*2
  const [,task,thermal,reserve,budget]=blueprints[s.contract]
  const flags=[s.it<=max,work>=task,margin>=thermal,dawn>=reserve,mass<=budget]
  return {solar,cap,full,dawn,margin,work,mass,max,flags,pass:flags.every(Boolean)}
}
