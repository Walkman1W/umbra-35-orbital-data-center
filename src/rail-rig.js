import * as T from 'three'
import {packPart} from './firstlight.js'
import {carParts,carPose} from './rail-drive.js'
import {sapphire} from './seed-rig.js'

export function railRig(ship,asset,sky){
 if(!asset||Object.keys(carParts).some(n=>!asset.getObjectByName(n)))return null
 const root=new T.Group(),batches={}
 root.name='R-35 · Roof track'
 const paint=ship.batches.Armor.batch.material,glass=sapphire(sky,.06)
 for(const [key,n] of Object.entries(carParts)){
   const geometry=packPart(asset.getObjectByName(key))
   const status=new T.InstancedBufferAttribute(new Float32Array(n*2).fill(1),2)
   for(let j=0;j<n;j++)status.setX(j,key==='RailSection'?47:46)
   geometry.setAttribute('status',status)
   const batch=new T.InstancedMesh(geometry,key==='RailGlass'?glass:paint,n)
   batch.name=key
   batch.castShadow=batch.receiveShadow=true
   batch.frustumCulled=false
   batch.userData.system='roof'
   if(key==='RailReader')batch.userData.slots=Array.from({length:n},(_,i)=>i)
   batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
   batches[key]={batch,status}
   root.add(batch)
 }
 root.visible=false
 ship.root.add(root)
 let stamp='',pose=null
 function update(d){
   const k=d.roof
   const changed=root.visible!==!!k
   root.visible=!!k
   if(!k)return changed
   const a=k.command
   const key=[a.s,a.az,a.lift,a.reach,a.pan,a.tilt].join('|')
   if(key===stamp)return changed
   stamp=key
   const next=carPose(a)
   for(const [name,ms] of Object.entries(next.joints)){
      if(pose?.joints[name]===ms)continue
      const {batch}=batches[name]
      ms.forEach((m,i)=>batch.setMatrixAt(i,m))
      batch.instanceMatrix.needsUpdate=true
      batch.computeBoundingSphere()
   }
   pose=next
   return true
 }
 return {root,batches,update,get pose(){return pose}}
}
