import * as T from 'three'
import {limenRig} from './limen-rig.js'
import {capture,limenTrack,collarLength} from './limen-drive.js'
import {nose} from './firstlight.js'
import {mix, ramp} from './flight.js'
import {vec,flare} from './rig.js'
import {dockRead} from './rendezvous.js'
import {nozzles} from './tern-drive.js'

// In Blender the forward seal is 60 m above the launch origin. Rotate into
// the station frame and use the seal itself as the rendezvous reference.
export function contact(scene,source,glow,ship=null,kit=null){
  const root=new T.Group()
  const advanced=ship&&kit
  root.name='Docking station'
  if(advanced)ship.root.add(root)
  else scene.add(root)
  const port=source.getObjectByName('DockRing')
  const vessel=new T.Group()
  const cargo=source.getObjectByName('Cargo').clone()
  root.add(vessel)
  // The low-detail collar shares the launch GLB but never flies on
  // the rocket. Reparent it even if the articulated kit takes its place.
  root.add(port)
  port.visible=!advanced
  const end=32.845
  port.rotation.x=Math.PI/2
  port.position.z=end
  vessel.add(cargo)
  cargo.rotation.x=-Math.PI/2
  cargo.position.z=60
  const stage=advanced?ship.limen=limenRig(root,vessel,ship,kit):null
  ship&&(ship.visitor={vessel,cargo})
  const pins=[],jets=[]
  const shape=new T.ConeGeometry(.38,2.14,12,1,true)
  if(!stage){
  // Low-detail fallback if the articulated model is unavailable.
  const strut=new T.MeshStandardMaterial({color:0x8397ac,metalness:.82,roughness:.31})
  const gold=new T.MeshStandardMaterial({color:0xd38a43,metalness:.68,roughness:.39})
  const pin=new T.BoxGeometry(.129,.256,.71)
  const head=new T.BoxGeometry(.253,.274,.142)
  // The rim has three guide petals. Locking hooks pass through the gaps.
  for(let j=0;j<3;j++){
    const a=j*Math.PI*2/3
    const hinge=new T.Group()
    hinge.rotation.z=a
    hinge.position.set(Math.cos(a)*2.05,Math.sin(a)*2.05,end-.525)
    root.add(hinge)
    const bar=new T.Mesh(pin,strut)
    const claw=new T.Mesh(head,gold)
    bar.position.z=.36
    claw.position.set(-.066,0,.75)
    const lever=new T.Group()
    lever.add(bar,claw)
    hinge.add(lever)
    pins.push(lever)
  }
  // The adapter's back flange is 2.36 m behind the seal. Six radial
  // tie rods bridge the 2.39 m flange and the inner structural hoop.
  const tie=new T.CylinderGeometry(.102,.13,1,10)
  for(let j=0;j<6;j++){
    const a=(j+.5)*Math.PI/3
    const point=(radius,z)=>vec(Math.cos(a)*radius,Math.sin(a)*radius,end+z)
    const outside=point(3.387,-1.316)
    for(const start of [point(2.26,-.765),point(2.178,-2.081)]){
      const link=new T.Mesh(tie,strut)
      link.position.lerpVectors(start,outside,.5)
      link.scale.y=start.distanceTo(outside)
      link.quaternion.setFromUnitVectors(vec(0,1,0),outside.clone().sub(start).normalize())
      link.castShadow=link.receiveShadow=true
      root.add(link)
    }
    const fix=new T.Mesh(head,gold)
    fix.position.copy(outside)
    fix.rotation.z=a
    root.add(fix)
  }
  }
  const markers=[]
  for(let j=0;j<12;j++){
    const a=j*Math.PI/6,x=Math.cos(a),y=Math.sin(a)
    markers.push(stage?flare(stage.head,glow,0x70dcff,.634,x*2.234,y*2.234,-.043):flare(root,glow,0x70dcff,1.55,x*2.43,y*2.43,end-1.02))
    markers.push(flare(vessel,glow,0x6bdffa,1.51,x*2.85,y*2.85,1.483))
  }
  // Axisymmetric cold gas jets with an additive, tapered blue core.
  function nozzle(name,p,axis){
    const plume=new T.Mesh(shape,new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      side:T.DoubleSide,forceSinglePass:true,
      vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 st;void main(){gl_FragColor=vec4(.22,.53,.97,st.y*st.y*.42);}'
    }))
    plume.position.copy(p).addScaledVector(axis,1.06)
    plume.quaternion.setFromUnitVectors(vec(0,-1,0),axis)
    const sprite=flare(vessel,glow,0x92c6ff,2.36,...p.toArray())
    vessel.add(plume)
    jets.push({plume,sprite,name})
  }
  for(const j of nozzles()){
    nozzle(j.name,j.at.add(vec(0,0,-collarLength)),j.axis)
  }
  const glowInside=new T.PointLight(0xffb168,0,6,1.35)
  root.add(glowInside)
  glowInside.position.set(-.74,.67,end+.18)
  const pos=vec(),look=vec()
  root.visible=false
  return (d,t,aspect,portrait,photography,margin=1)=>{
    const program=d.limen
    const s=d.rendezvous
    root.visible=!!program||d.view==='rendezvous'
    if(!root.visible)return
    vessel.visible=!program||program.camera>=4
    if(program){
      const u=program.command??limenTrack(program.frame)
      if(stage)stage.update(u)
      else{
        vessel.rotation.set(u.shipRX??0,u.shipRY??0,0)
        vessel.position.set(u.shipX,u.shipY,end+u.gap+.071)
      }
      const trim=program.trim
      for(const [i,m] of markers.entries()){
         m.visible=!!trim&&i%2===0
         if(!m.visible)continue
         m.material.color.setHex(trim.signal<0?0xff4f1b:trim.signal?0x4fffca:0x7ccfff)
         m.material.opacity=trim.signal?.84:.331
      }
      for(const [i,{plume,sprite}] of jets.entries()){
         const value=trim&&ship?.tern?.compact?trim.burns[i]:0
         plume.visible=sprite.visible=value>0
         sprite.material.opacity=value*.55
      }
      glowInside.intensity=trim?.stage?2.15:0
      return
    }
    if(!stage)vessel.rotation.set(0,0,0)
    const toward=ramp(0,.73,s.action)
    const state=stage&&capture(s)
    const gap=state?state.gap:mix(s.gap,.071,toward)
    if(stage)stage.update(state)
    else vessel.position.set(s.x*(1-toward),s.y*(1-toward),end+gap)
    for(const o of pins)o.rotation.y=mix(.56,-.21,ramp(.66,.98,s.action))
    const ready=dockRead(s).ready
    markers.forEach((m,j)=>{
      m.visible=true
      m.material.color.setHex(s.miss?0xff4c1b:ready?0x5affc6:0x71cdff)
      m.material.opacity=ready?.97:.38+.52*Math.cos(t*2.4+.25*j)**6
    })
    glowInside.intensity=1.2+2.46*ramp(0,1.6,gap)
    for(const {plume,sprite,name} of jets){
      const on=s.go&&!s.miss&&(name==='brake'?s.brake&&s.v>.181:name==='thrust'?!s.brake&&s.v<.819:s.jet===name&&s.spark>0)
      plume.visible=sprite.visible=on
      sprite.material.opacity=.68+.19*Math.sin(t*39.7)
    }
    if(!d.tracking||photography)return
    const close=d.reduce?0:ramp(7.4,.15,gap)
    const gate=state?nose+state.z: end
    look.set(0,.05,gate+gap*.5+mix(4.81+(stage?collarLength*.5:0),.11,close))
    const width=portrait?aspect*.94:Math.max(.76,aspect*.58)
    const field=Math.max((gap+mix(21.6,8.62,close))/width,portrait?33:mix(24,9.55,close))*(portrait?1:mix(margin,1,close))
    pos.set(-1,.291-.135*close,-.292+.151*close).setLength(field/(2*Math.tan(19*Math.PI/180))).add(look)
    return {pos,look}
  }
}
