// EVA-35 training tool. Torque is measured at the head, position in
// millimetres on the driver, angle in radians. All values are game data.
import {bound,mix,rad,ramp} from './flight.js'
import {toolPose} from './eva-drive.js'
const pass=(row,x,y,target,tolerance,speed,lag,K)=>({row,x,y,target,tolerance,
   low:target-tolerance,high:target+tolerance,speed,lag,K})
export const boltJobs=[
 {time:24,cell:'03B',passes:[pass(0,4,-3,8.4,1.14,4.24,.169,.54)]},
 {time:42,cell:'03A+B',passes:[pass(1,-5,3,11.8,.82,5.44,.263,.72),pass(0,3,-4,10.5,.74,5.23,.298,.74)]},
 {time:69,cell:'03B+A',passes:[pass(0,-6,-2,6.8,.65,4.3,.246,.63),pass(1,4,4,7.4,.63,4.33,.239,.66),
   pass(0,3,5,15.6,.58,5.37,.37,.84),pass(1,-4,-5,16.2,.58,5.33,.344,.86)]}
]
const actions=['left','right','up','down','toggle','auto']
const delta={left:[-1,0],right:[1,0],down:[0,-1],up:[0,1]}
const hz=60,limit=240*hz,maxInputs=480
const valid=i=>Number.isInteger(i)&&i>=0&&i<boltJobs.length
export const boltPass=s=>boltJobs[s.mode].passes[s.i]
export const readyBolt=s=>!s.x&&!s.y
export const predictStop=s=>s.torque+s.speed*boltPass(s).lag
export const hitWindow=s=>predictStop(s)>=boltPass(s).low&&predictStop(s)<=boltPass(s).high
// The calibrated torsion shaft has T=K*theta. At constant motor setting
// dT/dt tends towards u. Integrate the exponential exactly. The decay at
// cutoff has total area v*lag; cutting power cannot cancel this impulse.
export function shaft(T,v,u,lag,dt){
 const e=-Math.expm1(-dt/lag)
 return {torque:T+u*dt+(v-u)*lag*e,speed:v+(u-v)*e}
}
export function boltStart(mode=0){
 if(!valid(mode))return null
 const {x,y}=boltJobs[mode].passes[0]
 return {mode,i:0,stage:'aim',age:0,tick:0,rem:0,go:false,mark:0,auto:false,
   x,y,torque:0,speed:0,spin:0,base:0,from:0,power:false,errors:0,retries:0,
   logs:[],seal:[0,0],events:[],heat:23,reason:'',hint:0,cut:0}
}
function enter(s,stage){
 s.stage=stage;s.age=0;s.hint=0
}
function setAim(s,x,y){
 s.x=bound(x,-9,9);s.y=bound(y,-8,8);s.hint=0
}
function switchDriver(s){
 if(s.stage==='aim'){
    if(!readyBolt(s)){
       s.reason='offset';s.hint=91;s.errors++
    }else enter(s,'seat')
 }else if(s.stage==='drive'){
    if(!s.power)s.power=true
    else{
       s.power=false;s.cut=predictStop(s)
       enter(s,'coast')
    }
 }
}
export function boltCommand(s,code){
 if(s.mark||s.stage==='expired'||s.events.length>=maxInputs-1&&code!=='auto'||!actions.includes(code))return false
 if(s.auto)return false
 if(code==='auto')s.auto=true
 else if(code==='toggle'){
    if(!['drive','aim'].includes(s.stage))return false
    switchDriver(s)
 }else{
    if(s.stage!=='aim')return false
    const [dx,dy]=delta[code]
    const x=s.x,y=s.y
    setAim(s,x+dx,y+dy)
    if(x===s.x&&y===s.y)return false
 }
 s.events.push([s.tick,code]);s.go=true
 return true
}
function index(s){
 const p=boltPass(s)
 if(s.stage==='aim'&&s.age%8===0){
    if(s.x)setAim(s,s.x-Math.sign(s.x),s.y)
    else if(s.y)setAim(s,0,s.y-Math.sign(s.y))
    else switchDriver(s)
 }else if(s.stage==='drive'){
    if(!s.power&&s.age>=12||s.power&&predictStop(s)>=p.target)switchDriver(s)
 }
}
function relieve(s,reason){
 s.power=false;s.speed=0;s.errors++;s.reason=reason
 s.from=s.torque
 enter(s,'slip')
}
function measure(s,p){
 s.speed=0;s.torque=s.cut
 if(s.torque<p.low){
   enter(s,'drive');s.reason='low';s.retries++;s.hint=101
   return
 }
 if(s.torque>p.high)return relieve(s,'over')
 s.seal[p.row]=s.torque
 s.logs.push({tick:s.tick,torque:s.torque,row:p.row})
 enter(s,'release')
}
function advance(s){
 const p=boltPass(s),j=boltJobs[s.mode]
 if(s.auto)index(s)
 s.tick++;s.age++
 if(s.hint)s.hint--
 if(s.tick>=limit){
    s.go=s.power=false;enter(s,'expired');return
 }
 // Heat accumulates in the winding. A continuous full pull derates
 // the motor. Current-free motion cools it, even while coasting.
 s.heat=23+(s.heat-23)*Math.exp(-(s.stage==='slip'?.048:.0015))+(s.power?.225:0)
 if(s.stage==='seat'&&s.age>=33)enter(s,'drive')
 else if(s.stage==='drive'&&s.power||s.stage==='coast'){
    const before=s.torque
    const accel=p.speed*(1-.315*ramp(45,82,s.heat))
    const step=shaft(before,s.speed,s.power?accel:0,s.power?.175:p.lag,1/hz)
    s.speed=step.speed
    s.torque=step.torque;s.spin+=(s.torque-before)/p.K
    if(s.torque>p.high)return relieve(s,'over')
    if(s.heat>85)return relieve(s,'heat')
    if(!s.power&&s.speed*p.lag<.018){
       s.spin+=(s.cut-s.torque)/p.K
       measure(s,p)
    }
 }else if(s.stage==='slip'){
    const last=s.torque
    s.torque=mix(s.from,s.base,ramp(13,81,s.age))
    s.spin+=(s.torque-last)/p.K
    if(s.age>=95)enter(s,'drive')
 }else if(s.stage==='release'&&s.age>=86){
    if(s.i+1===j.passes.length){
       s.go=false
       s.mark=s.auto?1:!s.errors&&s.retries<=1&&s.tick<=j.time*hz?3:2
       enter(s,'done')
    }else{
       s.i++
       const next=boltPass(s)
       setAim(s,next.x,next.y)
       s.torque=s.base=s.seal[next.row]
       s.cut=0;enter(s,'aim')
    }
 }
}
export function boltTick(s,dt){
 if(!s?.go||!Number.isFinite(dt)||dt<=0||s.mark||s.stage==='expired')return 0
 s.rem+=Math.min(240,dt)*hz
 const count=Math.floor(s.rem+1e-8);s.rem-=count
 let i=0
 for(;i<count&&s.go;i++)advance(s)
 return i
}
export function handMotion(s,steady=false){
 const p=boltPass(s),next=boltJobs[s.mode].passes[s.i+1]
 let row=p.row,x=0,y=0,z=0
 if(s.stage==='aim'){
    x=s.x;y=s.y;z=.069
 }else if(s.stage==='seat')z=.069*(1-ramp(0,33,s.age))
 else if(s.stage==='release'){
    z=.095*ramp(0,22,s.age)
    if(next){
       row=mix(row,next.row,ramp(23,67,s.age))
       const aim=ramp(63,86,s.age)
       x=aim*next.x;y=aim*next.y
       z-=aim*.026
    }
 }else if(s.mark||s.stage==='expired')z=.095
 const sway=steady?0:Math.sin(s.tick*.024)
 const drive=steady||!s.power?0:.005*Math.sin(1.31*s.tick)
 return toolPose(row,{breath:sway,travel:z,dx:x*.003,dy:y*.003,pitch:rad*y*.33,yaw:rad*x*.31,
   spin:s.spin,roll:drive,look:-.43*row+.047*sway,nod:-.065+.318*row+.04*sway})
}
export const boltTape=s=>({mode:s.mode,tick:s.tick,events:s.events.map(e=>e.slice())})
export function boltReplay(s,tape,to){
 if(!s||!Number.isInteger(to)||to<s.tick||to>limit)return false
 let j=s.events.length
 for(;;){
    while(tape.events[j]?.[0]===s.tick)if(!boltCommand(s,tape.events[j++][1]))return false
    if(s.tick===to)return true
    if(s.mark||s.stage==='expired'||!s.events.length)return false
    advance(s)
 }
}
export function readBolt(tape,mode=tape?.mode){
 if(!tape||!valid(mode)||tape.mode!==mode||!Array.isArray(tape.events)||
    tape.events.length>maxInputs||!Number.isInteger(tape.tick)||tape.tick<0||tape.tick>=limit)return null
 let tick=0
 for(const e of tape.events){
    if(!Array.isArray(e)||e.length!==2||!Number.isInteger(e[0])||e[0]<tick||e[0]>tape.tick||!actions.includes(e[1]))return null
    tick=e[0]
 }
 const s=boltStart(mode)
 if(!boltReplay(s,tape,tape.tick)||s.events.length!==tape.events.length)return null
 s.go=false
 return s
}
export function boltBook(source,working=false){
 return boltJobs.map((j,i)=>{
    const s=readBolt(source?.[i],i)
    if(!s||!!s.mark===working)return null
    return working?boltTape(s):{...boltTape(s),mark:s.mark}
 })
}
