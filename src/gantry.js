// Rail handling. Positive distances and angles are metres aft and degrees
// about +Y. Simulation time is accelerated for the service operation.
import {bound,rad,ramp,mix} from './flight.js'
import {moduleAt,pitch,safeDesign} from './berth.js'
import {socket} from './mover.js'
import {bridge} from './gantry-drive.js'
export const railHz=60
export const jobs=[
 {source:6,bay:1,plan:[4,12,4,9,14,9,5],bias:1.25,par:35,peak:3.4,drive:1.37,brake:1.68,rate:1.36,limit:.028},
 {source:0,bay:4,plan:[6,13,12,9,12,13,4],bias:-1.75,par:37,peak:2.87,drive:.913,brake:1.24,rate:1.14,limit:.019},
 {source:5,bay:2,plan:[14,13,12,9,14,13,6],bias:2.25,par:29,peak:3.71,drive:1.46,brake:1.07,rate:1.46,limit:.012}
]
export const pins=[[2.881,2.861],[-2.881,2.861],[2.881,-2.861],[-2.881,-2.861]]
export const railKeys=['left','right','yawL','yawR','brake','lower','creep','go','auto','index']
const h=1/railHz,railMax=6*pitch,gentle=.145,stepAngle=.25
const of=s=>jobs[s.mode]
export function carriage(mode=0,load=of({mode})){
 const {source,bay}=load??{}
 const plan=safeDesign(load?.plan)
 if(!jobs[mode]||!Number.isInteger(source)||!Number.isInteger(bay)||source<0||source>6||bay<0||bay>6||
    source===bay||!moduleAt(plan[source])||moduleAt(plan[bay]))throw RangeError('Cargo allocation')
 const piece=moduleAt(plan[source])
 return {mode,source,bay,piece,plan,tick:0,rem:0,stage:'ready',age:0,go:false,gear:0,auto:false,assisted:false,
   along:pitch*source,speed:0,angle:0,aim:0,lift:0,drop:0,slow:false,
   errors:0,grabs:0,trim:0,events:[],mark:0,cue:'ready',memo:null,peak:0,index:false,unlock:1,
   targetError:0,dockedError:0,halt:0,elapsed:0}
}
export const brakeAt=(x,v,a)=>x+v*Math.abs(v)/(2*a)
export const railStop=s=>brakeAt(s.along,s.speed,of(s).brake)
export function offsets(along,angle,station){
 const error=station-along,t=angle*rad,sn=Math.sin(t),c=Math.cos(t)-1
 return pins.map(([x,z])=>{
   const dx=c*x+sn*(z-socket),dz=error+c*(z-socket)-sn*x
   return {dx,dz,r:Math.hypot(dx,dz)}
 })
}
export const guideError=(s,travel=s.along,angle=s.angle)=>
 Math.max(...offsets(travel,angle,s.bay*pitch).map(p=>p.r))
