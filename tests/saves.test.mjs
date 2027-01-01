import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,restore,flightStore,key} from '../src/profile.js'
import {readLog,logFile,limit,switchLog} from '../src/saves.js'
import {fixtures} from '../tools/watch-study.mjs'
import {balance} from '../src/berth.js'
import {openWatch} from '../src/watch.js'
import {validTape} from '../src/recorder.js'
import {dispatchState,commit,balanced} from '../src/dispatch.js'
import {testRig} from '../tools/test-rig.mjs'
const flight=()=>{
  const s=defaults()
  s.quality=0;s.lang='en';s.fx=51;s.reduce=true
  s.marks=[3,1,2,0,0,0]
  s.cursor=3;s.active=true
  s.berth.drafts[0]=s.berth.best[0]=fixtures[0].slice()
  const m=balance(0,s.berth.drafts[0])
  s.watches[0]=openWatch(m)
  s.watches[0].orders=[[4,4],[4,4],[3,4]]
  const d=s.shifts[0]=dispatchState(0)
  for(let n=0;n<5;n++){balanced(d);commit(d)}
  s.traces[0]=[
    [0,1],[.2,1],[.4,1],[.56,3],[.76,3],[.96,3],[2.37,9],
    [10.68,1],[10.88,1],[11.08,1],[11.71,3],[19.45,9],
    [27.76,1],[27.96,1],[28.16,1],[29.94,3],[36.53,9]]
  assert.ok(validTape(0,s.traces[0]))
  s.patrols[0]=3
  return s
}
const tick=()=>new Promise(done=>setImmediate(done))
test('a portable save restores accepted orders, the actual input tape and incomplete chapters',()=>{
 const p=flight(),log=logFile(p,987654321),loaded=readLog('\uFEFF'+log)
 assert.equal(loaded.stamp,987654321)
 assert.equal(loaded.profile.shifts[0].turn,5)
 assert.equal(loaded.profile.shifts[0].sent,p.shifts[0].sent)
 assert.equal(loaded.profile.watches[0].orders.length,3)
 assert.deepEqual(loaded.profile.traces[0],p.traces[0])
 assert.equal(logFile(loaded.profile,987654321),log)
 const host=defaults(),berth=host.berth,original=JSON.stringify(p.berth.drafts)
 switchLog(host,loaded.profile)
 assert.equal(host.berth,berth)
 assert.equal(JSON.stringify(berth.drafts),original)
 assert.equal(host.lang,'en')
 assert.equal(host.fx,68)
 assert.deepEqual(host.marks,p.marks)
 assert.equal(host.cursor,3)
 assert.equal(host.active,true)
})
test('tampered, invalid, shortened, future or oversized files are rejected before any import',()=>{
 const raw=logFile(flight())
 for(const input of [undefined,{},'[]','null','0','{','',raw.slice(0,-19),raw+raw,raw.replace('"cursor":3','"cursor":4'),raw.replace('"version":2','"version":7'),JSON.stringify(defaults()),raw+' '.repeat(limit)]){
   assert.equal(readLog(input),null)
 }
 const a=JSON.parse(raw)
 a.flight.extra='<img/onerror=alert(1)>'
 assert.equal(readLog(JSON.stringify(a)),null)
})
test('slot write, cancellation, preview, import, automatic undo and dock selection on live controls',async()=>{
 const u=testRig({start:'#shipyard',save:{reduce:true,lang:'zh'}})
 const {press,key:input,choose,get,read,actions}=u
 const first=read()
 press('settings','vault','writeSlot:0','writeSlot:1','writeSlot:2')
 assert.deepEqual(first,read())
 assert.ok(!u.target('viewSlot:0').hasAttribute('disabled'))
 press('writeSlot:1')
 assert.ok(actions().includes('confirmSave'))
 press('vault')
 choose('flightFile',[{size:120,text:async()=>logFile(flight())}])
 await tick()
 assert.ok(actions().includes('confirmSave'))
 assert.deepEqual(first,read())
 press('confirmSave')
 assert.equal(u.inspect().view,'home')
 assert.equal(read().shifts[0].turn,5)
 assert.equal(read().lang,'zh')
 assert.equal(read().reduce,true)
 press('berth')
 u.advance(.1)
 assert.deepEqual(Array.from(u.inspect().berth.plan),fixtures[0])
 input('Digit2');input('KeyQ')
 assert.notDeepEqual(read().berth.drafts[0],fixtures[0])
 press('settings','vault','beforeLoad','confirmSave')
 assert.deepEqual(read().berth,first.berth)
 assert.deepEqual(read().marks,first.marks)
 press('settings','vault','viewSlot:0','vault')
 assert.doesNotMatch(get('modal').innerHTML,/undefined|NaN/)
 assert.deepEqual(u.errors,[])
})
test('file dialog handles stale reads, quota errors and corrupt data without changing progress',async()=>{
 const u=testRig({start:'',save:flight()})
 const {press,read,get,choose,actions}=u
 const first=read()
 press('settings','vault')
 let pending
 choose('flightFile',[{size:78,text:()=>new Promise(r=>pending=r)}])
 press('close','settings','vault')
 pending(logFile(defaults()))
 await tick()
 assert.ok(!actions().includes('confirmSave'))
 const bad=[{size:limit+1,text(){throw Error('not read')}},{size:171,text:async()=>'<script>hi</script>'},{size:9,text:async()=>{throw Error('Bad file')}}]
 for(const item of bad){
   choose('flightFile',[item])
   await tick()
   assert.ok(!actions().includes('confirmSave'))
   assert.ok(get('modal').querySelector('[role=alert]'))
   assert.doesNotMatch(get('modal').innerHTML,/<script>/)
 }
 choose('flightFile',[{size:1720,text:async()=>logFile(defaults())}])
 await tick()
 u.localStorage.setItem=()=>{throw Error('full')}
 press('confirmSave')
 assert.ok(get('modal').querySelector('[role=alert]'))
 assert.deepEqual(read(),first)
 assert.deepEqual(u.errors,[])
})

