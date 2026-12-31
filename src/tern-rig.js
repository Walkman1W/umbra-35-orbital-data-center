import * as T from 'three'
import {packPart} from './firstlight.js'
import {prepareSelection} from './picking.js'
import {collarLength} from './limen-drive.js'
import {hullPose,shroudZero,fixtures,optic,nozzles,ternPulse,autoFocus} from './tern-drive.js'
import {flare} from './rig.js'

// Preserve the old low-poly visitor on launch and docking. Its origin
// is the launch pad, so translate before applying the Tern camera rig.
function lowDetail(scene,lift,seal){
 if(!lift)return null
 const hull=new T.Group()
 hull.name='TERN 35 · compact'
 hull.matrixAutoUpdate=false
 hull.matrix.copy(hullPose)
 const cargo=lift.clone()
 cargo.rotation.set(-Math.PI/2,0,0)
 cargo.position.set(0,0,shroudZero)
 cargo.visible=true
 hull.add(cargo)
 if(seal){
    const collar=seal.clone()
    collar.position.set(0,0,0)
    hull.add(collar)
 }
 hull.visible=false
 scene.add(hull)
 return {hull,batches:{},valves:[],compact:true,update(d){
    const changed=hull.visible!==!!d.tern
    hull.visible=!!d.tern
    return changed
 }}
}

// One set of buffers moves between rocket frame, free-flight camera rig
// and LIMEN. Never parent a second copy of the passive seal to the visitor.
export function ternRig(scene,source,ship,asset,texture){
 const lift=source.getObjectByName('Cargo')
 const train=ship.visitor,seal=ship.limen?.parts.Saddle.batch
 const mount=fixtures()
 if(!train||!asset||!seal||!lift||Object.keys(mount).some(k=>!asset.getObjectByName('Tern'+k)))return lowDetail(scene,lift,seal)
 const hull=new T.Group()
 hull.name='TERN 35 · cargo frame'
 hull.matrixAutoUpdate=false
 const batches={}
 const surface=ship.batches.Armor.batch.material
 for(const [key,places] of Object.entries(mount)){
    const node=asset.getObjectByName('Tern'+key)
    const g=packPart(node),n=places.length
    const status=new T.InstancedBufferAttribute(new Float32Array(n*2).fill(1),2)
    for(let i=0;i<n;i++)status.setX(i,key==='Glass'?37:36)
    g.setAttribute('status',status)
    const batch=new T.InstancedMesh(g,surface,n)
    batch.name=node.name
    batch.userData.system='cargo'
    batch.castShadow=batch.receiveShadow=true
    batch.frustumCulled=false
    if(key==='Glass')batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
    places.forEach((place,i)=>batch.setMatrixAt(i,place))
    hull.add(batch)
    batches[key]={batch}
 }
 prepareSelection(batches)
 lift.visible=train.cargo.visible=false
 seal.position.z=0
 hull.add(seal)
 const glass=batches.Glass.batch
 const active=new T.Group()
 hull.add(active)
 // Cold gas is mostly invisible in vacuum. The navigator displays the
 // active cones as a faint diagnostic overlay locked to the nozzle plane.
 const nozzleGeo=new T.CylinderGeometry(.131,.644,2.19,24,1,true)
 const direction=new T.Vector3(0,-1,0)
 const valves=nozzles().map((j,id)=>{
    const material=new T.ShaderMaterial({
     uniforms:{throttle:{value:0}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
     vertexShader:'varying vec2 st; void main(){st=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
     fragmentShader:`uniform float throttle; varying vec2 st;
      void main(){
        float fall=pow(st.y,5.26)*(.48+.52*st.y);
        gl_FragColor=vec4(.18,.57,1.,throttle*.142*fall);
      }`
    })
    const cone=new T.Mesh(nozzleGeo,material)
    cone.position.copy(j.at).addScaledVector(j.axis,1.095)
    cone.quaternion.setFromUnitVectors(direction,j.axis)
    active.add(cone)
    const point=j.at.clone().addScaledVector(j.axis,.067)
    const sprite=flare(active,texture,0x94cfff,1.73,...point.toArray())
    return {...j,cone,sprite,id}
 })
 const install=new T.Matrix4().makeRotationX(Math.PI/2)
 const connect=new T.Matrix4().makeTranslation(0,0,-collarLength)
 scene.add(hull)
 hull.visible=false
 let depth=null,prev=scene
 function update(d){
   const flight=d.view==='launch',near=!!d.limen||d.view==='rendezvous',k=d.tern
   const frame=k?.frame
   const parent=flight?lift.parent:near?train.vessel:scene
   const visible=!!k||flight&&d.launch.time>=21.65||near
   const changed=prev!==parent||hull.visible!==visible
   if(prev!==parent){parent.add(hull);prev=parent}
   hull.visible=visible
   if(!hull.visible)return changed
   if(flight)install.setPosition(0,shroudZero+lift.position.y,0)
   hull.matrix.copy(flight?install:near?connect:hullPose)
   hull.matrixWorldNeedsUpdate=true
   const focus=k?autoFocus(frame):near?.043:.123
   const moving=depth!==focus
   if(moving){
      depth=focus
      optic(depth).forEach((matrix,i)=>glass.setMatrixAt(i,matrix))
      glass.instanceMatrix.needsUpdate=true
      glass.boundingSphere=null
   }
   const trim=d.limen?.trim
   active.visible=!!(k||trim)
   if(active.visible)for(const jet of valves){
      const power=k?ternPulse(frame,jet.name):trim.burns[jet.id]
      jet.sprite.visible=jet.cone.visible=power>0
      jet.sprite.material.opacity=.514*power
      jet.cone.material.uniforms.throttle.value=power
   }
   return moving||changed
 }
 return {update,batches,hull,valves,seal}
}
