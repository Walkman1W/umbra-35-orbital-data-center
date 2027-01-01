// EVA 35. The origin is the centre of the cabinet frame. All dimensions
// are metres. +X runs aft, +Y towards the roof, +Z out of the latches.
// Body left is the near arm, towards cabinet -X. Hands are locked to
// real grips. The shoulders follow the turn of the rigid upper suit.
import * as T from 'three'
import {vec} from './rig.js'
import {bound,rad} from './flight.js'
import {nose} from './firstlight.js'
const M=T.Matrix4
const X=vec(1,0,0),Y=vec(0,1,0),Z=vec(0,0,1)
const translation=(x,y,z)=>new M().makeTranslation(x,y,z)
const place=v=>translation(v.x,v.y,v.z)
const rx=a=>new M().makeRotationX(a)
const ry=a=>new M().makeRotationY(a)
const rz=a=>new M().makeRotationZ(a)
const at=(m,x=0,y=0,z=0)=>vec(x,y,z).applyMatrix4(m)
const frame=(m,x,y,z)=>m.clone().multiply(translation(x,y,z))
export const evaRoot=translation(4.9096,1.48,nose-22).multiply(ry(Math.PI/2))
export function toolPose(row=0,opts={}){
 return {row,turn:row,look:-.43*row,nod:-.063+.318*row,...opts}
}
export const evaToWorld=v=>v.clone().applyMatrix4(evaRoot)
export const suit={thigh:.423,shin:.408,upper:.332,fore:.298,foot:-.912,sole:.141,heel:1.068,
    boot:.187,hip:.155,shoulder:.295,grip:.222,barY:.931,barZ:.244,fixture:-.372,
    slot:.184,bit:.156,spread:.44,cord:1.383}
export const limbNames=['Thigh','Shin','Boot','Upper','Fore']
export const suitParts=['EvaDeck','EvaWaist','EvaChest','EvaHelmet','EvaVisor','EvaTool','EvaBit','EvaGrip','EvaHold',
    ...limbNames.flatMap(n=>['Eva'+n+'L','Eva'+n+'R'])]
