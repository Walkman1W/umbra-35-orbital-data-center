import test from 'node:test'
import assert from 'node:assert/strict'
import {rad,arrayRoll,attitude,radiatorFold} from '../src/flight.js'
import {dawnActuators} from '../src/horizon.js'
import {shadowCache,shadowKey} from '../src/shadows.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {readFileSync} from 'node:fs'
import {firstLight,nose} from '../src/firstlight.js'
import {coldRig} from '../src/cold-rig.js'
import {vec} from '../src/rig.js'
import {dawnFrame,dawnShot,dawnCameras} from '../src/shots.js'
import {solarDisc,sunlight,dip,sunRadius,dawnSeconds} from '../src/horizon.js'
const gltf=async name=>{
 const b=readFileSync('public/models/'+name+'.glb')
 return (await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')).scene
}
const [ship,pack,cargo]=await Promise.all(['sunrise','arm','aurora'].map(gltf))
const sky=new T.Scene(),{root,batches,adjust}=firstLight(sky,ship,pack,new T.Texture(),{})
const orient=(extra={})=>{adjust({view:'deploy',load:100,extension:1,extensionFin:1,tilt:0,bus:0,shade:90,panels:12,racks:[],...extra},0,.016,vec(0,1,0),1);sky.updateMatrixWorld(true)}
orient()

const near=(a,b,e=1e-5)=>assert.ok(Math.abs(a-b)<e,String(a)+' differs from '+b) 

const meshes=Object.values(batches).map(g=>g.batch)
function transform(k,i=0){
  const ob=batches[k].batch
  const instance=new T.Matrix4()
  ob.getMatrixAt(i,instance)
  return instance.premultiply(ob.matrixWorld)
}
test('the exported First Light rig has separate pivots, finite paired attributes and occlusion',()=>{
  assert.equal(batches.Armor.batch.count,16)
  assert.equal(batches.Cassette.batch.count,7)
  for(const [key,n] of [['Array',14],['Drum',14],['Radiator',12],['FinTip',12],['Port',1]])assert.equal(batches[key].batch.count,n)
  let triangles=0
  for(const m of meshes){
    const g=m.geometry
    for(const k of ['normal','coating','alloy'])assert.equal(g.attributes[k].count,g.attributes.position.count)
    assert.ok(g.attributes.normal.array.every(Number.isFinite))
    assert.ok(g.attributes.position.array.every(Number.isFinite))
    assert.ok(g.index.array.every(i=>i<g.attributes.position.count))
    triangles+=m.count*g.index.count/3
    assert.equal(g.attributes.status.count,m.count)
  }
  assert.ok(triangles>400000&&triangles<660000)
  const ao=batches.Armor.batch.geometry.attributes.coating
  assert.ok(ao.array.some((v,i)=>i%4===3&&v<120))
  assert.ok(ao.array.some((v,i)=>i%4===3&&v>240))
})
test('front airlock remains visible through the true interior bore',()=>{
  orient()
  const ray=new T.Raycaster(vec(.422,-.286,nose+10),vec(0,0,-1))
  const found=ray.intersectObjects(meshes,false)
  assert.equal(found[0].object,batches.Airlock.batch)
  assert.ok(found[0].distance>15.2&&found[0].distance<16.5)
})
test('all 14 solar normals and both radiator sides follow the energy solver',()=>{
  for(let yaw=-30;yaw<=60;yaw+=15)for(let roll=-40;roll<=40;roll+=10)for(let shade=15;shade<=90;shade+=15){
    const d=attitude({yaw,roll,shade})
    orient({tilt:roll,bus:d.bus,shade})
    for(let i=0;i<14;i++){
      const normal=vec(0,1,0).transformDirection(transform('Array',i))
      near(Math.max(normal.y,0),d.solarGain)
      const axis=vec(0,0,1).transformDirection(transform('Drum',i))
      near(axis.dot(normal),0)
    }
    for(let i=0;i<12;i++)for(const set of ['FinTip','Radiator']){
      const normal=vec(1,0,0).transformDirection(transform(set,i))
      near(Math.abs(normal.y),i%2===0?d.right:d.left)
    }
  }
})
test('folding links meet at the hinge at every extension and preserve leaf lengths',()=>{
  for(let j=0;j<=140;j++){
    const x=j/140
    orient({extension:x,extensionFin:x,bus:39,tilt:12,shade:62})
    for(let i=0;i<14;i++){
      const roller=vec().applyMatrix4(transform('Drum',i))
      const pv=transform('Array',i)
      near(roller.distanceTo(vec().applyMatrix4(pv)),0)
      near(roller.distanceTo(vec(1,0,0).applyMatrix4(pv)),.008+.992*arrayRoll(x,i>>1))
    }
    for(let i=0;i<12;i++){
      const fin=transform('Radiator',i),tip=transform('FinTip',i)
      const off=(i%2?-.136:.136)
      const joint=vec(off,-2.5,0).applyMatrix4(fin)
      const mid=vec(off,0,0).applyMatrix4(tip)
      near(joint.distanceTo(mid),0)
      near(mid.distanceTo(vec(off,-2.5,0).applyMatrix4(tip)),2.5)
      if(radiatorFold(x,i>>2)===1){
        const a=vec().applyMatrix4(fin),b=vec(0,-2.5,0).applyMatrix4(tip)
        near(a.distanceTo(b),5)
        near(a.z,b.z)
      }
    }
  }
})
test('array extension, panel isolation, trim and fault state act independently',()=>{
  orient({failed:true,panels:10})
  const mount=transform('Array',0),fin=transform('Radiator',0)
  orient({failed:true,panels:10,tilt:35,extension:.48})
  assert.ok(fin.equals(transform('Radiator',0)))
  assert.ok(!mount.equals(transform('Array',0)))
  const deployed=transform('Array',0)
  orient({failed:true,panels:10,tilt:35,extension:.48,extensionFin:.56,shade:18})
  assert.ok(deployed.equals(transform('Array',0)))
  assert.ok(!fin.equals(transform('Radiator',0)))
  for(const [k,active] of [['Array',12],['Radiator',10],['FinTip',10]]){
    const {status}=batches[k]
    for(let i=0;i<status.count;i++)assert.equal(status.getY(i),Number(i<active))
  }
})
test('the visible solar fraction is continuous, monotone and symmetric at the tangent',()=>{
  near(dawnSeconds(0),-16.8)
  near(dawnSeconds(1),13.2)
  near(solarDisc(0),0);near(solarDisc(.56),.5);near(solarDisc(1),1)
  for(let i=0;i<1200;i++){
    const x=i/1200
    assert.ok(solarDisc(x)<=solarDisc(x+1/1200))
    near(solarDisc(x)+solarDisc(1.12-x),1)
  }
  const edge=sunRadius*5400/(Math.PI*2)/30
  near(solarDisc(.56-edge),0)
  near(solarDisc(.56+edge),1)
})
test('the world-fixed dawn projects above the panel and beneath the near edge of the array',()=>{
  const ray=new T.Raycaster()
  for(const aspect of [360/844,390/844,9/16,.68,.775,.82,.92,.999,1,1.14,4/3,1.56,16/9,1.941,2.16,2.39]){
    for(const key of dawnCameras){
      const {pos,look}=dawnShot(key,aspect)
      assert.ok(pos.distanceTo(look)>1.88)
      assert.ok(pos.distanceTo(look)<360)
    }
    for(const phase of [.46,.52,.56,.6,.66,.709,.805,.909,1]){
      const {pos,look,fov}=dawnShot('vista',aspect,phase===.805?null:phase)
      const cam=new T.PerspectiveCamera(fov,aspect,.21,3000)
      cam.position.copy(pos);cam.lookAt(look);cam.updateMatrixWorld()
      const {frame,azimuth}=dawnFrame(false,aspect)
      const S=sunlight(frame,azimuth,phase)
      near(S.length(),1,1e-8)
      near(frame.up.dot(S),Math.sin((phase-.56)*30*Math.PI*2/5400-dip))
      const uv=pos.clone().addScaledVector(S,120).project(cam)
      const msg='aspect '+aspect+', phase '+phase
      assert.ok(uv.x>.36&&uv.x<.96&&uv.y>-.5&&uv.y<.03,msg)
      orient(dawnActuators(phase))
      ray.set(pos,S)
      const first=ray.intersectObjects(meshes,false)[0]
      assert.ok(!first,msg+', blocked by '+first?.object.name)
    }
  }
})

test('all fifteen yard layouts remove complete pairs, then return to the flight configuration',()=>{
  for(let wings=3;wings<=7;wings++)for(let fins=1;fins<=3;fins++){
    orient({view:'yard',wings,fins,single:true,panels:4*fins})
    for(const [k,n] of [['Drum',2*wings],['Array',2*wings],['Radiator',4*fins],['FinTip',4*fins]]){
      const {batch}=batches[k]
      assert.equal(batch.count,n)
      const point=new T.Vector3(),matrix=new T.Matrix4()
      for(let i=0;i<batch.count;i++){
        batch.getMatrixAt(i,matrix)
        point.setFromMatrixPosition(matrix)
        assert.ok(batch.boundingSphere.containsPoint(point))
      }
    }
    if(wings===7){
      assert.equal(batches.Array.status.getY(12),0)
      assert.equal(batches.Array.status.getY(13),1)
    }
    orient({view:'live'})
    for(const [k,n] of [['Array',14],['Drum',14],['Radiator',12],['FinTip',12]]){
      const {batch,status}=batches[k]
      assert.equal(batch.count,n)
      for(let i=0;i<n;i++)assert.equal(status.getY(i),1)
    }
  }
})

test('cached sunlight refreshes after a dark pass, resize, quality, actuator or camera-set change',()=>{
  const cache=shadowCache(),d={quality:1,view:'sunrise',phase:.8,camera:'collar'}
  const sun=vec(.5,.06,-1)
  const draw=(light=1,changed=false,allocated=true)=>cache(d.view,light>0,shadowKey(d,sun),changed,allocated)
  assert.equal(draw(0,false,false),true)
  assert.equal(draw(0),false)
  assert.equal(draw(),true)
  d.camera='solar'
  assert.equal(draw(),false)
  assert.equal(draw(1,true),true)
  assert.equal(draw(),false)
  d.quality=2
  assert.equal(draw(),true)
  cache.invalidate()
  assert.equal(draw(),true)
  assert.equal(draw(),false)
  d.handoff={heads:[{x:0,y:.17},{x:.12,y:-.2}]}
  assert.equal(draw(),true)
  assert.equal(draw(),false)
  d.handoff.heads[0].y+=.001
  assert.equal(draw(),true)
  sun.x+=.000001
  assert.equal(draw(),true)
  assert.equal(draw(0),false)
  assert.equal(draw(),true)
  assert.equal(draw(),false)
  d.phase-=.01
  assert.equal(draw(),true)
  d.view='home'
  assert.equal(draw(),true)
  assert.equal(draw(),false)
  for(const view of ['arm','launch','rendezvous','live','deploy','yard','outpost','film']){
    d.view=view
    assert.equal(draw(),true)
    assert.equal(draw(),true)
  }
  d.view='home'
  assert.equal(draw(),true)
  assert.equal(draw(),false)
})

test('all four continuous gores use their own 12-bit coordinates and undamaged vertex occlusion',()=>{
  const obj=ship.getObjectByName('Cassette01')
  const g=batches.Cassette.batch.geometry
  const {coating,alloy}=g.attributes
  const points=[]
  let count=0,peak=0,opposite=0
  obj.traverse(o=>{
     if(!o.isMesh||!o.material.name.includes('aluminised polyimide'))return
     const {uv,position,normal}=o.geometry.attributes
     const idx=o.geometry.index
     for(let j=0;j<uv.count;j++)points.push([uv.getX(j),1-uv.getY(j)])
     for(let j=0;j<idx.count;j+=3){
       const [a,b,c]=[0,1,2].map(i=>idx.getX(j+i))
       const du=uv.getX(b)-uv.getX(a),dv=uv.getY(a)-uv.getY(b)
       const eu=uv.getX(c)-uv.getX(a),ev=uv.getY(a)-uv.getY(c)
       if(du*ev-dv*eu<=0)opposite++
       const p=vec().fromBufferAttribute(position,a)
       p.z=0
       assert.ok(vec().fromBufferAttribute(normal,a).dot(p.normalize())>.05)
     }
     count+=idx.count/3
  })
  let read=0
  for(let i=0;i<alloy.count;i++){
     if(alloy.array[4*i+2]!==12)continue
     const [u,v]=points[read++]
     const [r,g,b,a]=coating.array.subarray(4*i,4*i+4)
     assert.ok(a>=29)
     peak=Math.max(peak,Math.abs((16*r+(b&15))/4095-u)*512,Math.abs((16*g+(b>>4))/4095-v)*2048)
  }
  assert.equal(opposite,0)
  assert.equal(count,8064)
  assert.equal(read,points.length)
  assert.ok(peak<.5)
})
test('the parked rack keeps its metal hardware across the zoom switch, servicing always selects the full mechanism',async()=>{
  const [rack,cover]=await Promise.all(['coldplate','closed'].map(gltf))
  const temp={root:new T.Group(),batches}
  for(const obj of [cover,null]){
    const shell=coldRig(temp,rack,obj)
    const p=shell.root.position.clone()
    const view=(r,cold=null)=>shell.update({view:'sunrise',cold},{position:p.clone().add(vec(0,0,r))})
    view(75)
    assert.equal(shell.proxy.visible,true)
    if(obj){
      assert.equal(shell.proxy.count,1)
      assert.ok(shell.proxy.geometry.index.count<=36000)
      assert.equal(shell.proxy.material,batches.Port.batch.material)
    }else assert.equal(shell.proxy.count,14)
    view(25.7);assert.equal(shell.proxy.visible,true)
    view(25);assert.equal(shell.proxy.visible,false)
    view(26);assert.equal(shell.proxy.visible,false)
    view(27);assert.equal(shell.proxy.visible,true)
    view(65,{eye:0,selected:2,extension:1,loads:[2,4,0,4],offline:2,lever:1})
    assert.equal(shell.proxy.visible,false)
    const drawer=shell.batches.Drawer.batch
    const pose=new T.Matrix4()
    drawer.getMatrixAt(2,pose)
    assert.ok(drawer.visible&&Math.abs(pose.elements[14]-.682)<1e-5)
  }
})
