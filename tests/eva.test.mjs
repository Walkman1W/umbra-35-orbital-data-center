import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {evaRoot,evaPose,boltAt,gripLeft,gripRight,guardHand,hardpoint,suit,suitParts,evaToWorld} from '../src/eva-drive.js'
import {slots} from '../src/cold-rig.js'
import {evaMovie,evaShot,evaStills,evaCuts,evaCut} from '../src/eva-shots.js'
import {boltPoint} from '../src/bolt-ui.js'
import {railGate} from '../src/rail-shots.js'
import {motorSignal} from '../src/eva-motor.js'
import {boltJobs,boltPass,boltStart,boltCommand,boltTick,boltTape,boltReplay,readBolt,boltBook,predictStop,hitWindow,handMotion,shaft} from '../src/bolt-ops.js'
const near=(a,b,t=1e-9)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<t,[a,b].join(' / '))
const cmd=(s,k)=>assert.ok(boltCommand(s,k),k+' from '+s.stage)
const step=(s,n=1)=>boltTick(s,n/60)
const to=(s,p)=>{for(let n=0;n<640&&!p();n++)step(s);assert.ok(p(),s.stage)}
function seat(s){
 for(let i=Math.abs(s.x);i>0;i--)cmd(s,s.x>0?'left':'right')
 for(let j=Math.abs(s.y);j>0;j--)cmd(s,s.y>0?'down':'up')
 cmd(s,'toggle');step(s,33)
 assert.equal(s.stage,'drive');near(s.torque,s.base)
}
function pull(s){
 cmd(s,'toggle');to(s,()=>predictStop(s)>=boltPass(s).target)
 const expected=predictStop(s),p=boltPass(s)
 assert.ok(hitWindow(s))
 cmd(s,'toggle');assert.equal(s.stage,'coast')
 while(s.stage==='coast'){step(s);near(predictStop(s),expected)}
 assert.equal(s.stage,'release')
 near(s.logs.at(-1).torque,expected)
 near(s.seal[p.row],expected)
 step(s,86)
}
test('EVA · both pinned ankles, elbows, grip, head and lifeline remain constrained throughout the shot',()=>{
 const base=evaPose()
 for(let f=1;f<=720;f++){
   const v=evaMovie(f),p=evaPose(v.eva.command)
   assert.equal(Object.keys(p.meshes).length,suitParts.length)
   const length=p.tether.slice(1).reduce((a,b,j)=>a+b.distanceTo(p.tether[j]),0)
   near(length,suit.cord,.00016)
   near(p.tether[0].distanceTo(hardpoint),0);near(p.tether.at(-1).distanceTo(p.ring),0)
   for(const side of ['L','R']){
      const b=p.bones[side]
      assert.ok(b.arm.slack>0&&b.leg.slack>0)
      near(b.shoulder.distanceTo(b.elbow),suit.upper)
      near(b.elbow.distanceTo(b.wrist),suit.fore)
      near(b.hip.distanceTo(b.knee),suit.thigh)
      near(b.knee.distanceTo(b.ankle),suit.shin)
      near(p.boot[side].distanceTo(base.boot[side]),0)
      const wrist=side==='L'?gripLeft.clone().applyMatrix4(p.meshes.EvaTool):guardHand.clone().add(gripRight)
      near(b.wrist.distanceTo(wrist),0)
   }
   for(const matrix of Object.values(p.meshes))near(matrix.determinant(),1)
   assert.ok(evaCuts[evaCut(f)]<=f)
   for(const aspect of [16/9,9/16]){
     const lens=evaShot(v.eva,aspect)
     assert.ok(lens.fov>8&&lens.fov<114&&lens.pos.distanceTo(lens.look)>.068)
   }
 }
 assert.deepEqual(evaStills.map(evaCut),evaStills.map((_,i)=>i))
 near(evaRoot.determinant(),1)
})
test('EVA · both socket indicators follow the actual camera frustum and cabinet origin across layouts',()=>{
 for(let j=0;j<2;j++){
   near(boltAt(j).y,slots[1-j]-.036)
   for(const [w,h] of [[1280,720],[1440,900],[874,590],[820,1180],[568,320],[390,844],[320,568]]){
     const gate=railGate(w,h),s=boltStart(j)
     for(let eye=0;eye<10;eye++){
       const aim=boltPoint({},s,w,h,eye)
       const q=evaShot({command:handMotion(s),camera:eye,live:true,steady:true},w/h,false,w,h)
       const cam=new T.PerspectiveCamera(q.fov,w/h,.006,460)
       cam.position.copy(q.pos);cam.lookAt(q.look);cam.setViewOffset(w,h,-gate.x,-gate.y,w,h)
       cam.updateMatrixWorld()
       const v=evaToWorld(boltAt(j)).project(cam)
       near((v.x+1)*.5*w,aim.x,1e-5)
       near((1-v.y)*.5*h,aim.y,1e-5)
     }
   }
 }
})
test('Torque · analytic damped shaft agrees with independent trapezoid reference for drive/coast and split steps',()=>{
 for(const {passes} of boltJobs)for(const p of passes){
  for(const u of [0,p.speed])for(const dt of [1/144,1/60,.297,1.21]){
    let a=1.39,v=3.87
    const h=dt/16384
    for(let i=0;i<16384;i++){
       const n=v+(u-v)*h/(p.lag+.5*h)
       a+=.5*(v+n)*h;v=n
    }
    const x=shaft(1.39,3.87,u,p.lag,dt)
    near(x.torque,a,2e-8);near(x.speed,v,2e-8)
    const y=shaft(1.39,3.87,u,p.lag,.42*dt)
    near(shaft(y.torque,y.speed,u,p.lag,.58*dt).torque,x.torque)
  }
 }
})
test('Torque · all seven stages retain previous preload, use residual velocity and count once',()=>{
 for(let i=0;i<3;i++){
    const s=boltStart(i)
    for(const p of boltJobs[i].passes){
       near(s.base,s.seal[p.row]);seat(s)
       const posed=evaPose(handMotion(s))
       near(posed.aim.distanceTo(boltAt(p.row)),0)
       pull(s)
    }
    assert.equal(s.mark,3);assert.equal(s.logs.length,boltJobs[i].passes.length)
    assert.equal(boltCommand(s,'toggle'),false)
    assert.equal(boltTick(s,2),0)
    assert.deepEqual(readBolt(boltTape(s)),s)
 }
})
test('Torque · missed seating, undershoot, clutch, motor sound, pause, unwind and repair',()=>{
 const s=boltStart(0)
 cmd(s,'toggle');assert.equal(s.stage,'aim');assert.equal(s.errors,1)
 seat(s);cmd(s,'toggle');step(s,10)
 const v=motorSignal(s)
 assert.ok(v.note>140&&v.hum>0)
 s.go=false;const before=structuredClone(s)
 assert.equal(motorSignal(s),null);boltTick(s,3);assert.deepEqual(s,before)
 s.go=true;cmd(s,'toggle');step(s,3)
 assert.ok(motorSignal(s).teeth<v.teeth)
 to(s,()=>s.stage==='drive')
 assert.equal(s.retries,1);assert.equal(s.logs.length,0);assert.equal(motorSignal(s),null)
 cmd(s,'toggle');to(s,()=>s.stage==='slip')
 const spin=s.spin;step(s,34);assert.ok(motorSignal(s).pan<0&&s.spin<spin)
 assert.equal(s.logs.length,0);step(s,61)
 near(s.spin,0);near(s.torque,0);assert.equal(motorSignal(s),null)
 pull(s);assert.equal(s.mark,2);assert.equal(s.errors,2)
})
test('Torque · mixed times, inclusive interrupted saves, full replay and tamper-resistant records',()=>{
 for(let j=0;j<3;j++){
    const v=boltStart(j);cmd(v,'auto');boltTick(v,75)
    assert.equal(v.mark,1)
    const tape=boltTape(v)
    for(const widths of [[1/30],[1/59.94],[1/144],[.053,.011,.019,.072]]){
       const s=boltStart(j);cmd(s,'auto')
       for(let i=0;s.go&&i<12000;i++)boltTick(s,widths[i%widths.length])
       assert.deepEqual({...s,rem:0},v)
    }
    const a=boltStart(j)
    for(let n=0;n<=v.tick;n+=11){
       assert.ok(boltReplay(a,tape,n))
       if(n%121===0)assert.deepEqual(readBolt(boltTape(a)),{...a,go:false})
    }
    assert.ok(boltReplay(a,tape,v.tick));assert.equal(a.mark,1)
    const fake={...tape,mark:3}
    assert.equal(boltBook({[j]:fake})[j].mark,1)
    for(const bad of [{events:[[0,'unknown']]},{events:[[2,'auto']]},{events:[[0,'auto'],[0,'left']]},{tick:88888},{tick:-1},{events:Array(481).fill([0,'left'])},{mode:4},{events:[[NaN,'auto']]}]){
       assert.equal(readBolt({...tape,...bad},j),null)
    }
 }
})