export const boltAt=(index=0)=>vec(suit.fixture,suit.slot+suit.spread*index,suit.bit)
export const guardHand=vec(suit.grip,suit.barY,suit.barZ)
export const hardpoint=vec(-.921,-.696,.226)
export const gripLeft=vec(-.063,-.118,.481)
export const gripRight=vec(.005,-.077,.086)
// Spherical triangle. The elbow or knee is the intersection circle's
// point facing a chosen pole, preserving the same solution branch.
// Return the raw clearance to the nearest reach bound for rig QA.
export function bend(start,goal,a,b,pole){
 const ray=goal.clone().sub(start),length=ray.length()
 ray.multiplyScalar(1/Math.max(1e-10,length))
 const axis=pole.clone().addScaledVector(ray,-ray.dot(pole)).normalize()
 const max=a+b,min=Math.abs(a-b)
 const len=bound(length,min+1e-7,max-1e-7)
 const lead=(a*a-b*b+len*len)/(2*len)
 const height=Math.sqrt(Math.max(0,a*a-lead*lead))
 const joint=start.clone().addScaledVector(ray,lead).addScaledVector(axis,height)
 return {joint,slack:Math.min(max-length,length-min),length,angle:Math.acos(bound((a*a+b*b-len*len)/(2*a*b),-1,1))}
}
// The local downward (-Y) axis points to the distal bearing. A projected
// seam direction controls the roll, independent of the camera.
function segment(a,b,seam=X){
 const y=a.clone().sub(b).normalize()
 const z=seam.clone().cross(y).normalize()
 const x=y.clone().cross(z)
 return new M().makeBasis(x,y,z).setPosition(a)
}
export function lineCurve(a,b,length,axis,n=28){
 const chord=b.clone().sub(a),d=chord.length()
 chord.divideScalar(d||1)
 const normal=axis.clone().addScaledVector(chord,-axis.dot(chord)).normalize()
 const ratio=Math.min(d/length,1)
 let lo=0,hi=Math.PI
 for(let i=0;i<28;i++){
   const m=(lo+hi)/2
   if(Math.sin(m)>ratio*m)lo=m
   else hi=m
 }
 const theta=(lo+hi)*.5,r=length*.5/theta
 const points=[]
 for(let i=0;i<=n;i++){
    const t=i/n
    if(i===0||i===n||theta<.00003){points.push(a.clone().lerp(b,t));continue}
    const u=(2*t-1)*theta
    points.push(a.clone().addScaledVector(chord,.5*d+r*Math.sin(u)).addScaledVector(normal,r*(Math.cos(u)-Math.cos(theta))))
 }
 return points
}
export const idleEVA={row:0,travel:0,dx:0,dy:0,pitch:0,yaw:0,roll:0,spin:0,turn:0,breath:0,look:0,nod:0}
export function evaPose(input={}){
 const k={...idleEVA,...input}
 const aim=boltAt(k.row).add(vec(k.dx,k.dy,k.travel))
 const tool=place(aim).multiply(ry(k.yaw)).multiply(rx(k.pitch)).multiply(rz(k.roll))
 const hand=place(guardHand)
 const waist=translation(.129+k.breath*.003,-.028+.007*k.breath,1.064-.016*k.turn).multiply(ry(.365))
 const chest=waist.clone().multiply(ry(.139-.079*k.turn)).multiply(rx(-.389+.137*k.turn-.008*k.breath)).multiply(rz(.129-.028*k.turn))
 const head=frame(chest,.029,.843,-.049).multiply(ry(.973+k.look)).multiply(rx(-.044+k.nod)).multiply(rz(-.043))
 const meshes={EvaDeck:new M(),EvaWaist:waist,EvaChest:chest,EvaHelmet:head,EvaVisor:head,
    EvaHold:hand,EvaGrip:tool,EvaTool:tool,EvaBit:tool.clone().multiply(rz(k.spin))}
 const boot={},bones={}
 for(const sign of [-1,1]){
    const letter=sign<0?'L':'R'
    const hip=at(waist,sign*suit.hip,0,0)
    const ankle=vec(.026+sign*suit.boot,suit.foot+suit.sole,suit.heel-sign*.152)
    const bendLeg=bend(hip,ankle,suit.thigh,suit.shin,vec(sign*.14,-.055,-1)),knee=bendLeg.joint
    const foot=place(ankle).multiply(ry(.251-sign*.062))
    const shoulder=at(chest,sign*suit.shoulder,.522,-.006)
    const wrist=sign<0?gripLeft.clone().applyMatrix4(tool):gripRight.clone().applyMatrix4(hand)
    const pole=sign<0?vec(-.845,-.663,.477):vec(.64,-.63,.173)
    const bendArm=bend(shoulder,wrist,suit.upper,suit.fore,pole),elbow=bendArm.joint
    meshes['EvaBoot'+letter]=foot
    meshes['EvaThigh'+letter]=segment(hip,knee)
    meshes['EvaShin'+letter]=segment(knee,ankle)
    meshes['EvaUpper'+letter]=segment(shoulder,elbow)
    meshes['EvaFore'+letter]=segment(elbow,wrist)
    boot[letter]=at(foot,0,-suit.sole,0)
    bones[letter]={shoulder,elbow,wrist,knee,ankle,hip,leg:bendLeg,arm:bendArm}
 }
 const ring=at(waist,-.188,.065,-.187)
 const tether=lineCurve(hardpoint,ring,suit.cord,vec(-.32,-1,.46))
 return {meshes,bones,boot,tether,ring,head:at(head),visor:at(head,0,.008,-.195),aim,
    lamp:at(head,-.195,.025,-.151),badge:at(meshes.EvaUpperL,-.106,-.097,-.014)}
}
export function evaRack(k={}){
 return {stage:'eva',clean:true,selected:2,eye:0,extension:k.drawer??.37,lever:1,
    loads:[4,0,0,2],failed:-1,offline:2}
}
