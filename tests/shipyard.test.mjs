import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {vec} from '../src/rig.js'
import {bayZ,firstBay,pitch,moveModule,balance,empty,referenceStart} from '../src/berth.js'
import {podPose,lowLane,highLane,deck,socket,tugTarget,nextMotion,unhook} from '../src/mover.js'
import {orbitFrame} from '../src/orbit-frame.js'
import {dawnActuators,solarDisc,dip} from '../src/horizon.js'
import {dawnReel} from '../src/shots.js'
import {firstLight} from '../src/firstlight.js'
import {berthRig} from '../src/berth-rig.js'
import {prepareSelection} from '../src/picking.js'
const near=(a,b,e=.00001)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b)
const read=async n=>{
 const data=readFileSync('public/models/'+n+'.glb')
 return (await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')).scene
}
const scene=new T.Scene()
const ship=firstLight(scene,await read('sunrise'),await read('arm'),new T.Texture(),{})
const yard=berthRig(ship,await read('keel'))
const list=Object.values(yard.batches).map(v=>v.batch)
prepareSelection(yard.batches)
const full=[30,13,6,13,14,29,6]
const state=(plan=full,more={})=>({plan,selected:2,model:balance(2,plan),move:null,cargo:-1,...more})
const view=(berth,params={})=>{
 const s={view:'berth',focus:'overview',load:100,racks:[],panels:12,tilt:0,shade:90,berth,...params}
 ship.adjust(s,1,.016,vec(0,1,0),1)
 yard.update(s,1)
 scene.updateMatrixWorld(true)
}
const count=n=>yard.batches[n].batch.count
test('the Blender shipyard creates independently addressable bay instances and restores the campaign hull',()=>{
 assert.equal(Object.keys(yard.batches).length,13)
 view(state(empty()))
 assert.ok(yard.rig.visible)
 assert.equal(count('Berth'),7)
 for(const key of ['Habitat','Jumper','Array','Radiator','Tug','Grapple'])assert.equal(count(key),0)
 view(state())
 assert.equal(count('Stack'),3)
 assert.equal(count('Vault'),4)
 assert.equal(count('Habitat'),7)
 assert.equal(count('Jumper'),2)
 assert.equal(count('Array'),14)
 assert.equal(count('Radiator'),10)
 assert.equal(count('FinTip'),10)
 assert.ok(!ship.batches.Array.batch.visible)
 const ray=new T.Raycaster()
 for(let i=0;i<7;i++){
    ray.set(vec(0,30,bayZ(i)),vec(0,-1,0))
    const h=ray.intersectObjects(list,false)[0]
    assert.ok(h)
    assert.equal(h.object.userData.slots[h.instanceId],i)
 }
 view(state(full,{selected:3,cargo:3,carry:1}))
 assert.equal(count('Tug'),1);assert.equal(count('Grapple'),1)
 near(tugTarget(state(full,{selected:3,cargo:3,carry:1}))[1],deck+.286+lowLane)
 view(null,{view:'sunrise'})
 assert.ok(!yard.rig.visible)
 for(const key of ['Array','Radiator','Cassette','Aft','FinTip'])assert.ok(ship.batches[key].batch.visible)
})
test('mesh extents of the occupied socket, grapple and propulsion cluster fit the pitch and transfer lanes',()=>{
 const dims={}
 for(const n of ['Habitat','Stack','Vault','Grapple','Tug']){
   const g=yard.batches[n].batch.geometry
   g.computeBoundingBox()
   const m=g.boundingBox.clone()
   if(n==='Tug'||n==='Grapple')m.translate(vec(0,deck,socket))
   assert.ok(m.max.z<pitch/2-.018&&m.min.z>-pitch/2+.018,n+' overhang')
   dims[n]=m
 }
 const high=Math.max(...Object.values(dims).map(b=>b.max.y))
 assert.ok(high-dims.Habitat.min.y+.8<Math.min(lowLane,highLane-lowLane))
 const m=dims.Grapple
 near(m.min.y-dims.Habitat.max.y,.001,.0001)
 assert.ok(dims.Tug.max.y<5.6)
 assert.ok(firstBay-dims.Habitat.max.z>6.61)
})
test('every pair of bays can swap or relocate without sharing a swept envelope, even on early retarget',()=>{
 const samples=420
 let checks=0
 for(const carry of [0,.17,.275,.41,.77,1])for(let source=0;source<7;source++)for(let dest=0;dest<7;dest++){
   if(source===dest)continue
   const original=Array(7).fill(1)
   original[dest]=2
   const plan=moveModule(original,source,dest)
   const move=nextMotion(original,source,dest,carry,plan)
   const s=state(plan,{move,carry,selected:dest})
   const lift=podPose({plan:original,cargo:source,carry},source)
   const origin=podPose(s,dest)
   near(origin.lift,lift.lift)
   near(origin.clearance,lift.clearance)
   near(origin.unlock,lift.unlock)
   near(origin.shift+bayZ(dest),bayZ(source))
   const back=unhook(original,source,carry)
   if(back){
     const returns=podPose({plan:original,move:back},source)
     near(returns.lift,lift.lift);near(returns.clearance,lift.clearance)
   }
   for(let sample=0;sample<=samples;sample++){
     move.clock=move.span*sample/samples
     const a=podPose(s,dest),b=podPose(s,source)
     assert.equal(a.unit,1)
     assert.equal(b.unit,2)
     const z1=bayZ(dest)+a.shift,z2=bayZ(source)+b.shift
     if(Math.abs(z1-z2)<pitch-.03)assert.ok(Math.abs(a.lift-b.lift)>6.68)
     for(const n of [source,dest]){
       const pose=n===dest?a:b
       if(pose.lift>.001){near(pose.unlock,0);near(pose.clearance,0)}
       if(Math.abs(pose.shift)>.001&&Math.abs(pose.shift)<pitch*Math.abs(source-dest)-.001)assert.ok(pose.lift>6.71)
     }
     checks++
   }
   const last=podPose(s,dest)
   near(last.shift,0);near(last.lift,0)
 }
 assert.equal(checks,6*7*6*(samples+1))
})
test('two observation frames hold the same solar incident angle for a 55/35 minute orbit',()=>{
 for(const follow of [true,false])for(let k=0;k<=5400;k++){
   const m=k/60
   const {up,north,east,sun,latitude,longitude,roll}=orbitFrame(m,0,follow)
   for(const a of [up,north,east,sun])near(a.length(),1)
   near(up.dot(north),0);near(north.dot(east),0)
   const alignment=vec(0,1,0).applyAxisAngle(vec(0,0,1),roll*Math.PI/180)
   near(alignment.dot(sun),1)
   if(k!==0&&k!==3300&&k!==5400)assert.equal(up.dot(sun)>-Math.sin(dip),m<55)
   else near(up.dot(sun),-Math.sin(dip))
   if(k===5400){near(latitude,375.25);near(longitude,95.22)}
 }
})
test('the assembled full and sparse station leave the programmed sunrise cameras outside the hull',()=>{
 const ray=new T.Raycaster()
 const nearPlane=.21
 let n=0
 for(const aspect of [16/9,1.15,9/16,.44])for(const plan of [full,referenceStart[0]]){
   const s=state(plan,{film:true})
   for(let tick=0;tick<=180;tick++){
     const phase=tick/180
     const {pos,look}=dawnReel(phase,aspect)
     view(s,{reel:true,phase,day:solarDisc(phase),...dawnActuators(phase)})
     const axis=look.clone().sub(pos).normalize()
     const camera=new T.PerspectiveCamera(50,aspect,nearPlane,3000)
     camera.position.copy(pos);camera.lookAt(look);camera.updateMatrixWorld()
     for(const [x,y] of [[0,0],[-1,-1],[-1,1],[1,1],[1,-1]]){
       const far=vec(x,y,-1).unproject(camera)
       ray.set(pos,far.clone().sub(pos).normalize())
       ray.far=far.distanceTo(pos)+.009
       assert.equal(ray.intersectObjects(list,false).length,0,'camera clip at '+phase)
       n++
     }
     assert.ok(Number.isFinite(axis.x))
   }
 }
 assert.equal(n,4*2*181*5)
})
