// The six-cylinder capture stage, in metres in the station frame.
// Body rotations are intrinsic XYZ at the seal centre. Rigid cylinders
// are placed from their two spherical bearings, never rescaled.
import * as T from 'three'
import {bound,ramp,mix,rad} from './flight.js'
export const outerRadius=3.52, innerRadius=2.484, spread=6.2*rad
export const extended=2.275, retracted=1.585, ride=extended-retracted
export const shoulder=.762, wrist=-.347, elbow=2.353, knuckle=-.081, yawOpen=.665
export const collarLength=.635,cylinder=1.521,piston=1.73
const tau=Math.PI*2
const vec=(x,y,z)=>new T.Vector3(x,y,z)
const axis=(r,a,z)=>vec(Math.cos(a)*r,Math.sin(a)*r,z)
export const anchors=Array.from({length:6},(_,j)=>{
  const a=Math.PI/2+tau/3*(j>>1),s=(j&1)?-1:1
  return {base:axis(outerRadius,a+s*spread,shoulder),
    tip:axis(innerRadius,a+s*(tau/6-spread),wrist)}
})
export function tipMatrix({x=0,y=0,z=extended,rx=0,ry=0,rz=0}={}){
  return new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)).setPosition(x,y,z)
}
export function solveLimen(command={}){
  const head=tipMatrix(command)
  const unit=vec(0,0,1)
  const legs=anchors.map(({base,tip})=>{
    const eye=tip.clone().applyMatrix4(head)
    const z=base.clone().sub(eye),length=z.length()
    z.divideScalar(length)
    const y=z.clone().cross(unit).normalize()
    const x=y.clone().cross(z)
    const bore=new T.Matrix4().makeBasis(x,y,z).setPosition(eye)
    const ram=bore.clone().setPosition(base)
    return {bore,ram,length,engaged:cylinder+piston-length}
  })
  const pawls=Array.from({length:3},(_,i)=>{
    const a=Math.PI/6+i*tau/3
    return new T.Matrix4().makeRotationZ(a).setPosition(axis(elbow,a,knuckle))
      .multiply(new T.Matrix4().makeRotationY(yawOpen*(1-bound(command.lock??0))))
  })
  return {head,legs,pawls}
}
// Guide cylinder tracks the visiting target before any metal enters
// the 320 mm inspection gate. Abort at that same gate. Translate the
// two faces together once the reaction begins, then close the pawls.
export function capture(s){
  const a=bound(s.action??0)
  const touch=ramp(0,.376,a),neutral=ramp(.376,.858,a)
  const dx=s.x*(1-neutral),dy=s.y*(1-neutral)
  const offset=Math.hypot(dx,dy)
  const follow=ramp(1.97,.32,s.gap)*Math.min(1,.245/Math.max(1e-9,offset))
  const gap=s.gap*(1-touch)
  const pull=ramp(.416,.974,a)
  const z=mix(extended,retracted,pull)
  return {x:dx*follow,y:dy*follow,z,pull,lock:ramp(.564,.839,a),
    gap,shipX:dx,shipY:dy,shipZ:z+gap}
}
export function limenTrack(frame){
  const t=bound(frame,1,720)
  if(t<340){
    // Open-loop six-axis acceptance swing while the approach lane is clear.
    const a=(t-1)*.032
    const sweep=ramp(7,73,t)*(1-ramp(182,259,t))
    const pull=ramp(17,88,t)*(1-ramp(105,225,t))*.562
    const x=sweep*.117*Math.cos(a),y=sweep*.105*Math.sin(a)
    const z=extended-pull*ride
    const gap=13.2
    return {x,y,z,pull,lock:0,rx:.039*sweep*Math.sin(a),ry:.042*sweep*Math.cos(a),rz:.037*sweep*Math.sin(a+.4),
      gap,shipX:.776,shipY:-.436,shipZ:z+gap}
  }
  const f=bound((t-340)/190)
  const gap=.32+(13.2-.32)*(.18*(1-f)+.82*(1-f)**2)
  const ease=ramp(340,513,t)
  return capture({gap,x:mix(.776,.158,ease),y:mix(-.436,-.099,ease),action:bound((t-530)/166)})
}
