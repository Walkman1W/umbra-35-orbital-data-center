// CUPOLA. One body transform for the skiff. A separate, bounded eye
// transform moves over the console without dragging the outside world.
import * as T from 'three'
import {advanceBus,blackStart,bus,command} from './blackstart.js'
import {seat} from './cupola-seat.js'
import {ramp,bound,mix,rad} from './flight.js'
import {vec} from './rig.js'
import {dawnActuators,solarDisc} from './horizon.js'
import {dawnFrame} from './shots.js'
export const cupolaLens=2*Math.atan(.5*941*seat.scale/seat.eye)/rad
export const cupolaCuts=[
 ['遮光帘','Filter'],['航线表','Orbit'],['电力表','Power'],['冷端','Console'],
 ['第一束光','First light'],['驾驶席','Pilot'],['舷窗','Window'],['离站','Drift']
]
export const cupolaStills=[54,129,209,286,411,504,580,701]
const start=[1,93,171,245,324,458,546,647,721]
export const cupolaCut=f=>Math.max(0,Math.min(7,start.findIndex(s=>s>f)-1))
export const cupolaEye=k=>k.rail?cupolaCut(k.frame):k.camera
export function cupolaSession(){
 return {cupola:true,frame:cupolaStills[6],camera:6,shade:0,play:false,rail:false,started:false,solo:false,clean:false,rate:1,refresh:0,menu:false,slide:null}
}
export function cupolaFrame(k,reduce=false,photo=false,phase,tilt=0){
 const frame=k.frame
 const dawn=photo&&phase!=null?phase:bound((frame-1)/719)
 const t=ramp(2,104,frame)
 const desired=k.shade===1?1:k.shade===2?0:1-t
 const filter=k.slide&&!reduce?mix(k.slide.start,desired,ramp(0,.84,k.slide.age)):desired
 return {focus:'vista',phase:dawn,day:solarDisc(dawn),...dawnActuators(dawn),
   cupola:{frame,camera:cupolaEye(k),shade:filter,rail:k.rail&&!photo,reduce,clean:k.clean||photo,
            zoom:k.zoom??0,tilt,telemetry:k.telemetry}}
}
export const cockpitSky=(aspect,tilt=0)=>dawnFrame(false,1672/941,tilt)
export function seatPose(c,aspect){
 const i=c.camera,q=bound((c.frame-start[i])/(start[i+1]-start[i]-1))-.5
 const slim=ramp(.67,1.64,aspect),wide=ramp(1.82,2.77,aspect)
 const base=cupolaLens+3.08*(1-slim)-2.76*wide
 // Fore/aft, eyes and local Euler angles independent of the outside lens.
 // Positions are metric values, including on the phone cut.
 let [x,y,z,pitch,yaw,roll,fov]=[
  [-.044+q*.062,.016,1.213,-.018,-.019-.048*q,-.019,base],
  [.017+q*.19,-.109,.718,-.382,.049+.227*q,-.066,50.9+3.91*(1-slim)],
  [-.322+.069*q,-.154,.581,-.435,.259+.138*q,.118,43.2],
  [.306+.128*q,-.116,.638,-.415,-.316+.245*q,-.056,47.65],
  [.062-.181*q,.006+.034*q,1.113+.045*q,.040-.041*q,-.021-.047*q,-.021,base-.58],
  [-.127+q*.179,-.057,1.036+.085*q,-.102+.122*q,.085-.116*q,.036-q*.05,base+.50],
  [0,0,seat.eye,0,0,0,base],
  [.067+.117*q,-.023+.012*q,1.171+.125*q,-.016+.016*q,-.044-.121*q,.011+q*.061,base]
 ][i]
 if(i===1){
    x*=slim
    y=mix(-.184,y,slim);z=mix(1.121,z,slim)
    pitch=mix(-.129,pitch,slim)
    yaw*=slim;roll*=slim
    fov=mix(64,fov,slim)
 }
 if(i===2||i===3){
    x=mix(i===2?-.369:.369,x,slim);y=mix(-.161,y,slim);z=mix(.745,z,slim)
    yaw=mix(i===2?.097:-.097,yaw,slim)
    pitch=mix(-.276,pitch,slim)
    roll*=slim;fov=mix(58.5,fov,slim)
 }
 const eye=vec(x,y,z),head=new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'))
 return {eye,head,fov:Math.min(74,fov+(c.zoom||0))}
}
export function cupolaShot(c,aspect){
 const {eye,head,fov}=seatPose(c,aspect)
 const ratio=Math.max(1,1.687/aspect)
 const position=vec(25.34058346,11.03408369,55.56483047)
 const target=vec(-2.49487579,-10.99012509,6.32623259)
 const drift=c.reduce?0:c.frame-580
 // A slow relative translation along the daylight pass.
 position.x-=drift*.0025;position.y+=drift*.00074;position.z-=drift*.0057
 target.x-=drift*.0011;target.z-=drift*.0009
 const axis=position.clone().sub(target).normalize()
 const d=position.distanceTo(target)
 const narrow=1-ramp(.48,1.662,aspect)
 const w=bound((1.769-aspect)/1.277)
 const heading=mix(Math.atan2(axis.x,axis.z),rad*(5.01+17.41*aspect),Math.sqrt(w))
 const pitch=mix(Math.asin(axis.y),rad*(18.755+.798*aspect),w)
 axis.set(Math.cos(pitch)*Math.sin(heading),Math.sin(pitch),Math.cos(pitch)*Math.cos(heading))

 // Keep an identifiable collar and the Sun in the portrait crop.
 const scale=1+.881*(ratio-1)
 const up=vec(0,1,0)
 const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(axis,vec(),up))
 const focal=vec(-5.29*(1-narrow)-.015*d*scale*narrow,-d*scale*(.103+.065*(1-narrow)),0).applyQuaternion(q)
 target.lerp(focal,Math.sqrt(w))
 position.copy(target).addScaledVector(axis,scale*d)
 const boom=position.distanceTo(target)
 const pos=eye.clone().sub(vec(0,0,seat.eye)).applyQuaternion(q).add(position)
 const look=vec(0,0,-boom).applyQuaternion(head).applyQuaternion(q).add(pos)
 return {pos,look,fov,up:up.applyQuaternion(head).applyQuaternion(q),axis}
}
export function seatMatrix(c,aspect,out=new T.Matrix4()){
 const {eye,head}=seatPose(c,aspect)
 return out.makeRotationFromQuaternion(head).setPosition(eye).invert()
}
// The display uses the same bus as the emergency restart. Build one
// forward tape at 10 Hz. Scrubbing or changing a lens never advances it.
export function consoleTelemetry(a){
 const b=bus(a)
 return {work:a.power,power:b.available,energy:a.energy,capacity:b.reserve,
    heat:a.buffer,limit:b.limit,progress:bound(a.work/b.target),
    line:a.result==='ok'?'DELIVERED':a.sending?'DOWNLINK':a.power?'COMPUTE':b.ready?'STANDBY':'PRECHARGE',
    ready:a.motors.filter(k=>k>=1).length,tx:a.tx,mode:a.mode,result:a.result}
}
let tape
export function previewBus(){
 if(tape)return tape
 const s=blackStart()
 for(const k of ['port','starboard','clock'])command(s,k)
 const events=[[10.33,'pump'],[16.8,24],[21.22,36],[23.25,'tx']]
 tape=[]
 for(let n=0;n<=300;n++){
    while(events.length&&events[0][0]<=n/10){
       const [at,cmd]=events.shift()
       advanceBus(s,at-s.seconds);command(s,cmd)
    }
    advanceBus(s,n/10-s.seconds)
    tape.push(consoleTelemetry(s))
 }
 return tape
}
export function cockpitState(c,daylight){
 const time=(c.frame-1)/719*30-16.8
 const span=bound((c.frame-1)/719)
 const a=c.telemetry??previewBus()[Math.round(span*300)]
 return {...a,time,span,light:daylight,sector:a.sector??'LEO',unit:a.unit??(c.telemetry?'LIVE':'DEMO')}
}
