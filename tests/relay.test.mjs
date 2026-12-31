import test from 'node:test'
import assert from 'node:assert/strict'
import {advance,ceiling,chainMedals,chassis,command,dense,finished,Hz,
  linkRecord,loadRelay,pulse,rating,resumeLink} from '../src/downlink.js'
import {passes} from '../src/passes.js'
import {commitOrder,done,extract,orderCode,previewOrder,quicker,relayFrame,
  relayRating,relayRecord,resumeRelay,transfer,windowAt,canPulse} from '../src/crosslink.js'
import {beam,periodTicks,steps,epochTime} from '../src/cross-track.js'
import {matchFlight,manifestId,storeFlight} from '../src/manifest-log.js'
import {modes,supply} from '../src/payload.js'
import {defaults,restore} from '../src/profile.js'
import {readLog,logFile} from '../src/saves.js'
import {replay,record} from '../src/survey.js'
import {testRig} from '../tools/test-rig.mjs'
import {solve} from '../tools/relay-study.mjs'
import {tapes} from '../tools/link-study.mjs'
const near=(a,b,eps=1e-6)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=eps,[a,b].join(' ~ '))
const kits=['','laser','cell','cool']
const captures=[[3,7,19,29],[11,3,5,15,19,29],[3,7,9,13,25,23,19,29]]
const report=(m,k='',codes=captures[m])=>record(replay(m,k,codes))
const log=p=>readLog(logFile(p,301)).profile
function route(m,k='',survey=report(m,k)){
 const source=transfer(m,k,survey)
 let s=source
 for(const code of solve(m,k).best.orders){
   if(done(s))break
   s=commitOrder(s,code)
   assert.ok(s)
 }
 assert.ok(done(s))
 return relayRecord(s)
}
function echo(m,relay,events=tapes[m][2]){
 const s=loadRelay(chassis(m,relay.kit),relay)
 assert.ok(s)
 for(const [time,k] of events){
   advance(s,time*Hz)
   if(finished(s))break
   command(s,k)
 }
 advance(s,s.end)
 assert.ok(finished(s))
 return s
}

test('every two-head schedule can stock every pass, using the physical advance and the declared hardware',()=>{
 for(const kit of kits)for(let m=0;m<modes.length;m++){
   const {best,late,upper,goal}=solve(m,kit)
   assert.equal(upper,goal)
   assert.equal(best.total,goal)
   assert.equal(best.stars,3)
   assert.deepEqual(best.tiles,modes[m].packets)
   if(!kit)assert.equal(late.total,[52,71,84][m])
   let s=transfer(m,kit)
   for(const code of best.orders){
     const p=previewOrder(s,code)
     assert.equal(p.head,quicker(s,p.id))
     assert.notEqual(p.standby,p.id)
     const r=relayFrame(s,p,0)
     for(const [i,h] of r.heads.entries()){
        const target=s.heads[i]
        const a=target<0?{yaw:0,pitch:0}:beam(m,target,r.time,i)
        near(h.yaw,a.yaw);near(h.pitch,a.pitch)
     }
     let n=0
     for(let i=0;i<=48;i++){
       const f=relayFrame(s,p,i/4)
       assert.ok(f.added>=n&&f.added<=p.added)
       if(f.flow){
         assert.ok(f.heads[p.head].ready)
         assert.ok(f.time>=r.time+p.start&&f.time<r.time+p.band.b)
       }
       n=f.added
     }
     const f=relayFrame(s,p,periodTicks)
     assert.equal(n,p.added)
     const next=commitOrder(s,code)
     assert.equal(next.tiles[p.id],s.tiles[p.id]+n)
     assert.equal(next.slot,s.slot+1)
     const start=relayFrame(next)
     near(start.time,f.time)
     for(const i of [0,1]){
       near(start.heads[i].yaw,f.heads[i].yaw);near(start.heads[i].pitch,f.heads[i].pitch)
     }
     s=next
   }
   assert.ok(done(s))
   assert.equal(commitOrder(s,best.orders[0]),null)
   assert.deepEqual(resumeRelay(m,relayRecord(s)),s)
 }
})