test('an overwrite is guarded against stale previews and a failed active-save write keeps its old undo file',()=>{
 const u=testRig({start:'',save:flight()})
 const {press,read,get,localStorage:db}=u
 const other=logFile(defaults())
 press('settings','vault','writeSlot:0','writeSlot:0')
 db.setItem('umbra35.flight.2.slot.0',other)
 press('confirmSave')
 assert.equal(db.getItem('umbra35.flight.2.slot.0'),other)
 assert.ok(get('modal').querySelector('[role=alert]'))
 db.setItem('umbra35.flight.2.slot.previous',other)
 press('close','settings','vault','beforeLoad')
 const first=read(),set=db.setItem
 db.setItem=(k,v)=>{if(k==='umbra35.flight.2')throw Error('quota');set(k,v)}
 press('confirmSave')
 assert.deepEqual(read(),first)
 assert.equal(db.getItem('umbra35.flight.2.slot.previous'),other)
})

test('version 2 slots carry every restored section, never the host settings or unknown properties',()=>{
 const p=flight()
 p.until={v:1,switched:2,quiet:true,mod:'laser',steps:[[90,12,false],[92,10,false]]}
 p.secret='not part of a flight'
 const raw=logFile(p,3000),payload=JSON.parse(raw).flight
 const omitted=['lang','quality','reduce','audio','music','fx']
 assert.deepEqual(Object.keys(payload).sort(),Object.keys(defaults()).filter(k=>!omitted.includes(k)).sort())
 assert.deepEqual(payload.until,p.until)
 const loaded=readLog(raw).profile
 for(const k of ['until','bolts','boltWork','cranes','craneWork','nodes','far','scans','scanWork'])assert.deepEqual(loaded[k],restore(p)[k])
 assert.equal(logFile(loaded,3000),raw)
})
test('an inactive tab cannot undo a newer story by hiding, or by changing independent settings',()=>{
 const u=testRig({start:'#mote'})
 const newer={...u.read(),until:{v:1,switched:2,mod:'laser',quiet:false,steps:[[93,12,false]]}}
 const raw=JSON.stringify(newer)
 u.localStorage.setItem(key,raw)
 u.hidden(true)
 assert.equal(u.localStorage.getItem(key),raw)
 u.hidden(false)
 u.press('sound')
 assert.deepEqual(u.read().until,newer.until)
 assert.equal(u.read().audio,!newer.audio)
 u.hidden(true)
 assert.deepEqual(u.read().until,newer.until)
})
test('multiple sessions merge independent changes but reject an overlapping story or reset',()=>{
 const disk=new Map(),db={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)}
 const a=flightStore(db)
 assert.ok(a.write())
 const b=flightStore(db)
 a.profile.until={v:1,switched:1,quiet:false,steps:[]}
 assert.ok(a.write())
 b.profile.fx=12
 assert.ok(b.write())
 assert.deepEqual(JSON.parse(db.getItem(key)).until,a.profile.until)
 b.profile.lang='zh'
 assert.ok(b.write())
 assert.equal(JSON.parse(db.getItem(key)).fx,12)
 assert.equal(b.fresh(),false)
 b.profile.until={v:1,switched:0,quiet:false,steps:[]}
 assert.equal(b.write(),false)
 assert.ok(b.conflict)
 assert.equal(b.write(defaults(),true),false)
 assert.deepEqual(JSON.parse(db.getItem(key)).until,a.profile.until)
 a.profile.until.switched=2
 assert.ok(a.write())
 assert.equal(JSON.parse(db.getItem(key)).lang,'zh')
 disk.delete(key)
 a.profile.cursor=3
 assert.equal(a.write(),false)
 assert.equal(db.getItem(key),null)
})
test('if a previewed slot or active progress changes in another tab, a load never clobbers it',()=>{
 for(const field of [key,key+'.slot.0']){
    const u=testRig({start:'',save:flight()})
    u.press('settings','vault','writeSlot:0','viewSlot:0')
    const old=u.read(),other=defaults()
    u.localStorage.setItem(field,field===key?JSON.stringify(other):logFile(other))
    u.press('confirmSave')
    assert.ok(u.get('modal').querySelector('[role=alert]'))
    assert.deepEqual(u.read(),field===key?other:old)
    assert.equal(u.localStorage.getItem(key+'.slot.previous'),null)
 }
})

