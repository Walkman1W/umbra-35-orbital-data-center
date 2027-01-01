// Until Sunrise is a checkpoint log around the existing games. Only
// dispatch orders and accepted inputs cross save boundaries. Never trust a
// stage name, projected battery, star rating, camera, contact or elapsed time.
import {geometry,parts,orbitState,advance,forecast,integrate,verdict,open,close} from './flight.js'
import {decodeFlight} from './recorder.js'
import {targets} from './mote.js'
import {readBolt,boltTape,boltJobs} from './bolt-ops.js'

export const introDuration=12
export const recoveryDuration=9
export const deploymentTimes={array:3.6,fin:3.25}
export const activation={yaw:25,roll:0,shade:90}
export const gates=[0,35,55,open,close,90]
export const windowSec=60*(90-close)
const pass=boltJobs[0].passes[0]
const fresh=()=>({v:1,switched:0,quiet:false,steps:[]})
const clone=live=>({...live,trace:[...live.trace]})
const plan=(live,send=false)=>[live.load,live.panels,send]
const valid=(a,step)=>Array.isArray(a)&&a.length===3&&Number.isInteger(a[0])&&
  a[0]>=60&&a[0]<=100&&[8,10,12].includes(a[1])&&typeof a[2]==='boolean'&&(!a[2]||gates[step]===open)