test('a clear path can be clipped by the limb or by the reservation, never open beyond both',()=>{
 let partial=0,blocked=0,full=0
 for(let m=0;m<3;m++)for(let i=0;i<steps[m];i++)for(let h=0;h<2;h++)for(let id=0;id<passes[m].length;id++){
    const a=windowAt(m,i,h,id)
    if(a.blocked)blocked++
    if(a.trimmed&&a.a<a.b)partial++
    if(a.a===0&&a.b===12)full++
    for(let j=0;j<60;j++){
      const t=(j+.5)/5
      const path=beam(m,id,epochTime(m,i)+t,h)
      const sky=path.clearance>80&&path.delta>Math.PI/10
      assert.equal(t>=a.a&&t<a.b,t>=a.open&&t<a.close&&sky)
    }
 }
 assert.ok(full>0&&partial>0&&blocked>0,JSON.stringify({full,partial,blocked}))
})

test('cooldown, kit budgets, invalid tapes and early closure are enforced when loading',()=>{
 const a=transfer(),hot=commitOrder(a,orderCode(0,0,1,true))
 assert.ok(!canPulse(hot))
 assert.equal(previewOrder(hot,orderCode(1,1,0,true)),null)
 assert.equal(canPulse(commitOrder(transfer(1,'cell'),orderCode(0,0,1,true))),false)
 assert.equal(canPulse(commitOrder(transfer(1,'cool'),orderCode(0,0,1,true))),true)
 for(const v of [NaN,0,2.1,64,-3,orderCode(1,3,0),orderCode(1,0,2),null,undefined,'8']){
   assert.equal(previewOrder(a,v),null)
   assert.equal(resumeRelay(0,{kit:'',orders:[v]}),null)
 }
 const row=route(0)
 const s=resumeRelay(0,{...row,total:0,tiles:[3,8],stars:1})
 assert.deepEqual(relayRecord(s),row)
 for(const v of [{...row,orders:[...row.orders,8]},{...row,kit:'laser'},
       {...row,kit:'wrong'},{...row,survey:{...row.survey,play:[3,99]}}]){
   assert.equal(resumeRelay(0,v),null)
 }
 assert.equal(loadRelay(chassis(0),{...row,orders:[8]}),null)
 assert.equal(loadRelay(chassis(0,'cell'),row),null)
 const bad=Array(7).fill(8)
 assert.equal(loadRelay(chassis(0),{...row,orders:bad}),null)
 assert.equal(resumeLink(0,{kit:'',tick:0,orders:[],survey:report(0,'',[2,6,18,28]),relay:row}),null)
})

test('survey → crosslink → Echo works for all twelve routes and cannot inflate a partially imaged pass',()=>{
 for(const k of kits)for(let m=0;m<3;m++){
   const supply=route(m,k)
   assert.equal(supply.survey.stars,3)
   assert.equal(supply.stars,3)
   const s=echo(m,supply)
   assert.ok(s.tiles.every((v,j)=>v<=supply.tiles[j]))
   assert.equal(3,rating(s).stars,JSON.stringify([k,m,s.tiles]))
   assert.equal(chainMedals(s),3)
   const a=linkRecord(s)
   const q=resumeLink(m,{...a,total:0,tiles:[],survey:{...a.survey,score:0}})
   assert.deepEqual(linkRecord(q),a)
   assert.equal(chainMedals(q),3)
 }
 for(const [play,n,cap] of [[[1,7,17,29],1,[19,23]],[[1,7,19,29],2,[24,29]],[[3,7,19,29],3,[29,35]]]){
    const q=report(0,'',play),batch=route(0,'',q),s=echo(0,batch)
    assert.equal(q.stars,n)
    assert.deepEqual(supply(0,q),cap)
    assert.deepEqual(ceiling(s),cap)
    assert.deepEqual(s.tiles,cap)
    assert.equal(chainMedals(s),n)
    assert.equal(chainMedals(echo(0,route(0,'',null))),0)
 }
})

