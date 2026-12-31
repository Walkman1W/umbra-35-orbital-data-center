import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {testRig} from '../tools/test-rig.mjs'
import {tabRoutes,indexOfWork} from '../src/journal.js'
import {defaults} from '../src/profile.js'
import {fixtures} from '../tools/watch-study.mjs'

const mock=()=>Array(6).fill('test')
const status=p=>indexOfWork(p,a=>a,{title:mock,brief:mock,glyphs:mock(),jobs:mock})
const logRows=u=>Array.from(u.get('logList').querySelectorAll('button')).map(k=>k.dataset.go)
test('the flight log has four bilingual sections, 53 real entries and 144 available medals, all covers shipped',()=>{
 const empty=status(defaults())
 assert.equal(empty.total,53);assert.equal(empty.max,144)
 assert.equal(empty.stars,0);assert.equal(empty.done,0)
 const rows=empty.groups.flatMap(g=>g.rows)
 assert.equal(new Set(rows.map(r=>r.key)).size,53)
 for(const row of rows)assert.ok(existsSync('public/journal/'+row.art+'.jpg'),row.art)
 for(const lang of ['en','zh']){
   const u=testRig({start:'#missions',save:{lang}})
   for(const [page,group] of empty.groups.entries()){
     u.key('Digit'+(page+1))
     assert.deepEqual(logRows(u),group.rows.map(r=>r.key))
     assert.equal(u.location.hash,tabRoutes[page])
     assert.doesNotMatch(u.get('modal').innerHTML,/undefined|\bNaN\b/)
   }
   u.key('ArrowRight');assert.equal(u.location.hash,'#missions')
   u.key('ArrowLeft');assert.equal(u.location.hash,'#dispatch')
   u.press('close');assert.equal(u.location.hash,'')
   assert.deepEqual(u.errors,[])
 }
})
test('all 53 entries reach their own scene or a genuine briefing without an out-of-band controller call',()=>{
 const listing=status(defaults())
 for(const [page,group] of listing.groups.entries())for(const row of group.rows){
   const u=testRig({start:tabRoutes[page]})
   const [type,code]=row.key.split(':'),i=+code
   u.press(row.key);u.advance(.02)
   const v=u.inspect()
   switch(type){
     case 'level':
       assert.equal(v.view,['launch','rendezvous','deploy','arm','live','map'][i])
       assert.equal(u.read().cursor,i);break
     case 'dispatchBoot':assert.equal(v.restart.mode,i);break
     case 'dispatchBeam':assert.equal(v.handoff.mode,i);break
     case 'dispatchMote':assert.equal(v.mote.mode,i);break
     case 'dispatchPrime':assert.equal(u.location.hash,'#prime');assert.equal(v.palisade.prime.mode,i);break
     case 'dispatchTrim':assert.equal(u.location.hash,'#trim');assert.equal(v.limen.trim.mode,i);break
     case 'dispatchZero':assert.equal(u.location.hash,'#zero');assert.equal(v.cross.zero.mode,i);break
     case 'dispatchRelay':assert.equal(u.location.hash,'#relay');assert.equal(v.cross.mode,i);break
     case 'dispatchLink':assert.equal(u.location.hash,'#downlink');assert.equal(v.echo.link.mode,i);break
     case 'dispatchSurvey':assert.equal(u.location.hash,'#survey');assert.equal(v.survey.mode,i);break
     case 'dispatchSail':
       assert.equal(u.location.hash,'#array');assert.equal(v.sail.mode,i);break
     case 'dispatchLoop':
       assert.equal(u.location.hash,'#thermal');assert.equal(v.thermo.mode,i);break
     case 'dispatchRack':
       assert.equal(u.location.hash,'#rack')
       assert.equal(u.target('coldMode:'+i).getAttribute('aria-pressed'),'true');break
     case 'dispatchShift':
     case 'berth':
       assert.equal(v.view,'berth')
       assert.equal(u.read().berth.mode,i)
       assert.equal(v.berth.watch,null);break
     case 'dispatchBuild':
       assert.equal(v.view,'yard');assert.equal(u.read().yard.contract,i);break
     case 'campaign':
       assert.equal(u.get('modal').dataset.type,'briefing')
       u.press('newOps')
       assert.equal(u.inspect().dispatch.mode,i);break
     default:assert.fail(row.key)
   }
   if(page>0){assert.equal(u.read().active,false);assert.deepEqual(u.read().marks,[0,0,0,0,0,0])}
   assert.deepEqual(u.errors,[])
 }
})
test('commissioned stations can take duty from the index and never overwrite an edited design on entry',()=>{
 const u=testRig({start:'#dispatch',save:{berth:{drafts:fixtures,best:fixtures}}})
 const v=u.read()
 assert.equal(status(v).done,4)
 assert.equal(status(v).stars,12)
 u.press('dispatchShift:2')
 assert.ok(u.inspect().berth.watch)
 assert.deepEqual(u.read().watches[2].design,fixtures[2])
 const old=u.read()
 old.berth.drafts[2]=[4,8,0,0,0,0,0]
 const b=testRig({start:'#dispatch',save:old})
 b.press('dispatchShift:2')
 assert.equal(b.get('modal').dataset.type,'bayReset')
 assert.deepEqual(b.read().berth.drafts[2],old.berth.drafts[2])
 b.press('bayRestore:shift','bayShift')
 assert.deepEqual(Array.from(b.inspect().berth.plan),fixtures[2])
 assert.ok(b.inspect().berth.watch)
 assert.deepEqual(b.errors,[])
})
test('log totals use recorded medals, verified drawer results, certificates and the fleet thresholds',()=>{
 const best=[11,12,32,33,36,38,39,2]
 const u=testRig({start:'#service',save:{restarts:[1,0],handoffs:[2,3],patrols:[2,2],marks:[2,1,2,3,3,1],
   best:[96,117,142],service:[{best},{best:[1,2,0]}]}})
 const v=status(u.read())
 assert.equal(v.done,15)
 assert.equal(v.stars,34)
 assert.equal(v.groups[1].rows[6].awards,3)
 assert.equal(v.groups[1].rows[7].awards,0)
 assert.deepEqual(v.groups[3].rows.filter(r=>r.key.startsWith('campaign:')).map(r=>r.awards),[3,3,3])
})
test('same-tab fragment navigation switches director and log views, including the paused film and live drawer',()=>{
 const u=testRig({start:'',save:{reduce:true}})
 u.route('#service');u.press('logFilm');assert.ok(u.inspect().reel)
 u.route('#rack');assert.equal(u.inspect().cold.stage,'brief')
 u.route('#mote');assert.ok(u.inspect().mote);assert.ok(!u.inspect().cold)
 u.route('#shipyard');assert.equal(u.inspect().view,'berth')
 u.route('#missions');assert.ok(u.get('modal').open);u.press('level:1')
 u.route('#sunrise');assert.equal(u.inspect().focus,'vista')
 u.route('#flight');assert.equal(u.inspect().preview.seconds,0);assert.equal(u.location.hash,'#flight')
 u.route('');assert.equal(u.inspect().view,'home')
 assert.deepEqual(u.errors,[])
})

test('count terminal receipts in the dispatch section and flight log totals together',()=>{
 const p=defaults()
 p.links[2].best={stars:2,total:91}
 const list=status(p)
 assert.equal(list.done,1)
 assert.equal(list.stars,2)
 assert.equal(list.groups[3].done,1)
})
