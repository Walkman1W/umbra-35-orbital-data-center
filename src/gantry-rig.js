import * as T from 'three'
import {packPart,nose} from './firstlight.js'
import {gantryParts,bridgePose} from './gantry-drive.js'

export function gantryRig(vessel,kit,material){
 if(!kit)return null
 const root=new T.Group(),batches={},M=new T.Matrix4(),E=new T.Euler()
 root.name='Far Shore | gantry'
 root.visible=false
 vessel.add(root)
 for(const [key,n] of Object.entries(gantryParts)){
   const g=packPart(kit.getObjectByName(key))
   const status=new T.InstancedBufferAttribute(new Float32Array(n*2).fill(1),2)
   for(let i=0;i<n;i++)status.setX(i,44)
   g.setAttribute('status',status)
   const batch=new T.InstancedMesh(g,material,n)
   batch.name='Far Shore | '+key
   batch.frustumCulled=false;batch.castShadow=batch.receiveShadow=true
   batch.userData.system=key==='FarRail'||key==='FarFace'||key==='FarCabin'?'berth':'gantry'
   batch.userData.slots=new Int8Array(n).fill(-1)
   root.add(batch)
   batches[key]={batch}
 }
 let lastKey='',pose=null
 function update(g){
   root.visible=!!g
   if(!g)return null
   const stamp=[g.along,g.angle,g.lift,g.unlock,g.plan?.join('.'),g.attached,g.bay].join('/')
   if(stamp===lastKey)return pose
   const cold=pose===null
   pose=bridgePose(g);lastKey=stamp
   for(const [key,items] of Object.entries(pose.placements)){
     if(key==='FarRail'&&!cold)continue
     const {batch}=batches[key]
     batch.count=items.length
     items.forEach(([x,y,z,a,b,i],j)=>{
        batch.setMatrixAt(j,M.makeRotationFromEuler(E.set(a,b,0)).setPosition(x,y,z-nose))
        batch.userData.slots[j]=i
     })
     batch.instanceMatrix.needsUpdate=true
     batch.computeBoundingSphere()
   }
   return pose
 }
 return {root,batches,update}
}
