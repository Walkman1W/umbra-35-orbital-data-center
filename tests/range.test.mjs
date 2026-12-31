import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {joinLaunchParts,rangeSurfaces} from '../src/range.js'
import {condensationField,padWeather} from '../src/exhaust.js'
import {flightRig} from '../src/rocket.js'
import {launchState} from '../src/flight.js'
import {testRig} from '../tools/test-rig.mjs'
const data=fs.readFileSync('public/models/aurora.glb')
const asset=(await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')).scene
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b)
const root=()=>asset.clone(true)
test('all thirteen launch assemblies preserve the exact geometry, triangle order and local normals of the Blender export',()=>{
 const r=root()
 const group='Gantry Service0 Service1 Service2 Apron Breakwater Cryogenic Core ShroudL ShroudR Upper SideL SideR'.split(' ')
 let vertices=0
 for(const name of group){
   const node=r.getObjectByName(name)
   const sources=node.children.slice()
   const merged=joinLaunchParts(node,new T.MeshStandardMaterial())
   assert.ok(merged,name)
   assert.ok(merged.castShadow&&merged.receiveShadow)
   const g=merged.geometry
   let j=0,i=0
   for(const m of sources){
     const f=m.geometry
     for(let p=0;p<f.index.count;p++){
       if(i+f.index.getX(p)!==g.index.getX(j++))assert.fail('corner order '+name+' '+p)
     }
     for(let k=0;k<f.attributes.position.count;k++,i++){
       for(const attr of ['position','normal']){
         const a=f.attributes[attr],b=g.attributes[attr]
         if(a.getX(k)!==b.getX(i)||a.getY(k)!==b.getY(i)||a.getZ(k)!==b.getZ(i))assert.fail(attr+' differs for '+name+' '+k)
       }
       if(Math.abs(g.attributes.treatment.getX(i)-m.material.roughness)>.0021||
          Math.abs(g.attributes.treatment.getY(i)-m.material.metalness)>.0021)assert.fail('surface finish '+name)
     }
   }
   assert.equal(j,g.index.count)
   assert.equal(i,g.attributes.position.count)
   vertices+=i
 }
 assert.ok(vertices>100000)
 const node=new T.Group(),mesh=new T.Mesh(new T.BoxGeometry())
 mesh.position.y=5;node.add(mesh)
 assert.equal(joinLaunchParts(node,new T.MeshStandardMaterial()),undefined)
 assert.equal(node.children[0],mesh)
})
test('rain reflection mirrors an asymmetric camera and restores lights, road, clipping planes and target even after a failed pass',()=>{
 const scene=root(),draw=rangeSurfaces(scene),cam=new T.PerspectiveCamera(37.4,16/9,.2,1200)
 const road=scene.getObjectByName('Breakwater'),pad=scene.getObjectByName('Pad')
 cam.position.set(2.2,2.4,54.3);cam.lookAt(-4,1,1)
 cam.setViewOffset(1280,720,87,-5,1280,720)
 const lights=[{visible:false},{visible:true}]
 const target={},planes=[]
 let runs=0,failure=false
 const renderer={
   active:target,clippingPlanes:planes,getRenderTarget(){return this.active},
   setRenderTarget(val){this.active=val},info:{render:{calls:10,triangles:20}},
   render(model,mirror){
     runs++
     assert.equal(scene,model)
     assert.equal(road.visible,false)
     assert.ok(lights.every(l=>!l.visible))
     assert.notEqual(this.clippingPlanes,planes)
     assert.ok(this.active.isWebGLRenderTarget)
     near(mirror.position.y,(pad.position.y-8.14)*2-cam.position.y)
     near(mirror.getWorldDirection(new T.Vector3()).y,-cam.getWorldDirection(new T.Vector3()).y)
     assert.ok(mirror.projectionMatrix.equals(cam.projectionMatrix))
     if(failure)throw Error('interrupted')
   }
 }
 const reflect=(q=2)=>draw.reflect(scene,renderer,cam,lights,q)
 draw(-1,0);reflect(0);assert.equal(runs,0)
 draw(1.63,1);reflect();assert.equal(runs,0)
 draw(.12,.74);assert.deepEqual(reflect(),{calls:10,triangles:20})
 assert.equal(runs,1);assert.ok(road.visible)
 road.visible=false;failure=true;assert.throws(()=>reflect(1),/interrupted/)
 assert.equal(road.visible,false)
 assert.deepEqual(lights.map(l=>l.visible),[false,true])
 assert.equal(renderer.active,target);assert.equal(renderer.clippingPlanes,planes)
 cam.position.y=-120;reflect();assert.equal(runs,2)
})
test('seeded steam, trench and vapour collar expire, remain finite and fit both instance budgets',()=>{
 const tex=condensationField()
 assert.deepEqual(tex,condensationField());assert.equal(tex.length,192*192*4)
 const pad=new T.Group(),body=new T.Group(),eye=new T.Vector3(22,49,104)
 const step=padWeather(pad,body),p=pad.children[0],b=body.children[0]
 for(const q of [0,2]){
   for(let i=-30;i<=140;i++){
     const t=i/10
     step(t,t+3,.88,eye,q)
     for(const m of [p,b]){
       const g=m.geometry,n=g.instanceCount
       assert.equal(m.visible,n>0)
       assert.ok(n>=0&&n<=(m===p?195:142))
       for(const a of [g.attributes.puff,g.attributes.shade]){
         assert.ok(a.array.subarray(0,n*4).every(Number.isFinite))
       }
     }
     if(t<-.63||t>=5.51)assert.ok(!p.visible)
     if(t<=-2||t===3.4)assert.ok(b.visible)
     if(t>=13)assert.ok(!b.visible)
   }
 }
 step(.98,3.98,1,eye,0)
 const low=p.geometry.instanceCount
 step(.98,3.98,1,eye,2)
 assert.ok(low>0&&low<p.geometry.instanceCount)
})
test('wide, trench and vehicle cameras survive ignition, separation, cutoff and release for portrait and landscape',()=>{
 const scene=new T.Scene(),r=root(),launch=launchState()
 const fly=flightRig(scene,r,new T.Texture(),{plates:{coast:new T.Texture()}})
 for(const aspect of [16/9,2.33,4/3,1,.462,.375])for(const launchView of [0,1,2]){
   for(const t of [-3,-.68,0,1.29,2.999,3,3.35,5.4,10.99,11.01,14,16.5,17.49,17.51,19,21.99,22.01,25.1,27.6,28,29]){
     Object.assign(launch,{time:t,stage:t<11?0:t<17.5?1:t<22?2:t<28?3:4})
     const frame=fly({view:'launch',launch,launchView,quality:2},Math.max(0,t-28),t+3,aspect,aspect<1.04)
     assert.ok([...frame.pos.toArray(),...frame.look.toArray()].every(Number.isFinite))
     assert.ok(frame.pos.distanceTo(frame.look)>12)
     assert.equal(frame.near,launchView===1&&t<3)
     for(const [name,flag] of Object.entries({SideL:t<16.45,SideR:t<16.45,Core:t<21.5,ShroudL:t<27.33,Pad:t<5.4})){
       assert.equal(r.getObjectByName(name).visible,flag,name+' '+t)
     }
   }
 }
 assert.ok(r.getObjectByName('Cargo').position.y>4)
 assert.equal(fly({view:'map'}),null)
 assert.equal(r.visible,false)
})
test('camera key bindings and cockpit control cycle the launch views without disturbing the burn',()=>{
 const u=testRig({start:''}),{press,key,advance,inspect}=u
 press('start','ignite')
 advance(.5)
 assert.equal(inspect().launchView,0)
 key('KeyV');assert.equal(inspect().launchView,1)
 key('KeyC');assert.equal(inspect().launchView,2)
 press('rangeCam');assert.equal(inspect().launchView,0)
 near(inspect().launch.time,-2.5);assert.ok(inspect().launch.go)
 assert.deepEqual(u.errors,[])
})