test('slots distinguish the sunrise checkpoint even when classic medals and flights match',()=>{
 for(const lang of ['en','zh']){
   const until={v:1,switched:2,mod:'cell',steps:[[91,12,false],[92,12,false]]}
   const u=testRig({start:'',save:{until,lang}})
   u.press('settings','vault','writeSlot:0','viewSlot:0')
   const badges=Array.from(u.document.querySelectorAll('.slotStory'),n=>n.textContent)
   assert.equal(badges.length,2)
   assert.ok(badges.every(line=>line.includes('55:00')&&line.includes(lang==='en'?'Until Sunrise':'直到日出')))
 }
})

test('quota errors are visible on flight and in the vault. The local file remains exportable',()=>{
 for(const lang of ['en','zh']){
   const u=testRig({start:'#until-sunrise',save:{lang}})
   const set=u.localStorage.setItem
   u.localStorage.setItem=()=>{throw Error('quota')}
   u.press('us:skip','us:motor')
   u.advance(3.78)
   assert.equal(u.read().until,null)
   const warning=lang==='en'?/Autosave failed/:/自动保存失败/
   assert.match(u.get('toast').textContent,warning)
   u.press('settings','vault')
   assert.match(u.get('modal').textContent,warning)
   assert.doesNotMatch(u.get('modal').textContent,/Saved on this device|存档保存在本机/)
   assert.ok(u.actions().includes('exportSave'))
   u.localStorage.setItem=set
   u.press('close','us:motor');u.advance(3.4)
   assert.equal(u.read().until.switched,2)
   u.press('settings','vault')
   assert.doesNotMatch(u.get('modal').textContent,warning)
 }
})
