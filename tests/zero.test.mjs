import {test} from 'node:test'
import assert from 'node:assert/strict'
import {demonstrate} from '../tools/zero-study.mjs'
import {plans,step,hz,fresh,order,forecast,playTo,snapshot,summary,restoreZero,range} from '../src/zero.js'
import {testRig} from '../tools/test-rig.mjs'
import {defaults,restore} from '../src/profile.js'
import {logFile,readLog} from '../src/saves.js'

test('ZERO · all three grades finish with a clean overshoot-free stop and replay',()=>{
 for(const [m,eco] of [0,2,14].entries()){
   const s=demonstrate(m,'project',eco)
   assert.equal(s.end,'ok')
   assert.equal(s.stars,3)
   assert.ok(s.locks.every(l=>Math.abs(l.offset)<=plans[m].fine))
   const trace=snapshot(s)
   assert.deepEqual(playTo(m,trace),s)
   assert.equal(demonstrate(m,'late').end,'late')
   if(m>0)assert.equal(demonstrate(m).end,'hot')
 }
})
test('ZERO · stop projection, sign flips, limit, duty and jog motion',()=>{
 for(const [mode,p] of plans.entries()){
   const runner=fresh(mode)
   order(runner,1)
   for(let i=0;i<3*hz;i++){
     step(runner)
     const b=structuredClone(runner)
     const predicted=forecast(b)
     order(b,0)
     while(b.v&&!b.end)step(b)
     assert.ok(Math.abs(b.x-predicted)<1e-8)
   }
   const a=fresh(mode)
   order(a,-1)
   while(!a.end)step(a)
   assert.equal(a.end,'limit')
   assert.ok(Math.abs(a.x)>=range&&Math.abs(a.x)<range+p.speed/hz)
   const q=fresh(mode)
   assert.ok(order(q,2))
   assert.ok(!order(q,-1))
   for(let i=0;i<30;i++){
     const before=q.x
     step(q)
     assert.ok(q.x>before&&q.x-before<=1/hz)
   }
   assert.equal(q.x,p.start+.25)
   assert.equal(q.v,0)
   assert.ok(order(q,-2))
   for(let i=0;i<30;i++)step(q)
   assert.equal(q.x,p.start)
 }
})
test('ZERO · imported scores come from commands and the old profile remains playable',()=>{
 const stock=defaults()
 const normal=demonstrate(2,'project',14)
 stock.zero[2].best={...summary(normal),stars:1,peak:0,time:-1,worst:-5}
 stock.zero[2].draft={...snapshot(playTo(2,normal,766)),camera:2,assist:false}
 stock.zeroMode=2
 const loaded=readLog(logFile(stock)).profile
 assert.equal(loaded.zeroMode,2)
 assert.deepEqual(loaded.zero[2].best,summary(normal))
 assert.deepEqual(loaded.zero[2].draft,stock.zero[2].draft)
 const old=defaults()
 delete old.zero;delete old.zeroMode
 assert.deepEqual(restore(old).zero,restoreZero())
 for(const bad of [null,{},[],{tape:5,ticks:9},{ticks:1e8,tape:[]},{ticks:12,tape:[[8,1],[7,-1]]},
    {ticks:10,tape:[[1,1],[2,2]]},{ticks:3,tape:[[2,17]]},{ticks:1,tape:[[2,-1]]},
    {ticks:0,tape:Array(513).fill([0,3])},{ticks:11,tape:['X']}]){
    const q=restoreZero([{best:bad,draft:bad}])
    assert.deepEqual(q,restoreZero())
 }
})

test('ZERO · interrupted low gear, remounted camera and slow assist restore at the selected job',()=>{
 const u=testRig({start:'#vernier'})
 u.press('zeroEnter:0','zeroMode:1','zeroMotor:3','zeroView','zeroAssist','zeroMotor:-1')
 u.advance(1.027,.018)
 u.key('KeyP')
 const v=u.inspect(),p=u.read()
 const r=testRig({start:'#zero',save:p})
 assert.equal(r.location.hash,'#zero')
 assert.equal(p.zeroMode,1)
 assert.equal(p.zero[1].draft.camera,1)
 assert.equal(p.zero[1].draft.assist,false)
 assert.deepEqual({...r.inspect().cross.zero},{...v.cross.zero})
 r.advance(1.2)
 assert.deepEqual({...r.inspect().cross.zero},{...v.cross.zero})
 r.key('KeyP');r.advance(1.2,.014);r.key('Space');r.advance(1.2,.02)
 assert.ok(Math.abs(r.inspect().cross.zero.v)<1e-7)
 r.press('zeroExit');assert.equal(r.location.hash,'#vernier')
 assert.deepEqual(r.errors,[])
})
test('ZERO · replays are independent of refresh rate, camera, result panels and relay play',()=>{
 for(const step of [1/17,1/37,.01]){
   const r=testRig({start:'#zero'})
   r.press('zeroAssist','zeroMotor:1')
   r.advance(2.85,step);r.key('Space');r.advance(3.3,step)
   const best=r.read().zero[0].best,cam=r.inspect().cross.zero
   assert.equal(cam.stage,'ok')
   assert.equal(best.stars,3)
   assert.equal(best.ticks,332)
   assert.ok(Math.abs(best.worst-.03)<1e-9)
   r.press('zeroBest');r.advance(1.5,.038);r.key('KeyA');r.key('KeyV')
   r.advance(5,.031)
   assert.deepEqual({...r.inspect().cross.zero,view:0},{...cam})
   r.press('zeroBack')
   assert.equal(r.inspect().cross.zero.view,0)
   r.press('relayEnter:0')
   assert.equal(r.location.hash,'#relay')
   r.press('relayExit')
   assert.equal(r.location.hash,'#zero')
   assert.deepEqual(r.inspect().cross.zero,cam)
   assert.deepEqual(r.read().zero[0].best,best)
   assert.deepEqual(r.errors,[])
 }
})
test('ZERO · timing assists trade screen time for response and no score bonus',()=>{
 const r=testRig({start:'#zero',save:{lang:'en'}})
 assert.match(r.text(),/Forward/)
 r.press('zeroMotor:1')
 r.advance(3,.02)
 assert.ok(r.inspect().cross.zero.x< -5)
 assert.match(r.text(),/¼×/)
 r.press('zeroReset')
 const at=r.inspect().cross.zero
 assert.match(r.text(),/Confirm/)
 r.advance(1)
 assert.deepEqual(r.inspect().cross.zero,at)
 r.press('zeroReset')
 assert.equal(r.inspect().cross.zero.x,plans[0].start)
 assert.equal(r.read().zero[0].draft,null)
 assert.deepEqual(r.errors,[])
})
