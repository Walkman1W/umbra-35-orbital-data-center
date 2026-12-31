import {Matrix4,Vector3} from 'three'
import {ramp,mix,bound} from './flight.js'
import {collarLength} from './limen-drive.js'

// Reusable flight hardpoints. Origin at the actual forward mating seal.
// +X right, +Y up, +Z aft. A 635 mm skirt takes the launch datum to the
// passive ring. Preserve the old 60 m launch station and thrust centres.
export const centerZ=7.12
export const shroudZero=60+collarLength
export const doors=[4.575,8.095,11.615]
export const engines=[shroudZero-56.17,shroudZero-48.92]
const v=(...w)=>new Vector3(...w)
const right=v(-.5024522249470583,-.22321976653683873,-.8352931805497935)
const up=v(-.5973774566976795,.7880449453355849,.14874588518828735)
const normal=right.clone().cross(up)
export const ternBasis=new Matrix4().makeBasis(right,up,normal).transpose()
export const fromTern=(x,y,z)=>v(x,y,z-centerZ).applyMatrix4(ternBasis)
export const hullPose=ternBasis.clone().multiply(new Matrix4().makeTranslation(0,0,-centerZ))

const radial=(angle,z)=>new Matrix4().makeRotationZ(angle).setPosition(0,0,z)
function ring(count,z,offset=0){
  return Array.from({length:count},(_,i)=>radial(i*Math.PI*2/count+offset,z))
}
export function fixtures(){
 return {
  Body:ring(1,0),Door:doors.flatMap(z=>ring(4,z,Math.PI/4)),
  // Each flank reads upright at the berth. The launch stripe and
  // directional marks stay on the shell and always point forward.
  Index:ring(4,doors[1],Math.PI/4).map((m,i)=>i===1||i===2?m.multiply(new Matrix4().makeRotationX(Math.PI)):m),
  Quilt:[radial(.08,6.335),radial(-.56,9.855)],
  Rail:ring(4,0),Bow:ring(4,engines[0]),Aft:ring(4,engines[1]),
  Shoulder:ring(1,0),Hatch:ring(1,0),Stern:ring(1,0),
  Eye:optic(0),Glass:optic(0)
 }
}
export function optic(depth){
 return Array.from({length:4},(_,i)=>radial(i*Math.PI/2,0).multiply(new Matrix4().makeTranslation(2.566,0,.964+depth)))
}
export function nozzles(){
 const rows=[]
 for(let i=0;i<4;i++){
   const a=i*Math.PI/2,x=Math.cos(a),y=Math.sin(a)
   for(const [j,z] of engines.entries()){
     const s=j?1:-1
     rows.push({name:['left','down','right','up'][i],at:v(4.615*x,4.615*y,z+.171),axis:v(x,y,0),belt:j,index:i})
     for(const n of [-.286,.286])rows.push({name:j?'thrust':'brake',at:v(4.022*x-y*n,4.022*y+x*n,z+1.25*s),axis:v(0,0,s),belt:j,index:i})
   }
 }
 return rows
}
// Stage a brief refocus before approaching. Stops are kept inside the baffle.
export function autoFocus(frame){
 const q=bound(frame,1,720)
 return .123-.074*ramp(82,152,q)+.034*ramp(174,210,q)-.038*ramp(346,380,q)
}
// Commanded cold gas ignition. Each row is in thrust space, not exhaust
// space. Short groups keep the blue guide light legible during braking.
export const pulses=[
 [31,43,'thrust'],[51,63,'thrust'],[133,142,'down'],[218,227,'up'],
 [338,350,'left'],[361,368,'left'],[389,403,'right'],[411,421,'brake'],
 [438,458,'brake'],[466,479,'brake'],[620,631,'thrust'],[681,691,'brake']
]
export function ternPulse(frame,name){
 let max=0
 for(const [start,end,key] of pulses){
    if(key!==name||frame<start||frame>end)continue
    max=Math.max(max,ramp(start,start+1.8,frame)*(1-ramp(end-3,end,frame))*(.91+.09*Math.cos(frame*2.683)))
 }
 return max
}
