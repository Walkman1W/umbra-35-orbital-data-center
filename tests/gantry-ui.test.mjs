import test from 'node:test'
import assert from 'node:assert/strict'
import {testRig} from '../tools/test-rig.mjs'

function until(r,pattern,budget=30){
 for(let n=0;n<budget*10;n++){
    if(pattern.test(r.text()))return
    r.advance(.1)
 }
 assert.fail(pattern+' '+r.text().slice(-260))
}
test('FAR SHORE · manual seat, trip memory, independent personal-best replay and safe handover',()=>{
 const r=testRig({start:'#hoist-1',save:{lang:'zh'}})
 r.key('KeyA')
 r.advance(5)
 r.key('KeyB')
 const tape=r.read().craneWork[0]
 assert.ok(tape.tick>260&&r.actions().includes('hoistCamera:6'))
 r.advance(.5);assert.deepEqual(tape,r.read().craneWork[0])
 const a=testRig({start:'#hoist-1',save:r.read()})
 assert.match(a.text(),/已暂停/)
 a.press('hoistPlay')
 until(a,/现在按 S/)
 a.advance(.31)
 a.key('KeyS')
 for(let i=0;i<5;i++)a.key('KeyQ')
 until(a,/四销对正/,8)
 a.key('KeyW')
 until(a,/立即按 X/,8)
 a.advance(.37);a.key('KeyX')
 until(a,/精准落座/,13)
 const best=a.read().cranes[0]
 assert.equal(best.mark,3)
 assert.equal(a.read().craneWork[0],null)
 a.press('hoistReview')
 a.advance(7)
 assert.match(a.text(),/REPLAY/)
 a.key('Space');a.advance(1)
 a.key('Space');a.advance(37)
 assert.match(a.text(),/精准落座/)
 assert.deepEqual(a.read().cranes[0],best)
 a.press('hoistLeaveReview')
 a.key('KeyG')
 a.advance(40)
 assert.equal(a.read().cranes[0].mark,3)
 a.press('hoistNext')
 assert.match(a.text(),/重载电池/)
 a.key('KeyH')
 assert.equal(a.text(),'')
 a.key('KeyH')
 assert.match(a.text(),/重载电池/)
 a.key('KeyK');assert.equal(a.location.hash,'#gantry')
 a.key('KeyC');a.advance(3)
 a.key('Space')
 a.input('hoistClock',580)
 assert.ok(a.inspect().gantry)
 assert.deepEqual(a.errors,[])
})
