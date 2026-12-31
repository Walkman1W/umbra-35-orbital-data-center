import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {testRig} from '../tools/test-rig.mjs'
import {anchors,solveLimen,extended,retracted,capture,limenTrack,collarLength} from '../src/limen-drive.js'
import {limenFrame,limenShot,limenSky,limenStills} from '../src/limen-shots.js'
import {limenRig} from '../src/limen-rig.js'
import {sunlight} from '../src/horizon.js'
import {nose} from '../src/firstlight.js'
import {rad} from '../src/flight.js'
const near=(x,y,e=1e-6)=>assert.ok(Math.abs(x-y)<e,'expected '+y+' got '+x)
test('LIMEN · six independent rigid legs remain seated at and between radial limits',()=>{
 const o=new T.Vector3()
 for(let n=0;n<=420;n++){
   const k=limenTrack(1+719*(n/420))
   const mission=capture({x:.245*Math.cos(n*1.617),y:.245*Math.sin(n*1.617),gap:.32,action:(n%61)/60})
   near(mission.shipX,mission.x)
   near(mission.shipY,mission.y)
   near(mission.shipZ,mission.z+mission.gap)
   for(const v of [k,mission]){
      const {head,legs,pawls}=solveLimen(v)
      near(head.determinant(),1)
      assert.equal(pawls.length,3)
      assert.equal(legs.length,6)
      assert.ok(v.z>=retracted-1e-6&&v.z<=extended+1e-6)
      for(const [i,l] of legs.entries()){
         near(l.bore.determinant(),1)
         near(l.ram.determinant(),1)
         const a=anchors[i].tip.clone().applyMatrix4(head),b=anchors[i].base
         near(o.set(0,0,l.length).applyMatrix4(l.bore).distanceTo(b),0)
         near(o.set(0,0,-l.length).applyMatrix4(l.ram).distanceTo(a),0)
         assert.ok(l.engaged>=.17)
      }
   }
 }
})
test('LIMEN · 720-frame rails keep the principal star in view and telescope without a cut in each shot',()=>{
 for(const aspect of [320/568,390/844,412/915,1,1.25,4/3,16/9,21/9]){
    let last
    for(let f=1;f<=720;f++){
       const {limen:k,phase}=limenFrame({frame:f,rail:true})
       const {pos,look,fov}=limenShot(k,aspect,true)
       assert.ok(pos.distanceTo(look)>.672&&fov>19&&fov<72)
       if(last?.camera===k.camera){
         const ray=look.clone().sub(pos)
         assert.ok(ray.angleTo(last.ray)<.011)
         assert.ok(pos.distanceTo(last.pos)/ray.length()<.016)
         assert.ok(pos.distanceTo(last.pos)<.468,'rail discontinuity '+aspect+' '+f)
       }
       if(f===314){
          const {frame,azimuth}=limenSky(aspect)
          const s=sunlight(frame,azimuth,phase)
          const d=look.clone().sub(pos).normalize()
          const right=d.clone().cross(new T.Vector3(0,1,0)).normalize(),up=right.clone().cross(d)
          const h=Math.tan(rad*fov/2)*s.dot(d)
          const x=s.dot(right)/(aspect*h)
          assert.ok(x>0&&x<.98,'sun x '+aspect+' '+x)
          assert.ok(Math.abs(s.dot(up)/h)<.73)
       }
       last={pos,ray:look.clone().sub(pos),camera:k.camera}
    }
 }
})
test('LIMEN · imported meshes obey travelling, fixed and visiting datums, including after seek',async()=>{
 const buf=await readFile('public/models/limen.glb')
 const asset=(await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length),'')).scene
 const root=new T.Group(),vessel=new T.Group()
 root.add(vessel)
 const stage=limenRig(root,vessel,{batches:{Armor:{batch:{material:new T.MeshStandardMaterial()}}}},asset)
 assert.equal(Object.keys(stage.parts).length,8)
 const read=frame=>{
    const c=limenTrack(frame)
    stage.update(c)
    root.updateMatrixWorld(true)
    const v=new T.Vector3()
    near(v.setFromMatrixPosition(stage.head.matrixWorld).z,c.z+nose)
    const saddle=stage.parts.Saddle.batch
    near(v.setFromMatrixPosition(saddle.matrixWorld).z,c.shipZ+nose)
    near(vessel.position.z-collarLength,c.shipZ+nose)
    const {Ram,Bore,Hook}=stage.parts
    assert.equal(Ram.batch.count,6);assert.equal(Bore.batch.count,6);assert.equal(Hook.batch.count,3)
    const matrix=new T.Matrix4()
    for(let i=0;i<6;i++){
       Ram.batch.getMatrixAt(i,matrix)
       near(v.setFromMatrixPosition(matrix).distanceTo(anchors[i].base),0)
       Bore.batch.getMatrixAt(i,matrix)
       near(v.setFromMatrixPosition(matrix).distanceTo(anchors[i].tip.clone().applyMatrix4(stage.head.matrix)),0)
    }
    return JSON.stringify([stage.head.matrix.elements,stage.pose,vessel.position])
 }
 const order=[1,310,146,635,510,712,388,333,590]
 const points=order.map(read)
 for(let i=order.length-1;i>=0;i--)assert.equal(read(order[i]),points[i])
})
test('LIMEN · paired presets, film, stepping, inspection and safe exit to the original open crown',()=>{
 const rig=testRig({start:'#limen',save:{lang:'en'}})
 const {key,inspect,advance,errors,select,press}=rig
 assert.equal(inspect().limen.frame,314)
 for(const [i,f] of limenStills.entries()){
    key('Digit'+(i+1))
    assert.equal(inspect().limen.camera,i)
    assert.equal(inspect().limen.frame,f)
 }
 key('KeyC');advance(.405);key('Space')
 const f=inspect().limen.frame
 assert.ok(f>1&&f<14)
 key('BracketLeft');assert.equal(inspect().limen.frame,Math.round(f)-1)
 key('Digit7');key('KeyF');key('Space');advance(2.01);key('Space')
 near(inspect().limen.frame,649,.3)
 key('KeyK');assert.equal(rig.location.hash,'#sunrise')
 assert.equal(inspect().focus,'collar')
 assert.equal(inspect().limen,undefined)
 select('collar')
 press('limen');assert.equal(rig.location.hash,'#limen')
 assert.deepEqual(errors,[])
})
test('LIMEN · unassisted abort, assisted capture, measured seal and onward deployment',()=>{
 const a=testRig({start:'#limen',save:{lang:'en'}})
 const {key,inspect,advance,read,press,actions}=a
 press('level:1')
 assert.equal(inspect().view,'rendezvous')
 key('Space');advance(15)
 assert.equal(read().rendezvous.miss,'speed')
 near(read().rendezvous.gap,.32)
 key('Space');near(read().rendezvous.gap,11.2)
 press('dockAssist');key('Space')
 for(let i=0;i<245&&!read().rendezvous.locked;i++)advance(.1)
 assert.ok(read().rendezvous.locked)
 advance(1)
 assert.match(a.text(),/Face gap/)
 advance(1.7)
 assert.ok(actions().includes('continue'))
 press('continue')
 assert.equal(inspect().view,'deploy')
 assert.equal(inspect().extension,0)
 assert.deepEqual(a.errors,[])
})
