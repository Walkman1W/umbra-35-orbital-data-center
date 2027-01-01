// Mechanical interface between MOTE-07 and the existing 03B game.
// EVA +Z points out of the service cabinet. Robot +Z faces the work.
// The socket centre is identical in both coordinate systems.
import {Matrix4,Vector3} from 'three'
import {mimoSpec,mimoSignal} from './mimo-pose.js'
import {evaToWorld,boltAt} from './eva-drive.js'
import {boltPass,handMotion,hitWindow,readyBolt,predictStop} from './bolt-ops.js'
const ry=t=>new Matrix4().makeRotationY(t)
const turn=t=>new Matrix4().makeRotationZ(t)
export const headSpec=Object.freeze({face:1.25,height:mimoSpec.keyY,pin:-.264,
  side:mimoSpec.keyX,stud:.014,studTip:.0235,clearance:.00048,back:2.532,bar:mimoSpec.railZ})
const H=headSpec
const point=evaToWorld(boltAt(0))
export const origin=point.clone().add(new Vector3(H.face,-H.height,0))
// A notch is painted on the exposed hex, 23.5 mm above the seat.
export const sightTarget=point.clone().add(new Vector3(H.studTip,0,0))
export const workerYaw=-.614
// Clock the reaction handles on the motor housing. The spindle is
// concentric but runs on a separate bearing. Its hex remains indexed.
export const motorIndex=-.46
export const guides=Object.freeze([
 {elbow:[.761,.461,.526],approach:.161,run:.327,mix:.79},
 {elbow:[.832,.12,.664],approach:.241,run:.465,mix:.827}
])
export const anchor=ry(-Math.PI*.5).setPosition(origin)
export const absolute=v=>v.clone().applyMatrix4(anchor)
export const interfaces=['MimoBase','MimoWrench','MimoSpindle','MimoFastener']
export function gauge(s,reduce=false){
 const motion=handMotion(s,reduce)
 const active=s.stage==='drive'||s.stage==='coast'
 const rejected=s.stage==='aim'&&s.reason==='offset'&&s.hint>0
 const aligned=s.stage==='aim'&&readyBolt(s)
 const failed=s.stage==='expired'||s.stage==='slip'||rejected
 const over=active&&predictStop(s)>boltPass(s).high
 const ready=active&&hitWindow(s)
 const approved=s.stage==='done'&&s.mark>0&&s.logs.length===s.i+1&&hitWindow(s)
 return {motion,steady:!!reduce,status:s.stage,tick:s.tick,torque:s.torque,target:boltPass(s).target,
    rolling:s.power,failed,ready,approved,over,aligned}
}
export function driverState(e){
 const {motion:k,status,tick,torque,target,rolling,ready,failed,approved,over,aligned}=e
 const frame=ry(k.yaw).multiply(new Matrix4().makeRotationX(-k.pitch))
    .setPosition(-k.dx,H.height+k.dy,H.face-k.travel)
 const grip=frame.clone().multiply(turn(motorIndex-k.roll))
 const delta=turn(-k.spin)
 const fixed=turn(-k.spin).setPosition(0,H.height,H.face)
 const m={MimoBase:new Matrix4(),MimoWrench:grip,MimoSpindle:frame.clone().multiply(delta),MimoFastener:fixed}
 const held=status==='drive'||status==='coast'
 const pose={i:0,tick:tick/60,time:0,status,live:false,service:true,error:failed,complete:approved,
    ready,locked:held,count:0,spread:1,reach:1,base:1,work:1,tie:1,clamped:1,hold:1,twist:0,
    stance:ry(workerYaw),yaw:-.178-.68*k.dx,steady:e.steady,over,aligned,wrench:grip,wristZ:H.pin,guides}
 const sig=mimoSignal(pose)
 // White marks aligned / in-band. Green is reserved for the receipt
 // after both coast-down and withdrawal. A disengaging shaft stays blue.
 sig.hue=failed||over?0xff3818:approved?0x55ffab:ready||aligned?0xe0ffff:
     held&&rolling?0xff9b16:held?0xffbc50:0x5addff
 sig.intensity=approved?3.78:held?4.3:3.2
 if(held)for(let i=0;i<8;i++)sig.ring[i]=.055+.945*Math.min(1,Math.max(0,8*torque/target-i))
 else if(!failed&&!approved)sig.ring.fill(aligned?.95:.622)
 return {pose,m,sig}
}
