// R-35 / local trolley and optical service. Only pilot inputs cross the
// save boundary. All telemetered values are for a virtual training rig.
import {bound,rad,ease,mix} from './flight.js'
import {way,bayS,railCommand,carPose,targetAt,sensorError} from './rail-drive.js'

export const scanJobs=[
 {from:1,visits:[{bay:2,trim:[-4,3],data:[68,9,14]}],time:26,limit:16},
 {from:5,visits:[{bay:1,trim:[6,-5],data:[39,19,-5]}],time:48,limit:12},
 {from:0,visits:[{bay:5,trim:[-7,-5],data:[41,6,-28]},{bay:3,trim:[5,4],data:[65,10,3]}],time:83,limit:9}
]
const hz=60,acc=.66,decel=.87,step=1/hz,deploy=153,test=78,reset=113
const readout=[42,8,4]
export const railLimit=.52,railMax=1.36
export const scanKeys=['aft','fore','stop','right','left','up','down','shunt','pump','heat','auto']
const validMode=m=>Number.isInteger(m)&&!!scanJobs[m]
export const jobStep=s=>scanJobs[s.mode].visits[s.part]
export const scanGoal=s=>bayS(jobStep(s).bay)
export const scanStop=s=>s.s+s.v*Math.abs(s.v)/(2*decel)
export const locked=s=>Math.abs(s.s-scanGoal(s))<=railLimit+1e-9&&s.v===0
export function scanSession(mode=0){
 if(!validMode(mode))return null
 return {mode,part:0,s:bayS(scanJobs[mode].from),v:0,drive:0,stage:'drive',tick:0,age:0,rem:0,arm:0,
    x:0,y:0,exposure:0,hold:0,bump:0,max:0,stops:0,strikes:0,warn:'',auto:false,go:false,mark:0,events:[]}
}
export function scanHead(s){
 const q=jobStep(s)
 // A positive screen command looks right. The lens faces local +Z,
 // so this is negative local yaw. Trim is applied before the clamps.
 return railCommand(s.s,q.bay,s.arm,(q.trim[0]-s.x)*rad,(q.trim[1]+s.y)*rad)
}
const opticalCache=new WeakMap()
export function beam(s){
 const key=[s.s,s.x,s.y,s.arm,s.part,s.mode].join('|')
 const prior=opticalCache.get(s)
 if(prior?.key===key)return prior.data
 const pose=carPose(scanHead(s))
 const r=sensorError(pose,targetAt(jobStep(s).bay))
 const dx=-r.x*1000,dy=r.y*1000
 const gap=Math.hypot(dx,dy)
 const data=Object.freeze({...r,dx,dy,gap,within:s.arm===1&&r.z>0&&gap<=scanJobs[s.mode].limit})
 opticalCache.set(s,{key,data})
 return data
}
export function sample(s){
 const q=jobStep(s).data
 return q.map((v,i)=>mix(v,readout[i],s.stage==='done'?1:s.stage==='reset'?ease(s.age/reset):0))
}
export const remedy=s=>{
 const [feed,delta,hinge]=jobStep(s).data
 return feed>=60?'shunt':delta>=15?'pump':hinge<=-20?'heat':null
}
const change=(s,stage)=>{s.stage=stage;s.age=0;s.warn=''}
const request=(s,direction)=>{
 s.drive=direction
 s.warn=''
}
const latch=s=>{
 s.drive=0
 s.max=Math.max(s.max,Math.abs(s.s-scanGoal(s)))
 change(s,'deploy')
}
function choose(s,key){
 if(key!==remedy(s)){
   s.warn=key
   s.strikes++
 }else change(s,'reset')
}
export function scanCommand(s,key){
 if(!s||s.mark||s.auto||!scanKeys.includes(key)||s.events.length>=420)return false
 if(key==='auto')s.auto=true
 else if(s.stage==='drive'){
    if(key==='stop'){
       if(!s.v){
          if(!locked(s))return false
          latch(s)
       }else{
          if(!s.drive)return false
          s.stops++;request(s,0)
       }
    }else if(key==='fore'||key==='aft'){
       const sign=key==='aft'?1:-1
       if(sign===s.drive||Math.sign(s.v)===-sign)return false
       request(s,sign)
    }else return false
 }else if(s.stage==='aim'&&['left','right','up','down'].includes(key)){
    const x=bound(s.x+(key==='left'?-1:key==='right'?1:0),-9,9)
    const y=bound(s.y+(key==='down'?-1:key==='up'?1:0),-6,6)
    if(x===s.x&&y===s.y)return false
    s.x=x;s.y=y;s.exposure=0;s.hold=6
 }else if(s.stage==='read'&&['shunt','heat','pump'].includes(key))choose(s,key)
 else return false
 s.events.push([s.tick,key])
 s.go=true
 return true
}
function automatic(s){
 if(s.stage==='drive'){
    const d=scanGoal(s)-s.s,sign=Math.sign(d)
    if(!s.v&&locked(s))latch(s)
    else if(s.v*sign<0||sign*(scanGoal(s)-scanStop(s))<=.015)request(s,0)
    else request(s,sign)
 }else if(s.stage==='aim'&&s.age%8===0){
    const [x,y]=jobStep(s).trim
    if(s.x!==x)s.x+=Math.sign(x-s.x)
    else if(s.y!==-y)s.y+=Math.sign(-y-s.y)
    s.hold=0
 }else if(s.stage==='read'&&s.age>=152)choose(s,remedy(s))
}
function travel(s){
 // Integrate the constant-acceleration portion up to the speed cap
 // or rest, then spend the remainder of the step at the new speed.
 const rest=scanGoal(s)-s.s,dir=Math.sign(s.v)
 if(dir&&s.drive){
    const v=dir*Math.min(railMax,Math.abs(s.v)+acc*step)
    const future=s.s+(s.v+v)*.5*step+v*Math.abs(v)/(2*decel)
    if(future>=way.high||future<=way.low){
       s.drive=0
       s.warn='edge'
       if(!s.auto&&Math.abs(rest)>railLimit)s.bump++
    }
 }
 const a=s.drive?acc*s.drive:-decel*dir
 const speed=s.drive*railMax
 const dt=a?Math.min(step,Math.abs((speed-s.v)/a)):0
 s.s+=(s.v+a*.5*dt)*dt
 s.v=dt<step?speed:s.v+a*dt
 if(Math.abs(s.v)<1e-10)s.v=0
 s.s+=s.v*(step-dt)
 if(s.s<way.low||s.s>way.high){
    s.s=bound(s.s,way.low,way.high)
    s.v=s.drive=0
    if(s.warn!=='edge')s.bump++
    s.warn='edge'
 }
 if(!s.drive&&s.v===0){
    if(locked(s))latch(s)
    else if(s.warn!=='edge'&&s.stops)s.warn='short'
 }
}
function advance(s){
 if(s.tick>=60*210||s.events.length===420)s.auto=true
 if(s.auto)automatic(s)
 s.age++
 s.tick++
 if(s.stage==='drive')travel(s)
 else if(s.stage==='deploy'){
    s.arm=ease(s.age/deploy)
    if(s.age>=deploy)change(s,'aim')
 }else if(s.stage==='aim'){
    if(s.hold)s.hold--
    else if(beam(s).within){
       if(++s.exposure>=test)change(s,'read')
    }else s.exposure=0
 }else if(s.stage==='reset'){
    s.arm=1-ease(s.age/reset)
    if(s.age>=reset){
       const job=scanJobs[s.mode]
       if(s.part+1<job.visits.length){
          s.part++;s.x=s.y=s.exposure=s.hold=0
          change(s,'drive')
       }else{
          s.mark=s.auto?1:s.tick<=job.time*hz&&s.stops<=job.visits.length&&!s.bump&&!s.strikes?3:2
          change(s,'done')
          s.go=false
       }
    }
 }
}
export function scanTick(s,dt){
 if(!s?.go||s.mark||!Number.isFinite(dt)||dt<=0)return 0
 s.rem+=Math.min(300,dt)*hz
 const count=Math.floor(s.rem+1e-8)
 s.rem-=count
 let n=0
 for(;n<count&&s.go;n++)advance(s)
 return n
}
export const shotProgress=s=>s.stage==='deploy'?s.age/deploy:s.stage==='aim'?s.exposure/test:s.stage==='reset'?s.age/reset:0
export const scanTape=s=>({mode:s.mode,tick:s.tick,events:s.events.map(e=>e.slice())})
// A paused pilot can be restored at the same tick as an input. Process
// all inputs on the inclusive boundary before displaying that pose.
export function scanReplay(s,tape,to=s.tick+1){
 if(!s||!Number.isInteger(to)||to<s.tick||to>300*hz)return false
 let j=s.events.length
 for(;;){
    while(tape.events[j]?.[0]===s.tick)if(!scanCommand(s,tape.events[j++][1]))return false
    if(s.tick===to)return true
    if(s.mark)return false
    advance(s)
 }
}
export function restoreScan(tape,mode=tape?.mode){
 if(!tape||mode!==tape.mode||!validMode(mode)||!Array.isArray(tape.events)||tape.events.length>420||
     !Number.isInteger(tape.tick)||tape.tick<0||tape.tick>hz*300)return null
 let tick=0
 for(const e of tape.events){
    if(!Array.isArray(e)||e.length!==2||!Number.isInteger(e[0])||e[0]<tick||e[0]>tape.tick||!scanKeys.includes(e[1]))return null
    tick=e[0]
 }
 const s=scanSession(mode)
 if(!scanReplay(s,tape,tape.tick)||s.events.length!==tape.events.length)return null
 s.go=false
 return s
}
export function scanBook(values,working=false){
 return scanJobs.map((_,i)=>{
    const s=restoreScan(values?.[i],i)
    if(!s||!!s.mark===working)return null
    return working?scanTape(s):{...scanTape(s),mark:s.mark}
 })
}
