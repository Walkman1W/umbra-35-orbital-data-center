import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {testRig} from '../tools/test-rig.mjs'
import {capture,limenTrack,collarLength} from '../src/limen-drive.js'
import {ternFrame,ternShot,ternSky,ternStills} from '../src/tern-shots.js'
import {nozzles,ternPulse,fixtures,autoFocus,shroudZero,hullPose} from '../src/tern-drive.js'
import {ternRig} from '../src/tern-rig.js'
import {contact} from '../src/contact.js'
import {nose} from '../src/firstlight.js'
import {rendezvousState} from '../src/rendezvous.js'
import {sunlight} from '../src/horizon.js'
const near=(x,y,e=1e-6)=>assert.ok(Math.abs(x-y)<e,'expected '+y+' got '+x)
const at=(...v)=>new T.Vector3(...v)
const origin=mesh=>at().setFromMatrixPosition(mesh.matrixWorld)
async function load(key){
 const u=await readFile('public/models/'+key+'.glb')
 if(key==='tern')assert.ok(u.length<10*1024*1024)
 return (await new GLTFLoader().parseAsync(u.buffer.slice(u.byteOffset,u.byteOffset+u.length),'')).scene
}
test('TERN · pulse names, zero torque in balanced groups, and a centred pair on each side',()=>{
 const jets=nozzles()
 assert.equal(jets.length,24)
 const mapping={thrust:[0,0,-8],brake:[0,0,8],up:[0,2,0],down:[0,-2,0],left:[-2,0,0],right:[2,0,0]}
 const pulseZ=jets.filter(j=>j.name==='left').reduce((a,v)=>a+v.at.z/2,0)
 for(const [k,v] of Object.entries(mapping)){
   const valves=jets.filter(j=>j.name===k)
   const thrust=at(),moment=at()
   for(const j of valves){
     near(j.axis.length(),1)
     thrust.sub(j.axis)
     moment.sub(j.at.clone().sub(at(0,0,pulseZ)).cross(j.axis))
   }
   near(moment.length(),0)
   near(thrust.distanceTo(at(...v)),0)
 }
 for(let f=-5;f<=724;f+=.5){
   const active=Object.keys(mapping).map(k=>ternPulse(f,k))
   assert.ok(active.every(x=>x>=0&&x<=1))
   assert.ok(active.filter(x=>x>0).length<=1)
   assert.ok(autoFocus(f)>=.0449&&autoFocus(f)<=.1231)
 }
 for(const m of fixtures().Index){
    assert.ok(at(0,1,0).transformDirection(m).y>.7,'stencil stays upright on both sides')
 }
})
test('TERN · eight unbroken camera rails on phone, tablet and wide displays',()=>{
 for(const aspect of [320/568,390/844,360/825,1,1.35,16/9,21/9]){
    let prev
    for(let frame=1;frame<=720;frame++){
       const {tern,phase}=ternFrame({frame,rail:true})
       const {pos,look,fov}=ternShot(tern,aspect,true)
       const ray=look.clone().sub(pos)
       // In portrait the telephoto retains its horizontal field. A
       // 360 × 825 display needs a 39.12° vertical gate.
       if(tern.camera===6)near(Math.tan(fov*Math.PI/360)*aspect,Math.tan(10*Math.PI/360)*Math.max(1.772,aspect))
       assert.ok(9.99<=fov&&fov<=40&&ray.length()>2.8)
       if(prev?.camera===tern.camera){
          assert.ok(ray.angleTo(prev.ray)<.031)
          assert.ok(pos.distanceTo(prev.pos)/ray.length()<.031)
       }
       if(frame===564){
          const {frame:sky,azimuth}=ternSky(aspect)
          const dir=sunlight(sky,azimuth,phase)
          const camera=new T.PerspectiveCamera(fov,aspect,.012,100)
          camera.position.copy(pos)
          camera.lookAt(look)
          camera.updateMatrixWorld(true)
          for(const jet of nozzles()){
             const v=jet.at.applyMatrix4(hullPose).project(camera)
             assert.ok(Math.abs(v.x)<1.01&&Math.abs(v.y)<1.01,'port '+aspect+' '+v.toArray())
          }
          assert.ok(dir.angleTo(ray)<.21)
       }
       prev={camera:tern.camera,ray,pos}
    }
 }
})
async function ready(fallback=false,collar=true){
 const scene=new T.Scene(),texture=new T.Texture()
 const [flight,kit,tern]=await Promise.all([load('aurora'),collar?load('limen'):null,fallback?null:load('tern')])
 scene.add(flight)
 const ship={root:new T.Group(),batches:{Armor:{batch:{material:new T.MeshStandardMaterial()}}}}
 scene.add(ship.root)
 const dock=contact(scene,flight,texture,ship,kit)
 const stage=ternRig(scene,flight,ship,tern,texture)
 const update=d=>{
    dock(d,0,16/9,false,false)
    stage.update(d)
    scene.updateMatrixWorld(true)
 }
 return {scene,ship,stage,update,flight}
}
test('TERN · the launch vehicle, free ship and visiting vehicle share a single physical collar',async()=>{
 const {stage,ship,flight,update}=await ready()
 const {hull,batches,seal,valves}=stage
 assert.equal(Object.keys(batches).length,12)
 assert.equal(valves.length,24)
 assert.equal(seal,ship.limen.parts.Saddle.batch)
 assert.equal(seal.parent,hull)
 const lift=flight.getObjectByName('Cargo')
 assert.equal(lift.visible,false)
 assert.equal(ship.visitor.cargo.visible,false)
 update({view:'launch',launch:{time:1}})
 assert.equal(hull.visible,false)
 for(const s of [0,.002,1.5,6,9]){
    lift.position.y=s
    update({view:'launch',launch:{time:23}})
    assert.ok(hull.visible)
    assert.equal(hull.parent,lift.parent)
    near(origin(seal).distanceTo(lift.parent.localToWorld(at(0,shroudZero+s,0))),0)
 }
 const glass=new T.Matrix4()
 const sample=f=>{
    update({view:'sunrise',...ternFrame({frame:f,rail:true})})
    near(origin(seal).distanceTo(at().applyMatrix4(hullPose)),0)
    batches.Glass.batch.getMatrixAt(0,glass)
    near(glass.elements[14],.964+autoFocus(f))
    for(const jet of valves){
       near(jet.cone.material.uniforms.throttle.value,ternPulse(f,jet.name))
       assert.equal(jet.cone.visible,ternPulse(f,jet.name)>0)
    }
    return [glass.elements.slice(),valves.filter(j=>j.cone.visible).map(j=>j.name)]
 }
 const poses=[1,351,449,700,133,156,392,59,564,720,338]
 const results=poses.map(sample)
 for(const i of poses.keys())assert.deepEqual(sample(poses.at(-1-i)),results.at(-1-i))
 for(const frame of [472,651,720,532]){
    update({view:'sunrise',limen:{frame,camera:5}})
    assert.equal(hull.parent,ship.visitor.vessel)
    const k=limenTrack(frame)
    near(origin(seal).distanceTo(at(k.shipX,k.shipY,nose+k.shipZ)),0)
 }
 for(let j=0;j<=20;j++){
    const nav={...rendezvousState(),gap:.32,x:.104,y:-.095,action:j/20}
    const k=capture(nav)
    update({view:'rendezvous',rendezvous:nav})
    near(origin(seal).distanceTo(at(k.shipX,k.shipY,nose+k.shipZ)),0)
    near(origin(seal).z-origin(ship.limen.head).z,k.gap)
 }
 update({view:'deploy'})
 assert.equal(hull.visible,false)
})
test('TERN · optional assets can drop out without breaking the flight model',async()=>{
 for(const [fallback,collar] of [[true,true],[false,false],[true,false]]){
   const {stage,ship,flight,update}=await ready(fallback,collar)
   assert.ok(stage.compact)
   update({view:'sunrise',...ternFrame({frame:564,camera:6})})
   assert.equal(stage.hull.visible,true)
   assert.ok(stage.hull.getObjectByName('Cargo').visible)
   update({view:'rendezvous',rendezvous:rendezvousState()})
   assert.equal(stage.hull.visible,false)
   assert.ok(ship.visitor.cargo.visible)
   assert.ok(flight.getObjectByName('Cargo').visible)
 }
})
test('TERN · return to exact frame after a Limen visit, photo, film, controls and chapter two',()=>{
 const r=testRig({start:'#tern',save:{lang:'en'}})
 const {key,inspect,actions,press,advance,input}=r
 assert.equal(inspect().tern.frame,564)
 for(const [i,f] of ternStills.entries()){
    key('Digit'+(i+1))
    assert.equal(inspect().tern.camera,i)
    assert.equal(inspect().tern.frame,f)
 }
 press('kiteView:5')
 input('kiteClock',451)
 key('KeyJ')
 assert.equal(inspect().limen.frame,440)
 assert.equal(r.location.hash,'#limen')
 input('kiteClock',518)
 press('kiteVisitor')
 assert.equal(r.location.hash,'#tern')
 assert.equal(inspect().tern.frame,451)
 key('KeyJ')
 assert.equal(inspect().limen.frame,518)
 key('KeyJ')
 key('KeyP')
 assert.ok(actions().includes('shoot'))
 key('Escape')
 assert.equal(inspect().tern.frame,451)
 key('KeyC')
 advance(.42)
 key('Space')
 const f=inspect().tern.frame
 assert.ok(f>1&&f<15)
 key('BracketRight')
 assert.equal(Math.round(f)+1,inspect().tern.frame)
 key('KeyE')
 assert.equal(inspect().view,'rendezvous')
 assert.equal(inspect().tern,undefined)
 assert.deepEqual(r.errors,[])
})
