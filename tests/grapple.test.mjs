import {strict as assert} from 'node:assert'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {testRig} from '../tools/test-rig.mjs'
import {study} from '../tools/seat-study.mjs'
import {armState,nextArm} from '../src/flight.js'
import {newSlide,strokeStep,suggestion,masses,change,predictStop,seated,catchLoad,resumeSlide,rateGrade,manipulator,stroke,armStations,anchor} from '../src/seating.js'
import {grappleRig,armLens} from '../src/grip-rig.js'
import {packPart} from '../src/firstlight.js'
import {vec,fitArm} from '../src/rig.js'

const eps=1e-5
const near=(a,b,e=eps)=>assert.ok(Math.abs(a-b)<e,a+' differs from '+b)
const same=(a,b,e=eps)=>near(a.distanceTo(b),0,e)
const load=async name=>{
 const b=readFileSync('public/models/'+name+'.glb')
 return (await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')).scene
}
test('braking, reversing and uneven time steps agree with analytic trajectories for each load',()=>{
 const proof=study()
 assert.equal(proof.cases,5040)
 assert.equal(proof.stops,4994)
 for(const x of Object.values(proof.manual)){
   assert.equal(x.length,4)
   assert.ok(x.every(k=>k.taps===3))
 }
})
test('guard retract, stroke limit, exact pilot window and the mechanical interlock',()=>{
 for(const item in masses){
   const s=newSlide()
   strokeStep(s,item,.7)
   assert.equal(s.gap,stroke)
   assert.equal(change(s,5),false)
   change(s,3);strokeStep(s,item,.25)
   assert.equal(s.go,false)
   assert.equal(s.gap,stroke)
   change(s,2);strokeStep(s,item,.004)
   assert.equal(s.elapsed,1)
   strokeStep(s,item,7.333)
   assert.ok(s.guard&&!s.go&&s.stops===1&&s.gap===0)
   assert.equal(suggestion(s,item),3)
   assert.equal(change(s,1),false)
   assert.equal(catchLoad(s),false)
   change(s,3);strokeStep(s,item,.30)
   assert.ok(s.guard)
   assert.equal(change(s,0),false)
   strokeStep(s,item,.24)
   assert.ok(!s.guard)
   assert.ok(predictStop(s,item)>s.gap)
   change(s,1)
   for(let i=0;i<660&&predictStop(s,item)>.0201;i++)strokeStep(s,item,1/120)
   assert.equal(catchLoad(s),false)
   change(s,0)
   assert.equal(catchLoad(s),false)
   strokeStep(s,item,.20)
   assert.ok(seated(s)&&catchLoad(s))
   assert.equal(catchLoad(s),false)
   assert.equal(rateGrade(s),1)
   assert.equal(change(s,3),false)
 }
 for(const mm of [12,12.99,13,14,17,17.9999,18,20,22,22.01,26,27,27.001,28]){
   const s={...newSlide(),gap:mm/1000}
   const ok=mm>=13&&mm<=27
   assert.equal(catchLoad(s),ok)
   assert.equal(rateGrade(s),ok?(mm>=18&&mm<=22?3:2):0)
 }
})
test('storage keeps plausible stroke states stopped, rejects malformed data and forged off-centre receipts',()=>{
 for(const record of [null,5,{},'hi',{...newSlide(),gap:4},{...newSlide(),gap:-1},{...newSlide(),v:NaN},{...newSlide(),v:.561},{...newSlide(),gear:-2}])assert.equal(resumeSlide(record),null)
 const current={...newSlide(),v:.022,gear:1,success:true,go:true,slow:true,elapsed:9908}
 const s=resumeSlide(current)
 assert.ok(!s.success&&s.slow&&!s.go)
 const rig=testRig({start:'#grapple',save:{arm:{...armState(),installed:['ai'],item:'laser',slide:current,landed:[{gap:.56,success:true}],action:1,locked:true}}})
 assert.equal(rig.inspect().arm.slide,null)
 assert.ok(!rig.inspect().arm.locked)
 assert.deepEqual([...rig.inspect().arm.landed],[null])
})
test('Blender grip, rails, bearings, shafts, couplers and all cartridge types follow the same keyed frame',async()=>{
 const [frame,art]=await Promise.all([load('arm'),load('grip')])
 const rig=grappleRig(new T.Group(),frame,art,new T.Texture(),new T.MeshBasicMaterial(),packPart)
 const unit=id=>rig.batch.get(id).unit
 const matrix=(id,n=0)=>{
   const obj=unit(id),m=new T.Matrix4()
   assert.ok(obj.visible&&obj.count>n&&obj.count<=obj.instanceMatrix.count)
   obj.getMatrixAt(n,m)
   near(m.determinant(),1)
   return m
 }
 const pos=(id,n=0)=>new T.Vector3().setFromMatrixPosition(matrix(id,n))
 const kit={cell:'CellKit',cool:'PumpKit',laser:'LinkKit'}
 const A=vec(...anchor)
 for(const item of Object.keys(masses)){
   const installed=item==='ai'?[]:['ai'],i=installed.length
   const op={...armState(),installed,item}
   const aim=(x,z,yaw,action=0,slide=null)=>{
     Object.assign(op,{x,z,yaw,action,locked:action>0,slide})
     rig({view:'arm',arm:op,racks:installed,armEye:2},6,.017)
     const q=manipulator(op)
     const grip=pos('Drive'),mid=pos('SparB'),base=pos('SparA')
     same(base,A)
     same(grip,vec(q.x,q.y,q.z))
     same(grip,pos('Index'));same(grip,pos('Trunnion'))
     same(vec(0,6.25,0).applyMatrix4(matrix('SparA')),mid)
     same(vec(0,6.2,0).applyMatrix4(matrix('SparB')),grip)
     same(pos('Anvil',i),vec(q.x,q.height,q.z))
     same(pos('Anvil',i),pos('Payload',i))
     if(i)same(pos(kit[item]),pos('Payload',i))
     if(i)same(pos('Payload',0),vec(0,3.125,10.38))
     assert.equal(unit('Dog').count,12)
     for(const sign of [-1,1]){
       const m=matrix('Drive').invert().multiply(matrix(sign<0?'HookL':'HookR'))
       same(new T.Vector3().setFromMatrixPosition(m),vec(.644*sign,-.66,0))
       near(Math.atan2(m.elements[1],m.elements[0]),.371*q.opening*sign)
       for(let n=0;n<2;n++){
         const dog=pos('Dog',4*i+(sign+1)+n)
         near(dog.x,sign*(2.336-.12*q.lock))
         near(dog.y,2.96+.383);near(dog.z,armStations[i]+(n?-1:1)*.524)
       }
     }
     if(q.opening>0)assert.equal(q.lock,1)
     if(q.lift>0)assert.equal(q.opening,1)
     if(action>.63)near(q.height,3.125)
   }
   for(const x of [-1.96,0,1.96])for(const z of [-1.96,0,1.96])for(const yaw of [-90,-30,0,15,90])aim(x,z,yaw)
   for(const gap of [.013,.02,.027,.08,.4,2.525])aim(0,0,0,0,{...newSlide(),gap})
   for(let n=0;n<=360;n++)aim(0,0,0,n/360)
   for(const ar of [320/568,375/812,1,16/9,21/9])for(let eye=1;eye<=5;eye++){
     const cam=armLens(op,eye,ar,{clean:false,freeWidth:ar>1?.61:1,freeHeight:ar<1?.46:1})
     assert.ok(cam.fov>15&&cam.fov<110&&cam.look.distanceTo(cam.pos)>.6)
   }
   nextArm(op)
   rig({view:'arm',arm:op,racks:installed},9,.1)
   same(pos('Anvil',i),vec(0,3.125,armStations[i]))
 }
})
test('original low-detail arm remains operable, including a manual stroke',async()=>{
 const group=new T.Group()
 const rig=fitArm(group,await load('arm'),new T.Texture())
 const op={...armState(),x:0,z:0,yaw:0,slide:{...newSlide(),gap:.05}}
 rig({view:'arm',arm:op,racks:[]},1,.1)
 near(group.getObjectByName('Crate').position.y,3.175)
 near(group.getObjectByName('Chuck').position.y,5.975)
})
test('English keyboard pilot can brake, suspend, restore graphics, reload, retry and go to Chapter 5',()=>{
 let r=testRig({start:'#grapple',save:{lang:'en'}})
 assert.equal(r.inspect().armEye,1)
 r.key('KeyF')
 assert.equal(r.inspect().arm.slide,null)
 for(let i=2;i<=7;i++){r.key('KeyV');assert.equal(r.inspect().armEye,i%6)}
 r.press('center','turn:1','turn:1')
 r.key('KeyF');assert.equal(r.inspect().armEye,2)
 r.key('KeyB');r.key('KeyF');r.key('Digit2')
 r.advance(4)
 const first=r.inspect().arm.slide
 assert.ok(first.help&&first.slow)
 assert.equal(first.elapsed,120)
 r.key('Space');r.key('KeyX');r.advance(3)
 assert.equal(first.elapsed,150)
 r.key('KeyE');r.key('KeyA');r.key('KeyQ')
 assert.deepEqual([r.inspect().arm.locked,r.inspect().arm.x,r.inspect().arm.yaw],[false,0,0])
 r.key('KeyF');r.key('Space')
 r.display('lost');r.advance(1.2);r.key('Digit3')
 assert.equal(first.elapsed,150)
 r.display('restored');r.response();r.advance(2.75)
 assert.equal(first.elapsed,480)
 r.key('Digit1')
 const save=r.read()
 assert.ok(save.arm.slide.go)
 r=testRig({start:'#grapple',save})
 assert.equal(r.inspect().armEye,2)
 assert.equal(r.inspect().arm.slide.go,false)
 r.advance(3)
 assert.equal(r.inspect().arm.slide.elapsed,480)
 r.key('Space');r.advance(12.4);r.key('Digit0');r.advance(.2)
 assert.match(r.text(),/Stopped in the green band/)
 r.key('KeyE');r.advance(1.9);r.key('KeyR')
 assert.ok(r.inspect().arm.locked&&r.inspect().arm.slide.success)
 r.advance(1.7)
 assert.match(r.text(),/Soft seat.+0.7 mm.+◆◆◆/)
 assert.equal(r.inspect().armEye,0)
 r.press('fit:laser','center','turn:-1','turn:-1','turn:-1','seatManual','seatDrive:2')
 r.advance(7)
 assert.equal(r.inspect().arm.slide.guard,true)
 r.key('KeyR')
 assert.equal(r.inspect().arm.landed.length,1)
 r.key('Space');r.advance(4.5)
 r.press('continue')
 assert.equal(r.inspect().view,'live')
 assert.equal(r.read().live.mod,'laser')
 assert.deepEqual(r.errors,[])
})
test('Chinese pointer pilot can step, leave partially seated and inspect the reload safely',()=>{
 const r=testRig({start:'#grapple',save:{lang:'zh'}})
 r.press('center','turn:1','turn:1','seatManual','seatDrive:1','seatRun','seatStep','seatSlow')
 assert.equal(r.inspect().arm.slide.elapsed,30)
 r.press('seatRun');r.advance(1)
 r.press('home')
 assert.equal(r.read().arm.slide.go,false)
 r.route('#grapple')
 assert.match(r.text(),/精密落座/)
 assert.equal(r.inspect().arm.slide.elapsed,60)
 r.press('seatExit')
 assert.match(r.text(),/自动下放/)
 assert.deepEqual(r.errors,[])
})
