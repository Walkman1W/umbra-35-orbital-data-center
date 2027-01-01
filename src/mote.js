// Mote / relative flight in the short corridor above the right-hand yokes.
// Along-track distance s increases from the nose towards the stern. Height
// h is measured from the main bus. The radial axis is station-controlled.
export const serviceX=5.077, laneX=8.156, clearH=2.665
export const targets=[
  {bay:2,s:14.52,h:1.498,system:'power'},
  {bay:4,s:29.48,h:1.184,system:'coolant'},
  {bay:6,s:44.44,h:1.401,system:'clock'}
]
export const limits={s:[9.6,49.48],h:[.879,4.912]}
export const burn={s:.54,h:.188}
export const acceleration={s:1.22,h:.656}
export const maxSpeed={s:3.78,h:.94}
export const pilots=[
 {seconds:90,window:.644,vertical:.318,fuel:18.5,speed:2.79,lift:.812},
 {seconds:61,window:.31,vertical:.167,fuel:13.8,speed:2.16,lift:.564}
]
export const actionTime=6.65
// Indexed service fixture, radians. Completion is logged only after a
// physical latch, a full turn, a detent check and a clear return. These
// local inspections have no write access to the main power/thermal model.
export const portTurns=Object.freeze([.407,-.324,.268])
export const serviceTimes=Object.freeze({aligned:1.05,seat:2.94,brace:3.241,lock:3.64,indexed:3.92,verify:4.159,clear:4.43,lift:5.6,end:actionTime})
const stops=[serviceTimes.lock,serviceTimes.indexed,serviceTimes.verify,actionTime]
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const tau=1e-9
export const distToStop=(v,axis)=>v*Math.abs(v)/(2*acceleration[axis])
export function integration(position,v,dt,braking,axis){
 const sign=Math.sign(v),speed=Math.abs(v),a=acceleration[axis]
 const [lo,hi]=limits[axis]
 const margin=(sign<0?position-lo:hi-position)-Math.abs(distToStop(v,axis))
 const free=braking||!speed?0:Math.min(dt,Math.max(0,margin/speed))
 const brakingTime=Math.min(dt-free,speed/a)
 const loss=brakingTime*a
 const travel=free*speed+brakingTime*(speed-.5*loss)
 const remaining=speed-loss
 const stop=!braking&&speed>tau&&margin<=free*speed+tau
 return {p:clamp(position+sign*travel,lo,hi),v:remaining<tau?0:sign*remaining,loss,stop}
}
export function mote(mode=0){
 return {mode:mode===1?1:0,stage:'brief',go:false,slow:false,fine:false,deck:false,eye:0,elapsed:0,spent:0,count:0,
   s:9.93,h:clearH,x:laneX,vs:0,vh:0,brake:false,guardS:false,guardH:false,
   corrections:0,brakes:0,action:0,anchor:null,stars:0,jetS:0,jetH:0,gas:0,grip:0,rotation:0,held:0,proof:0,completedAt:null}
}
export function approachGuide(a){
 const target=targets[Math.min(a.count,targets.length-1)],limits=pilots[a.mode]
 const es=target.s-a.s-distToStop(a.vs,'s')
 const eh=target.h-a.h-distToStop(a.vh,'h')
 const fast=Math.abs(a.vs)>limits.speed+tau||Math.abs(a.vh)>limits.lift+tau
 const within=Math.abs(es)<=limits.window+tau&&Math.abs(eh)<=limits.vertical+tau
 const ready=!fast&&within&&a.stage==='flight'
 return {target,limits,es,eh,fast,within,ready}
}
function fire(a,axis,sign,trim){
 const v='v'+axis
 let impulse=burn[axis]*(trim?.3333333333333333:1)*sign
 const [lo,hi]=limits[axis],acc=acceleration[axis]
 const maxP=Math.min(maxSpeed[axis],Math.sqrt(2*acc*(hi-a[axis])))
 const maxN=Math.min(maxSpeed[axis],Math.sqrt(2*acc*(a[axis]-lo)))
 const speed=clamp(a[v]+impulse,-maxN,maxP)
 if(Math.abs(speed-a[v])<tau)return false
 a.spent+=Math.abs(speed-a[v]);a.corrections++
 a[v]=Math.abs(speed)<tau?0:speed
 a.gas=.24;a.jetS=axis==='s'?sign:0;a.jetH=axis==='h'?sign:0
 if(axis==='s')a.guardS=false
 else a.guardH=false
 return true
}
const pulse={left:['s',-1],right:['s',1],up:['h',1],down:['h',-1]}
export function commandMote(a,key,trim=false){
 if(!a)return false
 if(key==='deck'&&(a.stage==='brief'||lastStage(a))){a.deck=!a.deck;return 'view'}
 if(key==='fine'&&a.stage==='flight'){a.fine=!a.fine;return 'pace'}
 if(key==='eye'){
   a.eye=(a.eye+1)%3;return 'view'
 }
 if(key==='slow'){a.slow=!a.slow;return 'pace'}
 if(key==='launch'&&a.stage==='brief'){
   a.stage='flight';a.go=true;a.eye=1
   return 'launch'
 }
 if(key==='play'&&['flight','capture','service'].includes(a.stage)){
   a.go=!a.go;return 'play'
 }
 if(!a.go||a.stage!=='flight')return false
 if(Object.hasOwn(pulse,key)){
    if(!fire(a,...pulse[key],trim||a.fine))return false
    a.brake=false
    return 'pulse'
 }
 if(key==='brake'){
   if(a.brake||!a.vs&&!a.vh)return false
   a.brake=true;a.brakes++;return 'brake'
 }
 if(key==='grip'&&approachGuide(a).ready){
   a.stage='capture';a.brake=true
   return 'capture'
 }
 return false
}
const ease=x=>x*x*x*(10+x*(-15+6*x))
const interval=(x,l,h)=>ease(clamp((x-l)/(h-l),0,1))
const mix=(a,b,x)=>a+(b-a)*x
// Event crossings are resolved even for long recorder seeks. Sum only
// the angle travelled under load. Each new seat must earn its own proof.
function mechanism(a,before,t){
 const {lock,indexed,verify}=serviceTimes
 const target=targets[a.count],stop=portTurns[a.count]
 if(before<lock&&t>=lock){
    const {s,h}=a.anchor,guide=pilots[a.mode]
    const seated=Math.abs(s-target.s)<=guide.window+1e-7&&Math.abs(h-target.h)<=guide.vertical+1e-7&&
       !a.vs&&!a.vh&&Math.abs(a.x-serviceX)<1e-7&&Math.abs(a.s-target.s)<1e-7&&Math.abs(a.h-target.h)<1e-7
    a.proof=seated&&a.grip>=1-tau?1:0
 }
 if(a.proof===1&&t>lock&&before<indexed){
    const start=Math.max(before,lock),end=Math.min(t,indexed)
    if(a.grip<1-tau){a.proof=0;return}
    a.rotation+=stop*(interval(end,lock,indexed)-interval(start,lock,indexed))
    a.held+=end-start
    if(end>=indexed&&Math.abs(a.held-(indexed-lock))<1e-7&&Math.abs(stop-a.rotation)<1e-7)a.proof=2
 }
 if(a.proof===2&&t>=verify&&Math.abs(a.rotation-stop)<1e-7)a.proof=3
}
function service(a,t){
 const align=interval(t,0,1.05)
 const approach=interval(t,.97,2.94)
 const pull=interval(t,4.49,actionTime)
 const lift=interval(t,5.6,actionTime)
 const target=targets[a.count]
 a.s=mix(a.anchor.s,target.s,align)
 a.h=mix(mix(a.anchor.h,target.h,align),clearH,lift)
 a.x=laneX+(serviceX-laneX)*(approach-pull)
 a.grip=interval(t,3.06,3.64)-interval(t,3.92,4.43)
}
export const lastStage=a=>a?.stage==='success'||a?.stage==='timeout'
export const motePhase=a=>a.stage==='brief'?.805:Math.min(1,.081+.919*a.elapsed/pilots[a.mode].seconds)
export function flyMote(a,dt){
 if(!a?.go||!Number.isFinite(dt)||dt<=0||lastStage(a))return ''
 const mode=pilots[a.mode]
 let left=Math.min(mode.seconds-a.elapsed,dt*(a.slow?.4:1)),event=''
 while(left>tau){
   if(a.stage==='service'){
     // Resolve every contact crossed by a long seek. The recorder's
     // absolute time minus braking time may miss an exact lock by a few
     // ulps. Snap only sub-picosecond differences on the service clock.
     const before=a.action,boundary=stops.find(q=>q>before)??actionTime
     const advance=Math.min(left,boundary-before)
     a.action=boundary-(before+advance)<1e-12?boundary:before+advance
     a.elapsed+=advance;left-=advance
     service(a,a.action)
     mechanism(a,before,a.action)
     if(before<serviceTimes.lock&&a.action>=serviceTimes.lock&&a.proof)event='lock'
     if(a.action>=actionTime-tau){
       const checked=a.proof===3&&Math.abs(a.rotation-portTurns[a.count])<1e-7
       a.action=0;a.anchor=null;a.brake=false
       a.x=laneX;a.h=clearH;a.grip=0
       a.rotation=a.held=a.proof=0
       if(!checked){a.stage='flight';event='incomplete';continue}
       a.count++;a.completedAt=a.elapsed
       if(a.count===targets.length){
         a.stars=1+Number(a.elapsed<=mode.seconds*.815+tau)+Number(a.spent<=mode.fuel+tau)
         a.stage='success';a.go=false;a.eye=0;a.deck=true
         return 'success'
       }
       a.stage='flight';event='repaired'
     }
     continue
   }
   const tBrake=Math.max(Math.abs(a.vs)/acceleration.s,Math.abs(a.vh)/acceleration.h)
   const step=a.stage==='capture'?Math.min(left,tBrake):left
   a.elapsed+=step;left-=step
   a.gas=Math.max(0,a.gas-step)
   const s=integration(a.s,a.vs,step,a.brake||a.guardS,'s')
   const h=integration(a.h,a.vh,step,a.brake||a.guardH,'h')
   if((s.stop&&!a.guardS||h.stop&&!a.guardH)&&!a.brake)event='guard'
   if(s.loss+h.loss>tau){
     a.gas=.138;a.jetS=s.loss>0?-Math.sign(a.vs):0;a.jetH=h.loss>0?-Math.sign(a.vh):0
   }
   a.s=s.p;a.h=h.p;a.vs=s.v;a.vh=h.v;a.spent+=s.loss+h.loss
   a.guardS=!!s.v&&(a.guardS||s.stop);a.guardH=!!h.v&&(a.guardH||h.stop)
   if(!s.v&&!h.v){
     a.brake=false
     if(a.stage==='capture'){
       a.stage='service';a.anchor={s:a.s,h:a.h};a.action=0;a.gas=0
        a.rotation=a.held=a.proof=0
       event='aligned'
     }
   }
 }
 // A latched coupler must stay in its final pose until released. A failed
 // time trial freezes the service sequence without moving the hatch.
 if(a.elapsed>=mode.seconds-tau){
   a.elapsed=mode.seconds;a.stage='timeout';a.go=false;a.stars=0;return 'timeout'
 }
 return event
}
