import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Vector3,Quaternion,Matrix4,Group} from 'three'
import {testRig} from '../tools/test-rig.mjs'
import {mote,targets,commandMote,flyMote,actionTime,serviceTimes} from '../src/mote.js'
import {display,palette,glyph,cycleTime,berthMotion,expression,ledgerFace,moods} from '../src/mimo-face.js'
import {mimoNames,mimoSpec,mimoPose,mimoState,mimoSignal,wristSignal,lids} from '../src/mimo-pose.js'
import {mimoRig} from '../src/mimo-rig.js'
import {driverState,gauge} from '../src/mimo-driver.js'
import {boltStart,boltCommand,boltTick,hitWindow} from '../src/bolt-ops.js'

const poseAt=(portraitTick,deck=false,extra={})=>mimoState({...mote(),deck,portraitTick,...extra})
const near=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b)
const face=k=>ledgerFace(k,mimoSignal(k))
const helmet=k=>mimoPose(k).m
const bytes=readFileSync('public/models/mimo.glb')
const raw=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
const actor=raw.scene
test('MIMO · GLB shares identical accessors, never an unstrided view between different vertex accessors',()=>{
 const doc=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)))
 const seen=new Map()
 for(const mesh of doc.meshes)for(const p of mesh.primitives)for(const id of Object.values(p.attributes)){
   const {bufferView}=doc.accessors[id]
   if(seen.has(bufferView)&&seen.get(bufferView)!==id)assert.ok(doc.bufferViews[bufferView].byteStride)
   seen.set(bufferView,id)
 }
})
test('MIMO · the 32 × 22 OLED can address all glyphs, cheek lights and glances, with a brief hidden scan',()=>{
 const patterns=new Set()
 for(const mood of moods){
   for(const blink of [false,true])for(const shift of [-1,0,1]){
     const pixels=glyph({mood,blink,shift})
     assert.equal(new Set(pixels.map(([x,y])=>x+64*y)).size,pixels.length)
     for(const [x,y,c] of pixels){
       assert.ok(x+display.originX>=0&&x+display.originX<display.w)
       assert.ok(y+display.originY>=0&&y+display.originY<display.h)
       assert.ok(Number.isInteger(x)&&Number.isInteger(y)&&palette[c])
     }
     assert.equal(pixels.filter(v=>v[2]===2).length,8)
     if(!blink&&!shift)patterns.add(JSON.stringify(pixels))
   }
 }
 assert.equal(patterns.size,moods.length)
 const timeline=Array.from({length:960},(_,i)=>expression(poseAt(i/60)))
 const flashes=timeline.filter(k=>k.probe>.01)
 assert.ok(flashes.length>0&&flashes.length<.09*timeline.length)
 assert.ok(timeline.some(k=>k.blink))
 assert.ok(timeline.some(k=>k.shift<0)&&timeline.some(k=>k.shift>0))
 for(const id of ['puzzled','fly','coast','sleep'])assert.ok(timeline.some(k=>k.mood===id))
 assert.equal(face(poseAt(8,true)).mood,'sleep')
 assert.equal(face(poseAt(7,true)).mood,'charge')
 assert.equal(face(poseAt(12,true)).mood,'wake')
 for(let i=0;i<51;i++){
   const sample=poseAt(i*.59,true,{steady:true})
   assert.deepEqual(sample.berth,berthMotion(8))
   assert.equal(face(sample).probe,0)
   assert.equal(face(sample).blink,false)
 }
})
test('MIMO · shutters wait for four parked wrists and clear before feeding. All full cycles join without flips',()=>{
 const rot=new Quaternion(),prev=new Quaternion(),p=new Vector3(),s=new Vector3()
 for(const [deck,seconds] of [[false,16],[true,cycleTime]]){
   const initial=helmet(poseAt(0,deck))
   let past=initial,closed=0
   for(let f=1;f<=seconds*60;f++){
     const k=poseAt(f/60,deck),b=k.berth
     if(b){
       if(b.feed>0)near(b.unroll,1)
       if(b.shut>0)near(b.feed,1)
       if(b.settle>.9999)near(b.shut,1)
       if(b.shut===1)closed++
     }
     const m=helmet(k)
     assert.ok(m.Visor[0].equals(m.Helmet[0])&&m.Gasket[0].equals(m.Hull07[0]))
     for(const [name,poses] of Object.entries(m)){
       assert.equal(poses.length,mimoNames[name])
       if(name==='Boot'||name==='Scanner')continue
       for(const [i,t] of poses.entries()){
         t.decompose(p,rot,s);past[name][i].decompose(p,prev,s)
         assert.ok(rot.angleTo(prev)<.119,name+' frame '+f)
         if(f===seconds*60)assert.ok(t.equals(initial[name][i]))
       }
     }
     past=m
   }
   assert.equal(closed>220,deck)
 }
})
test('MIMO · fully docked GLB has four flush covers, every real finger and wrist is inside the egg',()=>{
 const k=poseAt(8,true),matrices=helmet(k),p=new Vector3()
 assert.deepEqual(wristSignal(k,mimoSignal(k)).map(l=>l[1]),[0,0])
 lids.forEach((key,i)=>assert.ok(matrices[key][0].equals(matrices[i<2?'Helmet':'Hull07'][0])))
 let vertices=0
 for(const name of ['Tip','Hook','Keeper','ClawL','ClawR','Wrist','LaunchTube','Coupling','Collar','Boot']){
   const node=actor.getObjectByName(name)
   let max=-Infinity
   node.traverse(o=>{
     if(!o.isMesh)return
     const data=o.geometry.getAttribute('position')
     for(const trans of matrices[name])for(let i=0;i<data.count;i++){
       p.fromBufferAttribute(data,i).applyMatrix4(trans)
       const y=p.y/mimoSpec.ry
       const r=mimoSpec.rx*Math.sqrt(1-y*y)*(1-.049*y)
       max=Math.max(max,Math.hypot(p.x,p.z)-r);vertices++
     }
   })
   assert.ok(Number.isFinite(max)&&max<(name==='Tip'||name==='Hook'?-.032:-.01),name+' surface '+max)
 }
 assert.ok(vertices>50000)
})
test('MIMO · live, failed, paused and replay frames never inherit an idle dock or an unearned smile',()=>{
 const a=mote()
 a.deck=true
 const rig=mimoRig({root:new Group()},actor,{},()=>new Vector3(),()=>true)
 const draw=(a,extra={})=>rig.update({mote:a,...extra})
 const before=structuredClone(a)
 draw({...a,portraitTick:8})
 assert.ok(rig.parts.Charger.visible)
 assert.equal(rig.parts.Visor.material.userData.expression,'sleep')
 assert.deepEqual(a,before)
 assert.equal(draw({...a,portraitTick:8}),false)
 assert.ok(!mimoState({...a,rec:true}).berth)
 assert.ok(!mimoState({...a,rec:true}).acting)
 commandMote(a,'launch')
 Object.assign(a,targets[0],{vs:3.01})
 assert.equal(face(mimoState(a)).mood,'alert')
 assert.ok(!mimoState(a).ready)
 a.vs=0
 assert.equal(face(mimoState(a)).mood,'seat')
 commandMote(a,'grip')
 flyMote(a,serviceTimes.lock+.06)
 assert.equal(a.count,0);assert.ok(mimoState(a).locked)
 for(const eye of [2,1,0]){
   draw({...a,eye})
   assert.equal(rig.parts.Charger.visible,false)
   assert.equal(rig.parts.Visor.material.userData.expression,'focus')
 }
 const mat=new Matrix4()
 const one=()=>{rig.parts.Wrist.getMatrixAt(2,mat);return mat.toArray()}
 const b=one()
 draw({...a,go:false,eye:1,rec:true})
 assert.deepEqual(one(),b)
 draw({...a,stage:'timeout'})
 assert.equal(rig.parts.Visor.material.userData.expression,'alert')
 flyMote(a,actionTime-a.action+.01)
 assert.equal(a.count,1)
 assert.notEqual(face(mimoState(a)).mood,'proud')
 assert.notEqual(face(mimoState({...a,stage:'success'})).mood,'proud')
 assert.equal(face(mimoState({...a,stage:'success',count:3})).mood,'proud')
})
test('MIMO · charge arc and work arc are fed by different instruments. Torque needs spin-down and withdrawal',()=>{
 assert.equal(face(poseAt(4)).scale,null)
 for(const reserve of [0,.12,.5,.998,1]){
   const f=face(poseAt(0,false,{reserve}))
   assert.equal(f.source,'charge')
   near(f.scale.reduce((r,v)=>r+(v-.087)/.913,0),reserve*8)
 }
 const b=boltStart(),read=()=>{
   const {pose,sig}=driverState(gauge(b))
   return ledgerFace(pose,sig)
 }
 boltCommand(b,'toggle');assert.equal(read().mood,'alert')
 for(const c of ['left','left','left','left','up','up','up','toggle'])boltCommand(b,c)
 boltTick(b,.665);boltCommand(b,'toggle')
 for(let i=0;i<168&&!hitWindow(b);i++){
   boltTick(b,1/60)
   const f=read()
   assert.equal(f.source,'torque')
   near(f.scale.reduce((r,v)=>r+(v-.055)/.945,0),8*b.torque/gauge(b).target)
   assert.notEqual(f.mood,'proud')
 }
 assert.ok(hitWindow(b));assert.equal(read().mood,'seat')
 boltCommand(b,'toggle');assert.equal(read().mood,'coast')
 boltTick(b,.75);assert.equal(read().mood,'test')
 boltTick(b,2);assert.equal(read().mood,'proud')
 assert.equal(read().scale,null)
 b.logs=[];assert.notEqual(read().mood,'proud')
})
test('MIMO · viewing an entire deck cycle neither launches a sortie nor alters a flight record',()=>{
 const u=testRig({start:'#mote',save:{lang:'en'}})
 const initial=u.read()
 for(let i=0;i<2;i++){
   u.press('pilot:deck');u.advance(cycleTime+.15)
   const state=u.inspect().mote
   assert.equal(state.deck,i===0)
   assert.equal(state.stage,'brief');assert.equal(state.count,0);assert.equal(state.elapsed,0)
   assert.deepEqual(u.read(),initial)
 }
 assert.deepEqual(u.errors,[])
})

