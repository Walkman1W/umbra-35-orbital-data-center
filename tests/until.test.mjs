import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {journey,project,order,checkpoint,registerFlight,registerTorque,sunriseForecast,steadyLoads,recoveryGuide,windowSec} from '../src/until.js'
import {geometry,orbitState,advance,verdict,integrate,telemetry,parts} from '../src/flight.js'
import {mote,commandMote,flyMote,actionTime,serviceTimes,portTurns} from '../src/mote.js'
import {guide,advancePilot} from '../src/mote-assist.js'
import {recordControl,decodeFlight} from '../src/recorder.js'
import {boltStart,boltCommand,boltTick,boltTape} from '../src/bolt-ops.js'
import {mimoSignal,mimoState} from '../src/mimo-pose.js'
import {serviceSample,storyFrame,storyShot,applyWatch} from '../src/until-scene.js'
import {restore} from '../src/profile.js'
import {testRig} from '../tools/test-rig.mjs'

const near=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,[a,b].join(' vs '))
const build=()=>({v:1,switched:2,quiet:false,mod:'laser',steps:[]})
const planned=()=>({...build(),steps:Array.from({length:5},(_,i)=>[92,12,i===3])})
const control=()=>journey(planned())
const seal=()=>{
 const b=boltStart()
 assert.ok(boltCommand(b,'auto'))
 boltTick(b,24)
 assert.ok(b.mark)
 return b
}
const pilot=(until=3)=>{
 const a=mote(0)
 commandMote(a,'launch')
 for(let i=0;i<until;i++){
   guide(a);advancePilot(a,i?9.5:4.2)
   assert.equal(commandMote(a,'grip'),'capture')
   recordControl(a,'grip');advancePilot(a,7.8)
   assert.equal(a.count,i+1)
 }
 return a
}
const flew=()=>registerFlight(control(),pilot())
const secured=()=>registerTorque(journey(flew()),seal())
const successful=()=>({...secured(),arrived:true})
const actual=()=>testRig({start:'#until-sunrise'})

test('A skipped transmission leaves a failed orbit even with enough energy and cooling',()=>{
 const saved=planned();saved.steps[3][2]=false
 const r=journey({...saved,arrived:true,sortie:flew().sortie,bolt:boltTape(seal())})
 assert.equal(r.stage,'loss')
 assert.deepEqual(verdict(r.live).flags,[true,true,true,false])
 assert.equal(r.flight,null);assert.equal(r.driver,null)
 order(r,'back');assert.equal(r.live.time,86)
 order(r,'back');assert.equal(r.live.time,72)
 assert.equal(r.live.tx,0)
 order(r,'send');order(r,'run');project(r,16)
 assert.equal(r.live.tx,2);assert.equal(r.live.time,86)
 order(r,'run');assert.equal(r.stage,'inspect')
})
test('Activation has two ordered motors, protected gates and no initial orbit success',()=>{
 const r=journey()
 assert.equal(order(r,'start'),undefined)
 project(r,11.99);assert.equal(r.stage,'opening')
 order(r,'pause');project(r,30);near(r.time,11.99)
 order(r,'pause');project(r,.01);assert.equal(r.stage,'array')
 for(const [time,id] of [[3.6,'fin'],[3.25,'payload']]){
   order(r,'motor');project(r,time-.01)
   assert.equal(order(r,'start'),undefined)
   assert.equal(order(r,'motor'),undefined)
   project(r,.01);assert.equal(r.stage,id)
 }
 order(r,'loadout','cool');order(r,'start')
 assert.equal(r.live.mod,'cool');assert.equal(r.live.time,0)
})

