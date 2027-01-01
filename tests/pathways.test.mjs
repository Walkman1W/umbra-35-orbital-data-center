import test from 'node:test'
import assert from 'node:assert/strict'
import {routeBudget,topology,sites,networkState} from '../src/flight.js'
import {testRig} from '../tools/test-rig.mjs'

test('a #grapple revisit cannot surrender a 35-minute checkpoint or offer a third bay',()=>{
 const u=testRig({start:'#grapple'})
 u.press('center','turn:1','turn:1','dock')
 u.advance(9)
 u.press('fit:laser','center','turn:-1','turn:-1','turn:-1','dock')
 u.advance(9)
 u.press('continue','speed:3','runLive')
 u.advance(15)
 const p=u.read()
 assert.equal(p.live.time,35)
 u.route('#grapple')
 for(const s of [u,testRig({start:'#grapple',save:p})]){
    s.advance(3)
    assert.match(s.text(),/Both bays secured/)
    assert.doesNotMatch(s.text(),/3 \/ 2|Choose payload/)
    assert.equal(s.read().cursor,4)
    s.key('Space')
    assert.deepEqual(s.read().live,p.live)
    s.press('start')
    assert.equal(s.inspect().view,'live')
    assert.equal(s.read().live.time,35)
    s.route('#grapple')
    s.press('retry')
    assert.equal(s.read().arm.installed.length,0)
 }
})

test('constellation supply and undo depth agree with an independent traversal from every reachable layout',()=>{
 for(const mod of ['','laser']){
    const seen=new Map(),layouts=[]
    function minimum(built){
       const key=built.slice().sort((a,b)=>a-b).join()
       if(seen.has(key))return seen.get(key)
       const n=topology({mod,built})
       let value=n.win?17-n.funds:Infinity
       if(!n.win)for(let i=1;i<sites.length;i++){
         if(!built.includes(i)&&n.access(i))value=Math.min(value,minimum([...built,i]))
       }
       seen.set(key,value)
       if(n.funds>=0)layouts.push(built)
       return value
    }
    assert.equal(minimum([0]),14)
    assert.ok(layouts.length>50)
    for(const built of layouts){
       const s={...networkState(mod),built}
       const b=routeBudget(s)
       assert.equal(b.total,minimum(built))
       let last=built.length
       while(minimum(built.slice(0,last))>17)last--
       assert.equal(b.undo,built.length-last)
       for(const [pick,ok] of topology(s).available.entries())if(ok){
         assert.equal(routeBudget({...s,pick}).after,minimum([...built,pick]))
       }
    }
 }
})
test('players with a stranded sector see the number of deployments to undo',()=>{
 const u=testRig({start:'#missions'})
 u.press('level:5')
 for(let i=1;i<=7;i++)u.press('pickSite:'+i,'buildSite')
 assert.match(u.text(),/Short by 2 supply\. Undo 1 deployment/)
 u.press('undo')
 assert.doesNotMatch(u.text(),/Short by/)
 u.press('pickSite:8','buildSite')
 assert.ok(u.target('connect'))
})
test('shipyard advice distinguishes CPU, work and cooling on the most constrained contract',()=>{
 const u=testRig({start:''})
 u.press('yard','contracts','contract:4')
 assert.match(u.text(),/145 kW/)
 u.press('rack:0','equip:')
 assert.match(u.text(),/AI core/)
 u.press('rack:0','equip:ai')
 u.input('it',145)
 assert.match(u.text(),/radiators/)
 u.press('yardFin:3')
 assert.match(u.text(),/pump/)
 u.press('rack:1','equip:cool','yardWing:7')
 assert.match(u.text(),/battery/)
 u.press('rack:2','equip:cell')
 assert.match(u.text(),/Station ready/)
 assert.equal(u.target('deliver').disabled,false)
})

test('the last start time reflects the hardware, a standalone constellation never claims a map receipt',()=>{
 for(const mod of ['cool','laser']){
   const start=mod==='laser'?84:81
   const u=testRig({start:'',save:{active:true,cursor:4,arm:{installed:['ai',mod]},live:{mod,time:start,step:3,tx:0}}})
   u.press('start')
   assert.match(u.text(),new RegExp('Start by '+start+':00'))
   u.press('runLive');u.advance(.13);u.press('runLive')
   assert.match(u.text(),/Too late to finish/)
 }
 const s=testRig({start:'#missions'})
 s.press('level:5')
 for(const n of [1,3,2,5,6,8])s.press('pickSite:'+n,'buildSite')
 s.press('connect','skipFilm','finale')
 const end=s.get('modal').textContent
 assert.doesNotMatch(end,/The map reached Earth/)
 assert.match(end,/north, south and east/)
})
