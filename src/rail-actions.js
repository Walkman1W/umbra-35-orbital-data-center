import {bound} from './flight.js'
import {roofStills,roofCut,roofMotion} from './rail-shots.js'
import {dawnActuators,solarDisc} from './horizon.js'
import {scanJobs,scanStop,scanGoal,scanHead,scanCommand,scanTick,scanSession,restoreScan,scanReplay,scanTape,railLimit} from './rail-ops.js'

export function roofSession(p,mode=-1,fresh=false,watch=false){
 const stored=watch?p.scans[mode]:!fresh?p.scanWork[mode]:null
 const tape=watch?stored:null
 const task=scanJobs[mode]?(!watch&&stored&&restoreScan(stored,mode))||scanSession(mode):null
 if(task&&tape)task.go=true
 return {roof:true,mode,task,tape,eye:0,rate:1,frame:602,camera:8,menu:false,follow:true,
     clean:false,rail:false,clock:false,redraw:0,checkpoint:0}
}
export function roofCamera(k,reduce=false){
 if(k.task){
    const s=k.task
    if(k.eye)return k.eye-1
    if(['aim','read'].includes(s.stage))return 6
    if(reduce)return 8
    if(s.stage==='deploy'||s.stage==='reset')return 4
    return s.stage==='done'?9:8
 }
 return k.rail?roofCut(k.frame):k.camera
}
export function roofView(k,reduce=false,photo=false,instant=0){
 const s=k.task
 const camera=roofCamera(k,reduce)
 const motion=s?{frame:roofStills[camera],arm:s.arm,command:scanHead(s),
    phase:.544+bound(s.tick/(scanJobs[s.mode].time*60))*.422}:roofMotion(k.frame)
 const phase=photo?instant:motion.phase
 const rail=!photo&&k.follow&&(!!s||k.rail||k.clock)
 return {view:'sunrise',phase,focus:'wide',day:solarDisc(phase),...dawnActuators(phase),
    roof:{...motion,phase,camera,rail,live:!!s,clean:k.clean,steady:reduce||!k.rail}}
}
export function roofKeys(k,code){
 const s=k.task
 if(!s)return {KeyE:'scanRun:0',KeyL:'scanRun:2',Digit0:'hoistCamera:9'}[code]
 const aim=s.stage==='aim',read=s.stage==='read'
 const key={KeyV:'scanEye:'+((k.eye+1)%11),KeyR:'scanRetry',KeyG:'scanCmd:auto',KeyY:'scanTape',
    Enter:k.tape?'scanExit':s.mark?'scanNext':'scanPlay',Space:'scanPlay'}
 if(!k.tape&&!s.mark){
   if(aim)Object.assign(key,{KeyA:'scanCmd:left',KeyD:'scanCmd:right',KeyS:'scanCmd:down',KeyW:'scanCmd:up',
       ArrowLeft:'scanCmd:left',ArrowRight:'scanCmd:right',ArrowUp:'scanCmd:up',ArrowDown:'scanCmd:down'})
   if(read)Object.assign(key,{KeyQ:'scanCmd:shunt',KeyW:'scanCmd:pump',KeyE:'scanCmd:heat'})
   if(s.stage==='drive')Object.assign(key,{KeyA:'scanCmd:fore',KeyD:'scanCmd:aft',KeyS:'scanCmd:stop',
       ArrowLeft:'scanCmd:fore',ArrowRight:'scanCmd:aft',ArrowDown:'scanCmd:stop'})
 }
 if(/^Digit[0-9]$/.test(code))return 'scanEye:'+(+code[5]||10)
 return key[code]||null
}
export function cacheRoof(k,p,api){
 const s=k.task
 if(!s||k.tape)return
 p.scanWork[s.mode]=s.mark||!s.tick&&!s.events.length?null:scanTape(s)
 if(s.mark){
    const current=p.scans[s.mode]
    if(!current||current.mark<s.mark||current.mark===s.mark&&s.tick<current.tick)
       p.scans[s.mode]={...scanTape(s),mark:s.mark}
 }
 api.persist()
}
export function roofAct(k,p,u,id,key,n,api){
 if(!k?.task||!id.startsWith('scan'))return false
 const s=k.task
 function restart(fresh=false,replay=false){
   if(!fresh)cacheRoof(k,p,api)
   else if(!k.tape){p.scanWork[k.mode]=null;api.persist()}
   u.hoist=roofSession(p,k.mode,fresh,replay)
   api.draw(true)
   return true
 }
 if(id==='scanNext'&&s.mark){api.action('scanRun:'+((s.mode+1)%scanJobs.length));return true}
 if(id==='scanRetry')return restart(true,!!k.tape)
 if(id==='scanTape'&&p.scans[k.mode]&&!k.tape)return restart(false,true)
 if(id==='scanExit'&&k.tape)return restart()
 const previous=s.stage
 if(id==='scanEye'&&Number.isInteger(n)&&n>=0&&n<=10){
    k.eye=n;k.follow=true
 }else if(id==='scanPlay'){
    if(s.mark){
       if(k.tape)return restart(true,true)
       return true
    }
    s.go=!s.go
 }else if(id==='scanCmd'&&!k.tape){
    const wrong=s.strikes
    if(!scanCommand(s,key))return true
    if(wrong!==s.strikes)api.sound('failure')
    else if(key==='stop'||key==='auto'||previous==='read')api.sound('link')
 }else return true
 k.menu=false
 if(!k.tape)cacheRoof(k,p,api)
 api.draw(id==='scanEye'||previous!==s.stage)
 return true
}
export function canBrake(s){
 return !!s.drive&&Math.abs(scanStop(s)-scanGoal(s))<=railLimit
}
export function roofTick(k,p,dt,now,api){
 const s=k.task
 if(!s?.go)return
 const before=s.stage,bump=s.bump,old=canBrake(s),exposure=s.exposure
 const ease=!k.tape&&!s.auto&&k.rate===1&&s.stage==='drive'&&s.drive&&Math.abs(scanStop(s)-scanGoal(s))<1.41
 const sec=dt*k.rate*(ease?.34:1)
 if(k.tape){
   const ticks=Math.floor(s.rem+sec*60+1e-8)
   s.rem+=sec*60-ticks
   scanReplay(s,k.tape,Math.min(k.tape.tick,s.tick+ticks))
 }else scanTick(s,sec)
 const change=s.stage!==before
 if(s.bump>bump)api.sound('failure')
 if(s.mark){
    k.clean=k.menu=false;api.sound('success')
 }else if(change)api.sound(s.stage==='read'?'success':'link')
 else if(!old&&canBrake(s)||!exposure&&s.exposure)api.sound('pulse')
 if(change||!s.go||now>=k.checkpoint){cacheRoof(k,p,api);k.checkpoint=now+950}
 if(change||now>=k.redraw||!s.go||old!==canBrake(s)){
    k.redraw=now+47
    if(change)api.draw(!k.eye&&k.follow)
    else api.redraw()
 }
}