test('save files restore distinct inputs, play back a validated chain and discard malformed history',()=>{
 const p=defaults()
 const e=p.links[0],r=p.relays[0]
 const rows=[]
 for(const [index,play] of [[1,7,17,29],[1,7,19,29],[2,6,18,28],[3,7,19,29],[0,6,18,28]].entries()){
    const v=route(0,'',report(0,'',play))
    const a=loadRelay(chassis(0),v)
    command(a,dense);advance(a,(5+index)*Hz)
    storeFlight(e,linkRecord(a),true)
    const b=resumeRelay(0,{...v,orders:[8,8]})
    storeFlight(r,relayRecord(b),true)
    rows.push(linkRecord(a))
 }
 r.best=r.delivery=route(0)
 e.best=e.chain=linkRecord(echo(0,r.best))
 const q=log(p)
 for(const [b,a] of [[q.links[0],e],[q.relays[0],r]]){
    assert.deepEqual(b,a)
    assert.equal(b.recent.length,3)
    assert.equal(new Set([b.draft,...b.recent].map(manifestId)).size,4)
 }
 assert.equal(matchFlight(e,rows[0]),undefined)
 assert.deepEqual(matchFlight(e,rows[2]),rows[2])
 const frozen=JSON.parse(JSON.stringify(q))
 const d=frozen.links[0]
 d.chain.relay.orders[2]=64
 d.recent=[d.draft,{...d.recent[0],orders:[-1]},d.recent[1],d.recent[2]]
 frozen.relays[0].delivery.survey.play[0]=29
 const clean=restore(frozen)
 assert.equal(clean.links[0].chain,null)
 assert.equal(clean.links[0].recent.length,1)
 assert.equal(clean.relays[0].delivery,null)
 assert.deepEqual(clean.links[0].best,e.best)
 assert.deepEqual(clean.relays[0].best,r.best)
})

function measure(a){
 for(const k of captures[0]){
    if(k===29)a.press('surveyPlay')
    else a.press('surveySelect:'+Math.floor(k/4),'surveyDetail:'+(k>>1&1),'surveyPlay')
    a.advance(.06);a.key('KeyE');a.advance(.02)
 }
 a.press('surveyRelay')
}
function send(a,orders=solve(0).best.orders){
 for(const code of orders){
   const {id,standby,boost,head}=extract(code)
   a.press('relayTarget:'+id,'relaySpare:'+standby)
   if(boost)a.press('relayBoost')
   assert.equal(a.inspect().cross.active,head)
   a.press('relayGo');a.advance(.19);a.key('KeyE')
 }
}
test('interactive chain passes its measured inventory through both desks, awards a medal and returns to the survey',()=>{
 const a=testRig({start:'#survey',save:{lang:'zh'}})
 measure(a)
 assert.equal(a.location.hash,'#relay')
 assert.match(a.text(),/实战测绘/)
 const before=a.read().surveys
 send(a)
 assert.equal(a.read().relays[0].delivery.total,64)
 assert.ok(a.actions().includes('relayReceive'))
 a.press('relayUndo')
 assert.equal(a.read().relays[0].draft.orders.length,5)
 a.press('relayGo','relaySkip','relayReview')
 a.advance(.95)
 assert.equal(a.inspect().cross.slot,0)
 a.press('relayStop','relayReceive')
 assert.equal(a.location.hash,'#downlink')
 assert.match(a.text(),/TIDE → TANGENT/)
 a.press('rxChannel:5','rxRun')
 a.advance(15)
 a.key('Digit2')
 a.advance(30)
 const p=a.read()
 const archived=p.links[0].chain
 assert.equal(archived.stars,3)
 assert.deepEqual(archived.relay.orders,p.relays[0].delivery.orders)
 assert.ok(archived.total>=55)
 assert.deepEqual(log(p).links[0].chain,archived)
 a.press('manifests','rxChain')
 a.advance(1.55)
 assert.ok(a.inspect().echo.link.q.now>0)
 a.press('rxLeaveBest','rxExit')
 assert.equal(a.location.hash,'#relay')
 assert.ok(a.actions().includes('relayReceive'))
 a.press('relayExit');assert.equal(a.location.hash,'#survey')
 assert.deepEqual(a.read().surveys,before)
 assert.deepEqual(a.errors,[])
})

