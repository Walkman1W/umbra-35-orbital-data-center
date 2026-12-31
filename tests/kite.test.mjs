import {testRig} from '../tools/test-rig.mjs'
import {kiteCamera,kiteCuts,kiteMotion,kiteShot,kiteStill,placeKite} from '../src/kite-rig.js'
import {loadKite} from '../tools/kite-transfer.mjs'
import {Vector3,Quaternion,Matrix4} from 'three'
import test from 'node:test'
import assert from 'node:assert/strict'
const near=(a,b,e=.00001)=>assert.ok(Math.abs(a-b)<e,`${a} ≠ ${b}`)

test('Kite release seats every seam, including the port latch antipode at f254.5',()=>{
  let count=0
  for(let frame=1;frame<=720;frame+=.25){
    const parts={}
    const pose=kiteMotion(frame)
    placeKite(pose,(key,i,p,q)=>{
      const vector=p.clone()
      near(q.length(),1)
      parts[key+i]=v=>v.applyQuaternion(q).add(vector)
    })
    for(const i of [0,1]){
      for(const j of [0,1]){
        const y=j===0?-.0595:.0595
        for(const z of [-1.2,1.2]){
          const a=parts['KitePanel'+j+i](new Vector3(2.136,y,z))
          const b=parts['KitePanel'+(j+1)+i](new Vector3(0,y,z))
          near(a.distanceTo(b),0,1e-10)
        }
      }
    }
    count+=Object.keys(parts).length
  }
  assert.equal(count,2877*23)
})
test('Kite has 23 rendered parts, separate escort transforms and reversible visibility',async()=>{
  const ship=await loadKite()
  assert.equal(Object.values(ship.batches).reduce((n,b)=>n+b.count,0),23)
  assert.notEqual(ship.escort.instanceMatrix,ship.swarm.instanceMatrix)
  assert.ok(!ship.swarm.visible&&!ship.root.visible)
  const k={view:'sunrise',kite:{frame:115}}
  assert.ok(ship.update(k))
  assert.equal(ship.update(k),false)
  assert.ok(ship.root.visible&&ship.escort.visible)
  const m=new Matrix4(),v=new Vector3(),q=new Quaternion()
  ship.batches.KiteMonocular.getMatrixAt(0,m)
  m.decompose(v,q,new Vector3())
  assert.deepEqual(v.toArray().map(f=>f.toFixed(3)),['-1.913','1.691','7.315'])
  k.kite.solo=true;ship.update(k)
  assert.ok(!ship.escort.visible&&ship.root.visible)
  assert.ok(ship.update({view:'home'}))
  assert.ok(!ship.root.visible)
})
test('Kite can go from dawn to film, take over, step, relight and back to the original camera',()=>{
 const rig=testRig({save:{lang:'zh'}}),{get,press,key,advance,input,inspect,manual,actions}=rig
 press('dawnShot:wide')
 assert.ok(actions().includes('kite'))
 input('dawnClock',358);key('KeyK')
 assert.equal(inspect().kite.frame,588)
 key('KeyC');advance(10)
 near(inspect().kite.frame,241)
 assert.equal(inspect().kite.camera,2)
 assert.ok(inspect().kite.rail)
 key('KeyH');assert.equal(inspect().kite.clean,true)
 manual();key('Escape')
 assert.equal(inspect().kite.clean,false)
 assert.equal(inspect().kite.rail,false)
 key('KeyF');advance(2)
 near(inspect().kite.frame,253)
 key('BracketRight');advance(2);near(inspect().kite.frame,254)
 key('BracketLeft');near(inspect().kite.frame,253)
 input('kiteClock',619);key('KeyB')
 assert.ok(inspect().kite.solo)
 key('Digit5');near(inspect().kite.frame,398)
 key('KeyP');input('sunDial',22.53)
 near(inspect().phase,22.53/30)
 near(inspect().kite.frame,398)
 assert.match(get('content').textContent,/日出时刻22\.53 s/)
 press('photoPose:1');assert.match(get('content').textContent,/解锁/)
 key('Escape');key('KeyK')
 assert.equal(inspect().focus,'wide');near(inspect().phase,.358)
 assert.equal(inspect().kite,undefined)
})
test('Kite cuts and reduced motion stay well defined across the aspect envelope',()=>{
 for(const [i,frame] of kiteStill.entries()){
    assert.equal(kiteCamera({frame,rail:true}),i)
    for(const aspect of [.32,.462,.8,.966,1.26,16/9,2.19]){
      const a=kiteShot({frame,rail:true,steady:true},aspect)
      const b=kiteShot({frame:kiteCuts[i],rail:true,steady:true},aspect)
      near(a.pos.distanceTo(b.pos),0)
      assert.ok(a.fov>14&&a.fov<125&&a.look.distanceTo(a.pos)>1)
    }
 }
})
test('Kite deep links pause correctly, rewind the film and return from the fleet map',()=>{
 const rig=testRig({start:'#kite',save:{lang:'en'}})
 const {get,key,press,inspect,advance,actions}=rig
 assert.match(get('content').textContent,/Kite relay/)
 key('KeyC');advance(3)
 press('help');advance(5);press('close');near(inspect().kite.frame,73)
 advance(28,.14);near(inspect().kite.frame,720)
 key('Space');advance(1);near(inspect().kite.frame,25)
 key('Escape')
 press('home','chapters','level:5')
 assert.ok(actions().includes('mapKite'))
 press('mapKite');assert.equal(inspect().kite.camera,6)
 press('kiteExit');assert.equal(inspect().view,'map')
})
