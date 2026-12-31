import {strict as assert} from 'node:assert'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {arrayRoll,geometry,rad} from '../src/flight.js'
import {dawnFrame,dawnShot} from '../src/shots.js'
import {sunlight,dawnActuators} from '../src/horizon.js'
import {prepareSelection} from '../src/picking.js'
import {balance,bayZ,PV} from '../src/berth.js'
import {berthRig} from '../src/berth-rig.js'
import {firstLight} from '../src/firstlight.js'
import {vec} from '../src/rig.js'
import {addRollers,sailPoint,sailShot,sailLayout} from '../src/array-rig.js'
import {rootLead,rollState,span} from '../src/blanket.js'

const near=(x,y,eps=1e-5)=>assert.ok(Math.abs(x-y)<eps,x+' vs '+y)
const [hull,gear,solar,keel]=await Promise.all(['sunrise','arm','mandrel','keel'].map(async name=>{
 const b=readFileSync('public/models/'+name+'.glb')
 return (await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')).scene
}))
const scene=new T.Scene()
const ship=firstLight(scene,hull,gear,new T.Texture(),{})
const roll=addRollers(ship,solar)
prepareSelection(ship.batches)
const yard=berthRig(ship,keel)
prepareSelection(yard.batches)
const lookaway=vec(-75,46,81)
function pose(p={},position=lookaway){
 const d={view:'sunrise',load:100,quality:2,racks:[],panels:12,tilt:0,bus:0,shade:90,...p}
 ship.adjust(d,1,.016,vec(0,1,0),1);yard.update(d,1)
 const changed=roll.update(d,{position},yard)
 scene.updateMatrixWorld(true)
 return changed
}
function matrix(ob,i){
 const m=new T.Matrix4()
 ob.batch.getMatrixAt(i,m)
 return m.premultiply(ob.batch.matrixWorld)
}
function verify(set,count){
 const {Packet,Yoke,Scout,Witness}=roll.batches
 assert.equal(Packet.batch.count,count)
 assert.equal(Yoke.batch.count,count)
 assert.equal(Scout.batch.count,2*count)
 assert.equal(Witness.batch.count,2*count)
 for(let i=0;i<count;i++){
   const drum=matrix(set.Drum,i),pv=matrix(set.Array,i)
   const f=set.Array.status.getX(i),s=rollState(span*f)
   const shell=matrix(Packet,i),base=matrix(Yoke,i)
   near(vec().applyMatrix4(drum).distanceTo(vec().applyMatrix4(base)),0)
   near(vec(rootLead,0,0).applyMatrix4(drum).distanceTo(vec().applyMatrix4(pv)),0)
   near(vec(0,1,0).applyMatrix4(shell).distanceTo(vec(span,0,0).applyMatrix4(pv)),0,.000023)
   near(vec(0,1,0).applyMatrix4(shell).distanceTo(vec().applyMatrix4(shell)),s.radius)
   near(vec(rootLead+s.s,0,0).applyMatrix4(drum).distanceTo(vec(0,1,0).applyMatrix4(shell)),0)
   near(Packet.status.getY(i),set.Array.status.getY(i))
   if(f>.02){
     const delta=1/3.956/f
     near(vec().applyMatrix4(pv).distanceTo(vec(delta,0,0).applyMatrix4(pv)),1/3.956)
   }
   for(let j=0;j<2;j++){
     const b=i*2+j,fix=matrix(Scout,b),pin=matrix(Witness,b)
     near(fix.determinant(),1);near(pin.determinant(),1)
     const pos=vec(0,0,(j?-1:1)*3.185).applyMatrix4(shell)
     near(pos.distanceTo(vec().applyMatrix4(fix)),0)
     near(pos.distanceTo(vec().applyMatrix4(pin)),0)
     const normal=vec(0,1,0).transformDirection(drum)
     near(normal.dot(vec(0,1,0).transformDirection(fix)),1)
     near(normal.dot(vec(0,1,0).transformDirection(pin)),Math.cos(s.angle))
   }
 }
}
test('all fourteen pivot trains align even at zero, and visible photovoltaic area equals the campaign solver',()=>{
 for(let j=0;j<=140;j++){
   const pv=j/140,yaw=-30+j*.59,rollAngle=20*Math.cos(201*j),shade=26+60*j/140
   const config={extension:pv,extensionFin:1-pv,bus:yaw-25,tilt:rollAngle,shade}
   assert.ok(pose(config));verify(ship.batches,14)
   assert.equal(pose(config),false)
   let power=0
   for(let i=0;i<14;i++){
     const {Array:array}=ship.batches
     const f=array.status.getX(i)
     near(f,arrayRoll(pv,i>>1))
     power+=16.38*f*Math.max(0,vec(0,1,0).transformDirection(matrix(array,i)).y)
   }
   near(power,geometry({pv,roll:rollAngle,yaw,shade,fin:1-pv}).p,.00005)
   if(j===0)assert.equal(power,0)
   for(let i=0;i<12;i++){
     const x=i%2?-.136:.136
     near(vec(x,-2.5,0).applyMatrix4(matrix(ship.batches.Radiator,i)).distanceTo(
       vec(x,0,0).applyMatrix4(matrix(ship.batches.FinTip,i))),0)
   }
 }
 pose({failed:true})
 assert.deepEqual(roll.joints.map(v=>v.health),Array(12).fill(1).concat([0,0]))
 pose({single:true})
 assert.deepEqual(roll.joints.map(v=>v.health),Array(12).fill(1).concat([0,1]))
})
test('moving end selection, near rotor phase, constant witness lamp and night suspension',()=>{
 const {batches}=roll
 for(let i=0;i<=180;i++){
   const x=i/180*span
   const base={tilt:9.16,portTrim:-10.71,sail:{x,trim:-10.71,eye:0}}
   const ref=sailShot(base.sail,16/9,true)
   pose(base,ref.pos)
   assert.equal(batches.Scout.batch.count,27)
   const cap=matrix(batches.Carrier,0),rot=matrix(batches.Rotor,0)
   near(cap.determinant(),1);near(rot.determinant(),1)
   near(vec().applyMatrix4(cap).distanceTo(sailPoint(x,[0,3.185,0])),0)
   near(vec(0,1,0).transformDirection(cap).dot(vec(0,1,0).transformDirection(rot)),Math.cos(rollState(x).angle))
   near(vec(0,1,0).transformDirection(cap).dot(vec(0,1,0).applyAxisAngle(vec(0,0,1),-10.71*rad)),1)
   for(let j=0;j<14;j++)near(roll.joints[j].f,j<2?x/span:1)
   assert.equal(pose(base,ref.pos),false)
 }
 pose({quality:0},sailPoint(span,[.1,4.33,.1]))
 assert.equal(batches.Carrier.batch.count,0)
 assert.equal(batches.Rotor.batch.visible,false)
 assert.equal(batches.Scout.batch.count,28)
})
test('shipyard inherits the new end assemblies, including paired failure, correct selection and removal',()=>{
 const {Packet,Yoke,Scout}=roll.batches
 for(const bits of [127,0,69,8,127,26,36,59,81,0]){
   const plan=Array.from({length:7},(_,i)=>bits>>i&1?PV:0)
   const d={view:'berth',focus:'overview',portTrim:-10.71,tilt:9.16,
     berth:{plan,model:balance(3,plan),selected:3,cargo:-1,move:null}}
   pose(d)
   const actual=plan.flatMap((p,i)=>p?[i,i]:[])
   verify(yard.batches,actual.length)
   for(const [i,slot] of actual.entries()){
     assert.equal(Yoke.batch.userData.system,'berth')
     assert.equal(Packet.slots[i],slot)
     assert.equal(Scout.slots[i*2],slot)
     assert.equal(Packet.status.getY(i),Number(slot!==3))
     near(vec().applyMatrix4(matrix(Packet,i)).z,bayZ(slot))
   }
 }
 pose({})
 verify(ship.batches,14)
 assert.equal(Scout.batch.userData.system,'solar')
 assert.equal(Scout.batch.userData.slots,null)
})
test('actual flight hull and outboard motors leave the sunrise clear for sixteen screen shapes',()=>{
 const ray=new T.Raycaster()
 for(const aspect of [360/844,390/844,9/16,.68,.775,.82,.92,.999,1,1.14,4/3,1.56,16/9,1.941,2.16,2.39]){
   for(const phase of [.46,.52,.56,.6,.66,.709,.805,.909,1]){
     const {pos,look,fov}=dawnShot('vista',aspect,phase===.805?null:phase,true)
     const cam=new T.PerspectiveCamera(fov,aspect,.21,3000)
     cam.position.copy(pos);cam.lookAt(look);cam.updateMatrixWorld()
     const {frame,azimuth}=dawnFrame(false,aspect)
     const sun=sunlight(frame,azimuth,phase)
     const uv=pos.clone().addScaledVector(sun,120).project(cam)
     const loc=[aspect,phase,uv.x,uv.y].join('/')
     assert.ok(uv.x>.30&&uv.x<.968&&uv.y>-.53&&uv.y<.04,loc)
     pose(dawnActuators(phase),pos)
     ray.set(pos,sun)
     const active=Object.values({...ship.batches,...roll.batches}).filter(x=>x.batch.visible).map(x=>x.batch)
     const hit=ray.intersectObjects(active,false)[0]
     assert.equal(hit?.object.name,undefined,loc+' '+hit?.object.name)
   }
 }
})
test('registered vista preserves the planet and the clear solar path through the aspect change',()=>{
 const ray=new T.Raycaster()
 for(const aspect of [1.39,1.49,1.534,1.602,1.648,1.696,1.729,1.752,1.775,16/9,1.78,1.84,2.06,2.38]){
   for(const phase of [.46,.51,.56,.58,.61,.68,.805,.918,1]){
     const {pos,look,fov}=dawnShot('vista',aspect,phase===.805?null:phase,true,true)
     const cam=new T.PerspectiveCamera(fov,aspect,.21,3000)
     cam.position.copy(pos);cam.lookAt(look);cam.updateMatrixWorld()
     const {frame,azimuth}=dawnFrame(false,aspect)
     const sun=sunlight(frame,azimuth,phase)
     const uv=pos.clone().addScaledVector(sun,120).project(cam)
     const loc=[aspect,phase,uv.x,uv.y].join('/')
     assert.ok(uv.x>.30&&uv.x<.968&&uv.y>-.53&&uv.y<.04,loc)
     pose(dawnActuators(phase),pos)
     ray.set(pos,sun)
     const active=Object.values({...ship.batches,...roll.batches}).filter(x=>x.batch.visible).map(x=>x.batch)
     const hit=ray.intersectObjects(active,false)[0]
     assert.equal(hit?.object.name,undefined,loc+' '+hit?.object.name)
   }
 }
})
test('inspection lens clears the sliding carriage and keeps the winding dial clear of the instruments',()=>{
 for(const [w,h] of [[320,568],[360,640],[375,812],[390,736],[430,920],[768,1024],[840,930],[568,320],[667,375],[844,390],[980,552],[1280,720],[2560,1080],[3840,2160]]){
   const {dy,top,bottom}=sailLayout(w,h)
   for(let i=0;i<=38;i++){
     const x=span*i/38
     const {pos,look,fov}=sailShot({eye:1,x},w/h,false,h)
     const cam=new T.PerspectiveCamera(fov,w/h,.012,3000)
     cam.position.copy(pos);cam.lookAt(look)
     cam.setViewOffset(w,h,0,-dy,w,h);cam.updateMatrixWorld()
     for(let a=0;a<32;a++){
       const p=sailPoint(x,[.28*Math.sin(a*.19635),3.3,.28*Math.cos(a*.19635)]).project(cam)
       const px=w*(1+p.x)/2,py=h*(1-p.y)/2
       assert.ok(px>0&&px<w&&py>top&&py<h-bottom,[w,h,x,px,py,top,h-bottom].join('/'))
     }
     const side=sailShot({eye:2,x},w/h,false,h)
     assert.ok(side.pos.distanceTo(sailPoint(x,[0,3.38,0]))>1.29)
   }
 }
})
