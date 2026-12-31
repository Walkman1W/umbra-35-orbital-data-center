import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {cupolaFrame,cupolaSession,cupolaShot,cupolaEye,cupolaCuts,cupolaStills,previewBus,seatPose,seatMatrix,cockpitState} from '../src/cupola-shot.js'
import {testRig} from '../tools/test-rig.mjs'
import {compareCupola} from '../tools/cupola-fit.mjs'
import {solarDisc} from '../src/horizon.js'

test('CUPOLA · one observer trajectory in skiff and orbital coordinates at 720 poses',()=>{
 for(const aspect of [16/9,2.01,1.35,.46]){
    let body=null
    const observed=new Set()
    for(let frame=1;frame<=720;frame++){
      const d=cupolaFrame({frame,rail:true})
      const k=d.cupola
      observed.add(cupolaEye(k))
      const {pos,look,up,fov}=cupolaShot(k,aspect)
      const camera=new T.Matrix4().lookAt(pos,look,up).setPosition(pos)
      const m=camera.multiply(seatMatrix(k,aspect))
      const {eye}=seatPose(k,aspect)
      assert.ok(Math.abs(m.determinant()-1)<1e-10)
      const location=new T.Vector3().setFromMatrixPosition(m)
      if(body)assert.ok(body.distanceTo(location)<.018,'no jump to the next skiff')
      body=location
      assert.ok(eye.applyMatrix4(m).distanceTo(pos)<1e-9)
      assert.ok(fov>=38&&fov<68)
      assert.ok(k.shade>=0&&k.shade<=1)
    }
    assert.equal(observed.size,cupolaCuts.length)
 }
})
test('CUPOLA · the fixed physical lens improves the projected and blind landmarks',()=>{
 const r=compareCupola()
 assert.ok(r.camera.held.mean<.4*r.initial.held.mean)
 assert.ok(r.camera.fit.mean<.32*r.initial.fit.mean)
 assert.ok(r.camera.air>14)
 const {pos}=cupolaShot(cupolaFrame(cupolaSession()).cupola,r.aspect)
 assert.ok(pos.distanceTo(new T.Vector3(...r.camera.eye))<1e-6)
 assert.deepEqual(r.camera.samples.filter(a=>!a.fit).map(s=>s.name),['near2','far1','sun','glass -1','glass 1'])
})
test('CUPOLA · a scrubbable bus, computed under the game trip limits and isolated from the profile',()=>{
 const table=previewBus()
 assert.equal(table.length,301)
 for(let i=0;i<=300;i++){
    const d=table[i]
    assert.ok(d.energy>0&&d.energy<=46&&d.heat<72)
    if(i<125)assert.equal(d.power,0)
    assert.ok(d.work===0||[24,36].includes(d.work))
    if(i)assert.ok(table[i-1].progress<=d.progress)
 }
 assert.equal(table.at(-1).result,'ok')
 assert.equal(table.at(-1).tx,3)
 const r=testRig({start:'#cupola'})
 r.key('KeyC')
 r.advance(7.4)
 assert.ok(r.inspect().cupola.frame>170)
 r.key('Space')
 for(const n of [411,202,53,700,1,430]){
    r.input('kiteClock',n)
    const {cupola:c}=r.inspect()
    assert.equal(c.frame,n)
    const p=(n-1)/719
    assert.equal(cockpitState(c,solarDisc(p)).energy,table[Math.round(300*p)].energy)
 }
 assert.deepEqual(r.read().restarts,[0,0])
})
test('CUPOLA · clicking instruments preserves time, manual shading is reversible, film, photo and exit',()=>{
 const r=testRig({start:'#sunrise'})
 r.key('KeyD')
 for(const i of [0,2,1]){
    r.select('instrument',i)
    assert.equal(r.inspect().cupola.camera,[2,1,3][i])
    assert.equal(r.inspect().cupola.frame,580)
    r.select('instrument',i)
    assert.equal(r.inspect().cupola.camera,6)
 }
 r.key('KeyJ');r.advance(.39)
 assert.ok(r.inspect().cupola.shade>.2&&r.inspect().cupola.shade<.8)
 r.advance(.49);assert.equal(r.inspect().cupola.shade,1)
 r.press('kiteShade');r.advance(.96);assert.equal(r.inspect().cupola.shade,0)
 for(let n=0;n<8;n++){
    r.press('kiteAngle','kiteView:'+n)
    assert.equal(r.inspect().cupola.frame,cupolaStills[n])
    assert.equal(r.inspect().cupola.camera,n)
 }
 r.key('KeyP');r.press('photoPose:1')
 assert.equal(r.inspect().cupola.camera,0)
 r.key('Escape','Escape')
 r.key('KeyK')
 assert.equal(r.inspect().cupola,undefined)
 assert.equal(r.inspect().focus,'vista')
 assert.equal(r.errors.length,0)
})
test('CUPOLA · both restart grades survive cabin changes, pause, precharge and full downlink',()=>{
 for(const [mode,lang] of [[0,'zh'],[1,'en']]){
   const r=testRig({start:'#cupola',save:{lang}})
   r.key(mode?'KeyL':'KeyE')
   r.press('boot:port','boot:starboard','boot:clock')
   r.advance(10.33)
   r.press('boot:pump');r.advance(6.47)
   r.press('boot:clock')
   const held=r.inspect().cupola.telemetry
   r.key('KeyV');r.advance(1.2)
   assert.equal(r.inspect().cupola,undefined)
   r.press('bootDeck')
   assert.deepEqual(r.inspect().cupola.telemetry,held)
   r.press('boot:24','boot:clock');r.advance(4.42)
   r.press('boot:36');r.advance(2.03)
   r.press('boot:tx','bootDeck');r.advance(1.6)
   r.key('KeyV');r.advance(6.4)
   assert.equal(r.inspect().cupola.telemetry.tx,3)
   assert.equal(r.inspect().restart.result,'ok')
   assert.equal(r.read().restarts[mode],3)
   r.press('blackStart:'+mode,'endBoot')
   assert.equal(r.inspect().cupola.frame,580)
   assert.equal(r.inspect().cupola.telemetry,undefined)
   assert.equal(r.read().restarts[mode],3)
 }
})

test('Return from a cockpit restart preserves the observer seat, frame and shade',()=>{
 const r=testRig({start:'#cupola'})
 r.key('KeyJ')
 const old=r.inspect().cupola
 r.key('KeyL');r.key('KeyV');r.key('KeyK')
 assert.equal(r.inspect().restart,null)
 assert.deepEqual(r.inspect().cupola,old)
})
