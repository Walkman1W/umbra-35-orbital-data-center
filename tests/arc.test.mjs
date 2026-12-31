import assert from 'node:assert/strict'
import test from 'node:test'
import {testRig} from '../tools/test-rig.mjs'
import {arcFrame,arcLens,arcCuts,arcChapters,arcDuration} from '../src/arc.js'
import {solarDisc} from '../src/horizon.js'
import {echoShot} from '../src/echo-rig.js'
import {tideShot} from '../src/tide-rig.js'
import {kiteShot} from '../src/kite-rig.js'
import {groupShot} from '../src/procession.js'
import {crossShot} from '../src/cross-shot.js'

test('First Return · all 3600 film frames follow the actual hardware at four ratios without an unplanned cut',()=>{
 const prev=new Map(),lenses=new Map()
 assert.equal(arcDuration,60)
 assert.ok(arcCuts.every(([tick])=>Number.isInteger(tick*60/24)))
 for(let i=0;i<3600;i++){
   const t=(i+.5)/60,d=arcFrame(t)
   const {index,key,chapter}=d.preview
   assert.equal(index,arcCuts.findLastIndex(([at])=>at<=24*t))
   assert.equal(chapter,arcChapters.findLastIndex(start=>start<=t))
   assert.equal(d.day,solarDisc(d.phase))
   if(i%51===0)assert.deepEqual(arcFrame(t),d)
   const id=(d.kite||d.cross||d.echo||d.formation)?.camera??key
   assert.equal(lenses.get(key)??id,id)
   lenses.set(key,id)
   for(const w of [320,480,864,1224]){
      const h=576,ar=w/h
      const {pos,look,fov}=d.tideLens?tideShot(ar,'imager',d.tideLens,d.phase):
        d.kite?kiteShot(d.kite,ar,true):d.cross?crossShot(d.cross,w,h,true):d.echo?echoShot(d.echo,ar,true):
        d.formation?groupShot(d.formation,ar,true,h,w):arcLens(d,ar)
      assert.ok(pos.distanceTo(look)>0&&fov>0&&fov<142)
      const before=prev.get(w)
      if(before&&before.key===key){
        const drift=pos.distanceTo(before.pos)/pos.distanceTo(look)
        assert.ok(drift<.2,key+' '+drift)
        assert.ok(Math.abs(fov-before.fov)<2)
      }
      prev.set(w,{key,pos,fov})
   }
 }
 assert.equal(lenses.size,20)
 assert.equal(arcFrame(NaN).preview.seconds,0)
 assert.equal(arcFrame(6000).preview.p,1)
})
test('First Return · eight real entries in both languages preserve the active campaign',()=>{
 const destinations=['meridian','survey','kite','zero','relay','downlink','formation','sunrise']
 const parts=['focus','survey','kite','cross','cross','echo','formation','focus']
 for(const lang of ['zh','en'])for(const [i,t] of arcChapters.entries()){
   const r=testRig({start:'#return',save:{lang,active:true,cursor:4,marks:[3,3,1,1,0,0]}})
   const start=r.read()
   assert.equal(r.get('previewClock').getAttribute('max'),'6000')
   r.input('previewClock',t*100)
   assert.equal(r.inspect().preview.chapter,i)
   assert.doesNotMatch(r.text(),/undefined|NaN/)
   lang==='en'?r.press('practiceShot'):r.key('KeyE')
   assert.equal(r.location.hash,'#'+destinations[i])
   assert.equal(r.inspect().view,'sunrise')
   assert.ok(r.inspect()[parts[i]])
   assert.deepEqual(r.read(),start)
   assert.deepEqual(r.errors,[])
 }
})
test('First Return · an unloaded receiver parks playback and its audio, then resumes or allows skipping',()=>{
 const r=testRig({start:'#return',save:{lang:'en',reduce:true}})
 const time=()=>r.inspect().preview.seconds
 r.display('echo-loading');r.input('previewClock',3740);r.key('Space');r.advance(2)
 const music=r.media.find(m=>m.path.endsWith('arc.mp3'))
 assert.equal(time(),37.5)
 assert.ok(music.paused);assert.match(r.text(),/Loading the ground/)
 r.key('KeyE');assert.equal(r.location.hash,'#return')
 r.display('echo-failed');r.advance(1)
 assert.equal(time(),37.5);assert.ok(r.actions().includes('retryReceiver'))
 r.display('echo-ready');r.advance(1.4)
 assert.ok(time()>38.8&&time()<39.05)
 assert.ok(!music.paused&&Math.abs(music.currentTime-time())<.12)
 r.display('echo-loading');r.advance(1)
 assert.ok(music.paused);r.key('ArrowRight');r.advance(1)
 assert.equal(r.inspect().preview.key,'formation')
 r.input('previewClock',5980);r.key('Space');r.advance(.51)
 assert.equal(time(),60);assert.ok(music.paused)
 r.press('inspection');r.advance(1)
 assert.equal(r.location.hash,'#inspection');assert.equal(time(),0)
 r.press('preview');assert.equal(r.location.hash,'#flight')
 r.press('arc');assert.equal(r.location.hash,'#return')
 assert.deepEqual(r.errors,[])
})