test('MIMO · a paused 03B display follows reduced motion without running the driver',async()=>{
 const b=boltStart(),frozen=structuredClone(b)
 const raw=new Uint8Array(readFileSync('public/models/mimokey.glb'))
 const {scene:fixture}=await new GLTFLoader().parseAsync(raw.buffer,'')
 const rig=mimoRig({root:new Group()},actor,{},()=>new Vector3(),()=>true,fixture)
 const draw=reduce=>rig.update({eva:{mimo:gauge(b,reduce)},reduce})
 const glow=()=>rig.parts.Scanner.geometry.getAttribute('activeColor').getX(0)
 assert.equal(draw(false),true)
 const pulse=glow()
 assert.ok(pulse>0)
 assert.equal(draw(true),true)
 assert.equal(glow(),0)
 assert.equal(draw(true),false)
 assert.equal(draw(false),true)
 assert.equal(glow(),pulse)
 assert.deepEqual(b,frozen)
})
test('MIMO · opposite burns in one frame still show the last jet at zero velocity',()=>{
 const a=mote()
 commandMote(a,'launch')
 const rig=mimoRig({root:new Group()},actor,{},()=>new Vector3(),()=>false)
 const draw=()=>rig.update({mote:a})
 const exhaust=()=>rig.pod.children.filter(o=>o.visible&&o.material?.uniforms?.amount).length
 draw()
 assert.equal(exhaust(),0)
 commandMote(a,'right');commandMote(a,'left')
 assert.equal(a.vs,0);assert.ok(a.gas>0)
 assert.equal(draw(),true)
 assert.equal(exhaust(),2)
 assert.equal(draw(),false)
 flyMote(a,.31);draw()
 assert.equal(exhaust(),0)
})

