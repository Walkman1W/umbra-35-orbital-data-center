import test from 'node:test'
import assert from 'node:assert/strict'
import {seedFit} from '../tools/seed-fit.mjs'
import {evaluate} from '../tools/seed-study.mjs'
import {seedSky,seedOrbit,seedPose,seedSize,seedParts,seedView,seekCold,seekSolar} from '../src/seed-drive.js'
import {seedCut,seedStills,seedFrame,seedShot,seedSession} from '../src/seed-shot.js'
import {vec} from '../src/rig.js'
import {rad} from '../src/flight.js'
import {sunlight} from '../src/horizon.js'
const almost=(x,y,eps=1e-7)=>assert.ok(Math.abs(x-y)<=eps,`∣${x} − ${y}∣ > ${eps}`)
test('SEED · optical calibration with eight reserved mechanical fiducials',()=>{
 const {initial,camera,sky}=seedFit()
 assert.equal(camera.fit.n,14);assert.equal(camera.held.n,8)
 assert.ok(camera.fit.mean<.5*initial.fit.mean&&camera.held.mean<.5*initial.held.mean)
 assert.ok(Math.min(...camera.gate)>19)
 almost(camera.r.distance,seedView.range)
 almost(camera.r.c,seedView.c)
 almost(camera.r.fov,seedView.fov)
 almost(sky.p[3],seedView.phase)
 const {frame,azimuth}=seedSky()
 almost(frame.east.dot(frame.up),0)
 almost(sunlight(frame,azimuth,seedView.phase).length(),1)
})
test('SEED · no power without pin lock, no PV in full umbra, limited actuator angles',()=>{
 for(const phase of [0,.32,.565,.87,2.8,seedView.phase]){
   const {energy:e}=seedPose({phase,track:1,wings:[.999,.1],rads:[.999,.73]})
   assert.equal(e.watts,0);assert.equal(e.rejection,0)
   const p=seedPose({phase,track:1})
   assert.equal(p.energy.watts>0,phase>.42)
   for(const d of p.energy.units){
     assert.ok(d.sky>=0&&d.sky<=1&&d.incidence>=0&&d.incidence<=1)
     assert.ok(d.watts>300&&d.watts<800)
     assert.ok(Math.abs(d.twist)<=16*rad)
   }
   const o=seedOrbit(phase)
   for(const side of [-1,1])assert.ok(seekCold(o,side).watts>=seekCold(o,side,false).watts)
 }
 assert.equal(seekSolar(vec(0,1,0)),seedSize.limit)
})
test('SEED · shared hinge axes, positive transforms, root offsets, clear lower contact, all 720 frames',()=>{
 const {span,offset}=seedSize
 const cameras=new Set()
 for(let frame=1;frame<=720;frame++){
   const {seed}=seedFrame({frame,rail:true})
   const k=seedPose(seed)
   cameras.add(seed.camera)
   for(const key in seedParts){
      assert.equal(k.joints[key].length,seedParts[key])
      for(const M of k.joints[key])assert.ok(M.determinant()>0)
   }
   for(const j of [0,1]){
      const plates=k.joints.SeedLeaf,idx=j*3
      for(const i of [0,1]){
         const z=i===0?offset:-offset
         const a=vec(span,0,z).applyMatrix4(plates[idx+i])
         const b=vec(0,0,z).applyMatrix4(plates[idx+i+1])
         almost(a.distanceTo(b),0)
         almost(a.distanceTo(vec().setFromMatrixPosition(k.joints.SeedTongue[j*2+i])),0)
      }
      const dir=j?1:-1
      for(const z of [-.675,.675])for(const x of [-.044,.044]){
         const p=vec(x,-.608,z).applyMatrix4(k.joints.SeedRad[j]).applyMatrix4(k.orbit.pose.clone().transpose())
         assert.ok(dir*p.x>.003,'radiators crossed on '+frame)
      }
      if(!k.latch[j])almost(k.solar[j],0)
      for(const i of [0,1,2]){
        const normal=vec(0,0,1).transformDirection(plates[idx+i])
        if(k.latch[j])almost(Math.abs(normal.dot(k.orbit.ray)),k.energy.units[j].cosine)
      }
      const n=vec(1,0,0).transformDirection(k.joints.SeedRad[j])
      almost(Math.abs(n.dot(k.orbit.ray)),k.energy.units[j].incidence)
   }
 }
 assert.equal(cameras.size,10)
 for(const [j,f] of seedStills.entries()){
    const {seed}=seedFrame({...seedSession(),rail:true,frame:f})
    assert.equal(seedCut(f),j)
    const {pos,look,fov}=seedShot(seed,9/16,false,360,640)
    assert.ok(fov<=79&&pos.distanceTo(look)>.1)
 }
})
test('SEED · held trajectories agree with dense angular sweep and view-factor integration',()=>{
 const k=evaluate(true)
 assert.ok(k.minGain>=0&&k.cosineMaxVsSweep<1e-6&&k.skyMax<.00015)
 assert.ok(k.incidence[1]<k.incidence[0]&&k.pvTracking>k.pvFixed)
})
