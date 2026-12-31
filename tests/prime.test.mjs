import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {testRig} from '../tools/test-rig.mjs'
import {trial} from '../tools/prime-study.mjs'
import {plans,order,hz,step,duties,available,fresh,mark,gauge,margin,record,book,readTape,restorePrime,better,nextAction} from '../src/prime.js'
import {tabPoint,primeScene,primeSpace,primeShot} from '../src/prime-shots.js'
import {defaults,restore} from '../src/profile.js'
import {logFile,readLog} from '../src/saves.js'
const near=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b)
const count=(s,t)=>{for(let i=0;i<t&&!s.end;i++)assert.ok(step(s))}
const until=(s,test)=>{while(!test(s))assert.ok(step(s))}
const act=(s,n=nextAction(s))=>assert.ok(order(s,n))
test('PRIME · pressure interlocks, acceleration, exercise, hold and home',()=>{
 const s=fresh(1)
 assert.equal(step(s),false)
 assert.equal(order(s,1),false)
 assert.equal(order(s,2),false)
 act(s);count(s,259)
 assert.equal(s.phase,'drain')
 for(const n of [0,1,2])assert.equal(order(s,n),false)
 count(s,1)
 assert.equal(s.phase,'service');assert.equal(s.p,0);near(s.tank,1.16)
 act(s)
 assert.equal(order(s,0),false)
 const l=s.locks[0]
 count(s,3);const at=mark(l)
 act(s);until(s,()=>l.phase==='recover');near(l.x,at)
 assert.equal(s.errors,1)
 act(s);until(s,()=>mark(l)>=l.target)
 const target=mark(l)
 act(s)
 assert.equal(order(s,1),false)
 until(s,()=>l.phase==='hold')
 near(l.x,target)
 for(const phase of ['hold','home']){
    assert.equal(l.phase,phase);assert.equal(order(s,0),false)
    assert.equal(order(s,1),false);until(s,()=>l.phase!==phase)
 }
 assert.equal(order(s,0),false);assert.equal(l.x,0)
 act(s)
 until(s,()=>s.locks[1].dir===-1)
 until(s,()=>mark(s.locks[1])<s.locks[1].target)
 act(s)
 until(s,()=>s.phase==='wait')
 assert.ok(available(s,0))
 assert.equal(order(s,2),false)
 act(s);until(s,()=>gauge(s)>=plans[1].pressure);const p=gauge(s)
 act(s);until(s,()=>s.phase==='proof')
 near(s.p,p);assert.ok(!s.end)
 count(s,83);assert.ok(!s.end)
 count(s,1);assert.equal(s.end,'ok');assert.equal(s.stars,2)
 assert.equal(order(s,3),false)
})
test('PRIME · short strokes, relief and reverse fill never vent liquid or move a pressurised latch',()=>{
 const s=readTape(0,trial(0),566)
 until(s,()=>s.phase==='wait');act(s)
 count(s,4);act(s);until(s,()=>s.phase==='wait')
 assert.equal(s.errors,1);near(s.p+s.tank,1.16)
 act(s);until(s,()=>s.relief>0)
 near(s.p,1.097);near(s.tank,.063);assert.equal(s.flow,0)
 act(s);assert.equal(s.sense,-1)
 until(s,()=>gauge(s)<plans[0].pressure)
 const aim=gauge(s)
 act(s);until(s,()=>s.end)
 near(s.p,aim);near(s.p+s.tank,1.16)
 assert.equal(s.end,'ok');assert.equal(s.stars,1)
 assert.deepEqual(readTape(0,record(s)),s)
})
test('PRIME · thermal budget, useful work and heat agree at hot trip, timeout and all three duty cycles',()=>{
 for(const [mode,j] of plans.entries())for(const [i,percent] of duties.entries()){
    const s=fresh(mode)
    if(i!==s.duty)act(s,i+3)
    const trip=margin(s)
    act(s)
    while(!s.end){
       count(s,1)
       const t=s.ticks/hz
       near(j.capacity*(s.heat-j.initial)+s.rejected,s.output+t*2)
       near(s.output,percent*42*t);near(s.output/42+s.lost,t)
       near(s.p+s.tank,1.16)
    }
    assert.equal(s.end,trip<=j.seconds?'hot':'time')
    assert.equal(s.ticks,Math.min(j.seconds*hz,Math.ceil(trip*hz)))
    assert.equal(s.stars,0)
 }
 const hot=trial(2,{cut:false,load:2})
 assert.equal(hot.end,'hot')
 const warm=trial(2,{cut:false})
 assert.equal(warm.end,'ok');assert.equal(warm.stars,2)
 assert.ok(better(record(trial(2)),record(warm)))
})
test('PRIME · service has unassisted three-star paths on both sides of every target',()=>{
 for(const [mode,plan] of plans.entries()){
   for(const e of [0,.52,-.52])for(const parallel of [true,false]){
      const s=trial(mode,{parallel,drift:[e*plan.width,e*plan.width,e*plan.tol]})
      assert.equal(s.stars,3)
      assert.ok(s.peak<plan.limit)
      assert.deepEqual(readTape(mode,book(s)),s)
   }
   if(mode)assert.ok(trial(mode,{parallel:true}).ticks<trial(mode).ticks)
 }
})
test('PRIME · command log cannot insert phantom results, skip the drain, open a live seal or exhaust the log on load changes',()=>{
 const b=record(trial(2)),d=book(readTape(2,b,307))
 const bad=[null,{},[],{ticks:1e12,tape:[]},{ticks:23,tape:[[0,1]]},{ticks:1,tape:[[0,0],[0,0]]},
    {ticks:b.ticks+1,tape:b.tape},{ticks:b.ticks,tape:[[0,0],[3,3],[1,4]]},{ticks:1,tape:[[.7,5]]},
    {ticks:99,tape:[[0,0],[13,6]]},{ticks:12,tape:Array(129).fill([0,0])},{ticks:2,tape:[[2,0]]}]
 for(const q of bad)assert.equal(readTape(2,q),null)
 for(const n of [NaN,'0',-1,1.2,3,null])assert.equal(readTape(n,b),null)
 assert.equal(readTape(2,b,b.ticks+1),null)
 const p=defaults()
 p.prime[2]={best:{...b,stars:0,peak:-99},draft:{...d,assist:false,camera:9}}
 p.primeMode=2
 const recovered=readLog(logFile(p)).profile
 assert.deepEqual(recovered.prime[2],{best:b,draft:{...d,assist:false,camera:0}})
 assert.deepEqual(restore(recovered).prime,recovered.prime)
 const s=fresh(2)
 for(let i=0;i<128;i++)order(s,i%2?3:5)
 assert.ok(available(s,0))
 assert.equal(restorePrime([{best:book(s)}])[0].best,null)
})
test('PRIME · projected moving cap datums stay on-screen at 6 shapes and under both camera loupe settings',()=>{
 for(const [w,h] of [[320,568],[390,844],[568,320],[844,390],[900,700],[1920,1080]]){
   for(const clean of [false,true])for(let i=0;i<3;i++){
      const s=fresh(2)
      const k=primeScene({prime:{s,camera:i,free:false},clean})
      assert.equal(k.extension,1);assert.equal(k.extensionFin,1)
      const {dx,dy}=primeSpace(w,h,clean)
      const {pos,look,fov}=primeShot(k.palisade,w/h,clean,w,h)
      const cam=new T.PerspectiveCamera(fov,w/h,.018,300)
      cam.position.copy(pos);cam.lookAt(look);cam.setViewOffset(w,h,-dx,-dy,w,h)
      cam.updateMatrixWorld(true)
      for(let j=0;j<2;j++)for(let r=0;r<=100;r++){
         if(i&&j!==i-1)continue
         const v=tabPoint(j,r/100).project(cam)
         assert.ok(Math.abs(v.x)<1&&Math.abs(v.y)<1&&Math.abs(v.z)<1)
      }
   }
 }
})
test('PRIME · controls, replay seek, rewind, loss of focus and return path use live game routing',()=>{
 const keys=['KeyW','KeyA','KeyD','Digit1','Digit2','Digit3']
 for(const i of [0,1,2]){
   const a=testRig({start:i?'#palisade':'#prime',save:{lang:i===1?'zh':'en'}})
   if(i)a.key('KeyL')
   assert.equal(a.location.hash,'#prime')
   if(i)a.press('primeMode:'+i)
   a.key('KeyF')
   const expected=trial(i,{parallel:i===1})
   let at=0
   for(const [tick,id] of expected.tape){
      a.advance((tick-at)/hz,[1/24,.1,1/50][i])
      at=tick
      assert.equal(a.inspect().palisade.prime.ticks,tick)
      a.key(i===0?'KeyE':keys[id])
   }
   a.advance(3)
   const b=record(expected)
   assert.deepEqual(a.read().prime[i].best,b)
   assert.equal(a.read().prime[i].draft,null)
   assert.match(a.text(),i===1?/冷却恢复/:/Back online/)
   a.key('KeyG');a.advance(.41)
   a.input('primeClock',342)
   assert.equal(a.inspect().palisade.prime.ticks,342)
   a.input('primeClock',b.ticks-5);a.key('Space');a.advance(1)
   assert.equal(a.inspect().palisade.prime.end,'ok')
   a.key('KeyK')
   a.key('KeyT')
   assert.equal(a.inspect().palisade.prime.ticks,b.ticks-300)
   assert.equal(a.read().prime[i].draft.ticks,b.ticks-300)
   a.key('KeyV')
   a.key('Space');a.advance(.3);a.hidden(true);a.hidden(false)
   assert.equal(a.read().prime[i].draft.camera,1)
   a.press('close')
   a.key('KeyK')
   assert.equal(a.location.hash,'#palisade')
   a.key('KeyL')
   assert.equal(a.inspect().palisade.prime.mode,i)
   assert.deepEqual(a.read().prime[i].best,b)
   assert.deepEqual(a.errors,[])
 }
})