test('MIMO · shutters only cull fully enclosed metal and never replace the physical poses',()=>{
 const rig=mimoRig({root:new Group()},actor,{},()=>new Vector3(),()=>true)
 const inner=['Wrist','ClawL','ClawR','Tip','Hook','Keeper','Collar','Boot','LaunchTube','Coupling']
 const inspect=(sample,reduce,closed)=>{
   // Replays ignore the presentation clock, even on a jump from deck view.
   const k=mimoState({...sample,portraitTick:sample.rec?sample.elapsed:sample.portraitTick,steady:reduce})
   assert.equal(k.berth?.shut===1,closed)
   const pose=mimoPose(k)
   rig.update({mote:sample,reduce})
   const actual=new Matrix4()
   for(const name of inner){
     const mesh=rig.parts[name]
     assert.equal(mesh.visible,!closed,name+' at '+sample.portraitTick)
     for(let i=0;i<mesh.count;i++){
       mesh.getMatrixAt(i,actual)
       for(let j=0;j<16;j++)near(actual.elements[j],pose.m[name][i].elements[j],1e-6)
     }
   }
   for(const name of ['Helmet','Visor','Hull07','Gasket','Scanner',...lids])assert.ok(rig.parts[name].visible)
 }
 const a={...mote(),deck:true}
 for(const [portraitTick,closed] of [[6.159,false],[6.16,true],[8,true],[10.02,true],[10.021,false],[10.66,false],[14,false],[8,true],[4,false]]){
    inspect({...a,portraitTick},false,closed)
 }
 inspect({...a,portraitTick:4},true,true)
 inspect({...a,portraitTick:4},false,false)
 inspect({...a,portraitTick:8},false,true)
 assert.equal(rig.update({mote:{...a,portraitTick:8},reduce:false}),false)
 inspect({...a,portraitTick:8,rec:true},false,false)
 inspect({...a,portraitTick:8},false,true)
 commandMote(a,'launch')
 inspect(a,false,false)
})
