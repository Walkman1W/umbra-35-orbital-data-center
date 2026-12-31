import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readFileSync} from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {dawnFrame,dawnReel,dawnShot,dawnCameras,planTransfer,frameAlong} from '../src/shots.js'
import {sunlight,dawnActuators,sunRadius} from '../src/horizon.js'
import {firstLight} from '../src/firstlight.js'
import {prepareSelection} from '../src/picking.js'
import {vec} from '../src/rig.js'
const read=async name=>{
  const b=readFileSync('public/models/'+name+'.glb')
  return (await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')).scene
}
const scene=new T.Scene()
const ship=firstLight(scene,await read('sunrise'),await read('arm'),new T.Texture(),{})
const meshes=Object.values(ship.batches).map(i=>i.batch)
const rig=d=>{
  ship.adjust({view:'sunrise',panels:12,load:100,racks:[],...d},1,1/60,vec(0,1,-.3),1)
  scene.updateMatrixWorld(true)
}
const r=new T.Raycaster()
test('the final rig yields the same ordered faces as Three under real rotations and partial unfolding',()=>{
  let seed=0xd0712
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const original=meshes.map(m=>m.raycast)
  for(let i=0;i<3;i++){
    rig({bus:i*9-13,tilt:i*25-30,shade:42+i*21,extension:i===0?.58:1,extensionFin:.25*i+.35})
    const rays=Array.from({length:17},()=>{
      const origin=vec(-40+80*rand(),-12+29*rand(),-47+102*rand())
      const dir=vec(-12+24*rand(),-3+6*rand(),-26+56*rand()).sub(origin).normalize()
      return {origin,dir}
    })
    const sample=()=>rays.map(({origin,dir})=>{
      r.set(origin,dir)
      return r.intersectObjects(meshes,false).map(h=>[h.object.id,h.instanceId,h.faceIndex,h.distance])
    })
    const baseline=sample()
    for(const method of ['box','blocks']){
      const selection=prepareSelection(ship.batches,method)
      assert.ok(selection.bytes<16*1024*1024)
      assert.deepEqual(sample(),baseline)
      selection.restore()
      assert.deepEqual(meshes.map(m=>m.raycast),original)
    }
  }
})
test('a changed buffer bypasses the static block index, and restoration keeps caller hooks',()=>{
  const g=new T.SphereGeometry(1,18,12)
  const batch=new T.InstancedMesh(g,new T.MeshStandardMaterial(),1)
  batch.updateMatrixWorld(true)
  let calls=0
  const prior=batch.raycast
  batch.raycast=function(...args){calls++;return prior.apply(this,args)}
  const selection=prepareSelection({sample:{batch}})
  r.set(vec(.179,.181,3),vec(0,0,-1))
  const hit=r.intersectObject(batch)
  assert.ok(hit.length)
  assert.equal(calls,0)
  g.index.needsUpdate=true
  assert.equal(r.intersectObject(batch)[0].faceIndex,hit[0].faceIndex)
  assert.equal(calls,1)
  selection.restore()
  r.intersectObject(batch)
  assert.equal(calls,2)
})
test('the whole solar disc clears all masks on the three paths, including 0.775 and portrait screens',()=>{
  const index=prepareSelection(ship.batches)
  try{
    const a=[.385,.426,.462,.495,.54,.58,.63,.657,.681,.73,.763,.775,.801,.842,.902,.947,1,1.11,1.2,4/3,1.46,1.598,16/9,1.934,2.13,2.39,2.5]
    const phases=[.424,.445,.46,.5,.56,.605,.666,.748,.805,.86,.95,1]
    for(const phase of phases){
      rig(dawnActuators(phase))
      for(const aspect of a){
        const {frame,azimuth}=dawnFrame(false,aspect)
        const s=sunlight(frame,azimuth,phase)
        const X=vec().crossVectors(s,frame.up).normalize()
        const Y=vec().crossVectors(X,s).normalize()
        const poses=[dawnShot('vista',aspect),dawnShot('vista',aspect,phase),dawnReel(phase,aspect)]
        for(const {pos,look,fov} of poses){
          const c=new T.PerspectiveCamera(fov,aspect,.21,3000)
          c.position.copy(pos);c.lookAt(look);c.updateMatrixWorld()
          for(let n=0;n<9;n++){
            const angle=n*Math.PI/4
            const rad=n===8?0:Math.tan(sunRadius)
            const ray=s.clone().addScaledVector(X,rad*Math.cos(angle)).addScaledVector(Y,rad*Math.sin(angle)).normalize()
            const uv=pos.clone().addScaledVector(ray,120).project(c)
            assert.ok(uv.x>.28&&uv.x<.985&&uv.y>-.691&&uv.y<0)
            r.set(pos,ray)
            const hit=r.intersectObjects(meshes,false)[0]
            assert.ok(!hit,JSON.stringify({aspect,phase,n,object:hit?.object.name}))
          }
        }
      }
    }
  }finally{index.restore()}
})
test('reel camera paths are continuous between cuts and keep clear of the vessel',()=>{
  const index=prepareSelection(ship.batches)
  try{
    for(const aspect of [9/20,1,16/9,2.39]){
      let prev=null
      for(let n=0;n<=720;n+=2){
        const d=n/720,pose=dawnReel(d,aspect)
        if(prev?.key===pose.key)assert.ok(prev.pos.distanceTo(pose.pos)<.49)
        rig(dawnActuators(d))
        r.set(pose.pos,pose.look.clone().sub(pose.pos).normalize())
        const hit=r.intersectObjects(meshes,false)[0]
        if(hit)assert.ok(hit.distance>.5)
        prev=pose
      }
    }
  }finally{index.restore()}
})

test('450 transfers stay clear of the flight mesh and do not reverse the camera',()=>{
  const index=prepareSelection(ship.batches)
  try{
    const scan=new T.Raycaster(),prev=vec(),eye=vec(),target=vec(),dir=vec()
    const optics=[]
    ship.root.traverse(m=>{if(m.isMesh&&!m.isInstancedMesh&&m.userData.system==='network')optics.push(m)})
    const hard=[...meshes,...optics]
    const keys=[...dawnCameras,'relay']
    for(const aspect of [.412,.54,.78,1,1.14,1.33,1.56,1.7778,2.17,2.39]){
      for(let i=0;i<keys.length;i++)for(let j=0;j<i;j++){
        const a=dawnShot(keys[i],aspect),b=dawnShot(keys[j],aspect)
        const flight={from:a.pos,start:a.look,to:b.pos,c:b.look}
        const name=keys[i]+' to '+keys[j]+' '+aspect
        assert.ok(planTransfer(flight),name)
        assert.equal(flight.duration<=2.32,true)
        for(const phase of [0,1]){
          rig({...dawnActuators(phase),phase})
          prev.copy(a.pos)
          for(let k=1;k<=80;k++){
            frameAlong(flight,k/80,eye,target)
            assert.ok(eye.distanceTo(target)>1.879,name)
            dir.subVectors(eye,prev)
            scan.far=dir.length()+.221
            scan.set(prev,dir.normalize())
            const h=scan.intersectObjects(hard,false)
            assert.equal(h.length,0,name+' segment '+k+' in '+h[0]?.object.name)
            prev.copy(eye)
          }
          assert.ok(prev.distanceTo(b.pos)<1e-6)
        }
      }
    }
  }finally{index.restore()}
})
