import test from 'node:test'
import assert from 'node:assert/strict'
import {balance} from '../src/berth.js'
import {acceptOrder,openWatch} from '../src/watch.js'
import {alternatives,fixtures,planStudy} from '../tools/watch-study.mjs'
import {testRig} from '../tools/test-rig.mjs'
const close=(a,b)=>assert.ok(Math.abs(a-b)<.00001,[a,b].join(' vs '))

test('actual controls, every commissioned hull, all six orders, rewind and first-light playback',()=>{
 let save={lang:'en',berth:{mode:0,drafts:fixtures,best:fixtures}}
 for(let i=0;i<4;i++){
   save.berth.mode=i
   let u=testRig({start:'#shipyard',save})
   u.press('bayShift','bayBrief')
   assert.match(u.get('modal').textContent,/First|three orbits/i)
   u.press('close','bayPanel')
   assert.match(u.get('modal').textContent,/Active joints/)
   u.press('close')
   const {orders}=planStudy(balance(i,fixtures[i]))
   for(const [step,order] of orders.entries()){
     const before=u.inspect().berth.watch.state
     assert.equal(before.step,step)
     if(step===3){
       const s=u.inspect().berth
       assert.ok(s.model.outage>=0)
       assert.equal(s.trial.orbit,1)
       assert.equal(s.trial.minute,55)
       if(!s.watch.state.ahead.valid){
         assert.ok(u.target('bayRun').hasAttribute('disabled'))
         u.key('Space')
         assert.equal(u.read().watches[i].orders.length,3)
       }
     }
     for(const [j,n] of order.entries())u.press('bayLoad:'+(j*5+n))
     u.press('bayRun')
     assert.deepEqual(u.read().watches[i].orders,orders.slice(0,step+1))
     if(step===1){
       u.advance(.61)
       const state=u.read(),old=u.inspect().berth.watch
       assert.ok(old.part>0&&old.part<1)
       u=testRig({start:'#shipyard',save:state})
       u.press('bayShift')
       assert.equal(u.inspect().berth.watch.action,null)
       close(u.inspect().berth.watch.state.energy,old.state.energy)
       continue
     }
     if(step===2){
       u.advance(.66);u.key('Space')
       const minutes=u.inspect().berth.trial.minute
       u.advance(.99);close(u.inspect().berth.trial.minute,minutes)
       u.press('bayHold','bayBrief');u.advance(4)
       close(u.inspect().berth.trial.minute,minutes)
       u.press('close');u.advance(5)
     }else u.key('Enter')
   }
   const state=()=>u.inspect().berth.watch.state
   assert.match(u.text(),/Shift complete/)
   assert.equal(state().stars,3);assert.equal(state().step,6)
   const score=state().rate
   u.press('bayFilm');u.advance(2.01)
   assert.ok(u.inspect().berth.film)
   u.press('bayExit','bayBackstep');assert.equal(state().step,5)
   u.press('bayRun');u.advance(4)
   close(score,state().rate)
   u.press('bayRetryShift')
   assert.equal(state().step,0)
   close(u.read().watches[i].best.rate,score)
   u.key('Escape');assert.match(u.text(),/Station accepted/)
   u.press('bayEdit')
   assert.ok(!u.errors.length);save=u.read()
 }
 assert.ok(save.watches.every(w=>w.best.stars===3))
})
test('commissioning unlocks operations, physical selection and manual DC settings survive a GPU loss',()=>{
 const u=testRig({start:'#shipyard'})
 const {key,press,read,advance,inspect,display,response}=u
 assert.equal(u.target('bayShift'),null)
 key('Digit2');key('KeyR');key('Digit6');key('KeyE');key('Space');advance(15.5)
 key('KeyS')
 const ship=()=>inspect().berth
 assert.equal(ship().selected,0)
 key('ArrowDown');key('ArrowLeft')
 assert.equal(ship().selected,4)
 assert.deepEqual(read().watches[0].draft,[4,3])
 key('Digit1');key('ArrowLeft');key('KeyV')
 assert.equal(inspect().focus,'bay')
 assert.deepEqual(read().watches[0].draft,[3,3])
 key('KeyQ');key('KeyX');key('KeyT')
 assert.deepEqual(read().berth.drafts[0],fixtures[0])
 press('bayRun');advance(.5)
 const minute=ship().trial.minute
 display('lost');advance(4);close(ship().trial.minute,minute)
 display('restored');response()
 advance(.5)
 assert.ok(ship().trial.minute>minute)
 assert.equal(read().watches[0].orders.length,1)
 u.hidden(true);advance(5);u.hidden(false)
 assert.ok(u.actions().includes('close'))
 press('close');advance(5)
 assert.equal(ship().watch.state.step,1)
 key('KeyZ')
 assert.equal(ship().watch.state.step,0)
 assert.deepEqual(read().watches[0].draft,[3,3])
})
test('changing a layout asks once before replacing pending orders, reduced motion preserves dispatch',()=>{
 const m=balance(0,fixtures[0]),w=openWatch(m)
 assert.ok(acceptOrder(m,w))
 const design=alternatives(0)[0]
 const u=testRig({start:'#shipyard',save:{lang:'en',reduce:true,berth:{drafts:[design],best:[design]},watches:[w]}})
 u.press('bayShift')
 assert.match(u.get('modal').textContent,/shift in progress/)
 u.press('close','bayReset','bayRestore:shift')
 assert.deepEqual(u.read().berth.drafts[0],fixtures[0])
 u.press('bayUndo','bayShift','bayReplace')
 assert.deepEqual(u.read().watches[0].design,design)
 assert.equal(u.inspect().berth.watch.state.step,0)
 u.press('bayRun')
 assert.equal(u.inspect().berth.watch.action,null)
 assert.equal(u.inspect().berth.watch.state.step,1)
 assert.equal(u.read().watches[0].orders.length,1)
})
