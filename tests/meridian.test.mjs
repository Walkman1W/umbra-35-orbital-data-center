import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readFileSync} from 'node:fs'
import {testRig} from '../tools/test-rig.mjs'
import {meridianShot,dawnFrame,meridianZoom,behindStation,meridianTracks} from '../src/shots.js'
import {skyDome,horizonFragment,sunlight,dip,elevation} from '../src/horizon.js'
const V=(...q)=>new T.Vector3(...q)
const near=(a,b,d=1e-8)=>assert.ok(Math.abs(a-b)<d,a+' vs '+b)
test('MERIDIAN · the regional branch leaves the old shader and absent-resource views alone',()=>{
 const old=readFileSync('tools/stage-renderer/meridian-reference.glsl','utf8')
 assert.equal(old.replace(/\s/g,''),horizonFragment.replace(/\s/g,''))
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(35,16/9,.1,5000)
 const {frame,azimuth}=dawnFrame(false,16/9)
 const server={domElement:{height:1080}}
 const strata={value:null}
 let requests=0
 const sky=skyDome(scene,cam,server,{weatherMap:{value:null}},{strata,requestStrata(){requests++}})
 for(const q of [0,1]){
    sky.set(frame,azimuth,.738,q,{})
    assert.equal(requests,0);assert.equal(sky.mesh.material,sky.fallback)
 }
 sky.set(frame,azimuth,.738,2,{})
 assert.equal(requests,1);assert.equal(sky.mesh.material,sky.fallback)
 strata.value={image:{width:3072}}
 sky.set(frame,azimuth,.738,2,{})
 assert.equal(sky.mesh.material,sky.regional)
 const sun=sunlight(frame,azimuth,.738)
 sky.set({...frame,sun,longitude:0,latitude:0},0,.738,2,{},true)
 assert.equal(sky.mesh.material,sky.fallback)
 assert.ok(sky.uniforms.sunLoc.value.distanceTo(sun)<1e-9)
 sky.dispose()
})
test('MERIDIAN · plate 35 solar centre, rising occultation and zoom across 200 shapes',()=>{
 for(let k=0;k<200;k++){
    const aspect=.37+k*(2.39-.37)/199
    const {pos,look,fov}=meridianShot(aspect),cam=new T.PerspectiveCamera(fov,aspect,.2,900)
    const {frame,azimuth}=dawnFrame(false,aspect)
    cam.position.copy(pos);cam.lookAt(look);cam.updateMatrixWorld()
    const uv=d=>pos.clone().addScaledVector(sunlight(frame,azimuth,d),100).project(cam)
    const p=uv(.738)
    assert.ok(p.x>0&&p.x<.7&&p.y>.3&&p.y<.709)
    assert.ok(uv(.99).y>uv(.738).y&&p.y>uv(.39).y)
    near(sunlight(frame,azimuth,.738).dot(frame.up),Math.sin(elevation(.738)-dip))
    if(aspect>1.48){
       near((p.x+1)/2,1332/1672,.035)
       near((1-p.y)/2,174/941,.035)
    }
    const d=pos.distanceTo(look)
    near(meridianZoom(fov,d),fov);assert.ok(meridianZoom(fov,d*.56)<fov)
    assert.ok(meridianZoom(fov,d*1.32)>fov)
    assert.equal(behindStation(cam),true)
    cam.lookAt(V(0,0,0));cam.updateMatrixWorld()
    assert.equal(behindStation(cam),false)
 }
})
test('MERIDIAN · support-plane bound matches all eight corners for arbitrarily rotated cameras',()=>{
 const c=new T.PerspectiveCamera()
 let saved=0
 for(let i=0;i<680;i++){
    c.position.set(95*Math.sin(i*.22),72*Math.cos(i*.59),136*Math.cos(i*.22))
    c.rotation.set(1.69*Math.sin(i*.049),.009*i+2,3.9*Math.cos(.153*i))
    c.updateMatrixWorld()
    let z=Infinity
    for(const x of [-42,42])for(const y of [-30,30])for(const p of [-60,60])
       z=Math.min(z,V(x,y,p).applyMatrix4(c.matrixWorldInverse).z)
    assert.equal(behindStation(c),z>.125)
    if(z>.125)saved++
 }
 assert.ok(saved>80)
})
test('MERIDIAN · new lens is reachable, scrubbable and can return to any station camera',()=>{
 for(const lang of ['zh','en']){
    const a=testRig({start:'#meridian',save:{lang}})
    const {key,press,advance,inspect,input}=a
    assert.equal(inspect().focus,'meridian')
    near(inspect().phase,.738)
    for(let j=0;j<4;j++){
       assert.equal(inspect().meridian,j%3)
       assert.ok(a.text().includes(meridianTracks[j%3].name[lang==='en'?1:0]))
       if(j%2)press('meridianNext');else key('KeyB')
    }
    key('Space');advance(2,.034);key('Space')
    assert.equal(inspect().focus,'meridian')
    near(inspect().phase,2/30,1e-5)
    input('dawnClock',763)
    near(inspect().phase,.763)
    press('dawnReset')
    assert.equal(inspect().focus,'meridian')
    key('Digit1');assert.equal(a.location.hash,'#sunrise')
    assert.equal(inspect().meridian,undefined)
    key('Digit9');assert.equal(a.location.hash,'#meridian')
    key('Digit8');assert.equal(a.location.hash,'#imager')
    key('Digit9');key('KeyC');assert.equal(a.location.hash,'#sunrise')
    assert.equal(inspect().focus,'vista')
    assert.deepEqual(a.errors,[])
 }
 const q=testRig({start:'#compare-35'})
 assert.equal(q.inspect().meridian,0)
 q.press('proofGo');assert.equal(q.location.hash,'#meridian')
 near(q.inspect().phase,.738)
})
