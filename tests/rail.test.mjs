import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {scanSession,scanCommand,scanTick,scanGoal,scanStop,scanTape,scanReplay,restoreScan,scanBook,
 beam,remedy,sample,jobStep,scanJobs,scanHead,railLimit} from '../src/rail-ops.js'
import {carAt,bayS,carPose,way,targetAt,sensorError,railCommand,carParts,aimFor} from '../src/rail-drive.js'
import {roofMovie,railGate,railShot,roofMotion,roofCut} from '../src/rail-shots.js'
import {roofView,roofSession,canBrake} from '../src/rail-actions.js'
const near=(a,b,eps=2e-10)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=eps,`${a} v ${b}`)
test('R-35 · camera targets and independent wheel tangents are valid at every film frame',()=>{
 let first=null,last=null
 for(let f=1;f<=720;f++){
   const sim=roofMovie(f),k=sim.roof,{command:c}=k
   assert.equal(k.camera,roofCut(f))
   const pose=carPose(c)
   assert.ok(c.s>=way.low&&c.s<=way.high)
   assert.ok(Math.abs((first??c.s)-c.s)<.058)
   first=c.s
   for(const [key,n] of Object.entries(carParts)){
      assert.equal(pose.joints[key].length,n)
      for(const m of pose.joints[key])near(m.determinant(),1)
   }
   const tread=pose.joints.RailTread[0],keeper=pose.joints.RailFollower[0]
   const read=(m,j)=>new T.Vector3().setFromMatrixColumn(m,j)
   near(read(tread,3).y-way.wheel,way.y)
   near(read(keeper,3).y+way.keeper,way.y-.056)
   near(Math.abs(read(tread,3).x-way.x)*2,way.gauge)
   const a=c.s-bayS(0)
   near(read(tread,1).z,Math.sin(-a/way.wheel))
   near(read(keeper,1).z,Math.sin(a/way.keeper))
   for(const ratio of [16/9,.5625,2.45,.43]){
      const cam=railShot(k,ratio)
      assert.ok(cam.pos.distanceTo(cam.look)>.17)
      assert.ok(cam.fov>12&&cam.fov<108)
   }
   if(last)assert.ok(last.sensor.distanceTo(pose.sensor)<.102)
   last=pose
 }
 near(roofMotion(1).command.s,bayS(1))
 assert.equal(roofMotion(397).arm,1)
 assert.equal(roofMotion(556).arm,0)
})
test('R-35 · offset pupils solve all seven targets and both parking limits',()=>{
 for(let bay=0;bay<7;bay++)for(let j=-52;j<=52;j++){
    const s=bayS(bay)+j/100,target=targetAt(bay)
    assert.ok(aimFor(s,target).reachable)
    const pose=carPose(railCommand(s,bay,1)),r=sensorError(pose,target)
    near(r.angle,0)
    near(pose.sensor.distanceTo(target),aimFor(s,target).range)
    assert.ok(r.z>.62)
    near(carAt(s).distanceTo(carAt(bayS(bay))),Math.abs(j)/100)
 }
})
test('R-35 · reticle matches the perspective projection, including the 3 mm eye offset',()=>{
 for(let mode=0;mode<3;mode++){
    const s=scanSession(mode)
    s.stage='aim';s.arm=1
    for(let part=0;part<scanJobs[mode].visits.length;part++){
       s.part=part
       for(const ds of [-.52,-.183,0,.337,.52]){
          s.s=scanGoal(s)+ds
          for(const [x,y] of [[-6,-4],[0,0],[7,5],[jobStep(s).trim[0],-jobStep(s).trim[1]]]){
             s.x=x;s.y=y
             const r=beam(s)
             assert.ok(r.z>0)
             for(const [w,h] of [[393,852],[320,568],[1360,768],[926,428],[768,1024]]){
                const gate=railGate(w,h)
                const cam=railShot({camera:6,live:true,command:scanHead(s)},w/h,false,w,h)
                const view=new T.PerspectiveCamera(cam.fov,w/h,.011,800)
                view.position.copy(cam.pos);view.lookAt(cam.look);view.setViewOffset(w,h,-gate.x,-gate.y,w,h)
                view.updateMatrixWorld(true)
                const raw=targetAt(jobStep(s).bay).project(view)
                const px=raw.x*w/2-gate.x,py=raw.y*h/2+gate.y
                const scale=h*.5/Math.tan(cam.fov*Math.PI/360)/(r.z-.003)/1000
                near(px,r.dx*scale,1e-8)
                near(py,r.dy*scale,1e-8)
                if(r.gap<.0001){near(px,0);near(py,0)}
                assert.ok(cam.fov<112)
             }
          }
       }
    }
 }
})
test('R-35 · the marked braking point is exact across acceleration, cruise and reversal',()=>{
 for(let d of [-1,1])for(const n of [1,2,7,19,47,90,101,124,125,162,360,515]){
    const s=scanSession(d<0?1:0)
    assert.equal(scanCommand(s,d<0?'fore':'aft'),true)
    scanTick(s,n/60)
    assert.equal(scanCommand(s,d<0?'aft':'fore'),false)
    const end=s.s+Math.sign(s.v)*s.v*s.v/(2*.87)
    near(scanStop(s),end)
    assert.ok(scanCommand(s,'stop'))
    scanTick(s,1.775)
    near(s.s,end,1e-10);near(s.v,0)
    assert.ok(s.s>=way.low&&s.s<=way.high)
    if(s.stage==='drive')assert.equal(scanCommand(s,d<0?'aft':'fore'),true)
 }
})
const retry=(mode,bad=false,offset=0)=>{
 const s=scanSession(mode)
 for(let i=0;i<scanJobs[mode].visits.length;i++){
    assert.equal(s.stage,'drive')
    assert.equal(s.part,i)
    const sign=Math.sign(scanGoal(s)-s.s)
    assert.equal(scanCommand(s,sign>0?'aft':'fore'),true)
    for(let j=0;sign*(scanStop(s)-scanGoal(s)-offset)<0&&j<3600;j++)scanTick(s,1/60)
    assert.ok(canBrake(s))
    assert.ok(scanCommand(s,'stop'))
    scanTick(s,4.5)
    assert.equal(s.stage,'aim')
    assert.ok(Math.abs(s.s-scanGoal(s))<=railLimit)
    assert.equal(scanCommand(s,'aft'),false)
    assert.equal(beam(s).within,false)
    for(let j=0;!beam(s).within&&j<28;j++){
       const {dx,dy}=beam(s)
       const key=Math.abs(dy)>11?(dy<0?'down':'up'):(dx<0?'left':'right')
       assert.ok(scanCommand(s,key))
       scanTick(s,.15)
    }
    assert.ok(beam(s).within)
    scanTick(s,1.4)
    assert.equal(s.stage,'read')
    assert.deepEqual(sample(s),jobStep(s).data)
    if(bad){
       assert.ok(scanCommand(s,remedy(s)==='heat'?'pump':'heat'))
       assert.equal(s.stage,'read')
       assert.ok(s.strikes>0)
    }
    assert.ok(scanCommand(s,remedy(s)))
    scanTick(s,2.1)
 }
 return s
}
test('R-35 · normal, two-stop and interlock runs accept manual solutions on either side',()=>{
 for(let mode=0;mode<3;mode++)for(let offset of [-.491,-.191,0,.32,.49]){
    const s=retry(mode,false,offset)
    assert.equal(s.mark,3)
    assert.ok(s.max<=railLimit)
    assert.equal(s.arm,0)
    assert.deepEqual(sample(s),[42,8,4])
    assert.equal(retry(mode,true,offset).mark,2)
    const tape=scanTape(s),r=restoreScan(tape,mode)
    assert.deepEqual(scanTape(r),tape)
    assert.equal(r.mark,3)
    for(const steps of [[1],[10,1,4,3,7],[66,17],[300]]){
       let t=scanSession(mode),count=0
       while(t.tick<s.tick)assert.ok(scanReplay(t,tape,Math.min(s.tick,t.tick+steps[count++%steps.length])))
       assert.deepEqual({...t,rem:0},{...s,rem:0})
    }
 }
})
test('R-35 · both buffers, reversal and idle lease always admit a safe recovery',()=>{
 for(const mode of [0,1,2])for(const direction of ['fore','aft']){
   const s=scanSession(mode)
   scanCommand(s,direction)
   scanTick(s,45)
   assert.equal(s.v,0)
   assert.ok(s.s>=way.low&&s.s<=way.high)
   assert.ok(s.bump>0)
   assert.ok(scanCommand(s,'auto'))
   assert.equal(scanCommand(s,'fore'),false)
   scanTick(s,118)
   assert.equal(s.mark,1)
   assert.equal(restoreScan(scanTape(s)).mark,1)
 }
 for(const mode of [0,1,2]){
    let s=scanSession(mode);s.go=true
    scanTick(s,300)
    assert.equal(s.mark,1)
    assert.ok(s.tick<=18000)
 }
})
test('R-35 · automatic commands share tick integration across display schedules',()=>{
 for(const mode of [0,1,2]){
    const pass=[]
    for(const ticks of [[1/30],[1/59.94],[1/144],[.053,.011,.019,.072]]){
       const s=scanSession(mode);scanCommand(s,'auto')
       for(let i=0;!s.mark&&i<20000;i++)scanTick(s,ticks[i%ticks.length])
       assert.equal(s.mark,1)
       pass.push({...s,rem:0})
    }
    pass.map(x=>assert.deepEqual(x,pass[0]))
 }
})
test('R-35 · save only advances along a valid tape and derives the grade',()=>{
 const record=scanTape(retry(0))
 assert.equal(scanBook([{...record,mark:19}])[0].mark,3)
 assert.equal(scanBook([record],true)[0],null)
 const pause={mode:1,tick:20,events:[[0,'fore'],[20,'stop']]}
 const mid=restoreScan(pause)
 assert.equal(mid.go,false)
 assert.equal(mid.drive,0)
 assert.deepEqual(scanBook([null,pause],true)[1],pause)
 for(const bad of [false,null,[],{},NaN,{...pause,mode:4},{...pause,tick:-1},{...pause,tick:18001},
    {...pause,mode:'0'},{...record,tick:record.tick+1},...[[[3,'read']],[[5,'aft'],[3,'stop']],[[0,'pump']],
    [[22,'auto']],[[0,'auto'],[12,'fore']],[[0,'stop']],Array(422).fill([0,'fore'])].map(events=>({...pause,events}))])
   assert.equal(restoreScan(bad),null)
 assert.equal(restoreScan(record,1),null)
 const k=roofSession({scans:[record],scanWork:[]},0,false,true)
 assert.equal(k.tape,record)
 assert.equal(roofView(k).roof.camera,8)
})