test('Log rejects injected grades, partial sorties, grip, timeout, watches and edited control tapes',()=>{
 const a=pilot(2),r=control()
 assert.equal(registerFlight(r,a),null)
 guide(a);advancePilot(a,9.5)
 commandMote(a,'grip');recordControl(a,'grip')
 for(let j=0;j<76&&a.stage==='capture';j++)advancePilot(a,.022)
 advancePilot(a,serviceTimes.lock+.005-a.action)
 assert.equal(a.stage,'service');assert.ok(a.grip>.999)
 assert.equal(registerFlight(r,a),null)
 assert.equal(registerFlight(r,{...a,stage:'success',count:3}),null)
 const t=mote(0);commandMote(t,'launch');flyMote(t,95)
 assert.equal(t.stage,'timeout');assert.equal(registerFlight(r,t),null)
 assert.equal(registerFlight(r,{...pilot(),rec:true}),null)
 const book=successful()
 const noPower={...book,steps:[[100,12,false],...book.steps.slice(1)]}
 noPower.steps[0][0]=-1
 assert.equal(journey(noPower).live.time,0)
 const bad=structuredClone(book)
 bad.sortie.tape.pop()
 assert.equal(journey(bad).stage,'inspect')
 assert.equal(checkpoint(bad).bolt,undefined)
 const coast=structuredClone(book)
 coast.bolt.tick--
 assert.equal(journey(coast).stage,'lock')
 assert.equal(journey({...book,bolt:{mark:3,mode:0,seal:[8.4],logs:[{torque:8.4}]}}).stage,'lock')
 assert.equal(journey({...book,switched:1}).stage,'fin')
 assert.deepEqual(journey({v:1,arrived:true,stage:'report',win:true}).stage,'array')
})
test('Field time counts once towards the same orbit and angular jobs cannot restore power',()=>{
 const complete=successful()
 const s=control().live,r=journey(complete)
 const atFlight=journey(flew()),atBolt=journey(secured())
 assert.equal(s.time,86)
 near(atFlight.live.time,86+r.flight.elapsed/60)
 near(atBolt.live.time,86+(r.flight.elapsed+r.driver.elapsed)/60)
 assert.equal(telemetry(atBolt.live).solar,0)
 const fromService=serviceSample(control(),r.flight.elapsed+r.driver.elapsed)
 near(fromService.battery,atBolt.live.battery)
 near(fromService.work,atBolt.live.work)
 const base=integrate(s,4)
 near(base.battery,r.live.battery)
 near(base.work,r.live.work)
 assert.equal(telemetry(r.live).solar,196.56)
 assert.equal(r.stage,'report')
 assert.deepEqual(restore({until:complete}).until,complete)
 const record=checkpoint(complete)
 for(let i=0;i<10;i++)assert.deepEqual(checkpoint(record),record)
})

test('Ring carries physical charge on standby and switches to actual tool feedback',()=>{
 const r=control(),m=storyFrame(r,{reduce:false}).mote
 const signal=mimoSignal(mimoState(m))
 near(signal.ring.reduce((a,b)=>a+(b-.087)/.913,0),8*r.live.battery/130)
 const a=pilot(0),old=applyWatch(r,{mote:a})
 assert.equal(telemetry(r.live).solar,0)
 assert.equal(old.day,0);assert.equal(old.failed,true)
 near(r.live.time,86)
 assert.deepEqual(mimoSignal(mimoState(old.mote)),mimoSignal(mimoState(a)))
})

