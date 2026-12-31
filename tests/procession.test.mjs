import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {testRig} from '../tools/test-rig.mjs'
import {procession,processionShot,preludeShot,stationAngles,groupShot} from '../src/procession.js'
import {groupSession} from '../src/group-play.js'
import {networkState,topology,sites} from '../src/flight.js'
import {solarDisc} from '../src/horizon.js'
import {study} from '../tools/procession-fit.mjs'
import {loadKite} from '../tools/kite-transfer.mjs'
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<=e,a+' != '+b)
test('Procession matches the rigid fitted pose on the landscape gate, keeps light world-locked and the two banks independent',()=>{
 const {rows,wing}=study(),a=16/9
 const lay=procession(a),reference=rows[2]
 assert.ok(reference.median<130&&reference.p90<240&&wing.median<11)
 near(lay.pos.distanceTo(new T.Vector3(...reference.eye)),0,4e-6)
 const {position,attitude}=lay.places[0]
 near(position.clone().add(new T.Vector3(...wing.eye).applyQuaternion(attitude)).distanceTo(lay.pos),0,4e-6)
 let high=0
 for(let t=5.55;t<=28.91;t+=.05){
   const z=t>=17.3?processionShot(t,a):preludeShot(t,a)
   assert.ok(z.pos.distanceTo(z.look)>1&&z.fov>10&&z.fov<100)
   assert.equal(z.celestial.frame,lay.frame)
   assert.ok(z.day>=high)
   near(z.day,solarDisc(z.phase))
   high=z.day
   const {tilt,portTrim,shade}=stationAngles(z.phase)
   assert.ok(tilt>0&&portTrim<0&&shade>70&&shade<81)
 }
 assert.equal(high,1)
})
test('A procedural approach uses stable scale, distant coordinates and a safe full-length path on short and tall screens',()=>{
 for(const a of [.32,.4618,.6,.88,1,1.3,1.55,1.66,1.77,1.91,2.13,2.48,3.1]){
   const l=procession(a)
   for(const [i,p] of l.places.entries()){
      near(p.attitude.length(),1)
      const range=p.position.distanceTo(l.pos)
      assert.ok(range>20&&range<2900)
      for(const q of l.places.slice(i+1))assert.ok(p.position.distanceTo(q.position)>27)
      for(const clean of [true,false]){
        const shot=groupShot({camera:i+2,frame:637},a,clean)
        assert.ok(shot.fov>=8&&shot.fov<=78)
        const distance=p.position.distanceTo(shot.pos)
        assert.ok(distance>14&&distance<82)
      }
   }
 }
})
test('Standby fleet stays separate from flight purchases and uses the Chapter 6 line-of-sight graph',()=>{
 const p={map:networkState()}
 const g=groupSession(p)
 assert.ok(g.demo)
 assert.deepEqual(p.map.built,[0])
 assert.equal(g.roster.length,7)
 assert.ok(topology(g.map).win)
 assert.equal(g.edges.length,6)
 const archive={...g.map,built:[...g.map.built]}
 p.archive=archive;p.map.built.push(2)
 const current=groupSession(p,true)
 assert.equal(current.demo,false)
 assert.deepEqual(current.roster.map(v=>v.code),['U','B'])
 assert.equal(current.roster[1].links[0],'U')
 const copy=groupSession(p)
 copy.map.built[1]=5
 assert.equal(archive.built[1],1)
 for(const row of copy.roster)assert.equal(row.code,sites[row.id][0])
})
test('Crew cameras, timeline takeover, photos and paired deployment preserve a read-only flyby',()=>{
 const u=testRig({start:'#formation',save:{lang:'en'}})
 const {get,inspect,key,input,advance,manual,press,hidden,select,actions}=u
 assert.match(get('content').textContent,/7 stations/)
 assert.equal(inspect().formation.camera,0)
 assert.ok(actions().includes('kiteView:7'))
 select('formation',3)
 assert.equal(inspect().formation.camera,3)
 assert.match(get('content').textContent,/C\s+·\s+LINK A/)
 press('photo','photoPose:-1')
 assert.equal(inspect().formation.index,5)
 press('photo')
 assert.equal(inspect().formation.camera,3)
 key('KeyC');advance(3);assert.ok(inspect().formation.rail)
 hidden(true);advance(8);hidden(false)
 near(inspect().formation.frame,73)
 input('kiteClock',219);assert.equal(inspect().formation.camera,2)
 key('Space');advance(1);manual()
 assert.ok(!inspect().formation.rail)
 assert.equal(inspect().formation.camera,2)
 key('KeyH');assert.ok(inspect().formation.clean)
 key('Escape');input('kiteClock',511)
 key('Digit0');assert.equal(inspect().formation.camera,0)
 key('KeyG');assert.equal(inspect().kite.frame,588)
 key('KeyC');advance(2)
 key('KeyG');press('kiteExit')
 near(inspect().kite.frame,49)
 assert.equal(inspect().kite.rail,true)
 press('kiteExit')
 assert.ok(!inspect().formation)
 assert.ok(!inspect().kite)
 assert.deepEqual(u.errors,[])
})
test('Chapter 6 construction, replay and the closing archive keep the same built order',()=>{
 const u=testRig({start:''})
 const {press,inspect,read,advance,actions}=u
 press('chapters','level:5')
 const built=[0,2,1,3,5,6,8]
 for(const i of built.slice(1))press('pickSite:'+i,'buildSite')
 assert.ok(actions().includes('mapGroup'))
 press('mapGroup','kiteView:2')
 assert.deepEqual([...inspect().map.built],built)
 press('kiteExit')
 assert.equal(inspect().view,'map')
 assert.deepEqual([...read().map.built],built)
 press('connect');advance(30.2,.075)
 assert.deepEqual([...read().archive.built],built)
 assert.ok(actions().includes('endGroup'))
 press('endGroup','kiteView:7')
 assert.equal(inspect().formation.index,5)
 press('kiteExit')
 assert.ok(actions().includes('endGroup'))
 assert.deepEqual([...read().archive.built],built)
 assert.deepEqual(u.errors,[])
})
test('The visible relay swaps its full 23 meshes with its own far proxy and resets on exit',async()=>{
 const kite=await loadKite()
 const aspect=16/9,layout=procession(aspect)
 for(const count of [1,2,4,6,10])for(let index=0;index<count;index++){
   const map={built:Array.from({length:count+1},(_,j)=>j)}
   kite.update({view:'sunrise',map,formation:{index}},aspect,layout)
   assert.ok(kite.root.visible&&!kite.escort.visible)
   near(kite.root.position.distanceTo(layout.places[index].position),0)
   assert.equal(kite.swarm.count,count-1)
   const m=new T.Matrix4()
   for(let n=0;n<kite.swarm.count;n++){
     kite.swarm.getMatrixAt(n,m)
     near(new T.Vector3().setFromMatrixPosition(m).distanceTo(layout.places[n+Number(n>=index)].position),0,1e-4)
   }
 }
 kite.update({view:'sunrise',kite:{frame:588}},aspect)
 assert.ok(kite.root.visible&&!kite.swarm.visible&&kite.escort.visible)
 near(kite.root.position.length(),0)
})
