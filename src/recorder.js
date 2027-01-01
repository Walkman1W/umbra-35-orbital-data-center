// Flight data recorder. Log accepted impulses in simulation seconds. Wall
// time, speed aids, camera moves, pauses and frame rate don't affect pose.
import {mote,commandMote,flyMote,actionTime,serviceTimes,acceleration,pilots,lastStage} from './mote.js'
const directions=['left','right','up','down']
const keys=[...directions,...directions,'brake','grip']
const maxInputs=1536
export function recordControl(a,key){
 const dir=directions.indexOf(key)
 const op=dir<0?keys.indexOf(key):dir+(a.fine?4:0)
 if(op<0||a.tape===null)return
 a.tape??=[]
 if(a.tape.length>=maxInputs)a.tape=null
 else a.tape.push([a.elapsed,op])
}
function burnIn(snapshot){
 return Math.max(Math.abs(snapshot.vs)/acceleration.s,Math.abs(snapshot.vh)/acceleration.h)
}
// State after every control boundary. Rebuild from inputs, including the
// three capture conditions. Never deserialize positions, grades or clocks.
export function decodeFlight(mode,tape){
 if(mode!==0&&mode!==1||!Array.isArray(tape)||tape.length>maxInputs)return null
 const span=pilots[mode].seconds
 const a=mote(mode)
 commandMote(a,'launch')
 let prev=0
 const points=[{...a}],captures=[]
 for(const row of tape){
   if(!Array.isArray(row)||row.length!==2)return null
   const [t,op]=row
   if(!Number.isFinite(t)||t<prev||t>=span||!Number.isInteger(op)||op<0||op>=keys.length)return null
   prev=t
   flyMote(a,Math.max(0,t-a.elapsed))
   if(!commandMote(a,keys[op],op>=4&&op<=7))return null
   if(op===9)captures.push({start:t,contact:t+burnIn(a)+serviceTimes.lock,clear:t+burnIn(a)+actionTime})
   points.push({...a})
 }
 flyMote(a,span)
 if(!lastStage(a))return null
 return {mode,points,captures,finish:a,duration:a.elapsed}
}
export function validTape(mode,raw){
 const record=decodeFlight(mode,raw)
 return record?.finish.stage==='success'?raw:null
}
export function saveFlight(p,a){
 if(a.stage!=='success'||!a.tape)return
 const mode=a.mode,best=decodeFlight(mode,p.traces[mode])?.finish
 const entry=decodeFlight(mode,a.tape)?.finish
 if(!entry||entry.stage!=='success'||entry.stars!==a.stars||Math.abs(entry.elapsed-a.elapsed)>1e-5)return
 if(best){
   if(best.stars>entry.stars)return
   if(best.stars===entry.stars){
     if(best.elapsed<entry.elapsed-1e-7)return
     if(Math.abs(best.elapsed-entry.elapsed)<1e-7&&best.spent<=entry.spent+1e-7)return
   }
 }
 p.traces[mode]=a.tape.map(row=>row.slice())
}
export function flightAt(log,time,eye=1){
 const t=Math.max(0,Math.min(log.duration,Number.isFinite(time)?time:0))
 let lo=0,hi=log.points.length
 while(lo+1<hi){
   const mid=(lo+hi)>>>1
   if(log.points[mid].elapsed<=t)lo=mid
   else hi=mid
 }
 const a={...log.points[lo]}
 // Integrate the final exhaust pulse separately. Otherwise gas lit before a
 // long coast can appear to stay on for the whole jump while seeking.
 const dt=t-a.elapsed
 if(dt>.14)flyMote(a,dt-.14)
 flyMote(a,t-a.elapsed)
 a.eye=eye;a.rec=true
 return a
}
export function reviewFlight(a,p,best=false){
 const log=decodeFlight(a.mode,best?p.traces[a.mode]:a.tape??(a.stage==='timeout'&&a.tape!==null?[]:null))
 if(!log)return null
 return {log,best,position:0,sample:flightAt(log,0),eye:1,slow:false,play:true,clean:false,reverse:false}
}
export function seekFlight(r,at){
 if(!Number.isFinite(at))return
 r.position=Math.max(0,Math.min(r.log.duration,at))
 r.sample=flightAt(r.log,r.position,r.eye)
 if(r.reverse?r.position<=0:r.position>=r.log.duration){r.play=false;r.clean=false}
}
export function moveFlight(r,key){
 if(!r)return false
 if(key==='play'){
   if(!r.play&&(r.reverse?r.position<=0:r.position>=r.log.duration))seekFlight(r,r.reverse?r.log.duration:0)
   r.play=!r.play
 }else if(key==='reverse'){
   r.reverse=!r.reverse
   if(r.reverse?r.position<=0:r.position>=r.log.duration)seekFlight(r,r.reverse?r.log.duration:0)
   r.play=true
 }else if(key==='slow')r.slow=!r.slow
 else if(key==='eye'){
   r.eye=(r.eye+1)%3
   r.sample.eye=r.eye
 }else if(key==='clean')r.clean=!r.clean
 else if(key==='left'||key==='right'){
   r.play=false
   seekFlight(r,r.position+(key==='left'?-1:1)*(r.slow?1/24:1))
 }else if(['0','1','2'].includes(key)&&r.log.captures[+key]){
   r.play=false
   seekFlight(r,r.log.captures[+key].contact)
 }else return false
 return true
}
export function runFlight(r,dt){
 if(!r.play)return ''
 const t=r.position
 seekFlight(r,t+dt*(r.slow?.4:1)*(r.reverse?-1:1))
 if(!r.play)return 'end'
 if(r.reverse)return ''
 for(const cut of r.log.captures){
   if(t<cut.contact&&r.position>=cut.contact)return 'clamp'
   if(t<cut.clear&&r.position>=cut.clear)return 'link'
   if(t<cut.start&&r.position>=cut.start)return 'servo'
 }
 return ''
}