const receipt=(delay=0)=>{
 const q=boltStart()
 for(const k of ['left','left','up','left','up','up','left'])boltCommand(q,k)
 boltTick(q,delay)
 boltCommand(q,'toggle');boltTick(q,.65)
 boltCommand(q,'toggle');boltTick(q,1.98)
 boltCommand(q,'toggle');boltTick(q,3)
 assert.equal(q.mark,3)
 return {...boltTape(q),mark:q.mark}
}
const mission=(until,extra={})=>testRig({start:'#until-sunrise',save:{until,lang:'en',...extra}})
const drive=u=>{
 for(const c of 'AAAWWAW')u.key('Key'+c)
 u.key('Space');u.advance(.77);u.key('Space')
 u.advance(2.28);u.key('Space')
}
test('Until Sunrise · later manual run replays the exact receipt, ending it returns to the accepted result',()=>{
 const best=receipt()
 const separate=boltStart()
 boltCommand(separate,'left');boltTick(separate,.1)
 const prev=boltTape(separate)
 const u=mission(flew(),{bolts:[best],boltWork:[prev]})
 const {press,advance,key,read,actions,inspect,text}=u
 press('us:wrench')
 assert.equal(inspect().eva.camera,8)
 key('Space');advance(.21)
 assert.equal(inspect().eva.camera,3);assert.equal(inspect().eva.mimo.failed,true)
 assert.equal(journey(read().until).stage,'lock')
 press('boltRetry')
 key('ArrowLeft');advance(.37);key('Enter')
 const at=inspect().eva.mimo.tick
 press('hoistEyes','boltTape');advance(12)
 assert.ok(!actions().includes('boltNext'))
 assert.match(text(),/Replay only/)
 assert.equal(journey(read().until).stage,'lock')
 press('boltExit')
 assert.equal(inspect().eva.mimo.tick,at)
 near(inspect().eva.mimo.motion.dx,.009)
 advance(1);assert.equal(inspect().eva.mimo.tick,at)
 press('boltRetry')
 // Wait long enough that the new receipt is slower than the best.
 key('ArrowLeft');advance(1.8);key('ArrowRight')
 drive(u)
 assert.equal(inspect().eva.mimo.status,'coast')
 advance(.8)
 assert.equal(inspect().eva.mimo.status,'release')
 assert.equal(journey(read().until).stage,'lock')
 assert.ok(!actions().includes('boltNext'))
 advance(2)
 const result=read()
 assert.ok(inspect().eva.mimo.approved)
 assert.ok(result.until.bolt.tick>best.tick)
 assert.deepEqual(result.bolts[0],best);assert.deepEqual(result.boltWork[0],prev)
 assert.ok(actions().includes('boltNext'))
 const tick=inspect().eva.mimo.tick
 press('boltTape');advance(1.24);press('boltPlay')
 const mark=inspect().eva.mimo.tick
 advance(.85);assert.equal(inspect().eva.mimo.tick,mark)
 press('boltRetry');advance(12)
 assert.match(text(),/Run replay/)
 assert.equal(inspect().eva.mimo.tick,tick)
 assert.ok(!actions().includes('boltNext'))
 press('boltExit')
 assert.ok(actions().includes('boltNext'))
 assert.equal(inspect().eva.mimo.tick,tick)
 assert.deepEqual(read().until,result.until)
 press('boltNext')
 assert.equal(inspect().story.stage,'return')
 assert.deepEqual(read().until,result.until)
 assert.deepEqual(u.errors,[])
})
test('Until Sunrise · dawn during EVA is a failed checkout. A retry resets precisely one job',()=>{
 const w=flew(),u=mission(w),{press,advance,key,inspect,actions,read,text}=u
 press('us:wrench')
 for(let j=0;j<10;j++)key('Digit'+j)
 assert.equal(inspect().eva.mimo.tick,0)
 assert.equal(journey(read().until).stage,'lock')
 key('KeyA')
 advance(37.8);press('boltPlay')
 const tick=inspect().eva.mimo.tick
 advance(3);assert.equal(inspect().eva.mimo.tick,tick)
 press('boltPlay');advance(windowSec)
 assert.equal(inspect().eva.mimo.status,'expired')
 assert.equal(inspect().eva.mimo.failed,true);assert.ok(!inspect().eva.mimo.approved)
 assert.ok(!actions().includes('boltNext'));assert.match(text(),/Dawn reached/)
 assert.match(text(),/00:00/)
 assert.ok(actions().includes('boltRetry'))
 for(const command of ['boltCmd:auto','boltCmd:toggle','boltPlay','hoistRate'])assert.ok(!actions().includes(command))
 near(inspect().eva.mimo.tick,Math.floor((windowSec-journey(w).flight.elapsed)*60+1e-7))
 assert.deepEqual(read().until,w)
 press('boltRetry')
 assert.equal(inspect().eva.mimo.tick,0);key('KeyG');advance(8)
 press('boltNext')
 assert.deepEqual(read().until.sortie,w.sortie)
 assert.equal(inspect().story.stage,'return')
 assert.deepEqual(u.errors,[])
})
test('Until Sunrise · actual English entry to sunrise, then the classic EVA, language and exploration stay independent',()=>{
 const u=actual()
 const {key,press,advance,actions,input,inspect,text,read,route}=u
 assert.equal(inspect().story.stage,'opening')
 assert.match(text(),/Until Sunrise/)
 key('KeyP');advance(15);assert.equal(inspect().story.t,0)
 key('KeyP');advance(4.5);assert.ok(inspect().mote)
 press('us:skip','us:motor');advance(4);press('us:motor');advance(4)
 press('usGear:cell','us:start')
 press('us:run');advance(9.5)
 assert.equal(inspect().panels,10)
 press('usFin:12','us:run');advance(5.8)
 assert.equal(inspect().day,0);input('usIT',90)
 press('us:run');advance(4.6);press('us:send','us:run');advance(3.81);press('us:run')
 assert.equal(inspect().story.stage,'inspect')
 press('us:patrol','patrol:1');assert.match(text(),/Expert is manual/)
 press('pilot:launch');key('KeyG');advance(1.3)
 assert.equal(inspect().mote.vs,0)
 press('pilot:play');const t=inspect().mote.elapsed
 advance(.8);assert.equal(inspect().mote.elapsed,t)
 press('pilot:play');advance(63)
 assert.match(text(),/Incomplete/)
 assert.equal(journey(read().until).stage,'inspect')
 press('patrol:0','pilot:launch')
 for(let i=0;i<3;i++){
    key('KeyG');advance(i?9.5:4.2);key('KeyR');advance(3.78)
    assert.equal(inspect().mote.count,i)
    assert.equal(journey(read().until).stage,'inspect')
    advance(4.02)
 }
 assert.ok(actions().includes('endPatrol'))
 key('Space')
 assert.equal(inspect().story.stage,'lock')
 press('us:wrench')
 assert.ok(inspect().eva.mimo)
 for(const shortcut of ['KeyE','KeyL','KeyC']){
   key(shortcut)
   assert.ok(inspect().eva?.mimo)
   assert.equal(u.location.hash,'#until-sunrise')
 }
 key('KeyG');advance(9);press('boltNext','us:homeward');advance(2)
  assert.equal(inspect().story.stage,'return')
  assert.equal(inspect().day,0)
  press('us:pause')
  const wait=inspect().orbitTime
  advance(3)
  near(inspect().orbitTime,wait)
  press('us:pause');advance(5)
 assert.equal(inspect().story.stage,'light')
 press('us:skip')
 assert.equal(inspect().story.stage,'report');assert.match(text(),/Map delivered/)
 const q=read(),r=journey(q.until)
 near(r.live.work,144+1/6)
 assert.ok(r.live.battery>58&&r.live.battery<59)
 const rebuilt=mission(q.until)
 assert.equal(rebuilt.inspect().story.stage,'report')
 route('#bolt-1')
 assert.ok(inspect().eva&&!inspect().eva.mimo)
 route('#sunrise');assert.ok(!inspect().mote&&!inspect().eva)
 route('#until-sunrise')
 assert.equal(inspect().story.stage,'report')
 assert.deepEqual(read().until,q.until)
 assert.deepEqual(u.errors,[])
})

