import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {cameraBack,focusDepth,expose,lensSample} from '../src/focus.js'
import {testRig} from '../tools/test-rig.mjs'
const close=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' != '+b)
function fixture(width,height,angle){
  const cam=new T.PerspectiveCamera(angle,width/height,.2,3000)
  cam.position.set(-7,13.89,37)
  cam.lookAt(15,5,-4)
  cam.rotateZ(.41)
  cam.setViewOffset(width,height,-width*.116,33,width,height)
  cam.updateMatrixWorld(true)
  const sky={unproject:{value:cam.projectionMatrixInverse.clone()}}
  return {cam,sky}
}
test('thin lens holds its focal plane at subpixel accuracy and gives the expected blur disk',()=>{
  let checked=0
  for(const [width,height,angle] of [[4096,2304,38],[324,752,75],[684,438,18],[1900,1040,44]]){
    const {cam,sky}=fixture(width,height,angle)
    for(const diameter of [0,32,80,160])for(const depth of [.35,1.2,13.53,199,Infinity]){
      const count=diameter?64:16
      const total=[0,0,0,0]
      const deltaSet=new Set()
      let moment=0
      const points=[.282,6.45,1120,...(depth<Infinity?[depth]:[])].map(z=>{
        const world=new T.Vector3(.022*z,-.08*z,-z).applyMatrix4(cam.matrixWorld)
        return {z,world,before:world.clone().project(cam)}
      })
      for(let index=0;index<count;index++){
        const ray=lensSample(index,count,diameter)
        const {dx,dy,jx,jy}=ray
        assert.ok(Math.abs(jx)<=.5&&Math.abs(jy)<=.5)
        deltaSet.add(jx+' '+jy)
        for(const [i,q] of [dx,dy,jx,jy].entries())total[i]+=q
        moment+=dx*dx+dy*dy
        expose(cam,sky,{width,height,depth},ray,()=>{
          assert.deepEqual(sky.unproject.value,cam.projectionMatrixInverse)
          for(const {z,world,before} of points){
            const v=world.clone().project(cam)
            const shiftX=(v.x-before.x)*width*.5+jx
            const shiftY=(v.y-before.y)*height*.5+jy
            const magnification=height/(2*Math.tan(angle*Math.PI/360))*(1/depth-1/z)
            close(shiftX,dx*magnification)
            close(shiftY,dy*magnification)
            checked++
          }
        })
      }
      assert.equal(deltaSet.size,count)
      for(const q of total)close(q,0,1e-11)
      close(moment/count,(diameter*.0005)**2*.5,1e-10)
    }
  }
  assert.equal(checked,15808)
})
test('failed exposure restores every mutable camera transform, including the background inverse',()=>{
  const width=1530,height=815,{cam,sky}=fixture(width,height,42)
  const save=()=>[cam.position,cam.quaternion,cam.projectionMatrix,cam.projectionMatrixInverse,cam.matrixWorld,cam.matrixWorldInverse,sky.unproject.value].map(v=>v.toArray())
  const state=save()
  assert.throws(()=>expose(cam,sky,{width,height,depth:14},lensSample(3,16,112),()=>{throw Error('injected failure')}),/injected failure/)
  assert.deepEqual(save(),state)
})
test('motion, aperture, sky and focus changes invalidate the progressive preview',()=>{
  const {cam,sky}=fixture(966,437,68)
  const back=cameraBack(),l={diameter:0,distance:0,phase:.6}
  const next=full=>back.next(cam,l,sky,12.5,966,437,full)
  assert.equal(next(),null)
  for(let i=0;i<8;i++){assert.equal(next().start,i);assert.equal(l.samples,i+1)}
  assert.equal(next().start,8)
  for(const change of [()=>l.diameter=160,()=>l.phase=.1,()=>l.distance=-1,()=>l.sun=.2,()=>l.tilt=.022,()=>{cam.translateX(.04);cam.updateMatrixWorld(true)},()=>{cam.fov=69;cam.updateProjectionMatrix()}]){
    change()
    assert.equal(next(),null)
    assert.equal(next().start,0)
    assert.equal(next().end,2)
  }
  assert.equal(next(true).end,64)
  assert.equal(l.depth,Infinity)
  assert.equal(focusDepth(0,12,.2),12)
  assert.equal(focusDepth(.1,12,.2),.2)
  assert.equal(focusDepth(-1,12,.2),Infinity)
  back.reset()
  assert.equal(next(),null)
})
test('photography freezes the sunrise and preserves the player clock and view on exit',()=>{
  const sim=testRig({start:'#sunrise'})
  const {key,advance,inspect,press,input}=sim
  key('Digit2');advance(.25)
  const {phase,focus}=inspect()
  key('KeyP');advance(3)
  assert.equal(inspect().phase,phase)
  input('sunDial',23.5)
  press('pupil:160','plane:-1')
  key('KeyH');advance(1)
  close(inspect().phase,23.5/30)
  key('KeyH');press('photo')
  assert.equal(inspect().focus,focus)
  close(inspect().phase,phase)
})

test('a complete camera preset loop keeps the original station actuation and keyboard route',()=>{
  const {press,key,advance,inspect,target}=testRig({start:'#sunrise'})
  const first=inspect()
  key('KeyP')
  const names=new Set()
  for(let i=0;i<15;i++){
    key('BracketRight');advance(.056)
    const text=target('photoPose:1')
    names.add(text.textContent)
    assert.ok(inspect().phase>=0&&inspect().phase<=1)
  }
  assert.equal(names.size,15)
  press('photoPose:1')
  const time=inspect().phase
  key('BracketLeft');key('BracketRight')
  assert.equal(inspect().phase,time)
  key('Escape')
  assert.equal(first.focus,inspect().focus)
  assert.equal(first.phase,inspect().phase)
  assert.equal(first.tilt,inspect().tilt)
})
