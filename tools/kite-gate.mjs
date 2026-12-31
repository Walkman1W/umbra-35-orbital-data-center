// Project all instance vertices. Camera constraints use the actual surface,
// not empty space in the vehicle's axis-aligned bounding box.
import * as T from 'three'
import {pathToFileURL} from 'node:url'
import {loadKite} from './kite-transfer.mjs'
import {kiteShot,kiteSky} from '../src/kite-rig.js'
import {sunlight} from '../src/horizon.js'
const matrix=new T.Matrix4(),p=new T.Vector3(),r=new T.Matrix4()
export function points(rig){
 const a=[]
 for(const batch of Object.values(rig.batches)){
   const v=batch.geometry.attributes.position
   for(let i=0;i<batch.count;i++){
     batch.getMatrixAt(i,matrix)
     for(let j=0;j<v.count;j++){
       p.fromBufferAttribute(v,j).applyMatrix4(matrix)
       a.push(p.x,p.y,p.z)
     }
   }
 }
 return new Float64Array(a)
}
export const proj=(v,s,aspect,rotation)=>{
 const cam=new T.PerspectiveCamera(s.fov,aspect,.012,3000)
 cam.position.copy(s.pos);cam.lookAt(s.look);cam.updateMatrixWorld()
 const mat=matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
 mat.multiply(r.makeRotationFromQuaternion(rotation))
 const box=new T.Box3()
 for(let i=0;i<v.length;i+=3){
   p.fromArray(v,i).applyMatrix4(mat)
   p.x=.5*p.x+.5;p.y=.5-.5*p.y
   box.expandByPoint(p)
 }
 const {x:x0,y:y0}=box.min,{x:x1,y:y1}=box.max
 return {x0,x1,y0,y1,w:x1-x0,h:y1-y0}
}
const angle=deg=>deg*Math.PI/180
export async function gates(){
 const rig=await loadKite()
 const {root}=rig
 const v0={view:'sunrise',kite:{camera:6,frame:588}}
 rig.update(v0,16/9)
 const v=points(rig),rotation=root.quaternion.clone()
 const s=kiteShot(v0.kite,16/9,true)
 const axis=s.look.clone().sub(s.pos).normalize()
 const search=[]
 const turn=(deg)=>new T.Quaternion().setFromAxisAngle(axis,angle(deg))
 for(let a=-89;a<=90;a++){
   const q=turn(a)
   const portrait=9/19.5
   const box=proj(v,{...s,fov:54},portrait,q.multiply(rotation))
   const h=Math.min(.598,box.h/box.w*.927)
   search.push({a,h,box,scale:box.h/h,fov:2*Math.atan(Math.tan(angle(27))*box.h/h)*180/Math.PI})
 }
 search.sort((a,b)=>b.h-a.h)
 const sampled=[]
 for(const aspect of [.32,9/21,9/19.5,9/16,.7,.84,1,1.25,1.5,16/9,2.22]){
   rig.update(v0,aspect)
   const {frame,azimuth}=kiteSky(aspect)
   for(const clean of [false,true]){
     const ref=kiteShot(v0.kite,aspect,clean)
     const sun=ref.pos.clone().add(sunlight(frame,azimuth,.818))
     sampled.push({aspect,clean,gate:proj(v,ref,aspect,root.quaternion),sun:proj(sun.toArray(),ref,aspect,new T.Quaternion())})
   }
 }
 return {count:v.length/3,best:search[0],sampled}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
 console.log(JSON.stringify(await gates(),null,2))
