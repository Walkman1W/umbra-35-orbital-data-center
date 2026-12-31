import {test} from 'node:test'
import assert from 'node:assert/strict'
import {testRig} from '../tools/test-rig.mjs'
import {epochTime,crossFrame} from '../src/cross-track.js'
import {vernierStills,vernierFrame,bearingPose,bearingSky,handLimits,guardBearing,standOff} from '../src/vernier-shots.js'
import {pointContact,projections,cageRatio,spinRatio,race,roller} from '../src/vernier-drive.js'
import {sunlight} from '../src/horizon.js'
import {rad} from '../src/flight.js'

test('VERNIER · no slip at each line of contact and inertial optical mounts',()=>{
 assert.ok(Math.abs(cageRatio*(race+roller*spinRatio))<1e-12)
 assert.ok(Math.abs(cageRatio*(race-roller*spinRatio)-(race-roller))<1e-12)
 for(const [mode,length] of [84,120,144].entries()){
    let last
    for(let step=0;step<=length*2;step++){
       const t=epochTime(mode,0)+step/2,a=pointContact(mode,t)
       const {collection,incidence}=projections(a,crossFrame(mode,t).sun)
       assert.ok(Math.abs(a.bus+a.deck)<1e-9)
       if(last!=null)assert.ok(Math.abs(a.bus-last)<.011)
       assert.ok(collection>=.98&&incidence<=.05)
       last=a.bus
    }
 }
})
test('VERNIER · guard never pushes a scheduled eye and preserves the solar image',()=>{
 for(let f=1;f<=720;f++){
    const c=vernierFrame({frame:f,rail:true}).cross
    const {pos,up,look}=bearingPose(c,16,9,true),copy=pos.clone()
    const {minDistance,minPolarAngle,maxPolarAngle}=handLimits(c.camera)
    guardBearing(copy,look,c)
    assert.ok(copy.distanceTo(pos)<1e-6)
    const d=look.clone().sub(pos)
    assert.ok(d.length()>=minDistance)
    const pitch=Math.acos(d.normalize().z)
    assert.ok(Math.abs(up.dot(d))<1e-12&&pitch>=minPolarAngle&&pitch<=maxPolarAngle)
    assert.ok(Math.hypot(pos.x,pos.y)>=standOff)
    if(f===588)for(const [w,h] of [[1280,720],[320,568],[568,320],[390,844]]){
       const {frame,azimuth}=bearingSky(c),sun=sunlight(frame,azimuth,587/720)
       const {fov}=bearingPose(c,w,h)
       const y=sun.dot(d)*Math.tan(fov*rad*.5)
       assert.ok(Math.abs(sun.dot(up))<.975*y)
       assert.ok(Math.abs(sun.dot(d.clone().cross(up)))<.975*y*w/h)
    }
 }
})
test('VERNIER · a paused camera survives both optical visits, Kite and a real transfer',()=>{
 const a=testRig({start:'#vernier'})
 const {key,press,inspect,advance}=a
 for(const [i,f] of vernierStills.entries()){
    key('Digit'+(i+1))
    const v=inspect()
    assert.equal(v.cross.bearing,true)
    assert.equal(v.cross.frame,f)
    assert.equal(v.cross.camera,i)
    assert.equal(v.bus+v.deck,0)
 }
 key('Digit6');key('KeyJ');assert.equal(a.location.hash,'#tangent')
 key('Digit4');key('KeyJ');assert.equal(a.location.hash,'#vernier')
 assert.equal(inspect().cross.camera,5)
 key('KeyE');assert.ok(inspect().kite)
 key('KeyE');assert.equal(inspect().cross.camera,5)
 key('KeyJ');assert.equal(inspect().cross.camera,3)
 key('KeyJ')
 press('relayEnter:0')
 assert.equal(a.location.hash,'#relay')
 assert.equal(inspect().bus+inspect().deck,0)
 key('Space');advance(1);key('Space')
 press('relayExit');assert.equal(inspect().cross.frame,488)
 assert.equal(a.location.hash,'#vernier')
 key('KeyC');advance(.25);key('Space')
 const frame=inspect().cross.frame
 assert.ok(frame>1&&frame<16)
 key('BracketRight');assert.equal(inspect().cross.frame,Math.round(frame)+1)
 key('KeyK')
 assert.equal(a.location.hash,'#sunrise')
 assert.ok(!inspect().cross)
 assert.deepEqual(a.errors,[])
})