test('four craft, preview, active slot, hidden controls, pause, non-destructive recovery and command recall',()=>{
 const a=testRig({start:'#tangent',save:{lang:'en'}})
 a.press('relayEnter:0','relayMode:2')
 assert.ok(a.actions().includes('relaySpare:3'))
 a.key('Digit3','3',{shiftKey:true})
 assert.match(a.text(),/B → K-12/)
 a.key('KeyX')
 assert.equal(a.inspect().cross.active,1)
 a.key('KeyA');a.key('Space')
 a.advance(.44)
 const time=a.inspect().cross.time
 near(time,epochTime(2,0)+1.76)
 a.key('Space');a.advance(.5)
 near(a.inspect().cross.time,time)
 a.key('KeyH')
 assert.ok(a.inspect().cross.clean)
 a.key('Escape')
 assert.ok(!a.inspect().cross.clean)
 a.press('relaySkip')
 const row=a.read().relays[2].draft
 assert.deepEqual(row.orders,[orderCode(1,0,2,true)])
 const b=testRig({start:'#relay',save:a.read()})
 b.press('relayMode:2')
 assert.match(b.text(),/K-12/)
 assert.equal(b.inspect().cross.slot,1)
 b.key('KeyZ')
 assert.equal(b.inspect().cross.slot,0)
 assert.equal(b.inspect().cross.active,1)
 b.press('relayGo','relaySkip')
 assert.deepEqual(b.read().relays[2].draft,row)
 b.key('KeyR')
 assert.match(b.get('content').innerHTML,/Confirm reset/)
 b.key('KeyR')
 assert.equal(b.inspect().cross.slot,0)
 assert.equal(b.read().relays[2].draft,null)
 a.press('relayExit')
 assert.equal(a.location.hash,'#tangent')
 assert.deepEqual(a.errors,[])
 assert.deepEqual(b.errors,[])
})

test('reloading training and relayed links keeps both clocks and restores the next aim',()=>{
 const p=defaults()
 p.surveys[0].best=report(0)
 const a=testRig({start:'#relay',save:p})
 a.press('relayGo','relaySkip')
 assert.match(a.text(),/B → K-05/)
 a.press('manifests','relayManifest:0','relayGo','relaySkip','relayGo','relaySkip')
 const r=a.read().relays[0]
 assert.equal(r.draft.orders.length,2)
 assert.ok(r.draft.survey)
 assert.equal(r.recent[0].orders.length,1)
 assert.equal(r.recent[0].survey,null)
 const restored=testRig({start:'#relay',save:a.read()})
 restored.key('KeyL')
 restored.press('relayManifest:1')
 assert.match(restored.text(),/B → K-05/)
 const seed=defaults()
 seed.relays[0].delivery=route(0)
 const b=testRig({start:'#downlink',save:seed})
 b.key('KeyD');b.key('Space');b.advance(11.25)
 b.press('manifests');b.advance(1)
 near(b.inspect().echo.link.q.now,45)
 b.press('rxManifest:0')
 assert.match(b.text(),/TANGENT/)
 near(b.inspect().echo.link.q.now,0)
 b.key('Space');b.advance(4.25)
 b.key('KeyL');b.press('rxManifest:1')
 near(b.inspect().echo.link.q.now,45)
 const reboot=testRig({start:'#downlink',save:b.read()})
 reboot.press('manifests','rxManifest:1')
 near(reboot.inspect().echo.link.q.now,45)
 reboot.key('KeyL');reboot.press('rxManifest:0')
 near(reboot.inspect().echo.link.q.now,17)
 assert.ok(reboot.read().links[0].recent.length)
})
