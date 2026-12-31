import * as T from 'three'
import {nose,packPart} from './firstlight.js'
import {prepareSelection} from './picking.js'
import {solveLimen,collarLength} from './limen-drive.js'

export function limenRig(root,vessel,ship,asset){
  const fixed=new T.Group(),head=new T.Group()
  fixed.name='LIMEN · trunnion plate'
  head.name='LIMEN · floating seal'
  root.add(fixed)
  fixed.position.z=nose
  head.matrixAutoUpdate=false
  fixed.add(head)
  const material=ship.batches.Armor.batch.material
  const parts={}
  function build(key,parent,count=1,moves=false){
    const node=asset.getObjectByName('Limen'+key)
    const geo=packPart(node)
    const status=new T.InstancedBufferAttribute(new Float32Array(count*2).fill(1),2)
    for(let i=0;i<count;i++)status.setX(i,key==='Ram'?33:key==='Blade'?34:32)
    geo.setAttribute('status',status)
    const mesh=new T.InstancedMesh(geo,material,count)
    mesh.receiveShadow=mesh.castShadow=true
    mesh.frustumCulled=false
    mesh.name=node.name
    mesh.userData.system='collar'
    if(moves)mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    for(let i=0;i<count;i++)mesh.setMatrixAt(i,new T.Matrix4().makeRotationZ(i*2*Math.PI/count))
    parent.add(mesh)
    parts[key]={batch:mesh}
    return mesh
  }
  build('Base',fixed)
  build('Spoke',fixed,6)
  build('Head',head)
  build('Blade',head,3)
  const pawl=build('Hook',head,3,true)
  const bore=build('Bore',fixed,6,true)
  const ram=build('Ram',fixed,6,true)
  const mating=build('Saddle',vessel)
  mating.position.z=-collarLength
  prepareSelection(parts)
  const rig={fixed,head,parts,pose:null}
  const skirt=new T.Vector3()
  let last=null
  rig.update=command=>{
    const stamp=[command.x,command.y,command.z,command.rx,command.ry,command.rz,command.lock].join('/')
    if(stamp!==last){
      const pose=rig.pose=solveLimen(command)
      last=stamp
      head.matrix.copy(pose.head);head.matrixWorldNeedsUpdate=true
      pose.legs.forEach(({bore:b,ram:r},i)=>{bore.setMatrixAt(i,b);ram.setMatrixAt(i,r)})
      pose.pawls.forEach((matrix,i)=>pawl.setMatrixAt(i,matrix))
      for(const mesh of [bore,ram,pawl]){
        mesh.instanceMatrix.needsUpdate=true
        mesh.boundingSphere=null
      }
    }
    vessel.rotation.set(command.shipRX??0,command.shipRY??0,0)
    skirt.set(0,0,collarLength).applyQuaternion(vessel.quaternion)
    vessel.position.set(command.shipX,command.shipY,nose+command.shipZ).add(skirt)
  }
  return rig
}
