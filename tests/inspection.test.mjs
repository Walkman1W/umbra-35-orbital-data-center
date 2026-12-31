import {strict as assert} from 'node:assert'
import test from 'node:test'
import {testRig} from '../tools/test-rig.mjs'
import {inspectionFrame,inspectionLens,patrolDuration,patrolChapters,patrolCuts,solarClock} from '../src/inspection.js'

test('3600 patrol frames at six aspect ratios use declared cuts, real live machinery and deterministic poses',()=>{
 const prev=new Map(),keys=new Set()
 assert.ok(patrolCuts.every(([v])=>Number.isInteger(v*60/24)))
 assert.equal(patrolDuration,60)
 let minDistance=Infinity,maxAngle=0,last=0
 for(let i=0;i<3600;i++){
    const t=(i+.5)/60
    const d=inspectionFrame(t)
    const {key,p}=d.preview
    assert.ok(p>=0&&p<=1)
    keys.add(key)
    if(i%67===0)assert.deepEqual(inspectionFrame(t),d)
    if(d.sail){
      assert.ok(d.sail.x>=last&&d.sail.x<=18.2)
      last=d.sail.x
      if(solarClock(t)>37.71)assert.equal(d.sail.stars,3)
    }
    if(d.thermo)assert.ok(d.thermo.valve>=1&&d.thermo.valve<=5)
    if(d.cold){
      assert.equal(d.cold.loads.reduce((a,b)=>a+b),10)
      assert.equal(d.cold.loads[d.cold.offline],0)
      if(d.cold.reseat>0)assert.equal(d.cold.extension,1)
    }
    if(d.mote)assert.equal(d.mote.count,2)
    if(d.handoff&&d.handoff.active===1)assert.equal(d.handoff.log[0].green,true)
    for(const ar of [320/775,9/16,1,1.28,16/9,2.4]){
      const {pos,look,fov}=inspectionLens(d,ar)
      assert.ok([...pos.toArray(),...look.toArray(),fov].every(Number.isFinite))
      assert.ok(fov>16&&fov<145)
      const z=look.clone().sub(pos),prior=prev.get(ar)
      minDistance=Math.min(minDistance,z.length())
      if(prior?.key===key){
         const angle=prior.z.angleTo(z)
         assert.ok(angle<.066,[key,t,ar,angle].join(' '))
         maxAngle=Math.max(maxAngle,angle)
         assert.ok(prior.pos.distanceTo(pos)<1.02,[t,key,ar].join(' '))
      }
      prev.set(ar,{key,pos,z})
    }
 }
 assert.deepEqual([...keys],patrolCuts.map(v=>v[1]))
 assert.ok(minDistance>.56&&maxAngle>0)
 assert.equal(last,18.2)
 assert.equal(inspectionFrame(60).preview.p,1)
 assert.equal(inspectionFrame(NaN).preview.seconds,0)
})
test('opening each of the seven patrol chapters starts the advertised exercise, no automatic award or checkpoint change',()=>{
 const work=['restart','sail','thermo','cold','mote','handoff','focus']
 const hash=['sunrise','array','thermal','rack','mote','sunrise','sunrise']
 for(const lang of ['zh','en'])for(const [j,time] of patrolChapters.entries()){
    const r=testRig({start:'#inspection',save:{lang,marks:[3,2,3,1,0,0],cursor:4,active:true}})
    const initial=JSON.stringify(r.read())
    assert.ok(r.actions().includes('preview'))
    assert.ok(r.actions().includes('practiceShot'))
    assert.equal(r.get('previewClock').getAttribute('max'),'6000')
    r.input('previewClock',time*100)
    assert.equal(r.inspect().preview.chapter,j)
    assert.doesNotMatch(r.text(),/undefined|NaN/)
    if(lang==='zh')r.key('KeyE')
    else r.press('practiceShot')
    const v=r.inspect()
    assert.equal(v.view,'sunrise')
    assert.equal(r.location.hash,'#'+hash[j])
    if(j===6)assert.equal(v.focus,'vista')
    else assert.ok(v[work[j]])
    if(j===2||j===4)assert.equal(v[work[j]].mode,1)
    assert.equal(JSON.stringify(r.read()),initial)
    assert.deepEqual(r.errors,[])
 }
})
test('both interactive films seek, swap, stop at their own end, recover the display and respect motion settings',()=>{
 const r=testRig({start:'#flight',save:{reduce:true,lang:'en'}})
 r.press('inspection')
 const get=()=>r.inspect().preview
 assert.equal(r.location.hash,'#inspection')
 r.advance(1);assert.equal(get().seconds,0)
 r.key('Space');r.advance(2)
 r.key('ArrowRight');r.advance(.34)
 const a=r.media.find(m=>m.path.endsWith('/patrol.mp3'))
 assert.ok(a&&!a.paused)
 assert.ok(Math.abs(a.currentTime-get().seconds)<.09)
 assert.equal(get().key,'leader')
 const t=get().seconds
 r.display('lost');r.advance(2)
 r.display('online');r.advance(.75)
 assert.equal(get().seconds,t)
 assert.ok(a.paused)
 r.response();r.advance(.5)
 assert.ok(get().seconds>t)
 r.key('KeyH')
 assert.deepEqual(r.actions(),['previewClean'])
 r.key('Escape')
 r.press('previewStep:-1')
 assert.equal(get().chapter,0)
 r.input('previewClock',5970)
 r.key('Space');r.advance(.51)
 assert.equal(get().seconds,60);assert.ok(a.paused)
 r.press('preview')
 assert.equal(r.location.hash,'#flight')
 assert.equal(r.get('previewClock').getAttribute('max'),'7500')
 r.route('#inspection')
 assert.ok(get().inspection)
 r.press('previewChoose')
 assert.equal(r.location.hash,'#inspection')
 assert.equal(r.get('modal').dataset.type,'chapters')
 assert.equal(r.target('logPage:1').getAttribute('aria-pressed'),'true')
 assert.ok(r.actions().includes('dispatchSail:1'))
 r.press('close')
 assert.equal(get().key,'wake')
 assert.deepEqual(r.errors,[])
})
