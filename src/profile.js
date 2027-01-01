import {restoreFleet} from './far-route.js'
import {craneLedger,playCrane,snapshotCrane} from './gantry.js'
import {resumeSlide} from './seating.js'
import {restorePayouts} from './blanket.js'
import {restoreLoops} from './thermostat.js'
import {restoreService} from './cold.js'
import {checkpoint} from './until.js'
import {validTape} from './recorder.js'
import {watches,restoreWatches} from './watch.js'
import {drydock,restoreBerth} from './berth.js'
import {launchState,deployState,armState,orbitState,networkState,yardState,parts,kit,bound,stops,sites,topology,blueprints,designStats,geometry,duration} from './flight.js'
import {dispatchState,invest,commit,maxOrders,routes} from './dispatch.js'
import {rendezvousState} from './rendezvous.js'
const key='umbra35.flight.2'
import {restorePrime} from './prime.js'
import {restoreTrim} from './trim.js'
import {restoreZero} from './zero.js'
import {boltBook} from './bolt-ops.js'
import {scanBook} from './rail-ops.js'
import {seedRecords} from './seed-ops.js'
import {restoreRelays} from './crosslink.js'
import {restoreLinks} from './downlink.js'
import {restoreSurvey} from './survey.js'
const chapters=['launch','rendezvous','deploy','arm','live','map']
const defaults=()=>({
  until:null,lang:'en',quality:globalThis.innerWidth<640?1:2,reduce:!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  far:restoreFleet(),bolts:boltBook(),boltWork:boltBook(null,true),scans:scanBook(),scanWork:scanBook(null,true),audio:true,music:67,fx:68,nodes:seedRecords(),cranes:craneLedger(),craneWork:[null,null,null],restarts:[0,0],handoffs:[0,0],patrols:[0,0],traces:[null,null],sails:[null,null],surveys:restoreSurvey(),relays:restoreRelays(),zero:restoreZero(),zeroMode:0,trim:restoreTrim(),trimMode:0,prime:restorePrime(),primeMode:0,links:restoreLinks(),loops:[null,null],service:restoreService(),marks:chapters.map(()=>0),cursor:0,active:false,
  launch:launchState(),rendezvous:rendezvousState(),deploy:deployState(),arm:armState(),live:orbitState(),map:networkState(),yard:yardState(),berth:drydock(),watches:watches(),archive:null,shifts:[null,null,null],best:[0,0,0]
})
const real=(v,lo,hi,fallback)=>Number.isFinite(v)?bound(v,lo,hi):fallback
const integer=(v,lo,hi,fallback)=>Math.round(real(v,lo,hi,fallback))
const choice=(v,a,b)=>a.includes(v)?v:b
const bool=(v,f=false)=>typeof v==='boolean'?v:f
const eq=(v,lo,hi,b)=>Math.round(real(v,lo,hi,b)/5)*5
const moduleId=id=>choice(id,parts,'')
const list=v=>Array.isArray(v)?v:[]
function restoreNetwork(v){
  let s=networkState(moduleId(v?.mod))
  for(const id of list(v?.built).slice(1,sites.length)){
    if(Number.isInteger(id)&&topology(s).available[id])s.built.push(id)
  }
  s.pick=integer(v?.pick,0,sites.length-1,1)
  s.linked=bool(v?.linked)&&topology(s).win
  return s
}
function design(v,contract){
  return {
    wings:integer(v?.wings,3,7,5),fins:integer(v?.fins,1,3,2),
    racks:[0,1,2].map(i=>choice(v?.racks?.[i],kit,'')),
    it:eq(v?.it,60,blueprints[contract][0],85)
  }
}
// Replaying the small flight log keeps supply, energy and delivery counters
// consistent across upgrades, including a save made between purchases.
function restoreDispatch(saved,i){
  if(!saved||saved.mode!==i)return null
  const s=dispatchState(i,restoreNetwork(saved.initial))
  const apply=(changes,orders)=>{
    for(const change of list(changes).slice(0,16)){
      if(!change)continue
      let {k,i:id}=change
      if(typeof k==='object'&&k){
        const c=integer(k.contract,0,blueprints.length-1,0)
        k={contract:c,...design(k,c)}
      }
      invest(s,k,integer(id,0,sites.length-1,0),true)
    }
    s.orders=maxOrders(s).map((max,j)=>integer(orders?.[j],0,max,0))
  }
  for(const entry of list(saved.history).slice(0,routes[i].turns)){
    apply(entry?.changes,entry?.orders)
    if(!commit(s))break
  }
  if(s.turn<routes[i].turns)apply(saved.pending,saved.orders)
  return s
}
// A partial or pre-rendezvous save may keep its medals and healthy chapters.
// Never spread storage over game state. Validate every property and array.
function restore(cached){
  const p=defaults()
  if(!cached||typeof cached!=='object')return p
  const marks=list(cached.marks).slice(0,chapters.length)
  let index=integer(cached.cursor,0,chapters.length-1,0)
  if(marks.length===5){
    marks.splice(1,0,0)
    if(index>0)index++
  }
  p.marks=p.marks.map((_,i)=>integer(marks[i],0,3,0))
  p.cursor=Math.min(chapters.length-1,index)
  p.lang=choice(cached.lang,['en','zh'],'en')
  for(const k of ['reduce','audio','active'])p[k]=bool(cached[k],p[k])
  for(const k of ['music','fx'])p[k]=integer(cached[k],0,100,p[k])
  p.far=restoreFleet(cached.far)
  p.nodes=seedRecords(cached.nodes)
  p.until=checkpoint(cached.until)
  p.bolts=boltBook(cached.bolts)
  p.boltWork=boltBook(cached.boltWork,true)
  p.scans=scanBook(cached.scans)
  p.scanWork=scanBook(cached.scanWork,true)
  p.cranes=craneLedger(cached.cranes)
  p.craneWork=p.craneWork.map((_,i)=>{
    const tape=cached.craneWork?.[i]
    const s=tape?.mode===i?playCrane(tape):null
    return s&&!s.mark&&s.tick?snapshotCrane(s):null
  })
  p.sails=restorePayouts(cached.sails)
  p.surveys=restoreSurvey(cached.surveys)
  p.links=restoreLinks(cached.links)
  p.relays=restoreRelays(cached.relays)
  p.prime=restorePrime(cached.prime)
  p.primeMode=integer(cached.primeMode,0,2,0)
  p.trim=restoreTrim(cached.trim)
  p.trimMode=integer(cached.trimMode,0,2,0)
  p.zero=restoreZero(cached.zero)
  p.zeroMode=integer(cached.zeroMode,0,2,0)
  p.loops=restoreLoops(cached.loops)
  p.service=restoreService(cached.service)
  p.traces=p.traces.map((_,i)=>validTape(i,cached.traces?.[i]))
  p.patrols=p.patrols.map((_,i)=>integer(cached.patrols?.[i],0,3,0))
  p.handoffs=p.handoffs.map((_,i)=>integer(cached.handoffs?.[i],0,3,0))
  p.restarts=p.restarts.map((_,i)=>integer(cached.restarts?.[i],0,3,0))
  p.quality=integer(cached.quality,0,2,p.quality)
  if(cached.launch){
    const s=p.launch,v=cached.launch
    s.stage=integer(v.stage,0,4,0)
    const a=s.stage===0?-3:stops[Math.min(s.stage-1,2)],b=stops[Math.min(s.stage,3)]
    s.time=real(v.time,a,b,a)
    s.miss=choice(v.miss,['speed','stress'],false)
    s.hold=s.time===b||s.stage===4||!!s.miss
    if(s.stage===3&&s.time===b)s.miss='speed'
    s.throttle=integer(v.throttle,55,100,100)
    s.stress=real(v.stress,0,100,0)
    s.loss=real(v.loss,0,30,0)
    s.assist=bool(v.assist)
    s.used=bool(v.used,s.assist)
    s.aborts=integer(v.aborts,0,1e5,0)
    s.accuracy=real(v.accuracy,0,1,0)
  }
  if(cached.rendezvous){
    const s=p.rendezvous,v=cached.rendezvous
    for(const k of ['x','y'])s[k]=real(v[k],-3.2,3.2,s[k])
    for(const k of ['vx','vy'])s[k]=real(v[k],-.57,.57,s[k])
    for(const k of ['assist','used','locked','steady','brake'])s[k]=bool(v[k])
    s.time=real(v.time,0,100,0)
    s.v=real(v.v,.18,.82,.82)
    s.gap=real(v.gap,.32,11.2,11.2)
    s.budget=real(v.budget,0,2.25,2.25)
    s.aborts=integer(v.aborts,0,1e5,0)
    s.miss=choice(v.miss,['fuel','speed','drift','offset'],'')
    s.action=real(v.action,0,1,0)
  }
  if(cached.deploy){
    const s=p.deploy,v=cached.deploy
    s.yaw=eq(v.yaw,-45,45,s.yaw)
    s.roll=eq(v.roll,-30,30,s.roll)
    s.shade=eq(v.shade,35,90,s.shade)
    s.busy=choice(v.busy,['pv','fin'],'')
    for(const k of ['pv','fin'])s[k]=real(v[k],0,1,0)
  }
  if(cached.arm){
    const s=p.arm,v=cached.arm
    const partsList=list(v.installed)
    if(partsList[0]==='ai'){
      s.installed=['ai']
      if(moduleId(partsList[1]))s.installed.push(partsList[1])
    }
    s.item=!s.installed.length?'ai':s.installed.length===2?'':moduleId(v.item)
    for(const k of ['x','z'])s[k]=real(v[k],-1.96,1.96,s[k])
    s.yaw=Math.round(real(v.yaw,-90,90,s.yaw)/15)*15
    s.action=real(v.action,0,1,0)
    s.locked=!!s.item&&bool(v.locked)
    s.moves=integer(v.moves,0,1e6,0)
    s.assist=bool(v.assist)
    const aligned=Math.abs(s.x)<.082&&Math.abs(s.z)<.082&&s.yaw===0
    s.slide=s.item&&aligned?resumeSlide(v.slide):null
    if(s.slide&&s.slide.success!==s.locked)s.slide=null
    if(!aligned){s.action=0;s.locked=false}
    if(!s.locked)s.action=0
    if(s.locked||s.slide)s.x=s.z=0
    s.landed=s.installed.map((_,i)=>{
      const entry=v.landed?.[i]
      const accepted=resumeSlide({...entry,v:0,gear:0})
      return accepted?.success?{gap:accepted.gap,elapsed:accepted.elapsed,stops:accepted.stops,success:true}:null
    })
  }
  if(cached.live){
    const v=cached.live
    const pose={pv:1,fin:1,yaw:eq(v.orientation?.yaw,-45,45,25),roll:eq(v.orientation?.roll,-30,30,0),shade:eq(v.orientation?.shade,35,90,90)}
    const s=p.live=orbitState(moduleId(v.mod),geometry(pose).ready?pose:p.deploy)
    s.time=real(v.time,0,90,0)
    s.step=[35,55,72,86,90].filter(x=>s.time>=x).length
    s.panels=choice(v.panels,[8,10,12],12)
    s.rate=choice(v.rate,[1,3],1)
    s.load=integer(v.load,60,100,100)
    s.battery=real(v.battery,0,130,s.battery)
    s.work=real(v.work,0,150,0)
    s.hot=real(v.hot,0,250,0)
    s.high=real(v.high,s.hot,250,s.hot)
    s.low=real(v.low,0,s.battery,s.battery)
    s.worst=real(v.worst,-210,0,0)
    s.tx=real(v.tx,0,duration(s.mod),0)
    s.sending=bool(v.sending)&&s.time>=72&&s.time<86&&s.tx<duration(s.mod)
    s.trace=Array.from({length:Math.floor(s.time)+1},(_,i)=>real(v.trace?.[i],0,130,i===0?s.trace[0]:s.battery))
  }
  p.berth=restoreBerth(cached.berth)
  p.watches=restoreWatches(cached.watches)
  p.map=restoreNetwork(cached.map)
  const archive=restoreNetwork(cached.archive)
  p.archive=archive.linked?archive:p.map.linked?{...p.map,built:p.map.built.slice()}:null
  p.shifts=routes.map((_,i)=>restoreDispatch(cached.shifts?.[i],i))
  p.best=routes.map((a,i)=>integer(cached.best?.[i],0,a.requests,0))
  if(cached.yard){
    const s=p.yard,v=cached.yard
    s.contract=integer(v.contract,0,blueprints.length-1,0)
    Object.assign(s,design(v,s.contract))
    for(const c of blueprints.keys())if(v.history?.[c]){
      const saved=design(v.history[c],c)
      if(designStats({...saved,contract:c}).pass){s.history[c]=saved;s.finished.push(c)}
    }
  }
  return p
}
// One writer per tab. An idle tab (including pagehide) may not replace a
// newer flight. Merge independent sections only. Never splice two sorties,
// a checkpoint or an in-progress campaign together at the field level.
const linked=['active','cursor','marks',...chapters,'archive']
function unpack(raw){
  try{return restore(JSON.parse(raw||'null'))}catch{return defaults()}
}
export function flightStore(device){
  const disk=()=>device||localStorage
  const current=()=>disk().getItem(key)
  let seen=null
  try{seen=current()}catch{}
  const profile=unpack(seen)
  let last=JSON.stringify(profile)
  let conflict=false
  const changed=()=>{conflict=true;return false}
  // Slot loads replace a complete flight, so their undo snapshot must
  // still represent the active save. A stale tab can export a copy.
  function fresh(){
    try{return current()===seen&&!conflict}catch{return false}
  }
  function write(candidate=profile,replace=false){
    try{
      const raw=current(),local=JSON.stringify(candidate)
      if(replace&&!fresh())return changed()
      if(!replace&&local===last&&(seen===last||raw!==seen))return !conflict
      let next=local
      if(!replace&&raw!==seen){
        if(raw===null)return changed()
        const before=JSON.parse(last),after=JSON.parse(local),remote=JSON.parse(raw)
        if(!remote||typeof remote!=='object'||Array.isArray(remote))return changed()
        const incoming=JSON.parse(JSON.stringify(restore(remote)))
        const touched=k=>JSON.stringify(before[k])!==JSON.stringify(after[k])
        const different=k=>JSON.stringify(before[k])!==JSON.stringify(incoming[k])&&JSON.stringify(after[k])!==JSON.stringify(incoming[k])
        const keys=Object.keys(after).filter(touched)
        if(keys.some(different)||keys.some(k=>linked.includes(k))&&linked.some(different))return changed()
        if(!keys.length)return true
        for(const k of keys)remote[k]=after[k]
        next=JSON.stringify(remote)
      }
      if(current()!==raw)return changed()
      if(next!==raw)disk().setItem(key,next)
      if(current()!==next)return changed()
      last=local
      // Keep the tab's snapshot whenever we preserved newer remote sections.
      // Future changes there still require conflict detection.
      seen=local
      conflict=false
      return true
    }catch{return false}
  }
  return {profile,write,fresh,get conflict(){return conflict}}
}
function readSave(){
  try{return restore(JSON.parse(localStorage.getItem(key)||'null'))}catch{return defaults()}
}
const mod=p=>moduleId(p.arm.installed[1])
function init(p,index){
  p[chapters[index]]=[launchState,rendezvousState,deployState,armState,orbitState,networkState][index](mod(p),p.deploy)
}
function save(p){
  try{localStorage.setItem(key,JSON.stringify(p));return true}catch{return false}
}
export {key,chapters,defaults,restore,readSave,save,init,mod,restoreNetwork}
