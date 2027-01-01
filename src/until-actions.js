import {order,project,registerFlight} from './until.js'
import {cue} from './until-scene.js'
import {spacer} from './bolt-actions.js'
import {bound} from './flight.js'

export const storyHash='#until-sunrise'
export function storyControl(p,u,api){
 let refresh=0
 const play=name=>api.sound(name)
 function commit(event){
    const r=u.until
    if(!r||!event)return
    if(['resume','reset','run','motor'].includes(event))api.startClock()
    if(event==='reset'||event==='step'||event==='deployed'||event==='valve'||event==='shadow'||
       event==='radio'||event==='loss'||event==='dawn'||event==='save'){
       p.until=event==='reset'||r.stage==='opening'?null:r.book
       api.persist()
    }
    const effect={motor:'servo',deployed:'clamp',valve:'alert',shadow:'pulse',run:'pulse',signal:'data',
      radio:'data',dawn:'success',sent:'link',loss:'failure',step:'link',reset:'pulse'}[event]
    if(effect)play(effect)
    if(r.stage==='light'||event==='reset')api.theme('dawn')
    if(event==='shadow'||event==='step'&&['inspect','lock'].includes(r.stage))api.theme('eclipse')
    if(!['save','edit','pause','resume','motor','signal','run','sent'].includes(event)){
      api.draw();api.fit()
    }else if(event==='save')api.draw()
    else api.redraw()
 }
 function handle(id,key,n){
   if(id==='until'){api.navigate('until');return true}
   const r=u.until
   if(!r)return false
   if(u.view==='sunrise'&&u.dawn.patrol&&id==='endPatrol'){
     api.navigate('until')
     return true
   }
   if(u.view==='gantry'&&u.hoist?.until){
     if(id==='hoistBack'||id==='boltNext'&&!u.hoist.tape&&u.hoist.task.mark){
       api.navigate('until')
       return true
     }
     if(id==='boltNext'||id==='photo')return true
   }
   if(!['us','usGear','usIt','usFin'].includes(id))return false
   if(u.view!=='until'||!u.ready||u.modal)return true
   if(id==='us'&&!r.confirm){
     if(key==='patrol'&&r.stage==='inspect'){
       api.navigate('sunrise','vista',r)
       api.action('patrol:0')
       return true
     }
     if(key==='wrench'&&r.stage==='lock'){
       u.hoist={...spacer(p,0,true),until:r}
       api.navigate('gantry','wide',r)
       return true
     }
     if(key==='view'){api.fit();return true}
   }
   const cmd=id==='us'?key:{usGear:'loadout',usIt:'it',usFin:'panels'}[id]
   commit(order(r,cmd,id==='usGear'?key:n))
   return true
 }
 function flight(a){
   if(!u.until||u.dawn.review)return
   const log=registerFlight(u.until,a)
   if(log){p.until=log;u.until.verified=true}
 }
 function tick(dt,now){
    const r=u.until
    if(!r?.go||r.confirm||!u.ready)return
    const previous=cue(r.time)
    const event=project(r,dt)
    if(event)return commit(event)
    if(r.stage==='opening'&&previous!==cue(r.time))play(previous?'servo':'data')
    if(now>=refresh){api.redraw();refresh=now+62}
 }
 function keyboard(e){
    const r=u.until
    if(!r||e.target?.id==='usIT'&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','End','Home'].includes(e.code))return
    if(['Enter','Space'].includes(e.code)&&e.target?.tagName==='BUTTON')return
    const action=r.confirm?'cancel':r.pending?'pause':({opening:'skip',array:'motor',fin:'motor',
      payload:'start',orbit:r.live?.time===72&&!r.live.sending?'send':'run',inspect:'patrol',lock:'wrench',return:'homeward',light:'skip',loss:'revisit'})[r.stage]
    const c={KeyV:'us:view',KeyT:'us:send',KeyM:'sound',KeyP:'us:pause',KeyF:'us:speed',
      KeyC:'us:quiet',Space:action&&'us:'+action,Escape:r.confirm?'us:cancel':'pause'}
    if(r.stage==='orbit'&&!r.pending){
      c.ArrowLeft='usIt:'+bound(r.live.load-1,60,100)
      c.ArrowRight='usIt:'+bound(r.live.load+1,60,100)
    }
    const k=c[e.code]
    if(k){e.preventDefault();if(!e.repeat||k.startsWith('usIt:'))api.action(k)}
 }
 return {handle,keyboard,tick,flight}
}
