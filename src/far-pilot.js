// Deterministic launch and manipulator tapes. Pausing is a UI state,
// so a 144 Hz player and a 24 Hz review generate the same checkpoints.
import {launchState,latch,burn,flightData,armState,aligned,bound} from './flight.js'
import {newSlide,change,strokeStep,seated,catchLoad,predictStop,latchTime,rateGrade} from './seating.js'

export const booster=()=>({...launchState(),ticks:0,tape:[],auto:false})
export function launchButton(s,key){
 if(s.auto||s.miss||s.stage===4||s.tape.length>=192)return false
 if(key==='go'){
   if(s.hold||s.stage===3)latch(s)
   else if(!s.go)s.go=true
   else return false
 }else if(key==='auto'){
   s.assist=s.auto=s.used=true
   if(s.hold)latch(s)
   else s.go=true
 }else if([70,85,100].includes(key)&&s.stage<2)s.throttle=key
 else return false
 s.tape.push([s.ticks,key])
 return true
}
export function launchStep(s){
 if(s.miss||s.stage>=4||!s.go||s.hold)return false
 burn(s,1/60);s.ticks++
 if(s.auto&&s.hold&&s.stage<4&&!s.miss)latch(s)
 return true
}
export const launchMedal=s=>s.stage!==4?0:s.used?1:s.stress<=8&&flightData(s).good&&s.accuracy<.055?3:2

export const cargoNames=['cell','cool','laser']
export function wrist(m,pack){
 const a=armState()
 // Additional support drawer fitted in the service bay before first power.
 const [x,z,yaw]=[[-1.5,.9,-30],[1.2,-1.2,45],[-.9,-1.5,60]][m]
 return {...a,installed:['ai'],item:cargoNames[pack],x,z,yaw,auto:false,ticks:0,tape:[]}
}
export function wristButton(a,key){
 if(a.auto||a.locked||a.tape.length>=320)return false
 if(key==='auto')a.auto=true
 else if(a.slide){
    if(key==='grip'){
       if(!catchLoad(a.slide))return false
       a.locked=true
    }else if(!change(a.slide,key))return false
 }else if(key==='grip'){
    if(!aligned(a))return false
    a.x=a.z=0;a.slide=newSlide()
 }else{
    const d=['x-','x+','z-','z+','r-','r+'].indexOf(key)
    if(d===-1)return false
    const dir=d%2?1:-1
    const [k,limit,step]=[['x',20,3],['z',20,3],['yaw',90,15]][d>>1]
    a[k]=k==='yaw'?bound(a[k]+step*dir,-limit,limit):bound(Math.round(a[k]*10)+step*dir,-21,21)/10
    a.moves++
 }
 a.tape.push([a.ticks,key])
 return true
}
function alignAuto(a){
 if(a.ticks%14)return
 if(Math.abs(a.x)>.08)a.x=Math.round(a.x*10-Math.sign(a.x)*3)/10
 else if(Math.abs(a.z)>.08)a.z=Math.round(a.z*10-Math.sign(a.z)*3)/10
 else if(a.yaw)a.yaw-=Math.sign(a.yaw)*15
 else a.slide=newSlide()
}
function feedAuto(a){
 const s=a.slide
 if(seated(s)){catchLoad(s);a.locked=true;return}
 const mark=predictStop(s,a.item)
 if(s.guard||mark<.013)change(s,3)
 else if(s.v<0&&mark<.044)change(s,0)
 else if(s.v<0)change(s,0)
 else if(mark>.20)change(s,2)
 else if(mark>.0201)change(s,1)
 else change(s,0)
}
export const latched=a=>a.locked&&a.action>=1
export function wristStep(a){
 if(latched(a)||a.ticks>=120*300)return false
 if(!a.locked&&a.auto){
    if(a.slide)feedAuto(a)
    else alignAuto(a)
 }
 if(a.locked)a.action=bound(a.action+1/(120*latchTime(a)))
 else if(a.slide?.go)strokeStep(a.slide,a.item,1/120)
 else if(!a.auto)return false
 a.ticks++
 return true
}
export const wristMedal=a=>latched(a)?a.auto?1:rateGrade(a.slide):0
export const pilotTape=s=>({ticks:s.ticks,tape:s.tape.map(q=>q.slice())})
export function pilotReader(raw,m=0,pack=0,isArm=false){
 const s=isArm?wrist(m,pack):booster()
 const run=isArm?wristStep:launchStep,act=isArm?wristButton:launchButton
 if(!Array.isArray(raw?.tape)||raw.tape.length>(isArm?320:192)||!Number.isInteger(raw.ticks)||
    raw.ticks<0||raw.ticks>(isArm?36000:1990))return null
 for(const e of raw.tape){
    if(!Array.isArray(e)||e.length!==2||!Number.isInteger(e[0])||e[0]<s.ticks||e[0]>raw.ticks)return null
    while(s.ticks<e[0])if(!run(s))return null
    if(!act(s,e[1]))return null
 }
 while(s.ticks<raw.ticks)if(!run(s))return null
 return s
}