const assign=(s,[load,panels,sending])=>Object.assign(s,{load,panels,sending})
const complete=s=>{s.go=true;advance(s,90);return s}
export function machinery(switched,partial=0){
  return {...activation,pv:switched>=1?1:partial,fin:switched>=2?1:switched===1?partial:0}
}
export function sunriseForecast(s){
  // Once contact has opened, declining the burn must no longer predict a transfer.
  if(s.time<open)return forecast(s)
  return integrate(clone(s),90-s.time)
}
// At a decision gate, show the constant-power interval that would work
// if the chosen panel configuration were held. Compute sets the lower
// bound. For fixed hardware and link duty, reserve and cooling cannot
// improve as load rises, so find the high end with at most six probes.
// Do not apply a future valve change or make a decision for the player.
export function steadyLoads(s){
  if(!s||s.time>=90)return null
  const min=Math.max(60,Math.ceil((135-1e-6-s.work)*60/(90-s.time)))
  if(min>100)return null
  const holds=load=>verdict(sunriseForecast({...s,load})).win
  if(!holds(min))return null
  let lo=min,hi=100
  while(lo<hi){
    const m=Math.ceil((lo+hi)/2)
    if(holds(m))lo=m
    else hi=m-1
  }
  return {min,max:lo}
}
// Rebuild only the committed dispatch decisions. Find the latest hold
// from which at least one constant load succeeds with all loops online.
// Reaching that hold changes neither the controls nor the pilot's score.
export function recoveryGuide(r){
  if(!r?.live||!r.book.mod||r.pending)return null
  const s=orbitState(r.mod,machinery(2))
  let choice=null,thermal=null
  for(const [i,row] of r.book.steps.entries()){
    const zone=steadyLoads({...s,panels:12,sending:s.time===open})
    if(zone)choice={index:i,minute:gates[i],...zone}
    complete(assign(s,row))
    if(thermal===null&&s.high>=2-1e-9)thermal=gates[i]
  }
  return choice&&{...choice,thermal}
}
const rows=tape=>tape.map(row=>row.slice())
function verifiedFlight(raw){
  const a=decodeFlight(raw?.mode,raw?.tape)
  if(a?.finish.stage!=='success'||a.finish.count!==targets.length||a.captures.length!==targets.length)return null
  return a.finish
}
function verifiedTool(raw,seconds){
  const s=readBolt(raw,0)
  if(!s?.mark||s.stage!=='done'||s.tick/60+seconds>windowSec+1e-8||s.logs.length!==1||
      s.seal[pass.row]<pass.low||s.seal[pass.row]>pass.high)return null
  return s
}
// Consume only a valid prefix. A corrupt later chapter never skips an
// earlier prerequisite. No simulation is run at frame rate on the save path.
export function journey(raw){
  const book=fresh()
  const r={book,stage:'opening',time:0,go:true,rate:1,mod:'laser',live:null,flight:null,driver:null}
  if(raw?.v!==1)return r
  book.quiet=raw.quiet===true
  r.go=false
  book.switched=[1,2].includes(raw.switched)?raw.switched:0
  r.stage=['array','fin','payload'][book.switched]
  const assembly=machinery(book.switched)
  if(!geometry(assembly).ready||!parts.includes(raw.mod))return r
  r.stage='orbit'
  r.mod=book.mod=raw.mod
  const live=r.live=orbitState(r.mod,assembly)
  if(!Array.isArray(raw.steps))return r
  for(let i=0;i<4;i++){
    const row=raw.steps[i]
    if(!valid(row,i))return r
    complete(assign(live,row))
    book.steps.push(row.slice())
  }
  if(!valid(raw.steps[4],4))return r
  assign(live,raw.steps[4])
  const viable=verdict(sunriseForecast(live)).win
  if(!viable){
    if(raw.arrived===true){
      book.steps.push(raw.steps[4].slice());book.arrived=true
      complete(live)
      r.stage='loss'
    }
    return r
  }
  book.steps.push(raw.steps[4].slice())
  r.stage='inspect'
  const a=verifiedFlight(raw.sortie)
  if(!a)return r
  book.sortie={mode:a.mode,tape:rows(raw.sortie.tape)}
  r.flight={count:a.count,elapsed:a.elapsed,spent:a.spent,stars:a.stars}
  integrate(live,a.elapsed/60)
  r.stage='lock'
  const b=verifiedTool(raw.bolt,a.elapsed)
  if(!b)return r
  book.bolt=boltTape(b)
  r.driver={torque:b.logs[0].torque,elapsed:b.tick/60,stars:b.mark,auto:b.auto}
  integrate(live,b.tick/3600)
  r.stage='return'
  if(raw.arrived!==true)return r
  complete(live)
  book.arrived=true
  r.stage=verdict(live).win?'report':'loss'
  return r
}
export const checkpoint=raw=>raw?.v===1?journey(raw).book:null
export function registerFlight(r,a){
  if(r?.stage!=='inspect'||!a||a.rec||a.stage!=='success'||a.count!==targets.length||!a.tape)return null
  const next=journey({...r.book,sortie:{mode:a.mode,tape:a.tape}})
  return next.flight&&Math.abs(next.flight.elapsed-a.elapsed)<1e-5&&next.flight.stars===a.stars?next.book:null
}
export function registerTorque(r,b){
  if(r?.stage!=='lock'||!b?.mark||b.mode!==0||b.stage!=='done')return null
  const next=journey({...r.book,bolt:boltTape(b)})
  return next.driver&&next.driver.stars===b.mark&&Math.abs(next.driver.torque-b.logs[0]?.torque)<1e-5?next.book:null
}

