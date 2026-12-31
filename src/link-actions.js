// Link desk. Time is never debited while the player is inspecting a
// forecast, loading a plate or rebuilding a replay. A recorded order may
// be revisited without replacing the best flight.
import {options} from './manifest-menu.js'
import {storeFlight,matchFlight} from './manifest-log.js'
import {relayRecord} from './crosslink.js'
import {chassis,loadRelay,chainMedals,modes,tick,finished,command,linkRecord,resumeLink,dense,standard,pulse,
  rating,Hz,highGain,free} from './downlink.js'
import {passes,contact,dawnCross,shortest} from './passes.js'
import {replay,delivery,record} from './survey.js'
import {kitOnBoard} from './survey-actions.js'
import {kiteSession} from './kite-actions.js'

export function forecast(mode,kit){
 return passes[mode].map(o=>{
   const bands=[]
   for(let i=2*o.open;i<2*o.close;i++){
      const start=i*.5,q=contact(o,start+.25,dawnCross(mode))
      const margin=q.margin+highGain(kit)
      const grade=margin>=6?2:margin>=0?1:0
      const prev=bands.at(-1)
      if(prev&&prev.grade===grade)prev.end=start+.5
      else bands.push({grade,start,end:start+.5})
   }
   return bands
 })
}
// Route processed targets in the player's actual last TIDE manifest.
// When the exercise has not been flown, use the clearly named simulator
// tape. Packet quotas are identical to keep the attempts comparable.
function source(mode,best,report){
 const data=report||best&&replay(mode,best.kit,best.play)
 const marks=data&&data.ended?[...delivery(data).done].reverse():[]
 return {survey:marks.length?record(data):null,marks,tiles:passes[mode].map((r,i)=>marks.length?marks.filter((_,j)=>j%passes[mode].length===i):[r.mark])}
}
function setup(p,mode,survey=null,relive=null,reset=false,origin=null,seed=null){
 const m=Number.isInteger(mode)&&modes[mode]?mode:0
 const sourceTape=survey?.s.mode===m?record(survey.s):null
 const cargo=origin?.relay?.s.mode===m?relayRecord(origin.relay.s):null
 const explicit=seed??(cargo?{kit:cargo.kit,survey:cargo.survey,relay:cargo}:
       sourceTape?{kit:sourceTape.kit,survey:sourceTape}:null)
 const entry=p.links[m]
 const draft=explicit?matchFlight(entry,explicit):entry.draft
 const old=!relive&&!reset&&draft&&resumeLink(m,draft)
 const prior=relive||old||explicit
 const s=old||chassis(m,prior?.kit??kitOnBoard(p))
 if(prior?.relay&&!s.relay&&!loadRelay(s,prior.relay))throw Error('Invalid relay tape')
 const manifest=prior?source(m,prior.survey,null):source(m,p.surveys[m].best,null)
 if(manifest.survey)s.survey=manifest.survey
 return {s,manifest,survey,origin,bands:forecast(m,s.kit),refresh:0,rate:p.reduce?2:4,
    relive,index:0,finder:false,free:false,play:false,step:0,confirm:false,lastSave:s.tick,prev:null}
}
export function linkSession(p,mode=0,survey=null){
 const k=kiteSession(true)
 k.link=setup(p,mode,survey)
 return k
}
export const moving=c=>c.play&&c.prev?{
   az:c.prev.az+shortest(c.s.az-c.prev.az)*c.step,
   alt:c.prev.alt+(c.s.alt-c.prev.alt)*c.step
 }:{az:c.s.az,alt:c.s.alt}
