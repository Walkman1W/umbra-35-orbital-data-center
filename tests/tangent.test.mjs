import {test} from 'node:test'
import assert from 'node:assert/strict'
import {testRig} from '../tools/test-rig.mjs'
import {rad} from '../src/flight.js'
import {beam,carrier,crossFrame,crossTake,steps,settle,epochTime,bearing,point} from '../src/cross-track.js'
import {path,passes,horizon,site} from '../src/passes.js'
import {tangentStill,crossShot,crossSky} from '../src/cross-shot.js'
import {sunlight} from '../src/horizon.js'
import {vec} from '../src/rig.js'
import {placeCross} from '../src/cross-rig.js'

test('ECHO epoch accounts for terrestrial rotation before each peak and light travel',()=>{
 let blocked=false
 for(const [mode,group] of passes.entries())for(const [id,body] of group.entries()){
   for(const t of [epochTime(mode,0),-34,-6,body.time,body.close]){
      const {x,y,z}=path(body,t)
      const station=horizon(...carrier(body,t),t)
      assert.ok(Math.hypot(x-station[0],y+site-station[1],z-station[2])<1e-8)
      if(t>=0)continue
      const a=beam(mode,id,t)
      assert.ok(a.delay>.005&&a.delay<.016)
      if(!a.sky)blocked=true
      assert.ok(a.delta>18*rad)
      const f=crossFrame(mode,t)
      for(const k of ['north','east','up','sun'])assert.ok(Math.abs(1-Math.hypot(...f[k]))<1e-9)
      assert.ok(vec(...f.north).cross(vec(...f.up)).distanceTo(vec(...f.east))<1e-12)
   }
 }
 assert.ok(blocked)
})
test('two terminal assemblies share the aft deck with ±4.41 m beds',()=>{
 for(let j=0;j<=720;j+=4){
   const heads=crossTake(j/24),seen=[]
   placeCross(heads,(part,i,at,q)=>{
      assert.equal(at.x,i?-4.41:4.41)
      assert.equal(at.z,-29.28)
      if(part==='Glass'||part==='Scope'){
        const {yaw,pitch}=heads[i]
        const axis=vec(0,0,1).applyQuaternion(q)
        assert.ok(axis.distanceTo(vec(-Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)))<1e-9)
      }
      seen.push(part)
   })
   assert.equal(seen.length,8)
 }
})
test('all legal observation changes settle within the scheduled slot without jumps',()=>{
 for(const [m,track] of passes.entries())for(let n=0;n<steps[m];n++){
   for(const i of [0,1])for(const a of [-1,...track.keys()])for(const b of track.keys()){
      const t=epochTime(m,n),d=point(m,n,i,a,b,0)
      assert.deepEqual([d.yaw,d.pitch],[bearing(m,a,t,i).yaw,bearing(m,a,t,i).pitch])
      const end=point(m,n,i,a,b,12),expected=beam(m,b,t+12,i)
      assert.ok(d.duration+settle<10)
      assert.ok(Math.abs(end.pitch-expected.pitch)<1e-9&&Math.abs(end.yaw-expected.yaw)<1e-9)
      assert.equal(end.ready,expected.sky)
      if(a!==b)assert.equal(point(m,n,i,a,b,d.duration+settle-.01).ready,false)
   }
 }
})
test('all eight Tangent cameras and playback on mobile, desktop and elongated viewports',()=>{
 const a=testRig({start:'#tangent'}),{key,inspect,advance,press}=a
 const current=()=>inspect().cross
 assert.equal(current().camera,6)
 for(const [i,frame] of tangentStill.entries()){
   key('Digit'+(i+1))
   const c=current()
   assert.equal(c.frame,frame);assert.equal(c.camera,i)
   for(const [w,h] of [[1280,720],[3440,1440],[568,320],[375,812],[320,568]]){
     const {pos,look,fov}=crossShot(c,w,h,false)
     assert.ok(fov>12&&fov<=89&&look.distanceTo(pos)>.35)
     if(i===6){
        const {frame,azimuth}=crossSky(c),sun=sunlight(frame,azimuth,.815)
        const d=look.sub(pos).normalize()
        const right=d.clone().cross(vec(0,1,0)).normalize()
        const x=sun.dot(right)/(sun.dot(d)*Math.tan(fov*rad*.5)*w/h)
        assert.ok(Math.abs(x)<.973,'sun is outside '+w+' / '+h+' · '+x)
     }
   }
 }
 key('KeyC');advance(.5)
 assert.ok(current().rail&&current().frame>1)
 key('Space')
 const rest=current().frame
 key('BracketRight');assert.equal(current().frame,Math.round(rest)+1)
 key('Digit7');key('KeyE')
 assert.ok(inspect().kite)
 key('KeyE');assert.equal(current().frame,588)
 press('kiteExit')
 assert.ok(!current())
 assert.deepEqual(a.errors,[])
})
