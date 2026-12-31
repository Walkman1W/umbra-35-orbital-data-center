// The linked expedition borrows the same vehicle, control law, instrument
// panel and manual keymap as each short exercise. Never touch local medals.
import {trimControl,trimSession} from './trim-actions.js'
import {primeControl,primeSession} from './prime-actions.js'
import {trimScene} from './trim-shots.js'
import {primeScene} from './prime-shots.js'
import {craneControl,craneSession,craneView} from './gantry-actions.js'
import {carriage,craneCommand} from './gantry.js'
import {nodeSession} from './seed-console.js'
import {seedCommand} from './seed-ops.js'
import {transit} from './far-power.js'
import {runTape} from './far-route.js'

// Recorded pilot demonstrations consist solely of normal control inputs.
// A replay never skips the actual approach, re-pressurization or thermal trip.
export const lessons={
 trim:[[[425,0,0],[640,0,8]],[[236,0,0],[492,1,0],[707,1,8]],[[0,0,1],[0,0,1],[0,0,-2],[217,0,0],[228,1,-1],[228,1,-1],[228,1,2],[395,1,0],[776,1,8]]],
 prime:[[[0,0],[260,1],[447,1],[567,0],[848,0]],
    [[0,0],[260,1],[260,2],[420,1],[461,2],[587,0],[858,0]],
    [[0,0],[260,1],[260,2],[426,2],[467,1],[596,0],[883,0],[900,5]]]
}
export const special=stage=>['prime','trim','crane','seed'].includes(stage)
export function workshop(p,f,hooks){
 const {r}=f,{m,stage}=r
 const d=f.tool={dawn:{kite:null},view:'sunrise',hoist:null}
 const {fit,sound,draw,save,redraw,action,retry,next,leave}=hooks
 const api={fit,sound,draw,redraw,persist:save,action,routeSave:save,
     routeRetry:retry,routeNext:next,routeBack:leave}
 let old=runTape(r,stage)
 if(stage==='crane'||stage==='seed'){
    d.view='gantry'
    const k=d.hoist=stage==='crane'?craneSession(m):nodeSession(m)
    k.route=true
    if(stage==='crane')k.s=old||carriage(m,transit(m,r.bay))
    if(stage==='seed'&&old)k.check=old
    const c=craneControl(p,d,api)
    return {s:()=>k.s||k.check,clean:()=>k.clean,manual:c.manual,frame:()=>craneView(k,p.reduce),
       handle(id,key,n){
         if(id==='hoistBack')return leave(),true
         if(id==='hoistHud'){k.clean=!k.clean;draw(true);return true}
         if(id==='photo'||id==='hoistReview'||id==='hoistJob'||id==='seedRun'||id==='hoistLeaveReview')return true
         if(!(stage==='crane'?id.startsWith('hoist'):id.startsWith('seed')||id==='hoistEyes'))return false
         const ok=c.handle(id,key,n)
         if(ok)save()
         return ok
       },
       guide(){
         if(k.s)craneCommand(k.s,'auto')
         else seedCommand(k.check,'assist')
         draw()
       },
       hot:e=>c.hot(e),tick:c.tick,dial:c.dial}
 }
 const trim=stage==='trim',a=trim?trimControl(p,d,api):primeControl(p,d,api)
 const k=d.dawn.kite=trim?trimSession(p,m,null,true):primeSession(p,m,null,true)
 const c=k[stage]
 if(old){
    c.s=old;c.stored=old.ticks
    if(trim)c.bank=old.tape.at(-1)?.[1]||0
 }
 c.far=save
 const demo=lessons[stage][m]
 function sample(){
    c.sample={tape:demo};c.next=c.s.tape.length;c.assist=false
 }
 if(r.used.includes(stage)&&!c.s.end&&r.log[stage]?.guide&&
    c.s.tape.every((v,i)=>String(v)===String(demo[i]))&&
    (c.s.tape.length===demo.length||demo[c.s.tape.length][0]>=c.s.ticks))sample()
 return {s:()=>c.s,clean:()=>k.clean,manual:a.manual,tick:a.run,
    frame:()=>({view:'sunrise',focus:'wide',...(trim?trimScene(k,p.reduce):primeScene(k,p.reduce))}),
    handle(id,key,n){
       if(!id.startsWith(stage))return false
       if(id===stage+'Exit')return leave(),true
       if(id===stage+'Reset')return retry(),true
       if(id===stage+'Mode'||id===stage+'Best'||id===stage+'Enter')return true
       if(c.sample&&id===stage+'Rewind')c.sample=null
       if(c.sample&&!['Clean','Camera','Assist','Play'].some(t=>stage+t===id))return true
       return a.handle(id,key,n)
    },
    guide(){sample();c.play=true;draw()},
    hot(e){
       const raw=a.keyboard(e.code)
       if(!raw)return false
       e.preventDefault()
       if(!e.repeat)action(raw)
       return true
    }}
}
