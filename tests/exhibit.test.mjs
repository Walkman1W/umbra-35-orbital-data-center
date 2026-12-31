import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
import {testRig} from '../tools/test-rig.mjs'
import {studies,poseFor,studyIndex,plateValues} from '../src/exhibit.js'
const pages=readdirSync('concepts').filter(x=>x.endsWith('.png')).sort()
test('each plate has an independent finite flight pose and scene link',()=>{
  assert.equal(studies.length,pages.length)
  for(let i=0;i<studies.length;i++){
    const s=poseFor(i)
    assert.equal(+pages[i].slice(0,2),i+1)
    assert.ok(s.view&&s.exhibit&&s.freeze&&s.focus)
    assert.ok(s.day>=0&&s.day<=1,pages[i])
    assert.ok(!s.phase||Number.isFinite(s.phase))
    assert.equal(studyIndex('#compare-'+(i+1)),i)
    assert.deepEqual(s,poseFor(i))
    assert.ok(studies[i].slice(1).every(key=>typeof key==='string'&&key.length>2))
  }
  for(const x of ['','#compare-99','#compare-0','#compare-2.3','#compare-11foo','#compare-01/','#compare--2','#sunrise'])assert.equal(studyIndex(x),-1)
  assert.equal(plateValues(0,(a,b)=>b).value,'Concept 0%, live 100%')
})
test('art book windows, left/right wipes, paging and return preserve the save',()=>{
  const a=testRig({start:'',save:{lang:'en'}})
  const before=a.read()
  a.press('art','artPick:8','artPick:13','proof')
  assert.equal(a.location.hash,'#compare-14')
  assert.equal(a.inspect().focus,'vista')
  assert.equal(a.get('proof').dataset.side,'both')
  for(const [code,side,pct] of [['KeyA','art',100],['KeyB','live',0],['KeyS','both',50]]){
    a.key(code)
    assert.equal(a.get('proof').dataset.side,side)
    assert.equal(+a.get('proofWipe').getAttribute('aria-valuenow'),pct)
  }
  a.press('proofMode:0','proofReset')
  for(let i=0;i<pages.length;i++){
    a.key('ArrowRight');a.advance(.2)
    assert.equal(a.location.hash,'#compare-'+((i+14)%pages.length+1))
    assert.equal(a.get('proof').dataset.side,'live')
    assert.ok(a.inspect().exhibit)
  }
  a.key('ArrowLeft')
  a.key('Escape')
  assert.equal(a.location.hash,'')
  assert.equal(a.get('modal').dataset.type,'art')
  assert.equal(a.get('modal').querySelector('.thumbs .on').dataset.go,'artPick:12')
  a.press('close')
  assert.deepEqual(a.read(),before)
  assert.deepEqual(a.errors,[])
})
test('direct URLs and visible actions enter the matching scenes',()=>{
 const a=testRig({start:'#compare-14'})
 for(let i=0;i<pages.length;i++){
   const link=studies[i][1]
   a.route('#compare-'+(i+1))
   if(i===26){a.display('echo-loading');assert.ok(a.get('content').querySelector('.pending'));a.display('echo-ready')}
   a.press('proofGo');a.advance(.01)
   const d=a.inspect()
   assert.ok(!d.exhibit&&!a.location.hash.startsWith('#compare-'),link)
   if(link.startsWith('@'))assert.ok(Math.abs(d.preview.seconds-Number(link.slice(1)))<.02)
   if(link==='dispatchLimen')assert.ok(d.limen)
   if(link==='dispatchZero:0')assert.ok(d.cross?.bearing)
   if(link==='openArm')assert.equal(d.view,'arm')
   if(link==='dispatchKite')assert.ok(d.kite)
   if(link==='berth')assert.equal(d.view,'berth')
   if(link==='dispatchEcho')assert.ok(d.echo)
   if(link==='dispatchGroup')assert.ok(d.formation)
   if(link==='dispatchMote:0')assert.ok(d.mote)
   if(link==='dispatchRack:0')assert.ok(d.cold)
   if(link==='dispatchSurvey:0')assert.ok(d.survey)
   assert.deepEqual(a.errors,[])
 }
})
