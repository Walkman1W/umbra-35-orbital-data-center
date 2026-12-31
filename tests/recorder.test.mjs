import test from 'node:test'
import assert from 'node:assert/strict'
import {mote,commandMote,flyMote,targets} from '../src/mote.js'
import {recordControl,decodeFlight,validTape,flightAt,saveFlight,reviewFlight,moveFlight,runFlight} from '../src/recorder.js'
import {restore,defaults} from '../src/profile.js'
import {testRig} from '../tools/test-rig.mjs'
const near=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,a+' / '+b)
function checkPose(a,b){
 for(const k of ['x','s','h','vs','vh','grip','spent','action','elapsed'])near(a[k],b[k])
 for(const k of ['stage','count','corrections','brakes','stars'])assert.equal(a[k],b[k])
}
// Command times are simulation seconds relative to launch.
const route=[
 [0,'right'],[.2,'right'],[.4,'right'],[.56,'down'],[.76,'down'],[.96,'down'],[2.37,'grip'],
 [10.68,'right'],[10.88,'right'],[11.08,'right'],[11.71,'down'],[19.45,'grip'],
 [27.76,'right'],[27.96,'right'],[28.16,'right'],[29.94,'down'],[36.53,'grip']
]
function go(mode=0,delay=0){
 const a=mote(mode),samples=[]
 commandMote(a,'launch')
 let frame=0
 function pass(t){
   let left=t-a.elapsed
   while(a.go&&left>1e-9){
     const dt=Math.min(left,1/[30,47,100,60,15][frame++%5])
     left-=dt
     flyMote(a,dt)
     samples.push({...a})
   }
 }
 for(const [time,key] of route){
   pass(time+delay)
   assert.ok(commandMote(a,key))
   recordControl(a,key)
 }
 pass(100)
 assert.equal(a.stage,'success')
 return {a,samples}
}
test('logged burns restore all poses in reverse order, including every clamp and release',()=>{
 for(const mode of [0,1]){
   const {a,samples}=go(mode)
   const log=decodeFlight(mode,JSON.parse(JSON.stringify(a.tape)))
   assert.equal(log.captures.length,3)
   checkPose(a,log.finish)
   for(const sample of samples.reverse()){
     // At a command boundary the sampled state is post-input.
     if(a.tape.some(([t])=>Math.abs(sample.elapsed-t)<1e-8))continue
     checkPose(sample,flightAt(log,sample.elapsed))
   }
   for(const [i,{contact}] of log.captures.entries()){
     const s=flightAt(log,contact)
     near(s.s,targets[i].s);near(s.h,targets[i].h)
     near(s.grip,1);near(s.action,3.64)
   }
 }
})
test('pilot timing survives trim, simultaneous controls, coast, boundary arrest, slow motion and timeout',()=>{
 const a=mote(1);commandMote(a,'launch');commandMote(a,'slow')
 for(const key of ['fine','up','right','right','right','fine','right','up']){
   assert.ok(commandMote(a,key));recordControl(a,key)
 }
 flyMote(a,3.49/.4)
 assert.ok(commandMote(a,'brake'));recordControl(a,'brake')
 flyMote(a,4/.4)
 for(const key of ['left','left','down','down']){
   assert.ok(commandMote(a,key));recordControl(a,key)
 }
 const log=decodeFlight(1,a.tape)
 assert.equal(log.finish.stage,'timeout')
 for(let t=0;t<1100;t++){
   flyMote(a,.126)
   checkPose(a,flightAt(log,a.elapsed))
 }
 assert.equal(validTape(1,a.tape),null)
 const empty=mote(0);commandMote(empty,'launch');flyMote(empty,99)
 assert.equal(reviewFlight(empty,defaults()).log.finish.stage,'timeout')
})
test('stored best flights rank stars before time, independently for standard and expert, and reject damaged tapes',()=>{
 const p=defaults(),fast=go(1).a,delayed=go(1,8).a
 assert.equal(delayed.stars,2)
 saveFlight(p,delayed);saveFlight(p,fast);saveFlight(p,delayed);saveFlight(p,go(0).a)
 assert.deepEqual(p.traces[1],fast.tape)
 const saved=restore(JSON.parse(JSON.stringify(p)))
 assert.deepEqual(p.traces,saved.traces)
 assert.equal(restore({}).traces[0],null)
 const invalid=[null,{},[],Array(1537).fill([1,3]),[null],[[1,7.5]],[[1,-1]],[[0,2,0]],[[5,4],[1,2]],[[NaN,1]],[[Infinity,1]],[[62,1]],[[-.5,1]],[[0,9]],[[0,8]],[...fast.tape,[47,2]]]
 for(const bad of invalid){
    assert.equal(validTape(1,bad),null)
    assert.deepEqual(restore({traces:[p.traces[0],bad]}).traces,[p.traces[0],null])
 }
 const a=mote()
 for(let i=0;i<1600;i++)recordControl(a,'left')
 assert.equal(a.tape,null)
})
test('forward and reverse replay stop exactly, frame stepping uses pilot time and the live run stays unchanged',()=>{
 const {a}=go(),initial=structuredClone(a)
 const r=reviewFlight(a,defaults())
 const sounds=[]
 for(let i=0;i<1700;i++){
   const event=runFlight(r,1/32);if(event)sounds.push(event)
 }
 assert.equal(sounds.filter(k=>k==='clamp').length,3)
 assert.equal(sounds.at(-1),'end')
 assert.equal(r.play,false);near(r.position,a.elapsed)
 moveFlight(r,'reverse')
 for(let i=0;i<80;i++)runFlight(r,1/24)
 near(r.position,a.elapsed-80/24)
 moveFlight(r,'0')
 assert.equal(r.play,false);near(r.sample.grip,1)
 moveFlight(r,'slow');moveFlight(r,'right')
 near(r.sample.action,3.64+1/24)
 moveFlight(r,'eye');assert.equal(r.sample.eye,2)
 moveFlight(r,'play');runFlight(r,120)
 near(r.position,0);assert.equal(r.play,false)
 moveFlight(r,'play');near(r.position,a.elapsed)
 assert.deepEqual(a,initial)
})
test('real controller records, restores, seeks by slider and keys, closes cleanly and keeps the score',()=>{
 const u=testRig({start:'#mote',save:{lang:'en'}})
 const {press,key,inspect,input,advance,read}=u
 press('pilot:launch')
 let at=0
 for(const [t,k] of route){
    advance(t-at);press('pilot:'+k);at=t
 }
 advance(8.3)
 const final=inspect().mote,profile=read()
 assert.equal(final.stage,'success')
 assert.equal(profile.traces[0].length,17)
 press('flightLog:last')
 assert.ok(inspect().mote.rec)
 advance(.6)
 key('Digit2')
 near(inspect().mote.grip,1);near(inspect().mote.s,targets[1].s)
 press('rec:slow','rec:eye','rec:left')
 near(inspect().mote.action,3.64-1/24)
 assert.equal(inspect().mote.eye,2)
 key('KeyH');assert.ok(u.actions().includes('rec:clean'))
 key('Escape');input('recClock',12345);near(inspect().mote.elapsed,12.345)
 key('KeyZ');advance(.3);near(inspect().mote.elapsed,12.225)
 press('help');advance(2);press('close');near(inspect().mote.elapsed,12.225)
 key('Escape');checkPose(inspect().mote,final)
 assert.deepEqual(read().patrols,[3,0]);assert.deepEqual(read().traces,profile.traces)
 const v=testRig({start:'#mote',save:profile})
 v.press('flightLog:best','rec:2');near(v.inspect().mote.grip,1)
 v.press('rec:back');assert.equal(v.inspect().mote.stage,'brief')
 v.key('KeyJ');v.key('KeyH');v.key('Escape');v.press('rec:back','pilot:launch')
 v.advance(91)
 v.press('flightLog:last');v.input('recClock',40000);near(v.inspect().mote.s,9.93)
 v.press('rec:back','retryPatrol')
 assert.equal(v.inspect().mote.stage,'flight')
 assert.deepEqual(v.read().traces,profile.traces)
 assert.deepEqual([...v.errors,...u.errors],[])
})