test('an exact flight, hand check and arrival transfer via slots, undo and lossless file export',async()=>{
 const {logFile,readLog}=await import('../src/saves.js')
 const win=successful()
 for(const save of [win,secured(),flew(),planned()]){
   const raw=logFile({until:save},125)
   const newBook=readLog(raw).profile.until
   assert.deepEqual(newBook,journey(save).book)
   assert.equal(journey(newBook).stage,journey(save).stage)
   assert.ok(raw.length<1048576)
 }
 const u=testRig({start:'#until-sunrise',save:{until:win}})
 u.press('settings','vault','writeSlot:0','importSave')
 u.choose('flightFile',[{size:123,text:async()=>logFile({until:planned()})}])
 await new Promise(resolve=>setImmediate(resolve))
 u.press('confirmSave')
 assert.equal(journey(u.read().until).stage,'inspect')
 u.press('settings','vault','beforeLoad','confirmSave')
 assert.equal(journey(u.read().until).stage,'report')
})
test('do not round a failing 134.983 kWh up to the target or suggest more than rated power',()=>{
 const saved=planned()
 saved.steps.forEach((row,i)=>{row[0]=[90,90,89,90,94][i]})
 saved.arrived=true
 const u=testRig({start:'#until-sunrise',save:{until:saved}})
 assert.equal(u.inspect().story.stage,'loss')
 assert.match(u.text(),/134\.983/)
 const impossible=planned()
 impossible.steps.forEach((row,i)=>{row[0]=i===4?100:60})
 const a=testRig({start:'#until-sunrise',save:{until:{...impossible,arrived:true}}})
 a.press('us:back')
 assert.match(a.text(),/100 kW falls short/)
 assert.doesNotMatch(a.text(),/Increase IT power/)
})

test('the displayed steady load interval equals exhaustive whole-kW flight results at real decision gates',()=>{
 let probes=0,seed=7
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(const mod of ['cell','laser','cool']){
   for(let count=0;count<=4;count++)for(let j=0;j<17;j++){
     const steps=Array.from({length:count},(_,i)=>[j===0?92:60+Math.floor(rand()*41),j<8?12:[8,10,12][Math.floor(rand()*3)],i===3&&j!==16])
     const s=journey({...build(),mod,steps}).live
     for(const panels of [8,10,12])for(const sending of s.time===72?[false,true]:[false]){
        Object.assign(s,{panels,sending})
        const before=JSON.stringify(s)
        const range=steadyLoads(s)
        for(let load=60;load<=100;load++){
           const test={...s,load,trace:[...s.trace]}
           if(test.time<72){
             integrate(test,72-test.time)
             test.sending=true
           }
           integrate(test,90-test.time)
           const passing=verdict(test).win
           const inside=!!range&&load>=range.min&&load<=range.max
           assert.equal(inside,passing,[mod,count,panels,sending,load,JSON.stringify(range)].join('/'))
           probes++
        }
        assert.equal(JSON.stringify(s),before)
     }
   }
 }
 assert.equal(probes,37638)
})
test('the load strip responds to panel isolation and stays blank until the player arms contact',()=>{
 const s=planned()
 const u=testRig({start:'#until-sunrise',save:{until:{...s,steps:s.steps.slice(0,1)}}})
 const strip=()=>u.get('usLoadHint').textContent
 u.press('usFin:8')
 const derated=strip()
 u.press('usFin:12')
 assert.notEqual(strip(),derated)
 assert.match(strip(),/kW/)
 const v=testRig({start:'#until-sunrise',save:{until:{...s,steps:s.steps.slice(0,3)}}})
 assert.match(v.get('usLoadHint').textContent,/Link off/)
 v.press('us:send')
 assert.match(v.get('usLoadHint').textContent,/kW/)
})

