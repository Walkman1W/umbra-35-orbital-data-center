import test from 'node:test'
import assert from 'node:assert/strict'
import {seedBench,seedRead,seedGuide,seedSet,seedConfig,seedTick,seedCommand,seedMargin,readSeed,seedTicket,seedRecords} from '../src/seed-ops.js'
import {seedPose} from '../src/seed-drive.js'
import {testRig} from '../tools/test-rig.mjs'
test('SEED · full envelope, bounded adjustment, protection, retry, exact daily low and saved settings',()=>{
 for(let i=0;i<3;i++){
    const s=seedBench(i)
    assert.equal(seedSet(s,1,0),false)
    seedCommand(s,'play')
    seedTick(s,3);seedCommand(s,'play');seedTick(s,3)
    assert.equal(s.time,3)
    seedCommand(s,'play');seedTick(s,7)
    assert.equal(s.stage,'ready')
    seedCommand(s,'play');seedTick(s,6)
    assert.equal(s.stage,'fault');assert.equal(s.miss,1)
    const guide=seedGuide(i)
    const v=guide.map(a=>a.aim)
    const q=seedMargin(i,v)
    for(let j=0;j<3;j++){
       assert.equal(seedRead(i,v,q.times[j])[j],q.minima[j])
       for(let x=guide[j].lo;x<=guide[j].hi;x++){
          const pair=v.slice();pair[j]=x
          assert.ok(seedMargin(i,pair).safe)
       }
       assert.ok(seedSet(s,j,v[j]))
    }
    seedCommand(s,'play')
    for(let t=0;t<=120;t++){
       const a=seedRead(i,s.settings,t)
       const {energy}=seedPose(seedConfig(s))
       assert.ok(Math.abs(a[0]-energy.watts)<1e-7)
       assert.ok(Math.abs(a[1]-energy.units[0].cooling)<1e-7)
       assert.ok(Math.abs(a[2]-energy.units[1].cooling)<1e-7)
       seedTick(s,.05)
    }
    assert.equal(s.mark,2)
    const ticket=seedTicket(s)
    assert.equal(readSeed(ticket,i).mark,2)
    assert.equal(readSeed({...ticket,settings:[0,128,0]},i),null)
    assert.equal(readSeed({...ticket,settings:[70,16,16]},i),null)
    assert.equal(readSeed({...ticket,settings:[0,1,Infinity]},i),null)
    assert.ok(seedRecords([null,123,{}]).every(v=>!v))
    const b=seedBench(i)
    seedCommand(b,'assist');seedTick(b,10);seedTick(b,6)
    assert.equal(b.mark,1)
 }
})
test('SEED · view entry, orbit film, zero shortcut, time scrub, standby, trip recovery and photo freeze',()=>{
 const rig=testRig({start:'#seed',save:{lang:'zh'}})
 const {key,press,actions,input,read,inspect,advance,text}=rig
 assert.equal(inspect().seed.camera,7)
 key('KeyC');advance(2)
 assert.equal(inspect().seed.camera,0)
 key('Digit0');assert.equal(inspect().seed.camera,9)
 input('hoistClock',1)
 assert.equal(inspect().seed.frame,1)
 key('KeyB');press('seedRun:0')
 key('Space');advance(3)
 key('KeyP');const still=inspect().seed.frame
 advance(5);assert.equal(inspect().seed.frame,still)
 press('photo');advance(8)
 assert.match(text(),/预测最低值/)
 key('Space');advance(.4)
 assert.match(text(),/保护/)
 const d=seedGuide(0)
 d.forEach(({aim},j)=>input('seedDial'+j,aim))
 key('Space')
 advance(1);key('KeyB');const old=inspect().phase
 advance(1);assert.equal(inspect().phase,old)
 key('KeyB');key('Space');advance(6)
 assert.ok(actions().includes('seedNext'))
 assert.equal(read().nodes[0].mark,2)
 key('Enter');key('KeyG');advance(18)
 assert.equal(read().nodes[1].mark,1)
 key('KeyK');assert.equal(rig.location.hash,'#seed')
 key('KeyK');assert.equal(rig.location.hash,'')
 rig.route('#seed-3');assert.match(rig.text(),/晨昏交接/)
 rig.route('#hoist-1');assert.match(rig.text(),/首台算力舱/)
 rig.route('#gantry');assert.ok(actions().includes('hoistFilm'))
 assert.deepEqual(rig.errors,[])
})
