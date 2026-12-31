// VERNIER. Rigid optical carrier with independently rotating encoder,
// cylindrical roller cage and inner race. The optical heads are mounted
// to the fixed carrier, not parented to the solar drive.
import * as T from 'three'
import {packPart} from './firstlight.js'
import {prepareSelection} from './picking.js'
import {rad} from './flight.js'
import {position,race,datum,elements,cageRatio,spinRatio} from './vernier-drive.js'

export function vernierRig(ship,asset){
 const root=new T.Group(),near=new T.Group(),spin=new T.Group(),cage=new T.Group()
 root.name='VERNIER · aft service ring'
 root.position.z=position
 ship.terminal.add(root)
 if(!asset){
   const g=new T.CylinderGeometry(3.283,3.283,.692,72)
   g.rotateX(Math.PI/2)
   const f=new T.Mesh(g,new T.MeshStandardMaterial({color:0x807d79,metalness:.76,roughness:.26}))
   f.castShadow=f.receiveShadow=true
   root.add(f)
   return {root,update(){root.visible=ship.batches.Aft.batch.visible;return false}}
 }
 near.name='Vernier | station side';spin.name='Vernier | trunk side';cage.name='Vernier | cage'
 root.add(near);near.add(spin,cage)
 const mat=ship.batches.Array.batch.material
 const groups={}
 const rotation=new T.Matrix4(),unit=new T.Matrix4()
 function build(name,parent,count=1){
    const label='Vernier'+name
    const g=packPart(asset.getObjectByName(label))
    const status=new T.InstancedBufferAttribute(new Float32Array(count*2).fill(1),2)
    for(let i=0;i<count;i++)status.setX(i,31)
    g.setAttribute('status',status)
    const batch=new T.InstancedMesh(g,mat,count)
    batch.name=label
    batch.receiveShadow=batch.castShadow=true
    batch.userData.system='network'
    for(let i=0;i<count;i++)batch.setMatrixAt(i,rotation.makeRotationZ(Math.PI*2*i/count))
    batch.instanceMatrix.needsUpdate=true
    batch.frustumCulled=false
    groups[name]={batch}
    parent.add(batch)
    return batch
 }
 const low=build('Sleeve',root)
 const ring=build('Rotor',spin)
 build('Fixed',near)
 build('Cage',cage)
 const shoes=build('Shroud',near,4)
 const heads=build('Reader',near,4)
 build('Wrap',spin,2)
 const rollers=build('Roller',cage,elements)
 rollers.instanceMatrix.setUsage(T.DynamicDrawUsage)
 const spacing=Array.from({length:elements},(_,i)=>{
   const a=datum+2*Math.PI*i/elements
   return new T.Matrix4().makeRotationZ(a).setPosition(race*Math.cos(a),race*Math.sin(a),-.0695)
 })
 function place(drive){
    spin.rotation.z=drive
    cage.rotation.z=drive*cageRatio
    // The roller centre is carried by the cage. Each roller additionally
    // spins fast enough to remain at rest on the outer land at contact.
    rotation.makeRotationZ(cage.rotation.z*(spinRatio-1))
    for(let j=0;j<elements;j++)rollers.setMatrixAt(j,unit.multiplyMatrices(spacing[j],rotation))
    rollers.instanceMatrix.needsUpdate=true
 }
 place(0)
 rollers.computeBoundingSphere()
 prepareSelection(groups)
 let detail=false,last=0
 const loc=new T.Vector3(0,0,position)
 function update(d,cam){
   root.visible=ship.batches.Aft.batch.visible
   if(!root.visible)return false
   const range=cam.position.distanceTo(loc)
   const next=range<(detail?12.8:10.85)||!!d.cross?.bearing
   const changed=detail!==next
   near.visible=detail=next
   low.visible=!detail
   if(!detail)return changed
   const drive=-(d.deck??0)*rad
   if(last===drive)return changed
   place(drive);last=drive
   return true
 }
 return {root,near,low,rollers,ring,spin,cage,heads,shoes,update}
}