test('Lan Bay issues no receipt, download action or card for a preview, a grip, a missing transfer or an unfinished driver',async()=>{
 const {flightRecord}=await import('../src/until-card.js')
 const sample=successful()
 const f=flightRecord(sample)
 assert.equal(f.ports,3);assert.equal(f.trace.length,91)
 assert.equal(f.torque,journey(sample).driver.torque)
 assert.deepEqual(f.watts,[92,92,92,92,92])
 assert.ok(testRig({start:'#until-sunrise',save:{until:sample}}).target('postcard'))
 for(const raw of [null,planned(),secured(),{...sample,bolt:null},{...sample,sortie:null},{...sample,steps:sample.steps.map(([l,n])=>[l,n,false])}]){
    assert.equal(flightRecord(raw),null)
    const u=testRig({start:'#until-sunrise',save:{until:raw}})
    assert.equal(u.target('postcard'),null)
    assert.doesNotMatch(u.text(),/RECEIVED|DISPATCHED/)
 }
 const q=testRig({start:'#until-sunrise',save:{until:secured()}})
 q.press('us:homeward');q.advance(5.6)
 assert.doesNotMatch(q.text(),/RECEIVED/)
 q.advance(1.5)
 assert.match(q.text(),/RECEIVED/)
 q.press('us:quiet')
 assert.doesNotMatch(q.text(),/RECEIVED/)
})

test('an overheated first leg cannot be cured by reopening the valve at minute 35',()=>{
 for(const lang of ['en','zh']){
   const p={...planned(),arrived:true}
   p.steps[0][1]=8
   const u=testRig({start:'#until-sunrise',save:{lang,until:p}})
   assert.equal(u.inspect().story.stage,'loss')
   assert.match(u.text(),lang==='en'?/before the valve trip/:/首段积热超限/)
   u.press('us:back')
   assert.match(u.text(),/00:00/)
   const retry=testRig({start:'#until-sunrise',save:{lang,until:p}})
   retry.press('us:revisit')
   assert.equal(retry.read().until.steps.length,0)
   assert.equal(retry.inspect().panels,8)
   assert.equal(retry.inspect().load,92)
   const keys=testRig({start:'#until-sunrise',save:{lang,until:p}})
   keys.key('Space')
   assert.equal(keys.read().until.steps.length,0)
   retry.press('usFin:12')
   assert.match(retry.get('usLoadHint').textContent,/kW/)
 }
})
test('a review recommends a reachable hold and preserves the dispatch prefix, including a missed link',()=>{
 let seed=9,count=0
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 for(const mod of parts){
   for(let k=0;k<80;k++){
     const p={...planned(),mod,arrived:true}
     if(k===0)p.steps[3][2]=false
     else for(let i=0;i<5;i++)p.steps[i]=[60+Math.floor(random()*41),[8,10,12,12][Math.floor(random()*4)],i===3&&k%3!==0]
     const r=journey(p)
     if(r.stage!=='loss')continue
     const before=JSON.stringify(r),guide=recoveryGuide(r)
     assert.equal(JSON.stringify(r),before)
     if(k===0)assert.equal(guide.minute,72)
     for(const choice of [guide.min,guide.max]){
       const fixed=p.steps.map((step,i)=>i<guide.index?step:[choice,12,i===3])
       assert.equal(journey({...p,steps:fixed}).stage,'inspect')
     }
     assert.equal(order(r,'revisit'),'step')
     assert.equal(r.live.time,guide.minute)
     assert.deepEqual(r.book.steps,p.steps.slice(0,guide.index))
     assert.deepEqual([r.live.load,r.live.panels,r.live.sending],p.steps[guide.index])
     count++
   }
 }
 assert.ok(count>200)
})
