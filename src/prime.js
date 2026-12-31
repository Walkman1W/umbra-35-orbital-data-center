// PRIME / 07. Linear accumulator and one small thermal branch during
// a short outage. kW, seconds, kJ/K, °C. This is a fictional teaching rig.
import {bound} from './flight.js'
export const hz=60,dt=1/hz
export const duties=[.38,.68,1]
const jobs=[
  {name:['橙锁卡滞','Return latch'],capacity:42,k:1.13,initial:40,limit:58,seconds:38,targets:[.801,null],width:.076,pressure:.94,tol:.069,par:20,lost:1.6},
  {name:['双管复位','Twin seals'],capacity:36,k:.86,initial:43,limit:58,seconds:36,targets:[.686,.86],width:.059,pressure:.905,tol:.054,par:22,lost:3.42},
  {name:['余热警报','Hot start'],capacity:31,k:.79,initial:46.4,limit:57.6,seconds:34,targets:[.89,.713],width:.041,pressure:.959,tol:.039,par:23,lost:5.5}
]
export const plans=jobs.map(j=>({...j,gain:-Math.expm1(-dt*j.k/j.capacity)/j.k}))
export const impulse={valve:0,orange:1,blue:2,idle:3,cruise:4,full:5}
const maxTape=128,lockRate=.258,stop=1.01,pumpBrake=.87
const at=(value,to,delta)=>value+bound(to-value,-delta,delta)
const {min,max,abs,sign}=Math
const forecast=(x,v,a)=>x+v*abs(v)/(2*a)
export const mark=l=>forecast(l.x,l.v,stop)
export const gauge=s=>forecast(s.p,s.flow,pumpBrake)
export const running=s=>s.phase!=='ready'&&!s.end
export const inside=(l,job)=>abs(mark(l)-l.target)<=job.width
export const zone=s=>abs(gauge(s)-plans[s.mode].pressure)<=plans[s.mode].tol
export function fresh(mode=0){
 const j=plans[mode]
 return {mode,phase:'ready',duty:mode===2?1:2,heat:j.initial,peak:j.initial,lost:0,output:0,rejected:0,
   p:1,flow:0,tank:.16,sense:0,relief:0,errors:0,ticks:0,proof:0,stars:0,end:null,tape:[],
   locks:j.targets.map(target=>({target,x:0,v:0,phase:target===null?'clear':'armed',dir:1,wait:0,error:0}))}
}
export function available(s,id){
 if(s.end||!Number.isInteger(id)||id<0||id>5||s.tape.length>=maxTape)return false
 if(id>=3)return s.duty!==id-3&&s.tape.length<maxTape-12
 if(!id)return ['ready','transfer','wait'].includes(s.phase)
 if(s.phase!=='service'||s.p>1e-9||s.flow!==0)return false
 return ['armed','turn','recover'].includes(s.locks[id-1].phase)
}
// The keyboard action follows the closest moving detent. If neither is
// moving, prefer the next required circuit.
export function nextAction(s){
 if(s.phase!=='service')return available(s,0)?0:-1
 let near=Infinity,action=-1
 for(const [i,l] of s.locks.entries()){
   if(!available(s,i+1))continue
   const score=l.phase==='turn'?abs(mark(l)-l.target):1
   if(score<near){near=score;action=i+1}
 }
 return action
}
export function order(s,id){
 if(!available(s,id))return false
 s.tape.push([s.ticks,id])
 const plan=plans[s.mode]
 if(id===0){
   if(s.phase==='ready'){s.phase='drain';s.sense=-1}
   else if(s.phase==='transfer'){s.phase='brake';s.sense=0}
   else{s.phase='transfer';s.sense=s.p<plan.pressure?1:-1}
 }else if(id<3){
   const q=s.locks[id-1]
   if(q.phase==='turn')q.phase='brake'
   else{q.dir=sign(q.target-q.x)||1;q.phase='turn'}
 }else s.duty=id-3
 return true
}
function advanceLock(s,l,job){
 if(l.phase==='hold'){
   if(--l.wait<=0)l.phase='home'
   return
 }
 if(l.phase==='home'){
    l.x=max(0,l.x-.619*dt)
    if(l.x===0)l.phase='clear'
    return
 }
 if(l.phase!=='turn'&&l.phase!=='brake')return
 const v=l.v
 const target=l.phase==='turn'?l.dir*lockRate:0
 const dv=bound(target-v,-stop*dt,stop*dt)
 l.x+=(v+dv)*dt-dv*abs(dv)/(2*stop)
 l.v=v+dv
 if(l.x>=1||l.x<0){
    l.dir=l.x>=1?-1:1
    l.x=bound(l.x)
    l.v=0
 }
 if(l.phase==='turn'){
   if(l.dir===-1&&mark(l)<.478)l.dir=1
   else if(l.dir===1&&mark(l)>.994)l.dir=-1
 }else if(!l.v){
   l.error=abs(l.x-l.target)
   if(l.error<=job.width+1e-9){l.phase='hold';l.wait=26}
   else{l.phase='recover';s.errors++}
 }
}
function pump(s,job){
 if(!['drain','transfer','brake'].includes(s.phase))return
 const velocity=s.phase==='drain'?.239:s.phase==='transfer'&&s.sense<0?.136:.201
 const v=s.flow
 const dv=bound(velocity*s.sense-v,-pumpBrake*dt,pumpBrake*dt)
 s.flow+=dv
 const dp=(v+dv)*dt-dv*abs(dv)/(2*pumpBrake)
 const next=bound(s.p+dp,0,1.097)
 s.tank-=next-s.p
 s.p=next
 if(s.phase==='drain'&&s.p===0){
    s.phase='service';s.sense=s.flow=0
 }else if(s.p>=1.097){
    // Relief returns the excess to the same accumulator. No vent to orbit.
    s.phase='wait';s.sense=s.flow=0;s.relief++
 }else if(s.p<=0&&s.sense<0){
    s.phase='wait';s.flow=s.sense=0
 }else if(s.phase==='brake'&&!s.flow){
    if(zone(s)){s.phase='proof';s.proof=0}
    else{s.phase='wait';s.errors++}
 }
}
function finish(s,result){
 s.end=result
 if(result==='ok'){
    const job=plans[s.mode]
    const precise=s.locks.every(l=>l.error<=job.width*.86)&&abs(s.p-job.pressure)<job.tol*.89
    const fast=s.ticks<=job.par*hz&&s.lost<=job.lost+1e-8
    s.stars=(!s.relief&&!s.errors&&fast&&precise)?3:!s.relief&&s.errors<=2&&s.ticks<=(job.par+6)*hz?2:1
 }
 return true
}
export function step(s){
 if(!running(s))return false
 const j=plans[s.mode],L=duties[s.duty]
 const source=42*L+2
 const change=(source-j.k*(s.heat-26))*j.gain
 s.heat+=change
 s.rejected+=source*dt-j.capacity*change
 s.output+=42*L*dt
 s.lost+=(1-L)*dt
 s.peak=max(s.peak,s.heat)
 s.ticks++
 if(s.heat>=j.limit)return finish(s,'hot')
 if(s.phase==='service'){
   for(const l of s.locks)advanceLock(s,l,j)
   if(s.locks.every(l=>l.phase==='clear'))s.phase='wait'
 }else if(s.phase==='proof'){
    if(++s.proof>=84)return finish(s,'ok')
 }else pump(s,j)
 if(s.ticks>=j.seconds*hz)return finish(s,'time')
 return true
}
export function assist(s){
 if(s.phase==='transfer')return abs(gauge(s)-plans[s.mode].pressure)<.114
 if(s.phase!=='service')return false
 return s.locks.some(l=>l.phase==='turn'&&abs(mark(l)-l.target)<.121)
}
export function urgent(s){
 const goal=plans[s.mode]
 return s.heat>goal.limit-2.1&&goal.k*(s.heat-26)<42*duties[s.duty]+2
}
export function margin(s){
 const j=plans[s.mode]
 const e=26+(42*duties[s.duty]+2)/j.k
 return e<=j.limit?Infinity:max(0,Math.log((e-s.heat)/(e-j.limit))*j.capacity/j.k)
}
export const book=s=>({tape:s.tape.map(q=>q.slice()),ticks:s.ticks})
export function readTape(mode,raw,until=raw?.ticks){
 if(!Number.isInteger(mode)||!plans[mode]||!Array.isArray(raw?.tape)||raw.tape.length>maxTape||
  !Number.isInteger(raw.ticks)||raw.ticks<0||raw.ticks>plans[mode].seconds*hz||
  !Number.isInteger(until)||until<0||until>raw.ticks)return null
 const s=fresh(mode)
 for(const pkt of raw.tape){
   if(!Array.isArray(pkt)||pkt.length!==2||!Number.isInteger(pkt[0])||pkt[0]<s.ticks||pkt[0]>raw.ticks)return null
   if(pkt[0]>until)break
   while(s.ticks<pkt[0])if(!step(s))return null
   if(!order(s,pkt[1]))return null
 }
 while(s.ticks<until)if(!step(s))return null
 return s
}
export function record(s){
 const j=plans[s.mode]
 const error=s.locks.reduce((v,l)=>v+l.error,abs(s.p-j.pressure))
 return {...book(s),stars:s.stars,time:s.ticks/hz,peak:s.peak,lost:s.lost,output:s.output,error}
}
export const better=(a,b)=>!b||a.stars>b.stars||a.stars===b.stars&&
 (a.lost<b.lost-1e-6||abs(a.lost-b.lost)<1e-6&&(a.time<b.time||a.time===b.time&&a.error<b.error))
export function restorePrime(raw){
 return plans.map((_,i)=>{
    const d=raw?.[i]?.draft,s=readTape(i,d),b=readTape(i,raw?.[i]?.best)
    return {best:b?.end==='ok'?record(b):null,draft:s&&!s.end&&s.tape.length?{...book(s),assist:d.assist!==false,
      camera:Number.isInteger(d.camera)&&d.camera>=0&&d.camera<=3?d.camera:0}:null}
 })
}
