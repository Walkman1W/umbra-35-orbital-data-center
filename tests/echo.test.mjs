import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {testRig} from '../tools/test-rig.mjs'
import {loadReceiver} from '../tools/echo-transfer.mjs'
import {echoOrigin,echoPose,echoStills,echoShot,echoCamera,echoTrack,echoSun} from '../src/echo-rig.js'
import {rad} from '../src/flight.js'

const near=(a,b,e=1e-5)=>assert.ok(Math.abs(a-b)<e,`${a} differs from ${b}`)
test('ECHO coordinates the two drives, corrector, sunrise and wet deck on the actual GLB',async()=>{
 const rig=await loadReceiver()
 const first={view:'sunrise',echo:{frame:32}}
 assert.equal(rig.update(first),true)
 assert.equal(rig.update(first),false)
 assert.ok(rig.deck.geometry.index.count&&rig.road.geometry.index.count&&rig.ridge.geometry.index.count)
 for(const [frame,az,alt] of echoTrack){
    const pose=echoPose(frame)
    near(pose.az,az*rad);near(pose.alt,alt*rad)
    rig.update({view:'sunrise',echo:{frame}})
    const dir=rig.pupil.getWorldDirection(new T.Vector3())
    near(dir.y,Math.sin(alt*rad))
    near(dir.x,Math.sin(az*rad)*Math.cos(alt*rad))
    near(dir.z,Math.cos(az*rad)*Math.cos(alt*rad))
    const p=rig.pupil.getWorldPosition(new T.Vector3())
    near(p.distanceTo(new T.Vector3(0,echoOrigin,0)),0)
    near(dir.applyMatrix3(rig.uniforms.bore.value).z,1)
 }
 near(echoSun(696),.832)
 const pole={frame:131,pose:{az:-1.13,alt:1.38},signal:.45,sun:.62}
 rig.update({view:'sunrise',echo:pole})
 near(rig.uniforms.acquisition.value,.45)
 near(rig.scope.rotation.x,-1.38)
 near(rig.mount.rotation.y,-1.13)
 rig.update({view:'home'})
 assert.ok(!rig.root.visible)
 assert.equal(rig.uniforms.mirrorMap.value,null)
})
test('ECHO retains every cut in portrait and landscape and keeps the dawn clock bounded',()=>{
 let previous=0
 for(let frame=1;frame<=960;frame++){
   const v=echoSun(frame)
   assert.ok(v>=previous&&v<=1)
   previous=v
   for(const aspect of [.33,.462,.803,1.2,16/9,2.32]){
     const {look,pos,fov}=echoShot({frame,rail:true},aspect)
     assert.ok(pos.y>.95&&look.distanceTo(pos)>1.1&&fov>12&&fov<116)
   }
 }
 for(const [i,frame] of echoStills.entries())assert.equal(echoCamera({frame,rail:true}),i)
})
test('Kite and Echo retain their own timeline and the caller when switching partners',()=>{
 const {inspect,key,input,manual,press,advance,actions,get,location}=testRig({start:'#kite',save:{lang:'en'}})
 key('Digit2');key('KeyB')
 key('KeyE');assert.equal(location.hash,'#echo')
 near(inspect().echo.frame,696);near(inspect().echo.sun,.832)
 assert.equal(inspect().kite,undefined);assert.ok(!actions().includes('kiteFleet'))
 key('Digit0');assert.equal(inspect().echo.camera,9)
 assert.match(get('content').textContent,/Return/)
 key('KeyC');advance(7)
 near(inspect().echo.frame,169)
 assert.equal(inspect().echo.camera,1)
 manual();assert.equal(inspect().echo.rail,false)
 key('KeyH');assert.ok(inspect().echo.clean)
 key('Escape');key('KeyF');advance(2)
 near(inspect().echo.frame,181)
 key('BracketLeft');near(inspect().echo.frame,180)
 press('kitePartner')
 assert.equal(location.hash,'#kite');assert.equal(inspect().kite.camera,1)
 assert.equal(inspect().kite.solo,true)
 key('KeyE');near(inspect().echo.frame,180)
 input('kiteClock',790)
 key('KeyP');input('sunDial',13.6);input('tilt',.24)
 near(inspect().echo.frame,790);near(inspect().echo.sun,.34);near(inspect().echo.pan,.24)
 assert.match(get('content').textContent,/Summit dawn/)
 press('photoPose:-1');assert.match(get('content').textContent,/Return/)
 key('Escape');near(inspect().echo.pan,0)
 key('KeyK')
 assert.equal(location.hash,'#sunrise');assert.equal(inspect().echo,undefined)
 press('home','chapters','level:5','mapKite','kitePartner','kiteExit')
 assert.equal(inspect().view,'map')
})
test('ECHO handles loading, failure, partner exit and recovery, including end-of-tape replay',()=>{
 const {inspect,key,press,advance,actions,display}=testRig({start:'#echo'})
 display('echo-loading')
 assert.ok(actions().includes('kitePartner'))
 assert.ok(!actions().includes('kitePlay'))
 key('KeyC');advance(2);near(inspect().echo.frame,696)
 display('echo-failed')
 assert.ok(actions().includes('retryReceiver'))
 press('kitePartner');assert.ok(inspect().kite)
 display('echo-ready')
 key('KeyE');key('KeyC');advance(20)
 press('help');advance(7);press('close')
 near(inspect().echo.frame,481)
 advance(20);near(inspect().echo.frame,960)
 key('Space');advance(1);near(inspect().echo.frame,25)
 key('KeyK');assert.equal(inspect().echo,undefined)
})
