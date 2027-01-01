import {test} from 'node:test'
import assert from 'node:assert/strict'
import {sceneLoader} from '../src/load-scenes.js'
import {testRig} from '../tools/test-rig.mjs'

const flush=()=>new Promise(r=>setImmediate(r))
function harness(fetch=async n=>n){
 const calls=[],mounted=[],events=[]
 const attach=new Proxy({},{get:(_,key)=>(...parts)=>mounted.push([key,...parts])})
 const loader=sceneLoader(name=>{calls.push(name);return fetch(name)},attach,s=>events.push(s))
 return {calls,mounted,events,...loader}
}

test('menu, deep links and films request only the rigs their real frames use',async()=>{
 const robot=['mimo','mimokey'],flight=['aurora','limen','tern'],yard=['keel','gantry'],relay=['kite','flock']
 for(const [start,files] of [
   ['',[]],['#sunrise',[]],['#until-sunrise',robot],['#mote',robot],['#mimo',robot],['#inspection',robot],
   ['#eva',['eva']],['#bolt-1',['eva']],['#rail',['rail']],['#scan-1',['rail']],
   ['#cupola',['cupola']],['#seed-1',['seed']],['#gantry',yard],['#shipyard',yard],['#farshore-1',yard],
   ['#kite',relay],['#formation',relay],['#return',relay],['#tern',flight],['#limen',flight],
   ['#flight',[...flight,...yard,...relay]]
 ]){
   const d=testRig({start}).inspect(),l=harness()
   l.preload(d)
   assert.deepEqual(l.calls,files,start)
   await flush()
   assert.deepEqual(l.mounted,[],start+' requires the parent station')
   assert.equal(l.request(d),true)
   assert.equal(l.request(d),true)
   assert.deepEqual(l.calls,files,start+' should not refetch')
   assert.deepEqual(l.events,[],start+' already loaded before boot')
 }
 const tool=harness()
 const repair={view:'sunrise',eva:{mimo:{}}}
 tool.request({story:{stage:'opening'}})
 await flush()
 assert.equal(tool.request(repair),true)
 assert.deepEqual(tool.calls,robot)
 assert.equal(tool.request({view:'sunrise',eva:{}}),false)
 await flush()
 assert.deepEqual(tool.calls,[...robot,'eva'])
 assert.equal(tool.request(repair),true)
 assert.deepEqual(tool.events,['loading','ready','loading','ready'])
})

test('a failed component never mounts a partial kit or substitutes the old MOTE model',async t=>{
 const errors=t.mock.method(console,'error',()=>{})
 let offline=true
 const l=harness(async name=>{
   if(name==='mimokey'&&offline)throw Error('offline')
   return name
 })
 const job={eva:{mimo:{}}}
 assert.equal(l.request(job),false)
 assert.equal(l.request(job),false)
 await flush()
 assert.deepEqual(l.events,['loading','failed'])
 assert.deepEqual(l.mounted,[])
 assert.equal(errors.mock.calls.length,1)
 offline=false
 assert.equal(l.request(job),false)
 assert.equal(l.request(job,true),false)
 await flush()
 assert.deepEqual(l.events,['loading','failed','loading','ready'])
 assert.deepEqual(l.calls,['mimo','mimokey','mimo','mimokey'])
 assert.deepEqual(l.mounted.at(-1),['mimo','mimo','mimokey'])
 assert.equal(l.request(job),true)
})

test('leaving or disposing a pending scene cannot take over the new camera',async()=>{
 const pending={}
 const l=harness(name=>new Promise(resolve=>pending[name]=resolve))
 l.request({roof:{}})
 l.request({seed:{}})
 pending.rail('rail')
 await flush()
 assert.deepEqual(l.mounted,[])
 assert.deepEqual(l.events,['loading'])
 pending.seed('seed')
 await flush()
 assert.deepEqual(l.mounted,[['seed','seed']])
 assert.deepEqual(l.events,['loading','ready'])
 l.request({cupola:{}})
 assert.equal(l.request({view:'home'}),true)
 pending.cupola('cupola')
 await flush()
 assert.deepEqual(l.events,['loading','ready','loading','ready'])
 l.request({roof:{}})
 l.dispose()
 pending.rail('rail')
 await flush()
 assert.deepEqual(l.events,['loading','ready','loading','ready','loading'])
 assert.deepEqual(l.mounted,[['seed','seed']])
})

