import {transfer,previewOrder,orderCode,extract,done,quicker,canPulse,
  commitOrder,relayFrame,relayRating,relayRecord,resumeRelay,windowAt} from './crosslink.js'
import {pointContact} from './vernier-drive.js'
import {modes} from './payload.js'
import {periodTicks} from './cross-track.js'
import {record,delivery} from './survey.js'
import {kitOnBoard,surveySession} from './survey-actions.js'
import {tangentSession} from './kite-actions.js'
import {options} from './manifest-menu.js'
import {matchFlight,storeFlight} from './manifest-log.js'

export function rateCard(s,id,h=quicker(s,id),boost=false){
 if(done(s))return null
 return previewOrder(s,orderCode(h,id,(id+1)%s.tiles.length,boost))
}
function select(c,id,head=null,spare=c.standby){
 const s=c.s
 if(c.relive||c.pending||done(s)||!Number.isInteger(id)||id<0||id>=s.cap.length)return
 head??=quicker(s,id)
 const old=c.id
 c.id=id;c.head=head
 if(spare==null)spare=s.heads[1-head]
 if(!Number.isInteger(spare)||spare<0||spare>=s.cap.length||spare===id){
    spare=old>=0&&old!==id?old:(id+1)%s.cap.length
 }
 c.standby=spare
 c.plan=previewOrder(s,orderCode(head,id,spare,c.boost))
 c.confirm=false
}
function step(c,first=-1){
 const s=c.s
 c.pending=c.plan=null
 c.boost=c.confirm=c.play=false;c.elapsed=0;c.credited=0
 c.standby=null;c.id=-1;c.sending=false
 if(done(s))return
 if(c.relive){
    const code=c.relive.orders[s.slot]
    const plan=previewOrder(s,code)
    if(!plan)return
    Object.assign(c,extract(code),{pending:plan,plan,play:true})
    return
 }
 const list=s.tiles.map((_,id)=>id)
 const useful=id=>id>=0&&rateCard(s,id).added
 // Keep the last explicitly staged target when it becomes useful.
 if(first<0&&s.orders.length)first=extract(s.orders.at(-1)).standby
 const id=useful(first)?first:list.find(useful)??list.find(j=>s.tiles[j]<s.cap[j])??0
 select(c,id)
}
function build(p,mode,{source=null,origin=null,survey=null,relive=null,fresh=false}={}){
 const entry=p.relays[mode]
 const known=source?.kit??kitOnBoard(p)
 const old=source?matchFlight(entry,source):entry.draft
 const s=relive?transfer(mode,relive.kit,relive.survey):
    !fresh&&old&&resumeRelay(mode,old)||transfer(mode,known,source?.survey)
 const c={s,origin,survey,relive,rate:p.reduce?8:4,camera:0,refresh:0}
 step(c)
 return c
}
export function relaySession(p,m=0,opts={}){
 const k=tangentSession()
 k.tangent=false;k.relay=build(p,m,opts)
 return k
}
export function relayScene(k){
 const c=k.relay
 const {s,plan,pending,elapsed}=c
 const {time,heads,flow,added}=relayFrame(s,pending,elapsed)
 const head=plan?.head??(s.orders.length?extract(s.orders.at(-1)).head:0)
 return {phase:.86,day:1,...pointContact(s.mode,time),transmitting:flow,load:flow?64:28,
   cross:{studio:false,mode:s.mode,slot:s.slot,time,heads,active:head,flow,added,clean:k.clean,camera:c.camera}}
}
export function relayControl(p,u,{draw,redraw,fit,sound,theme,fragment,open,persist,bridge}){
 const d=u.dawn
 const active=()=>d.kite?.relay
 function stash(c){
   if(!c||c.relive)return
   const s=c.s,entry=p.relays[s.mode]
   const row=relayRecord(s),b=entry.best
   if(done(s)&&row.stars)entry.delivery=row
   if(done(s)&&row.stars&&(!b||row.stars>b.stars||row.stars===b.stars&&
     (row.total>b.total||row.total===b.total&&row.orders.length<b.orders.length)))entry.best=row
   storeFlight(entry,row,!done(s)&&s.slot>0)
   persist()
 }
 function launch(m,opts){
   if(!modes[m]||!Number.isInteger(m))return
   d.kite=relaySession(p,m,opts)
   d.survey=null;d.clean=d.reel=d.play=false
   u.focus='wide';theme();fragment('#relay');draw();fit()
 }
 function exchange(mode,opts={}){
    const c=active()
    const r=d.kite.relay=build(p,mode,{origin:c.origin,survey:c.survey,...opts})
    r.camera=c.camera;r.rate=c.rate
    d.kite.clean=false
    if(opts.relive)r.previous=c.previous||c
    if(opts.fresh)stash(r)
    sound('servo');draw();fit()
 }
 function exit(){
    const c=active()
    if(c.survey){
       d.kite=null;d.survey=c.survey;fragment('#survey')
    }else{
       const k=d.kite=c.origin||tangentSession()
       k.clean=k.play=k.rail=false
       fragment(k.zero?'#zero':k.vernier?'#vernier':k.group?'#formation':k.ground?'#echo':k.tangent?'#tangent':'#kite')
    }
    theme();draw();fit()
 }
 function stopBest(c){
    d.kite.clean=false
    d.kite.relay=c.previous||build(p,c.s.mode,{origin:c.origin,survey:c.survey})
    draw();fit()
 }
 function accept(c){
   const p=c.pending
   c.s=commitOrder(c.s,p.code)
   const end=done(c.s)
   step(c,p.standby)
   if(!c.relive)stash(c)
   if(end){
      d.kite.clean=false
      sound(relayRating(c.s).stars?'success':'failure')
      draw();fit()
   }else{sound(p.added?'data':'fade');redraw()}
 }
 function run(dt,now){
   const c=active()
   if(!c?.play||!c.pending)return
   c.elapsed=Math.min(periodTicks,c.elapsed+dt*c.rate)
   if(c.elapsed>=periodTicks){accept(c);return}
   const {flow,added}=relayFrame(c.s,c.pending,c.elapsed)
   const changed=c.credited!==added||flow!==c.sending
   if(!c.sending&&flow)sound('link')
   else if(c.credited!==added&&added%4===0)sound('data')
   c.credited=added;c.sending=flow
   if(!d.kite.clean&&(changed||now-c.refresh>=60)){
      c.refresh=now;redraw()
   }
 }
 function handle(id,key,n){
    if(id==='dispatchRelay'){
       if(!modes[n]||!Number.isInteger(n))return true
       open();launch(n);return true
    }
    if(u.view!=='sunrise'||u.photo)return false
    if(id==='surveyRelay'&&d.survey?.s.ended&&delivery(d.survey.s).stars){
       const survey=d.survey,source={kit:survey.s.kit,survey:record(survey.s)}
       launch(survey.s.mode,{survey,source});return true
    }
    if(id==='relayEnter'&&d.kite&&!d.kite.link&&!active()){
       d.kite.play=false
       launch(n,{origin:d.kite});return true
    }
    const c=active()
    if(!c)return false
    if(id==='photo'||id==='kitePartner'||id==='kiteExit')return true
    if(id==='kiteClean'||id==='relayClean'){
       d.kite.clean=!d.kite.clean;draw();fit();return true
    }
    if(!id.startsWith('relay'))return false
    const s=c.s,m=s.mode
    if(id!=='relayReset')c.confirm=false
    if(id==='relayExit'){exit();return true}
    if(id==='relayCamera'){
       c.camera=n>=0&&n<=2&&Number.isInteger(n)?n:(c.camera+1)%3
       draw();fit();return true
    }
    if(id==='relayRate'){c.rate=({1:2,2:4,4:8,8:1})[c.rate];redraw();return true}
    if(id==='relayStop'&&c.relive){stopBest(c);return true}
    if(id==='relayGo'&&!done(s)){
       if(c.pending)c.play=!c.play
       else if(c.plan){c.play=true;c.pending=c.plan;c.elapsed=0;sound(c.plan.boost?'pulse':'servo')}
       redraw();return true
    }
    if(id==='relaySkip'&&c.pending){accept(c);return true}
    if(c.pending)return true
    if(id==='relayReview'&&done(s)){
       exchange(m,{relive:relayRecord(s)});return true
    }
    if(id==='relayReceive'&&done(s)&&relayRating(s).stars){
       c.play=false;d.kite.clean=false;bridge(d.kite);return true
    }
    if(c.relive)return true
    switch(id){
      case 'relayMode':if(modes[n]&&Number.isInteger(n)&&n!==m)exchange(n);return true
      case 'relayInspect':d.kite=tangentSession();fragment('#tangent');draw();fit();return true
      case 'relaySurvey':
        d.kite=null;d.survey=surveySession(p,m);fragment('#survey')
        draw();fit();return true
      case 'relayManifest':{
        const row=options(p,c,false)[n]
        if(Number.isInteger(n)&&row&&!row.current)exchange(m,{source:row.source})
        return true
      }
      case 'relayBest':
        if(p.relays[m].best)exchange(m,{relive:p.relays[m].best})
        return true
      case 'relayUndo':{
        if(!s.orders.length)return true
        const code=s.orders.at(-1)
        c.s=resumeRelay(m,{...relayRecord(s),orders:s.orders.slice(0,-1)})
        step(c)
        const {head,id,standby,boost}=extract(code)
        c.boost=boost;select(c,id,head,standby)
        stash(c);sound('servo');draw();fit();return true
      }
      case 'relayReset':
        if(!done(s)&&s.slot&&!c.confirm){c.confirm=true;redraw();return true}
        exchange(m,{source:s,fresh:true});return true
      case 'relayTarget':select(c,n);break
      case 'relaySpare':
        if(n!==c.id&&Number.isInteger(n)&&n>=0&&n<s.tiles.length)select(c,c.id,c.head,n)
        break
      case 'relayFlip':select(c,c.id,1-c.head,c.standby);break
      case 'relayBoost':
        if(canPulse(s)){c.boost=!c.boost;select(c,c.id,c.head,c.standby)}
        break
      default:return false
    }
    redraw();return true
 }
 function keyboard(code,shift=false){
   const c=active()
   if(!c)return
   if(/^Digit[1-4]$/.test(code))return (shift?'relaySpare:':'relayTarget:')+(+code.at(-1)-1)
   return {KeyL:'manifests',KeyV:'relayCamera',KeyH:'relayClean',KeyF:'relayRate',KeyM:'sound',KeyA:'relayBoost',KeyX:'relayFlip',
     KeyZ:'relayUndo',KeyR:'relayReset',KeyE:'relaySkip',KeyB:'relayBest',KeyK:'relayExit',
     Space:done(c.s)?relayRating(c.s).stars?'relayReceive':'relayUndo':'relayGo',
     Escape:d.kite.clean?'relayClean':c.relive?'relayStop':'relayExit'}[code]
 }
 return {handle,keyboard,run}
}