export function order(r,what,value){
  if(what==='pause'&&(['opening','light'].includes(r.stage)||r.pending)){
    r.go=!r.go
    return r.go?'resume':'pause'
  }
  if(what==='speed'){
    r.rate=r.rate===1?3:1
    return 'edit'
  }
  if(what==='reset'){
    if(!r.confirm){r.confirm=true;return 'edit'}
    Object.assign(r,journey(null),{pending:null,confirm:false})
    return 'reset'
  }
  if(what==='cancel'){r.confirm=false;return 'edit'}
  if(r.confirm)return
  if(what==='skip'&&['opening','light'].includes(r.stage)){
    const opening=r.stage==='opening'
    r.stage=opening?'array':'report'
    r.time=0;r.go=false
    return 'step'
  }
  if(what==='quiet'){r.book.quiet=!r.book.quiet;return 'save'}
  if(what==='motor'&&deploymentTimes[r.stage]&&!r.go){
    r.go=true
    return 'motor'
  }
  if(what==='loadout'&&r.stage==='payload'&&parts.includes(value)){
    r.mod=value
    return 'edit'
  }
  if(what==='start'&&r.stage==='payload'&&geometry(machinery(r.book.switched)).ready){
    Object.assign(r,journey({...r.book,mod:r.mod}))
    return 'step'
  }
  if((what==='back'&&['orbit','loss','inspect'].includes(r.stage))||(what==='revisit'&&r.stage==='loss')){
    // Undo one committed leg, including its transmission. A paused leg
    // returns to its own start rather than undoing the one before it.
    const i=what==='revisit'?recoveryGuide(r)?.index:r.pending?r.book.steps.length:Math.max(0,r.book.steps.length-1)
    if(i===undefined)return
    const next=journey({...r.book,steps:r.book.steps.slice(0,i)})
    const row=r.book.steps[i]
    if(row&&next.live)assign(next.live,row)
    Object.assign(r,next,{pending:null,rate:r.rate})
    return 'step'
  }
  if(what==='refit'&&['loss','orbit'].includes(r.stage)&&!r.pending){
    Object.assign(r,journey({...r.book,mod:''}),{mod:r.mod})
    return 'step'
  }
  if(what==='homeward'&&r.stage==='return'&&!r.pending){
    r.pending=plan(r.live)
    r.live.go=r.go=true
    return 'run'
  }
  if(r.stage!=='orbit'||r.pending)return
  const s=r.live
  if(what==='it'&&Number.isInteger(value)&&value>=60&&value<=100){s.load=value;return 'edit'}
  if(what==='panels'&&[8,10,12].includes(value)){s.panels=value;return 'edit'}
  if(what==='send'&&s.time===open){s.sending=!s.sending;return 'signal'}
  if(what==='run'){
    r.pending=plan(s,s.sending)
    if(s.time===close&&verdict(sunriseForecast(s)).win){
      Object.assign(r,journey({...r.book,steps:[...r.book.steps,r.pending]}),{pending:null,rate:r.rate})
      return 'step'
    }
    r.go=s.go=true
    return 'run'
  }
}
// Approach at 80:1, then let the player see the final twelve seconds
// at 3:1. Split exactly at the rate change even for a very long frame.
// The same telemetry and integration run through the whole interval.
export function towardsDawn(minute,seconds){
  const fast=Math.min(seconds,Math.max(0,89.8-minute)*.75)
  return fast/.75+(seconds-fast)/20
}
export function project(r,seconds){
  if(!r.go||!Number.isFinite(seconds)||seconds<=0)return
  r.time+=seconds
  if(r.stage==='opening'||r.stage==='light'){
    if(r.time>=(r.stage==='opening'?introDuration:recoveryDuration)-1e-9)return order(r,'skip')
    return
  }
  if(deploymentTimes[r.stage]){
    if(r.time>=deploymentTimes[r.stage]-1e-9){
      r.book.switched++;r.stage=r.book.switched===1?'fin':'payload'
      r.time=0;r.go=false
      return 'deployed'
    }
    return
  }
  if(!r.pending)return
  const s=r.live,sending=s.sending
  const delta=r.stage==='return'?towardsDawn(s.time,seconds):seconds*4*r.rate
  if(!advance(s,delta))return sending&&!s.sending?'sent':null
  const arrived=s.time===90
  const steps=r.stage==='return'?r.book.steps:[...r.book.steps,r.pending]
  // Resolve each boundary from its sparse order log to avoid any
  // frame-dependent rounding at the thermal, work or reserve thresholds.
  const next=journey({...r.book,steps,arrived})
  Object.assign(r,next,{pending:null,rate:r.rate})
  if(r.stage==='report'){r.stage='light';r.go=true;return 'dawn'}
  return r.stage==='loss'?'loss':s.time===35?'valve':s.time===55?'shadow':s.time===72?'radio':'step'
}