export function linkControl(p,u,{draw,fit,persist,sound,redraw,fragment,open,theme,savePlate}){
 const d=u.dawn
 const active=()=>d.kite?.link
 const offline=()=>u.receiver&&u.receiver!=='ready'
 function stash(write=false){
   const c=active()
   if(!c||c.relive)return
   const s=c.s,record=linkRecord(s)
   const entry=p.links[s.mode]
   if(finished(s)){
      const b=entry.best
      if(record.stars&&(!b||record.stars>b.stars||record.stars===b.stars&&
          (record.total>b.total||record.total===b.total&&record.tick<b.tick)))entry.best=record
      const medals=chainMedals(s)
      if(medals){
        const best=entry.chain
        const prev=best?Math.min(best.stars,best.relay.stars,best.survey.stars):0
        if(!best||medals>prev||medals===prev&&(best.total<record.total||best.total===record.total&&best.tick>record.tick))entry.chain=record
      }
      storeFlight(entry,record,false)
   }else storeFlight(entry,record,!!(s.tick||s.orders.length))
   if(write){persist();c.lastSave=s.tick}
 }
 function bridge(origin){
    const mode=origin.relay.s.mode
    const k=kiteSession(true)
    k.link=setup(p,mode,null,null,false,origin)
    d.kite=k
    d.survey=null;fragment('#downlink')
    theme();draw();fit()
 }
 function enter(mode,from=null){
    if(!d.kite)d.kite=kiteSession(true)
    const k=d.kite
    k.play=k.rail=k.clean=false;k.link=setup(p,mode,from)
    d.survey=null
    fragment('#downlink')
    theme();draw();fit()
 }
 function launch(mode){
   open()
   d.kite=kiteSession(true)
   enter(mode)
 }
 function change(mode,relive=null,reset=false,input=null){
    stash(true)
    const old=active()
    const same=old.s.mode===mode
    if(same&&!relive&&!reset&&old.relive&&old.returnTo){
       d.kite.link=old.returnTo
       d.kite.link.play=false
       sound('servo');draw();fit();return
    }
    const seed=same&&reset?linkRecord(old.s):input
    const c=d.kite.link=setup(p,mode,old.survey,relive,reset,old.origin,seed)
    if(relive)c.returnTo=old.relive?old.returnTo:!finished(old.s)||old.s.relay?old:null
    c.rate=old.rate
    if(reset)stash(true)
    if(relive)c.play=true
    sound('servo');draw();fit()
 }
 function exit(){
    const c=active()
    stash(true)
    if(c.origin){
       d.kite=c.origin
       fragment('#relay')
    }else if(c.survey){
       d.survey=c.survey
       d.kite=null
       fragment('#survey')
    }else{
       d.kite.link=null
       fragment(d.kite.ground?'#echo':'#kite')
    }
    draw();fit()
 }
 function manual(){
    const c=active()
    if(!c||c.finder||c.free)return
    c.free=true;redraw()
 }
 function rewind(c){
    const before=linkRecord(c.s)
    before.tick=Math.max(0,before.tick-10*Hz)
    before.orders=before.orders.filter(t=>t<before.tick*8)
    const s=resumeLink(c.s.mode,before)
    if(!s)return
    c.s=s;c.step=0;c.index=s.orders.length;c.play=c.free=false;c.prev=null
    stash(true);draw();fit()
 }
 function choose(c,k){
   if(c.relive||!command(c.s,k))return
   if(k<4)sound('servo')
   else if(k===pulse)sound('pulse')
   stash(true);redraw()
 }
 function handle(id,key,n){
   if(id==='dispatchLink'){launch(n);return true}
   if(u.view!=='sunrise'||u.photo)return false
   if(id==='surveyLink'&&d.survey?.s.ended){
      enter(d.survey.s.mode,d.survey);return true
   }
   if(id==='rxEnter'&&d.kite?.ground&&!active()){
      enter(n);return true
   }
   const c=active()
   if(!c)return false
   if(id==='photo'||id.startsWith('kite')&&id!=='kitePartner')return true
   if(id==='kitePartner'&&offline()){exit();return false}
   if(!id.startsWith('rx'))return false
   if(id==='rxExit'){exit();return true}
   if(offline())return true
   const s=c.s,mode=s.mode
   if(id!=='rxReset')c.confirm=false
   switch(id){
    case 'rxManifest':{
      if(c.relive||!Number.isInteger(n))break
      const row=options(p,c,true)[n]
      if(row&&!row.current)change(mode,null,false,row.source)
      break
    }
    case 'rxChain':
      if(p.links[mode].chain)change(mode,p.links[mode].chain)
      break
    case 'rxMode':
      if(modes[n]&&(n!==mode||c.relive))change(n)
      break
    case 'rxChoose':
      if(Number.isInteger(n)&&n<s.tiles.length&&n>=0)choose(c,n)
      break
    case 'rxChannel':
      if(n===dense||n===standard)choose(c,n)
      break
    case 'rxPulse':if(free(s))choose(c,pulse);break
    case 'rxRate':c.rate=({1:2,2:4,4:8,8:1})[c.rate];redraw();break
    case 'rxFinder':
      if(finished(s))break
      c.free=false;c.finder=!c.finder
      draw();fit();break
    case 'rxFollow':c.free=false;c.finder=false;draw();fit();break
    case 'rxRun':
      if(finished(s))break
      c.play=!c.play
      if(!c.play)stash(true)
      redraw();break
    case 'rxBack':rewind(c);break
    case 'rxBest':
      if(p.links[mode].best)change(mode,p.links[mode].best)
      break
    case 'rxLeaveBest':if(c.relive)change(mode);break
    case 'rxRedo':if(finished(s))change(mode,linkRecord(s));break
    case 'rxReset':
      if(c.relive)change(mode)
      else if(!s.tick||c.confirm||finished(s))change(mode,null,true)
      else{c.play=false;c.confirm=true;stash(true);redraw()}
      break
    case 'rxSave':if(finished(s))savePlate(c);break
    case 'rxNext':if(finished(s)&&modes[mode+1])change(mode+1);break
    default:return false
   }
   return true
 }
 function keyboard(code){
   const c=active()
   if(!c)return
   if(/^Digit[1-4]$/.test(code))return 'rxChoose:'+(+code.slice(-1)-1)
   return {KeyL:'manifests',KeyV:'rxFinder',KeyM:'sound',KeyK:'rxExit',KeyR:'rxReset',KeyF:'rxRate',
    Space:'rxRun',ArrowLeft:'rxBack',KeyA:'rxPulse',KeyD:'rxChannel:'+(c.s.channel===dense?standard:dense),
    Escape:c.relive?'rxLeaveBest':'rxExit',KeyC:'rxFollow',KeyB:'rxBest'}[code]
 }
 function run(dt,now){
   const c=active()
   if(!c||!c.play||offline())return
   const s=c.s,last=s.lock,total=s.total,old=s.id,lost=s.lost,before=s.tick
   c.step+=dt*Hz*c.rate
   while(c.step>=1&&!finished(s)){
      if(c.relive){
         const events=c.relive.orders
         while(c.index<events.length&&events[c.index]<(s.tick+1)*8){
            command(s,events[c.index++]%8)
         }
      }
      c.prev={az:s.az,alt:s.alt}
      tick(s)
      c.step--
   }
   if(finished(s)){
     c.play=c.finder=c.free=false
     stash(true)
     sound(rating(s).stars?'success':'failure')
     draw();fit();return
   }
   if(s.lock&&!last)sound('link')
   else if(old!==s.id)sound('servo')
   else if(s.lost>lost)sound('fade')
   else if(s.total>total)sound('data')
   // The in-memory resume point is exact even if the user immediately
   // leaves the page between two committed storage updates.
   if(s.tick!==before)stash(s.tick-c.lastSave>=Hz*6)
   if(now-c.refresh>=66||last!==s.lock||s.total!==total||old!==s.id){
      c.refresh=now;redraw()
   }
 }
 return {handle,keyboard,run,manual,stash,bridge}
}
