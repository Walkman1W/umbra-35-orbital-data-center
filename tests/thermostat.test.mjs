import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {advise,rebuild,stability,thermalStars,period,turnValve,cooling,estimate,heatLedger,runThermal,restoreLoops} from '../src/thermostat.js'
import {advanceLoop,loopSession} from '../src/thermal-actions.js'
import {dialPosition,sampleDial,thermalLayout,thermalShot} from '../src/manifold.js'
import {study,plans} from '../tools/thermal-study.mjs'
import {testRig} from '../tools/test-rig.mjs'
import {logFile,readLog} from '../src/saves.js'
import {defaults} from '../src/profile.js'

test('conservative midpoint versus independent RK4 on regular and holdout trajectories',()=>{
 for(const trial of [study(200612,48),study(351101,8)]){
   assert.ok(trial.maxCore<.03&&trial.maxRad<.03)
   assert.ok(trial.travel<1e-6&&trial.residual<.001)
   for(const row of trial.stats)assert.ok(row.control==='sequence'?row.stability===1:row.stability<.79)
 }
})
test('four-degree servo stroke, isolation, both terminators, reduced heat flow and temporal prediction',()=>{
 const a=heatLedger(1)
 assert.equal(cooling(a).shade,90)
 assert.equal(cooling(a).sun,true)
 assert.equal(cooling(a).row[2],12)
 runThermal(a,31*60)
 assert.equal(cooling(a).row[2],10)
 assert.equal(cooling(a).shade,90)
 runThermal(a,30)
 assert.equal(cooling(a).shade,88)
 const future=estimate(a)
 runThermal(a,300)
 assert.equal(future,a.core)
 assert.equal(cooling(a).shade,86)
 runThermal(a,60*(55-36.5))
 assert.equal(cooling(a).sun,false)
 assert.equal(cooling(a).absorbed,40)
 runThermal(a,8*60)
 assert.equal(cooling(a).row[2],12)
 assert.equal(cooling(a).shade,90)
 runThermal(a,27*60)
 assert.equal(cooling(a).sun,true)
 assert.equal(a.clock,period)
 assert.equal(turnValve(a,6),false)
 const b=heatLedger()
 assert.equal(turnValve(b,0),true)
 runThermal(b,10)
 assert.ok(Math.abs(b.valve-3)<1e-11)
 runThermal(b,30)
 assert.equal(b.valve,0)
 assert.ok(cooling(b).watts>0)
 assert.ok(b.core>29)
 const prev=structuredClone(b)
 for(const v of [NaN,-1,Infinity,0])runThermal(b,v)
 for(const v of [NaN,-1,Infinity,0,1.2,7])assert.equal(turnValve(b,v),false)
 assert.deepEqual(prev,b)
})
test('seven-minute hand plans, incremental advice, replay at four frame rates and overshoot',()=>{
 for(const [mode,orders] of plans.entries()){
   const target=rebuild(mode,orders)
   assert.equal(stability(target),1)
   assert.equal(thermalStars(target),3)
   const guided=heatLedger(mode)
   for(let k=0;k<18;k++){
     const {choice,value}=advise(guided)
     turnValve(guided,choice);runThermal(guided,300)
     assert.equal(guided.core,value)
   }
   assert.equal(stability(guided),1)
   for(const hz of [15,24,60,144]){
     const c=loopSession(mode)
     c.replay=orders;c.head=0
     for(let i=0;i<90*hz;i++)advanceLoop(c,60/hz)
     assert.deepEqual(c.s,target)
   }
   const c=loopSession(mode)
   c.replay=orders;c.head=0;advanceLoop(c,6257)
   assert.deepEqual(c.s,target)
   for(let i=0;i<period;i+=29){
     const test=rebuild(mode,orders,i)
     const simulated=loopSession(mode)
     simulated.replay=orders;simulated.head=0
     advanceLoop(simulated,i*2+.1)
     assert.equal(simulated.s.core,test.core)
     assert.equal(simulated.s.set,test.set)
   }
 }
})
test('saved commands recompute award, reject invalid sequences and preserve old saves',()=>{
 const p=defaults()
 for(const orders of [[[0,2],[0,3]],[[3,3],[2,1]],[['2',5]],[[period,3]],[[3,-1]],[[0,7]],[],Array(period+1).fill([2,3])]){
   const s=restoreLoops([{play:orders,good:period,stars:3}])[0]
   assert.equal(orders.length?s:null,null)
   assert.ok(!s||!s.stars)
 }
 p.loops=plans.map(play=>({play,stars:0,good:0}))
 const content=readLog(logFile(p))
 assert.deepEqual(content.profile.loops.map(v=>v.stars),[3,3])
 assert.deepEqual(content.profile.loops.map(v=>v.play),plans)
 assert.deepEqual(restoreLoops(),[null,null])
 const s=heatLedger()
 for(const k of [5,6,5,4])turnValve(s,k)
 assert.deepEqual(s.changes,[])
})
test('dial world marks back-project through cameras at desktop, tablet and mobile aspect ratios',()=>{
 const camera=new T.PerspectiveCamera()
 for(const [w,h] of [[320,568],[360,640],[375,812],[390,736],[430,920],[768,1024],[840,930],[568,320],[667,375],[844,390],[980,552],[1280,720],[2560,1080],[3840,2160]]){
   const {fov,pos,look}=thermalShot({eye:0},w/h,false,h)
   const {dx,dy,top,bottom}=thermalLayout(w,h)
   camera.position.copy(pos);camera.lookAt(look);camera.fov=fov;camera.near=.012
   camera.setViewOffset(w,h,-dx,-dy,w,h)
   camera.updateMatrixWorld()
   const rc=new T.Raycaster()
   for(let k=0;k<=6;k++)for(const r of [.232,.31,.349]){
     const p=dialPosition(k,r).project(camera)
     const x=(p.x+1)*w*.5,y=(1-p.y)*h*.5
     assert.ok(x>=0&&x<=(top?w:w*.568)&&y>top&&y<h-bottom,[w,h,k,x,y].join('/'))
     rc.setFromCamera(p,camera)
     assert.equal(sampleDial(rc.ray),k)
   }
   rc.setFromCamera(dialPosition(2,0).project(camera),camera)
   assert.equal(sampleDial(rc.ray),-1)
 }
})
test('actual controller: dawn handoff, pause, WebGL suspension, prediction, medals, transport, replay and retake',()=>{
 for(const lang of ['zh','en'])for(const mode of [0,1]){
   const r=testRig({start:'#sunrise',save:{lang,reduce:lang==='en'}})
   const v=()=>r.inspect().thermo
   r.key('Digit5')
   assert.ok(r.actions().includes('loop:0'))
   const start=r.inspect().phase
   r.press('loop:0')
   if(mode)r.press('loopMode:1')
   r.key('Space');r.advance(2.25);r.key('Space')
   const time=v().minute
   r.advance(2)
   assert.equal(v().minute,time)
   r.key('Space');r.display('lost');r.advance(10)
   assert.equal(v().minute,time)
   r.display('online');r.advance(1.2);assert.equal(v().minute,time)
   r.response();r.advance(.4)
   assert.ok(v().minute>time)
   r.key('KeyR');r.key('KeyB')
   for(let m=0;m<18;m++){
     const roll=r.text().match(/(?:建议 |Try )([0-6])/)
     assert.ok(roll,r.text())
     r.select('valve',+roll[1])
     assert.equal(v().set,+roll[1])
     r.key('KeyX')
   }
   assert.equal(v().finished,true)
   assert.equal(v().good,2700)
   const score=r.read().loops[mode]
   assert.equal(score.stars,3)
   r.press('loopReplay');r.advance(35)
   assert.equal(v().finished,true)
   assert.equal(v().good,2700)
   r.key('KeyR');r.press('loopRecord')
   r.advance(9);r.key('KeyA')
   assert.equal(v().review,false)
   assert.equal(v().playing,false)
   const before=v().minute
   r.key('KeyZ')
   assert.ok(Math.abs(v().minute+5-before)<1e-6)
   r.key('Digit1');assert.equal(v().set,1)
   for(let i=0;i<4;i++){r.key('KeyV');assert.equal(v().eye,(i+1)%4)}
   r.key('KeyH');assert.equal(v().clean,true)
   r.key('Escape');r.key('Escape')
   assert.equal(r.location.hash,'#sunrise');assert.equal(r.inspect().focus,'thermal')
   assert.equal(r.inspect().phase,start)
   assert.deepEqual(r.errors,[])
   assert.doesNotMatch(r.text(),/undefined|NaN/)
 }
})
