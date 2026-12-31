import * as T from 'three'
import {packPart} from './firstlight.js'
import {prepareSelection} from './picking.js'
import {tangents,mountPoint,devices,latchPose,serviceRadius} from './palisade-frame.js'

export function palisadeRig(ship,asset){
 if(!asset)return null
 const root=new T.Group()
 root.name='Palisade / service station 07'
 root.position.copy(mountPoint())
 root.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(...tangents))
 ship.root.add(root)
 const batches={}
 const mat=ship.batches.Array.batch.material
 function add(id,n=1,tag=40){
   const g=packPart(asset.getObjectByName('Palisade'+id))
   const a=new T.InstancedBufferAttribute(new Float32Array(n*2),2)
   for(let i=0;i<n;i++)a.setXY(i,tag,1)
   g.setAttribute('status',a)
   const b=new T.InstancedMesh(g,mat,n)
   b.name='Palisade'+id;b.castShadow=b.receiveShadow=true
   b.userData.system='collar';b.frustumCulled=false
   root.add(b);batches[id]={batch:b,status:a}
   return b
 }
 const feet=add('Feet'),housing=add('Case'),blanket=add('Jacket')
 const core=add('Core',2),sleeves=add('Lock',2)
 const tabs=[add('Hot',1,41),add('Cold',1,42)]
 const lamps=add('Signal',3,43)
 const points=new T.Matrix4(),slide=new T.Matrix4()
 for(const [i,at] of devices.entries())core.setMatrixAt(i,points.makeTranslation(...at))
 for(let i=0;i<3;i++){
    const t=(-.441+i*.034)/serviceRadius,r=serviceRadius+.131
    const y=r*Math.sin(t),z=r*Math.cos(t)-serviceRadius
    lamps.setMatrixAt(i,points.makeRotationX(-t).setPosition(.426,y,z))
 }
 function change(i,q){
    const [x,y,z]=devices[i],{angle,slide:dy,lift}=latchPose(q)
    points.makeRotationY(angle).setPosition(x,y+dy,z)
    sleeves.setMatrixAt(i,points)
    tabs[i].setMatrixAt(0,points.multiply(slide.makeTranslation(0,0,lift)))
    tabs[i].instanceMatrix.needsUpdate=sleeves.instanceMatrix.needsUpdate=true
 }
 const previous=[-1,-1]
 let lastLevel=-9
 function drive({turn=[0,0],level=3}={}){
   let moved=false
   for(let i=0;i<2;i++){
     if(turn[i]===previous[i])continue
     change(i,turn[i])
     previous[i]=turn[i];moved=true
   }
   if(level!==lastLevel){
     const a=batches.Signal.status
     for(let i=0;i<3;i++)a.setY(i,Math.min(1,Math.max(0,level-i)))
     a.needsUpdate=true
     lastLevel=level
   }
   return moved
 }
 drive()
 prepareSelection(batches)
 const eye=new T.Vector3(),radial=tangents[2].clone(),centre=root.position.clone()
 function update(d,cam){
    // Bench is screened by the ring from the opposite side.
    eye.copy(cam.position).sub(centre)
    const next=ship.batches.Port.batch.visible&&(eye.dot(radial)>-2.48||!!d.palisade)
    const change=next!==root.visible
    root.visible=next
    if(!next)return change
    return drive(d.palisade)||change
 }
 return {root,update,drive,batches,housing,blanket,feet}
}
