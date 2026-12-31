import {bound} from './flight.js'
import {evaMotion,evaStills,evaCut} from './eva-shots.js'
import {evaRack} from './eva-drive.js'
import {solarDisc,dawnActuators} from './horizon.js'
import {boltJobs,boltPass,boltStart,boltCommand,boltTick,boltReplay,readBolt,boltTape,handMotion,hitWindow,predictStop,readyBolt} from './bolt-ops.js'

export function spacer(p,mode=-1,fresh=false,watch=false){
 const tape=watch?p.bolts[mode]:null
 const task=boltJobs[mode]?(!fresh&&!watch&&readBolt(p.boltWork[mode],mode))||boltStart(mode):null
 if(task&&tape)task.go=true
 return {eva:true,mode,task,tape,eye:0,rate:1,frame:602,camera:8,menu:false,follow:true,
     clean:false,rail:false,clock:false,redraw:0,checkpoint:0}
}
export function suitCamera(k,reduce){
 if(!k.task)return k.rail?evaCut(k.frame):k.camera
 const s=k.task
 if(k.eye)return k.eye-1
 if(s.mark||reduce)return 8
 if(s.stage==='release')return 4
 return boltPass(s).row?6:3
}
export function spacerView(k,reduce=false,photo=false,instant=0){
 const s=k.task
 const camera=suitCamera(k,reduce)
 const body=s?{command:handMotion(s,reduce),frame:evaStills[camera],phase:.683+bound(s.tick/(boltJobs[s.mode].time*60))*.221}:evaMotion(k.frame)
 const phase=photo?instant:body.phase
 const rail=!photo&&k.follow&&(!!s||k.rail||k.clock)
 return {view:'sunrise',phase,focus:'wide',day:solarDisc(phase),...dawnActuators(phase),
    eva:{...body,phase,camera,rail,live:!!s,clean:k.clean,steady:reduce||!k.rail,rack:evaRack(body.command)}}
}
export function suitKeys(k,code){
 const s=k.task
 if(!s)return {KeyE:'boltRun:0',KeyL:'boltRun:2',Digit0:'hoistCamera:9'}[code]
 const key={KeyV:'boltEye:'+((k.eye+1)%11),KeyR:'boltRetry',KeyG:'boltCmd:auto',KeyY:'boltTape',
    Enter:k.tape?'boltExit':s.mark?'boltNext':'boltPlay',Space:k.tape||s.auto?'boltPlay':'boltCmd:toggle'}
 if(!k.tape&&!s.mark&&s.stage==='aim')Object.assign(key,{KeyA:'boltCmd:left',KeyD:'boltCmd:right',KeyS:'boltCmd:down',KeyW:'boltCmd:up',
   ArrowLeft:'boltCmd:left',ArrowRight:'boltCmd:right',ArrowUp:'boltCmd:up',ArrowDown:'boltCmd:down'})
 if(/^Digit[0-9]$/.test(code))return 'boltEye:'+(+code[5]||10)
 return key[code]||null
}
export function cacheSuit(k,p,api){
 const s=k.task
 if(!s||k.tape)return
 p.boltWork[s.mode]=s.mark||s.stage==='expired'||!s.events.length?null:boltTape(s)
 if(s.mark){
    const current=p.bolts[s.mode]
    if(!current||current.mark<s.mark||current.mark===s.mark&&s.tick<current.tick)
       p.bolts[s.mode]={...boltTape(s),mark:s.mark}
 }
 api.persist()
}
export function suitAct(k,p,u,id,key,n,api){
 if(!k?.task||!id.startsWith('bolt'))return false
 const s=k.task
 function restart(fresh=false,replay=false){
    if(!fresh)cacheSuit(k,p,api)
    else if(!k.tape){p.boltWork[k.mode]=null;api.persist()}
    u.hoist=spacer(p,k.mode,fresh,replay)
    api.draw(true)
    return true
 }
 if(id==='boltNext'&&s.mark){api.action('boltRun:'+((s.mode+1)%boltJobs.length));return true}
 if(id==='boltRetry')return restart(true,!!k.tape)
 if(id==='boltTape'&&p.bolts[k.mode]&&!k.tape)return restart(false,true)
 if(id==='boltExit'&&k.tape)return restart()
 const previous=s.stage
 if(id==='boltEye'&&Number.isInteger(n)&&n>=0&&n<=10){
    k.eye=n;k.follow=true
 }else if(id==='boltPlay'){
    if(s.mark||s.stage==='expired'){
       if(k.tape||!s.mark)return restart(true,!!k.tape)
       return true
    }
    if(!k.tape&&!s.events.length)return true
    s.go=!s.go
 }else if(id==='boltCmd'&&!k.tape){
    const wrong=s.errors
    if(!boltCommand(s,key))return true
    if(wrong!==s.errors)api.sound('failure')
    else if(s.stage==='seat')api.sound('chuck')
    else if(s.stage==='coast'||readyBolt(s))api.sound('pulse')
 }else return true
 k.menu=false
 if(!k.tape)cacheSuit(k,p,api)
 api.draw(id==='boltEye'||previous!==s.stage&&k.follow)
 return true
}
export function suitTick(k,p,dt,now,api){
 const s=k.task
 if(!s.go)return
 const before=s.stage,bad=s.errors,retries=s.retries,hot=hitWindow(s)
 const near=s.power&&predictStop(s)>boltPass(s).low-1.57
 const sec=dt*k.rate*(!k.tape&&!s.auto&&near&&k.rate===1?.56:1)
 if(k.tape){
    const ticks=Math.floor(s.rem+sec*60+1e-8)
    s.rem+=sec*60-ticks
    boltReplay(s,k.tape,Math.min(k.tape.tick,s.tick+ticks))
 }else boltTick(s,sec)
 const change=before!==s.stage
 if(s.errors>bad)api.sound('ratchet')
 else if(s.stage==='expired')api.sound('failure')
 else if(s.mark){k.clean=k.menu=false;api.sound('success')}
 else if(change)api.sound(s.stage==='release'?'chuck':s.retries>retries?'pulse':'link')
 else if(s.power&&!hot&&hitWindow(s))api.sound('pulse')
 if(change||!s.go||now>=k.checkpoint){cacheSuit(k,p,api);k.checkpoint=now+790}
 if(change||now>=k.redraw||!s.go||hot!==hitWindow(s)){
    k.redraw=now+(s.power?27:54)
    if(change)api.draw(!k.eye&&k.follow)
    else api.redraw()
 }
}
