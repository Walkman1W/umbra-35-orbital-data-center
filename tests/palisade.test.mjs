import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {palisadeRig} from '../src/palisade-rig.js'
import {testRig} from '../tools/test-rig.mjs'
import {plateFrame,plateShot,plateTrack,plateStills} from '../src/palisade-shots.js'
import {latchPose,devices,mountPoint,tangents} from '../src/palisade-frame.js'
import {survey} from '../tools/palisade-fit.mjs'
const near=(x,y,e=1e-6)=>assert.ok(Math.abs(x-y)<e,'expected '+y+' got '+x)
test('PALISADE · distinct lift, advance and turn with a clear recovery gate',()=>{
 for(let f=1;f<=720;f+=.125){
   const {level,turn}=plateTrack(f)
   assert.ok(level>=0&&level<=3)
   for(const u of turn){
      assert.ok(u>=0&&u<=1)
      if(u>0)near(level,0)
      const p=latchPose(u)
      if(p.angle<58*Math.PI/180-1e-9)near(p.slide,.026)
      if(p.slide>0)near(p.lift,.013)
   }
 }
 near(latchPose(0).angle,58*Math.PI/180)
 near(latchPose(1).angle,0)
 assert.deepEqual(plateTrack(395),{turn:[1,1],level:0})
 assert.deepEqual(plateTrack(720),{turn:[0,0],level:3})
})
test('PALISADE · registration keeps the foreground and discloses the failed distant fit',()=>{
 const q=survey()
 assert.ok(q.collar.camera.fit.rms<q.collar.manual.fit.rms)
 assert.ok(q.collar.camera.held.rms<q.collar.manual.held.rms+4)
 assert.ok(q.service.camera.held.rms>q.service.manual.held.rms+4)
 assert.ok(q.collar.camera.safety>.319)
})
test('PALISADE · independent angular axes and real rigid meshes, passive fallback',async()=>{
 const u=await readFile('public/models/palisade.glb')
 assert.ok(u.length<5*1024*1024)
 const {scene}=await new GLTFLoader().parseAsync(u.buffer.slice(u.byteOffset,u.byteOffset+u.length),'')
 const ship={root:new T.Group(),batches:{Array:{batch:{material:new T.MeshStandardMaterial()}},Port:{batch:{visible:true}}}}
 assert.equal(palisadeRig(ship,null),null)
 const r=palisadeRig(ship,scene)
 assert.equal(scene.children.length,8)
 assert.equal(Object.keys(r.batches).length,8)
 for(const q of Object.values(r.batches)){
   const g=q.batch.geometry
   const a=g.getAttribute('coating')
   let lo=255
   for(let j=0;j<a.count;j++)lo=Math.min(lo,a.array[j*4+3])
   assert.ok(lo>0&&lo<255||q===r.batches.Signal)
 }
 const m=new T.Matrix4()
 for(const a of [0,.11,.2,.25,.44,.73,.92,1]){
   const turn=[a,1-a]
   r.drive({turn,level:a*3})
   for(let j=0;j<2;j++){
     const q=latchPose(turn[j]),[x,y,z]=devices[j]
     r.batches.Lock.batch.getMatrixAt(j,m)
     near(m.determinant(),1)
     near(m.elements[13],y+q.slide)
     const axis=new T.Vector3(0,1,0)
     near(axis.clone().transformDirection(m).distanceTo(axis),0)
     r.batches[j?'Cold':'Hot'].batch.getMatrixAt(0,m)
     near(Math.hypot(m.elements[12]-x,m.elements[14]-z),q.lift)
   }
   const bars=r.batches.Signal.status
   near([0,1,2].reduce((sum,k)=>sum+bars.getY(k),0),3*a)
 }
 ship.batches.Port.batch.visible=false
 r.update({},{position:mountPoint(0,0,5)})
 assert.equal(r.root.visible,false)
})
test('PALISADE · eight rail views are external and every macro is on the open side',()=>{
 for(const aspect of [16/9,.462,1,.563,2.17]){
   for(let frame=1;frame<=720;frame++){
     const {palisade}=plateFrame({frame,rail:true})
     const {pos,look,fov}=plateShot(palisade,aspect,true)
     assert.ok(fov>15&&fov<60)
     assert.ok(pos.distanceTo(look)>.48)
     if(palisade.camera>0&&palisade.camera<7)assert.ok(pos.dot(tangents[2])>6.366)
   }
 }
})
test('PALISADE · travel from sunrise to service film, orbit photos and back in two languages',()=>{
 for(const lang of ['zh','en']){
   const rig=testRig({start:'#sunrise',save:{lang}})
   const {key,press,inspect,actions,input,advance}=rig
   press('dawnShot:collar')
   assert.ok(actions().includes('palisade'))
   key('KeyO')
   assert.equal(rig.location.hash,'#palisade')
   assert.ok(!actions().includes('kiteFleet'))
   assert.equal(inspect().palisade.frame,123)
   for(const [i,f] of plateStills.entries()){
      key('Digit'+(i+1))
      assert.equal(inspect().palisade.frame,f)
      assert.equal(inspect().palisade.camera,i)
   }
   key('KeyC');advance(.41);key('Space')
   assert.ok(inspect().palisade.rail)
   input('kiteClock',392)
   assert.equal(inspect().palisade.camera,4)
   key('BracketLeft')
   assert.equal(inspect().palisade.frame,391)
   key('KeyP')
   assert.ok(actions().includes('shoot'))
   key('Escape')
   key('KeyK')
   assert.equal(inspect().view,'sunrise')
   assert.equal(inspect().focus,'collar')
   assert.equal(inspect().palisade,undefined)
   assert.deepEqual(rig.errors,[])
 }
})