// The production UI uses a native modal. Provide linkedom with the same
// open/close methods as the existing recovery dialog in the controller rig.
function withDialog(){
 const r=testRig({start:'#until-sunrise'})
 const make=r.document.createElement
 r.document.createElement=(tag,...args)=>{
   const e=make(tag,...args)
   if(tag==='dialog'){
     e.close=()=>{e.open=false}
     e.showModal=()=>{e.open=true}
   }
   return e
 }
 return r
}
test('waiting and failed downloads freeze the opening clock, reject hotkeys and keep Retry usable',()=>{
 const r=withDialog()
 const begin=r.inspect().story.t
 let retries=0
 r.project.retryHardware=()=>{retries++;r.display('hardware-loading')}
 r.display('hardware-loading')
 r.advance(12)
 r.key('Space',' ')
 assert.equal(r.inspect().story.t,begin)
 r.display('hardware-failed')
 assert.equal(r.get('hardwarePrompt').open,true)
 r.press('hardwareRetry')
 assert.equal(retries,1)
 r.advance(6)
 assert.equal(r.inspect().story.t,begin)
 r.display('hardware-ready')
 assert.equal(r.get('hardwarePrompt'),null)
 r.advance(.3)
 assert.ok(Math.abs(r.inspect().story.t-begin-.3)<.001)
 assert.deepEqual(r.errors,[])
})

test('Escape and the menu button both leave an unavailable mission',()=>{
 for(const key of [true,false]){
   const r=withDialog()
   r.project.fit=()=>{if(r.inspect().view==='home')r.display('hardware-ready')}
   r.display('hardware-failed')
   if(key)r.key('Escape')
   else r.press('hardwareHome')
   assert.equal(r.inspect().view,'home')
   assert.equal(r.get('hardwarePrompt'),null)
   assert.deepEqual(r.errors,[])
 }
})

test('a scrub made before the loading prompt cannot move the flight clock',()=>{
 const r=testRig({start:'#flight'})
 r.display('hardware-loading')
 assert.equal(r.get('content').inert,true)
 assert.equal(r.get('space').inert,true)
 r.input('previewClock',1300)
 assert.equal(r.inspect().preview.seconds,0)
 r.display('hardware-ready')
 assert.equal(r.get('content').inert,false)
 assert.equal(r.get('space').inert,false)
 r.input('previewClock',1300)
 assert.equal(r.inspect().preview.seconds,13)
 assert.deepEqual(r.errors,[])
})

test('graphics recovery stays above a failed download and restores its retry dialog',()=>{
 const r=withDialog()
 r.display('hardware-loading')
 r.display('lost')
 r.display('hardware-failed')
 assert.equal(r.get('recovery').open,true)
 assert.equal(r.get('hardwarePrompt'),null)
 r.display('restored')
 r.response()
 assert.equal(r.get('recovery').open,false)
 assert.equal(r.get('hardwarePrompt').open,true)
 r.display('hardware-ready')
 assert.equal(r.get('hardwarePrompt'),null)
 assert.equal(r.get('content').inert,false)
 assert.deepEqual(r.errors,[])
})

test('address changes during loading honor the last destination, even when clearing an entry link',()=>{
 for(const start of ['', '#grapple','#service','#until-sunrise']){
   const u=testRig({start,deferReady:true})
   assert.ok(u.get('nav').hasAttribute('inert'))
   u.route('#mote')
   u.route('#until-sunrise')
   u.key('Space')
   u.reconnect(true)
   assert.ok(!u.get('nav').hasAttribute('inert'))
   assert.equal(u.inspect().story.stage,'opening')
   assert.equal(u.location.hash,'#until-sunrise')
   assert.ok(!u.get('modal').open)
   assert.deepEqual(u.errors,[])
 }
 const back=testRig({start:'#until-sunrise',deferReady:true})
 back.route('')
 back.reconnect(true)
 assert.equal(back.inspect().view,'home')
 assert.equal(back.location.hash,'')
})
test('retry is available only on a 3D boot failure',()=>{
 const s=testRig({start:'',flat:true})
 assert.ok(s.actions().includes('reload3D'))
 s.reconnect(true)
 assert.ok(!s.actions().includes('reload3D'))
})

test('MIMO deck link arrives before launch, keeps charging separate from timed inspection and leaves the old view intact',()=>{
  for(const start of ['#mimo','#mote']){
    const u=testRig({start})
    assert.equal(u.inspect().mote.deck,start==='#mimo')
    u.advance(21)
    assert.equal(u.inspect().mote.stage,'brief')
    assert.equal(u.inspect().mote.count,0)
    assert.equal(u.inspect().mote.elapsed,0)
    u.press('pilot:deck')
    assert.equal(u.location.hash,start==='#mimo'?'#mote':'#mimo')
    u.press('pilot:launch')
    u.advance(.4)
    assert.equal(u.inspect().mote.stage,'flight')
    assert.ok(u.inspect().mote.elapsed>0)
    assert.deepEqual(u.errors,[])
  }
})
test('a visitor may pick a destination during first load without issuing a flight command',()=>{
  for(const start of ['','#mote','#until-sunrise','#missions']){
    const u=testRig({start,deferReady:true})
    u.route('#mimo')
    assert.equal(u.get('bootPicks').querySelector('[aria-current]').getAttribute('href'),'#mimo')
    u.advance(13)
    u.key('Space')
    u.reconnect(true)
    assert.equal(u.inspect().mote.deck,true,start)
    assert.equal(u.inspect().mote.stage,'brief')
    assert.equal(u.location.hash,'#mimo')
    assert.ok(!u.get('modal').open)
    assert.deepEqual(u.errors,[])
  }
})
