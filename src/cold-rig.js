import * as T from 'three'
import {vec} from './rig.js'
import {nose,packPart} from './firstlight.js'
import {prepareSelection} from './picking.js'
import {ramp} from './flight.js'

// Metres. X on the rack runs along the station. +Z slides out toward space.
const center=vec(4.9096,1.48,nose-22)
export const slots=[.66,.22,-.22,-.66]
export const stroke=.682
export const closed=.447
export const opened=1.57
const world=(x,y,z)=>vec(center.x+z,center.y+y,center.z-x)
const chassis=()=>({
  selected:2,eye:0,extension:0,lever:0,loads:[3,4,2,3],failed:-1,offline:-1
})
export function coldShot(o,aspect,clean=false){
  const i=o.selected
  const aim=slots[i]
  const wide=aspect>=1.31
  const dist=o.extension*stroke
  const lens=(from,to,fov,min=1)=>{
    // Preserve horizontal field in portrait and reserve vertical space for
    // touch controls. Framing changes the focal length, never the mechanics.
    const z=Math.max(1,min/aspect,(clean?1:aspect>=1.8?1.32:wide?1.235:1.36))
    return {pos:world(...from),look:world(...to),fov:360/Math.PI*Math.atan(z*Math.tan(fov*Math.PI/360))}
  }
  if(o.eye===1)return lens([-.166,.123,4.4],[-.093,-.004,0],32.1,1.211)
  if(o.eye===2){
    const f=ramp(.12,.83,o.extension)
    return lens([-.147+.086*f,aim+.127+1.07*f,1.842-.52*f],[-.021,aim+.192*f,.041+.51*dist],35,1.59)
  }
  if(o.eye===3)return lens([-6.992,1.99,4.921],[1.471,.01,-1.213],31.36,1.65)
  return lens([-1.861,1.163,4.107],[-.082,.048,.03],33.25,1.312)
}
export function coldRig(flagship,src,closedMesh=null){
  const root=new T.Group()
  root.position.copy(center);root.rotation.y=Math.PI/2;root.visible=false
  root.name='03 | External compute cabinet'
  flagship.root.add(root)
  const batches={}
  const rackMat=flagship.batches.Port.batch.material
  const add=(name,n=4)=>{
    const g=packPart(src.getObjectByName(name))
    g.setAttribute('status',new T.InstancedBufferAttribute(new Float32Array(n*2).fill(1),2))
    const obj=new T.InstancedMesh(g,rackMat,n)
    obj.name='Cabinet / '+name
    obj.frustumCulled=false;obj.castShadow=obj.receiveShadow=true
    obj.userData.system='compute'
    if(n===4)obj.userData.slots=[0,1,2,3]
    batches[name]={batch:obj}
    root.add(obj)
    return obj
  }
  const shell=add('Cupboard',1),slide=add('Drawer'),way=add('Way'),valve=add('Interlock')
  const shoes=['Shoe','TileB','TileC','TileD'].map((name,j)=>{
    const plate=add(name)
    plate.userData.system='shoe'
    plate.userData.slots=[0,4,8,12].map(base=>base+j)
    return plate
  })
  const M=new T.Matrix4()
  shell.setMatrixAt(0,M)
  prepareSelection(batches)
  const primitive=new T.BoxGeometry()
  function farShell(){
    const node=closedMesh?.getObjectByName('ClosedRack')
    if(!node){
       const plain=new T.MeshStandardMaterial({color:0xffffff,roughness:.41,metalness:.43})
       return new T.InstancedMesh(primitive,plain,22)
    }
    const g=packPart(node)
    g.setAttribute('status',new T.InstancedBufferAttribute(new Float32Array([1,1]),2))
    return new T.InstancedMesh(g,rackMat,1)
  }
  const proxy=farShell()
  proxy.castShadow=proxy.receiveShadow=true
  proxy.userData.system='compute';proxy.name='03 | Distant cabinet'
  if(proxy.material!==rackMat){
    proxy.count=0
    const box=(x,y,z,w,h,l,c)=>{
      proxy.setMatrixAt(proxy.count,M.makeScale(w,h,l).setPosition(x,y,z))
      proxy.setColorAt(proxy.count++,new T.Color(c))
    }
    box(0,0,-.543,2.11,2.12,1.07,0xd9d7cf)
    box(-1.118,0,-.415,.18,1.89,.466,0x887b65)
    for(const z of slots){
      box(0,z,.01,1.73,.414,.074,0x2d2a30)
      box(0,z-.036,.08,.791,.071,.083,0xc37a4b)
      box(.67,z,.061,.088,.145,.067,0xf16413)
    }
  }
  root.add(proxy)
  const lamps=new T.InstancedMesh(new T.CylinderGeometry(.008,.008,.003,12).rotateX(Math.PI/2),
    new T.MeshBasicMaterial({toneMapped:false}),32)
  lamps.name='03 | Activity'
  lamps.frustumCulled=false;lamps.raycast=()=>{}
  root.add(lamps)
  const highlight=new T.InstancedMesh(primitive,new T.MeshBasicMaterial({color:0x8edfff,toneMapped:false}),4)
  highlight.name='03 | Selected';highlight.raycast=()=>{};highlight.frustumCulled=false
  root.add(highlight)
  const dots=new T.InstancedMesh(new T.BoxGeometry(.052,.002,.022),new T.MeshBasicMaterial({toneMapped:false}),4)
  dots.frustumCulled=false;dots.raycast=()=>{};root.add(dots)
  const fill=new T.PointLight(0xfff3de,0,6,2)
  fill.position.set(-1.27,1.831,2.27);root.add(fill)
  const amber=new T.Color(0xffbb6a).multiplyScalar(3.04),fail=new T.Color(0xff4021).multiplyScalar(2.68),
    idle=new T.Color(0x211d25),armed=new T.Color(0x70efff).multiplyScalar(2.22)
  const parked=chassis()
  let stamp=''
  function update(d,camera){
    const before=root.visible
    root.visible=d.view==='sunrise'||d.view==='home'
    if(!root.visible)return before
    const o=d.cold??d.eva?.rack??parked
    // A 1 m deadband avoids switching level on every bit of dolly inertia.
    // Servicing always draws the instrumented version.
    const range2=!before||!stamp?665:proxy.visible?640:692
    const far=!d.cold&&!d.eva&&camera.position.distanceToSquared(center)>range2
    const key=[far,!!d.cold,o.stage,o.clean,o.eye,o.selected,o.extension,o.lever,o.failed,o.offline,o.shoe,o.reseat,o.probe,...o.loads].join('/')
    if(stamp===key&&before)return false
    stamp=key;proxy.visible=far
    for(const node of [shell,slide,way,valve,lamps,...shoes])node.visible=!far
    const useLight=!!d.cold
    dots.visible=useLight&&o.extension>.97&&!o.clean&&o.stage==='work'
    fill.visible=useLight;fill.intensity=useLight?13.41:0
    highlight.visible=useLight&&!o.clean&&o.stage==='work'&&o.eye!==2
    if(far)return true
    for(const [i,y] of slots.entries()){
      const selected=i===o.selected
      const extension=selected?stroke*o.extension:0
      const angle=closed+(opened-closed)*(selected?o.lever:0)
      slide.setMatrixAt(i,M.makeTranslation(0,y,extension))
      way.setMatrixAt(i,M.makeTranslation(0,y,extension*.5))
      valve.setMatrixAt(i,M.makeRotationZ(-angle).setPosition(.679,y+.026,.089+extension))
      if(selected){
        let j=0
        for(const x of [-1,1])for(const h of [-1,1]){
          highlight.setMatrixAt(j++,M.makeScale(.114,.012,.014).setPosition(x*.733,y+h*.202,.039+extension))
        }
      }
      for(let j=0;j<4;j++){
        const x=j%2?.178:-.235,z=extension-(j<2?.54:.237)
        const h=y+(selected&&o.shoe===j?(o.reseat||0)*.032:0)
        shoes[j].setMatrixAt(i,M.makeTranslation(x,h,z))
        if(selected){
          dots.setMatrixAt(j,M.makeTranslation(x-.075,h+.202,z+.057))
          dots.setColorAt(j,o.shoe===j?armed:o.probe===j?fail:amber)
        }
      }
      for(let j=0;j<8;j++){
        const n=8*i+j
        lamps.setMatrixAt(n,M.makeTranslation((j-3.5)*.051,y+.085,.051+extension))
        const tint=o.offline===i?idle:o.failed===i?fail:useLight&&selected&&!o.clean?armed:amber
        const count=o.failed===i?8:2*o.loads[i]
        lamps.setColorAt(n,j<count?tint:idle)
      }
    }
    for(const f of [way,slide,valve,lamps,highlight,...shoes,dots]){
      f.instanceMatrix.needsUpdate=true;f.boundingSphere=null
    }
    lamps.instanceColor.needsUpdate=true
    dots.instanceColor.needsUpdate=true
    return true
  }
  return {root,update,batches,proxy}
}