export function canLower(s){
 return s.stage==='ride'&&s.gear===0&&s.speed===0&&!s.index&&s.angle===s.aim&&
   guideError(s)<=of(s).limit+1e-8
}
export function hoistBrake(s){
 const a=of(s).brake
 return s.lift-Math.max(0,s.drop**2-gentle**2)/(2*a)
}
export function advice(s){
 if(s.stage!=='ride')return s.stage==='descent'?s.slow?'settle':hoistBrake(s)<=.77?'ease':'lower':s.stage
 if(canLower(s))return 'seat'
 if(s.index)return 'index'
 const stop=railStop(s),left=s.bay*pitch-stop
 if(s.gear){
    if(left*s.gear<-.766)return 'reverse'
    return Math.abs(left)<1.13?'brake':'glide'
 }
 if(s.speed!==0)return 'stopping'
 if(Math.abs(left)>.766)return left>0?'right':'left'
 if(Math.abs(left)>of(s).limit)return 'trim'
 if(s.angle!==s.aim)return 'turn'
 return s.angle>0?'yawL':'yawR'
}
function stepTo(s,stage){
 s.age=0;s.stage=stage;s.cue=stage
}
function assist(s){
 s.auto=true;s.assisted=true;s.go=true
 if(s.stage==='ride'){s.aim=0;s.index=true;s.gear=0}
}
export function craneCommand(s,key,record=true){
 if(s.mark||!railKeys.includes(key))return false
 if(key!=='go'&&s.tick>=railHz*300)return false
 if(record&&s.events.length>=720&&key!=='go'){
    if(!s.auto){assist(s);s.events.push([s.tick,'auto'])}
    return false
 }
 if(key!=='go'&&key!=='auto'&&!['ride','descent','ready'].includes(s.stage))return false
 const start=s.stage==='ready'
 if(start&&!['auto','go','left','right','index'].includes(key))return false
 if(s.stage==='descent'&&!['go','creep','auto'].includes(key))return false
 if((s.stage==='ride'||start)&&key==='creep')return false
 if(record&&(key!=='go'||start))s.events.push([s.tick,key])
 if(start){
   s.go=true
   stepTo(s,'pickup')
   if(key==='auto')assist(s)
   else if(key==='index'){s.index=true;s.assisted=true}
   else if(key==='left'||key==='right')s.gear=key==='right'?1:-1
   return true
 }
 if(key==='go'){s.go=!s.go;return true}
 if(key==='auto'){assist(s);return true}
 if(s.stage==='descent'){
    if(s.slow&&s.lift<.55)return false
    s.auto=false
    s.slow=!s.slow
    s.cue=s.slow?'settle':'descent'
    return true
 }
 s.auto=false
 if(key==='left'||key==='right'){
    s.index=false;s.gear=key==='left'?-1:1
    s.cue='ride'
 }else if(key==='yawL'||key==='yawR'){
    s.aim=bound(s.aim+(key==='yawL'?-stepAngle:stepAngle),-3,3)
    s.cue='turn'
 }else if(key==='brake'){
    s.gear=0;s.index=false
    const dx=Math.abs(railStop(s)-s.bay*pitch)
    if(s.speed!==0){
      s.grabs++
      s.targetError=dx
      s.cue='stopping'
    }
    if(dx<=.766){s.index=true;s.cue='index'}
 }else if(key==='index'){
    s.index=true;s.gear=0
    if(Math.abs(railStop(s)-s.bay*pitch)>.766)s.assisted=true
 }else if(key==='lower'){
    if(!canLower(s)){s.cue='unsafe';return false}
    s.dockedError=guideError(s)
    s.trim=s.along-s.bay*pitch
    s.halt=s.angle
    s.slow=false;stepTo(s,'descent')
 }
 return true
}
// Integrate over the partial step in which the target speed is reached.
// This is also used for the final slow landing under the linear drive.
export function slew(v,target,a,dt=h){
 const t=Math.min(dt,Math.abs(target-v)/a),next=Math.abs(target-v)<=dt*a?target:v+a*t*Math.sign(target-v)
 return [next,(next+v)*.5*t+next*(dt-t)]
}
function travel(s){
 const {drive,brake,peak}=of(s)
 const gap=s.bay*pitch-s.along
 const [q]=slew(s.angle,s.aim,1.65)
 s.angle=q
 let target=s.gear*peak
 if(s.index){
    const small=Math.min(peak,Math.sqrt(2*brake*Math.abs(gap)+(.5*h*brake)**2)-.5*h*brake)
    target=Math.sign(gap)*small
 }
 const a=s.speed*target>=0&&Math.abs(s.speed)<Math.abs(target)?drive:brake
 let [v,step]=slew(s.speed,target,a)
 if(s.index&&gap*step>=0&&Math.sign(gap)*s.speed>=0&&Math.abs(step)+v*v/(2*brake)>Math.abs(gap)){
    // Solve the switch inside this tick. A trapezoidal displacement up
    // to v followed by full braking must exactly exhaust the gap.
    const dir=Math.sign(gap),u=Math.abs(s.speed),k=.5*h*brake
    const switchSpeed=Math.sqrt(Math.max(0,k*k+2*brake*Math.abs(gap)-2*k*u))-k
    if(switchSpeed<=0||switchSpeed<u-h*brake){
       ;[v,step]=slew(s.speed,0,brake)
    }else{
       v=dir*Math.min(switchSpeed,u+drive*h,peak)
       step=.5*h*(s.speed+v)
    }
 }
 const limit=brakeAt(s.along+step,v,brake)
 if(limit< -1e-8||limit>railMax+1e-8){
    s.gear=0;s.index=s.auto;s.errors++
    s.cue='buffer'
    const [stop,dx]=slew(s.speed,0,brake)
    s.along=bound(s.along+dx,0,railMax);s.speed=stop
 }else{
    s.along=bound(s.along+step,0,railMax);s.speed=v
 }
 if(s.index&&Math.abs(s.bay*pitch-s.along)<.00021&&Math.abs(s.speed)<.02){
    s.along=s.bay*pitch;s.speed=0;s.index=false;s.gear=0;s.cue='aligned'
 }
 if(s.auto&&canLower(s)){
   s.dockedError=guideError(s);s.trim=0;s.halt=0
   stepTo(s,'descent')
 }
}
function tick(s){
 if(s.mark||s.stage==='ready')return
 s.age++;s.tick++
 const time=s.age*h,j=of(s)
 if(s.stage==='pickup'){
    s.unlock=1-ramp(.04,.682,time)
    s.lift=bridge.lane*ramp(.716,4.116,time)
    if(time>=4.116){
       s.aim=s.auto?0:j.bias
       s.angle=0
       s.index=s.auto||s.index
       stepTo(s,'ride')
    }
 }else if(s.stage==='ride'){
    travel(s)
 }else if(s.stage==='descent'){
    const stop=hoistBrake(s)
    if(s.auto&&stop<=.314)s.slow=true
    const next=slew(s.drop,s.slow?gentle:j.rate,j.brake)
    const tail=s.lift-next[1]-next[0]**2/(2*j.brake)
    if(!s.slow&&tail<.243){
       // Independent interlock brakes shy of the guide cone. The operator
       // gets another approach, retaining the trolley and chuck readings.
       s.errors++;stepTo(s,'recover')
    }else{
       s.drop=next[0]
       s.lift=Math.max(0,s.lift-next[1])
       const errorScale=ramp(.176,.442,s.lift)
       s.along=s.bay*pitch+s.trim*errorScale
       s.angle=s.halt*errorScale
       if(s.lift<=0){
          s.elapsed=s.tick/railHz
          s.peak=s.drop
          s.drop=0;s.aim=0
          stepTo(s,'release')
       }
    }
 }else if(s.stage==='recover'){
    const [v,ds]=slew(s.drop,0,j.brake)
    s.lift-=ds;s.drop=v
    if(v===0){
       s.park=s.lift
       stepTo(s,'retry')
    }
 }else if(s.stage==='retry'){
    s.lift=mix(s.park,1.776,ramp(0,1.63,time))
    if(time>=1.63){s.slow=false;stepTo(s,'descent')}
 }else if(s.stage==='release'){
    s.unlock=ramp(.174,.816,time)
    s.lift=bridge.lane*ramp(.863,3.872,time)
    if(time>=3.872){
       s.mark=s.assisted?1:2+Number(!s.errors&&s.grabs<=2&&s.elapsed<=j.par)
       s.go=false;stepTo(s,'complete')
    }
 }
}
export function advanceCrane(s,dt){
 if(!s.go||s.mark||!Number.isFinite(dt)||dt<=0)return 0
 s.rem+=dt*railHz
 const steps=Math.min(railHz*600,Math.floor(s.rem+1e-8))
 s.rem=Math.max(0,s.rem-steps)
 const from=s.tick
 if(s.stage==='ready')s.go=false
 for(let i=0;i<steps&&s.go;i++){
    tick(s)
    if(!s.mark&&!s.auto&&s.tick===railHz*300){assist(s);s.events.push([s.tick,'auto'])}
 }
 return s.tick-from
}
export function craneLoad(s){
 const plan=s.plan.slice()
 const seated=s.stage==='release'||s.stage==='complete'
 const attached=!seated&&(s.stage!=='ready'&&s.stage!=='pickup'||s.stage==='pickup'&&s.unlock===0)
 if(attached||seated)plan[s.source]&=~3
 if(seated)plan[s.bay]|=s.piece
 return {plan,attached,bay:s.bay,source:s.source,piece:s.piece,
    along:s.along,angle:s.angle*rad,lift:s.lift,unlock:s.unlock}
}
export const snapshotCrane=s=>({mode:s.mode,tick:s.tick,events:s.events.map(e=>e.slice())})
export function playCrane(tape,options={}){
 if(!tape||!Number.isInteger(tape.mode)||!jobs[tape.mode]||!Number.isInteger(tape.tick)||tape.tick<0||
  tape.tick>railHz*390||!Array.isArray(tape.events)||tape.events.length>721)return null
 const s=carriage(tape.mode,options.load??jobs[tape.mode])
 const end=Math.min(tape.tick,options.tick??Infinity)
 let prev=0
 for(const e of tape.events){
   if(!Array.isArray(e)||e.length!==2||!Number.isInteger(e[0])||e[0]<prev||e[0]>tape.tick||!railKeys.includes(e[1]))return null
   prev=e[0]
   if(e[0]>end)continue
   if(e[0]>s.tick){
     const ticks=e[0]-s.tick
     if(!s.go||advanceCrane(s,ticks/railHz)!==ticks)return null
   }
   if(s.tick!==e[0])return null
   if(e[1]==='go'&&s.stage!=='ready')return null
   if(s.auto&&s.tick===railHz*300&&e[1]==='auto')continue
   if(s.tick>=railHz*300)return null
   craneCommand(s,e[1])
 }
 if(end>s.tick)advanceCrane(s,(end-s.tick)/railHz)
 if(s.tick!==end)return null
 s.go=false
 return s
}
export function craneLedger(value){
 return jobs.map((_,mode)=>{
   const tape=value?.[mode]
   if(!tape||tape.mode!==mode)return null
   const s=playCrane(tape)
   return s?.mark?{...snapshotCrane(s),mark:s.mark,elapsed:s.elapsed}:null
 })
}
export function craneBest(book,s){
 if(!s.mark)return false
 const b=book[s.mode]
 if(!b||s.mark>b.mark||s.mark===b.mark&&s.tick<b.tick){
    book[s.mode]={...snapshotCrane(s),mark:s.mark,elapsed:s.elapsed}
    return true
 }
 return false
}
