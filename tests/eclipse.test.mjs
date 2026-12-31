import test from 'node:test'
import assert from 'node:assert/strict'
import {contactLight,orbitFrame,serviceFrame} from '../src/orbit-frame.js'
import {attitude,rad} from '../src/flight.js'
import {vec} from '../src/rig.js'
import {testRig} from '../tools/test-rig.mjs'

const close=(x,y,eps=1e-8)=>{if(Math.abs(x-y)>eps||!Number.isFinite(x+y))assert.fail(x+' vs '+y)}
const z=vec(0,0,1),y=vec(0,1,0)
test('ground and inertial views agree on Sun, nadir, local axes and the stellar background over a full flight',()=>{
 for(let k=0;k<=5400;k++){
   const g=orbitFrame(k/60),b=orbitFrame(k/60,0,false)
   for(const key of ['sun','up','north','east']){
     close(g[key].clone().applyAxisAngle(z,-g.stellarRoll).distanceTo(b[key]),0)
   }
   close(g.longitude,b.longitude);close(g.latitude,b.latitude)
   const light=contactLight(g)
   close(light,contactLight(b))
   if(k===0||k===3300||k===5400)close(light,.5)
   else if(k<3300)assert.ok(k<5||k>3295?light>.5:light===1)
   else assert.ok(k>5395||k<3305?light<.5:light===0)
 }
})
test('visual power and heat normals match flight telemetry for trimmed panels through both reference frame choices',()=>{
 for(let k=0;k<=5400;k++)for(const ground of [true,false]){
   const frame=orbitFrame(k/60,0,ground)
   const rig={yaw:25+34*Math.sin(k*.033),roll:25*Math.cos(k*.036),shade:55+35*Math.cos(k*.098)}
   const model=attitude(rig)
   const incidence=angle=>y.clone().applyAxisAngle(z,(angle+model.bus+frame.roll)*rad).dot(frame.sun)
   close(Math.max(0,incidence(rig.roll)),model.solarGain)
   close(Math.abs(incidence(rig.shade)),model.left)
   close(Math.abs(incidence(-rig.shade)),model.right)
 }
 for(const light of [0,.58,1]){
   const f=serviceFrame(light)
   close(f.north.dot(f.up),0);close(f.east.dot(f.up),0)
   close(f.sun.length(),1);close(f.up.length(),1)
   if(light===1)close(f.sun.dot(y),1)
   close(contactLight(f),light===.58?.5:light)
 }
})
test('flight UI toggles the camera frame without changing operation settings or advancing time',()=>{
 const save={cursor:4,active:true,marks:[2,2,3,3,0,0]}
 const a=testRig({start:'',save})
 a.press('start','runLive');a.advance(3)
 assert.equal(a.inspect().view,'live')
 const before=JSON.stringify(a.inspect().rendezvous)
 const current=a.inspect().orbitTime
 a.key('KeyG');assert.equal(a.inspect().ground,false)
 a.press('liveFrame');assert.equal(a.inspect().ground,true)
 close(a.inspect().orbitTime,current)
 assert.equal(JSON.stringify(a.inspect().rendezvous),before)
 a.advance(.1);close(a.inspect().orbitTime,current+.2)
 const reduced=testRig({start:'',save:{...save,reduce:true}})
 reduced.press('start');reduced.key('KeyG')
 assert.equal(reduced.inspect().ground,true)
 assert.ok(!reduced.target('liveFrame'))
})
