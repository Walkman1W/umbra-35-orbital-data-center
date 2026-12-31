// TRIM. Two equal effective masses on the actual lateral-thruster planes.
// These transverse equations are a first-order teaching model in the
// station's frame. Reconstruct an exactly rigid hull for the render.
import {engines} from './tern-drive.js'
import {extended,ride} from './limen-drive.js'
import {bound,mix,ramp,rad} from './flight.js'

export const hz=60,dt=1/hz,acc=.18,slow=.116,axial=.115
export const stepSize=.045,fineStep=.009,top=.18,catchGap=.32
export const arm=engines[1]-engines[0],mid=(engines[0]+engines[1])*.5+.171
export const holdTicks=162,limit=256
export const plans=[
 {name:['同向漂移','Common drift'],gap:6.23,v:.444,seconds:27,tank:.78,par:21,
  seats:[[-.644,.322,.088,-.044],[-.644,.322,.088,-.044]]},
 {name:['两端归中','Two centres'],gap:7.35,v:.486,seconds:30,tank:.84,par:23,
  seats:[[-.297,.1485,.072,-.036],[.299,.132,-.036,-.016]]},
 {name:['静止起步','From rest'],gap:7.835,v:.478,seconds:32,tank:.97,par:25,
  seats:[[-.326,.163,0,0],[.251,-.1255,0,0]]}
]
const {abs,hypot,max,min,sign}=Math
const belt=([x,y,vx,vy])=>({x,y,vx,vy,tx:vx,ty:vy,heat:0,dx:0,dy:0})
export function fresh(mode=0){
 const p=plans[mode]
 return {mode,belts:p.seats.map(belt),ticks:0,gap:p.gap,v:p.v,brake:false,dz:0,
   gas:p.tank,peak:0,contact:0,stars:0,end:'',tape:[]}
}
// Distance reached if a zero-rate request arrives now. This includes the
// fractional final burn before the axis coasts at its requested rate.
export const stopAxis=(x,v)=>x+v*abs(v)/(2*acc)
export const stopped=b=>[stopAxis(b.x,b.vx),stopAxis(b.y,b.vy)]
export const stopError=b=>hypot(...stopped(b))
export const hold=b=>!b.tx&&!b.ty
export const idle=b=>hold(b)&&!b.vx&&!b.vy
export const limitTime=s=>plans[s.mode].seconds-s.ticks/hz
export function envelope(s){
 const speed=s.v
 const braking=max(0,(speed-slow)*(speed+slow)/(2*axial))
 const burn=max(0,(speed-slow)/axial)
 const land=s.gap-catchGap
 const time=land>=braking?burn+(land-braking)/slow:
    2*land/(speed+Math.sqrt(max(0,speed*speed-2*axial*land)))
 // Start of the green band targets par time. Far edge is a genuine
 // latest-start boundary for reaching the nominal contact rate.
 const lower=catchGap+braking
 const spare=plans[s.mode].par-s.ticks/hz-burn
 const upper=min(2.7,lower+max(0,spare*slow))
 return {lower,upper,time,window:s.gap>=lower-1e-7&&s.gap<=upper+1e-7}
}
export function pose(s){
 const [f,b]=s.belts
 const ux=(f.x-b.x)/arm,uy=(f.y-b.y)/arm
 const uz=Math.sqrt(max(1e-8,1-ux*ux-uy*uy))
 const du=(f.vx-b.vx)/arm,dv=(f.vy-b.vy)/arm
 const dw=-(du*ux+dv*uy)/uz
 const x=.5*(f.x+b.x)+mid*ux,y=.5*(f.y+b.y)+mid*uy
 const vx=.5*(f.vx+b.vx)+mid*du,vy=.5*(f.vy+b.vy)+mid*dv
 const rx=Math.atan2(uy,uz),ry=-Math.asin(bound(ux,-1,1))
 return {x,y,vx,vy,rx,ry,offset:hypot(x,y),drift:hypot(vx,vy),angle:Math.acos(uz)/rad,
   spin:hypot(du,dv,dw)/rad,gap:s.gap+mid*(1-uz),closing:s.v+mid*dw}
}
export function command(s,p=pose(s)){
 const u=s.contact?bound((s.ticks-s.contact)/holdTicks):0
 const centre=1-ramp(.39,.884,u)
 const x=p.x*centre,y=p.y*centre,rx=p.rx*centre,ry=p.ry*centre
 const gap=p.gap*(1-ramp(0,.375,u))
 const follow=ramp(1.61,.48,p.gap)
 const move=follow*min(1,.196/max(1e-8,p.offset))
 const tilt=follow*min(1,1.25/max(1e-8,p.angle))
 const pull=ramp(.416,.974,u)
 const z=extended-ride*pull
 return {x:x*move,y:y*move,rx:rx*tilt,ry:ry*tilt,z,pull,gap,lock:ramp(.564,.839,u),
   shipX:x,shipY:y,shipZ:z+gap,shipRX:rx,shipRY:ry}
}
const pulseSet=new Set([-6,-3,-2,-1,0,1,2,3,6,8])
export function order(s,bank,n){
 if(s.end||s.contact||s.tape.length>=limit||!pulseSet.has(n)||
   (bank!==0&&(bank!==1||!s.mode)))return false
 if(n===8)s.brake=!s.brake
 else{
    const b=s.belts[bank],h=abs(n)
    let tx=b.tx,ty=b.ty
    const delta=(h>2?fineStep:stepSize)*sign(n)
    if(!n)tx=ty=0
    else if(h===1||h===3)tx=bound(tx+delta,-top,top)
    else ty=bound(ty+delta,-top,top)
    if(abs(tx)<1e-9)tx=0
    if(abs(ty)<1e-9)ty=0
    if(tx===b.tx&&ty===b.ty)return false
    Object.assign(b,{tx,ty})
    if(!s.mode)Object.assign(s.belts[1],{tx,ty})
 }
 s.tape.push([s.ticks,bank,n])
 return true
}
// Semi-analytic constant-force substeps. An axis that finishes accelerating
// inside a tick coasts through the remaining time, including reversals.
export const delta=(v,t,a=acc)=>bound(t-v,-a*dt,a*dt)
export const travel=(v,dv,a=acc)=>(v+dv)*dt-.5*dv*abs(dv)/a
export const jetPower=(s,jet)=>{
 if(s.end||s.contact)return 0
 const b=s.belts[jet.belt]
 const d=jet.name==='thrust'?s.dz:jet.name==='brake'?-s.dz:jet.name==='right'?b.dx:
   jet.name==='left'?-b.dx:jet.name==='up'?b.dy:-b.dy
 return bound(d/(dt*(jet.axis.z?axial:acc)))
}
export function quality(s,p=pose(s)){
 const v=plans[s.mode]
 const ready=s.belts.every(b=>hypot(b.x,b.y)<=.0401)
 const high=ready&&p.offset<=.064&&p.angle<=.43&&p.drift<=.011&&p.spin<=.084&&
   p.closing<=.123&&s.gas>=.117&&s.peak<.86&&s.contact<=v.par*hz
 const good=p.offset<=.116&&p.angle<=.76&&p.drift<=.024&&p.spin<=.16&&p.closing<=.147
 return high?3:good?2:1
}
const miss=(s,why)=>{s.end=why;return true}
export function step(s){
 if(s.end)return false
 if(s.contact){
    if(++s.ticks-s.contact>=holdTicks){
       s.end='ok';s.stars=quality(s)
    }
    return true
 }
 const plan=plans[s.mode]
 const dz=delta(s.v,s.brake?slow:plan.v,axial)
 let cost=abs(dz)
 for(const b of s.belts){
    b.dx=delta(b.vx,b.tx);b.dy=delta(b.vy,b.ty)
    cost+=.5*(abs(b.dx)+abs(b.dy))
 }
 // Spend exactly the remaining impulse in a final partial step.
 const k=cost>0?min(1,s.gas/cost):1
 s.gas=max(0,s.gas-k*cost)
 s.dz=dz*k
 s.gap-=travel(s.v,s.dz,axial)
 s.v=k===1&&abs(s.v-(s.brake?slow:plan.v))<=axial*dt?s.brake?slow:plan.v:s.v+s.dz
 for(const b of s.belts){
    b.dx*=k;b.dy*=k
    b.x+=travel(b.vx,b.dx);b.y+=travel(b.vy,b.dy)
    b.vx=k===1&&abs(b.tx-b.vx)<=acc*dt?b.tx:b.vx+b.dx
    b.vy=k===1&&abs(b.ty-b.vy)<=acc*dt?b.ty:b.vy+b.dy
    b.heat=max(0,b.heat+2.71*(abs(b.dx)+abs(b.dy))+.866*abs(s.dz)-.033*dt)
    s.peak=max(s.peak,b.heat)
 }
 s.ticks++
 const p=pose(s)
 if(s.peak>=1)return miss(s,'hot')
 if(k<1)return miss(s,'empty')
 if(p.angle>6.7||p.offset>2.1)return miss(s,'limit')
 // The keep-out tests end the attempt before the outer petal can
 // strike the approaching body. Only a slow, centred seal may follow.
 if(s.gap<=1.07&&(p.offset>.231||p.angle>1.36))return miss(s,'cone')
 if(s.gap<=.65&&(p.offset>.18||p.angle>1.01))return miss(s,'cone')
 if(s.gap<=catchGap){
    s.gap=catchGap
    if(p.closing>.19)return miss(s,'speed')
    if(p.offset>.163)return miss(s,'offset')
    if(p.angle>.94)return miss(s,'tilt')
    if(p.drift>.051||p.spin>.25)return miss(s,'drift')
    if(s.belts.some(b=>b.dx||b.dy))return miss(s,'drift')
    s.contact=s.ticks
 }else if(s.ticks>=plan.seconds*hz)return miss(s,'time')
 return true
}
export function logbook(s){
 return {ticks:s.ticks,tape:s.tape.map(row=>row.slice())}
}
export function readTape(mode,row,until=row?.ticks){
 if(!Number.isInteger(mode)||!plans[mode]||!Number.isInteger(row?.ticks)||row.ticks<0||
    row.ticks>plans[mode].seconds*hz+holdTicks||!Array.isArray(row.tape)||row.tape.length>limit||
    !Number.isInteger(until)||until<0||until>row.ticks)return null
 const s=fresh(mode)
 for(const packet of row.tape){
    if(!Array.isArray(packet)||packet.length!==3||!Number.isInteger(packet[0])||
       packet[0]<s.ticks||packet[0]>row.ticks)return null
    if(packet[0]>until)break
    while(s.ticks<packet[0])if(!step(s))return null
    if(!order(s,packet[1],packet[2]))return null
 }
 while(s.ticks<until)if(!step(s))return null
 return s
}
export const record=s=>({...logbook(s),stars:s.stars,time:s.contact/hz,gas:s.gas,peak:s.peak,
 offset:pose(s).offset,angle:pose(s).angle})
export function better(a,b){
 return !b||a.stars>b.stars||a.stars===b.stars&&(a.offset<b.offset-1e-7||
    abs(a.offset-b.offset)<1e-7&&(a.gas>b.gas||a.gas===b.gas&&a.time<b.time))
}
export function restoreTrim(raw){
 return plans.map((_,i)=>{
    const d=raw?.[i]?.draft,s=readTape(i,d),b=readTape(i,raw?.[i]?.best)
    return {best:b?.end==='ok'?record(b):null,
      draft:s&&!s.end&&(s.ticks||s.tape.length)?{...logbook(s),bank:i&&d.bank===1?1:0,
        fine:!!d.fine,assist:d.assist!==false,camera:[0,1,2,3].includes(d.camera)?d.camera:0}:null}
 })
}
