// Measure the triangle index on the hero plus near and far KITE. Include
// picked object, draw slot, triangle and range. Ignore invisible geometry.
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import * as T from 'three'
import {prepareSelection} from '../src/picking.js'
import {firstLight} from '../src/firstlight.js'
import {kiteRig} from '../src/kite-rig.js'
import {groupShot,procession,stationAngles} from '../src/procession.js'
import assert from 'node:assert/strict'
const loader=new GLTFLoader()
async function load(name){
 const b=await readFile('public/models/'+name+'.glb')
 return (await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')).scene
}
const held=process.argv.includes('--held')
const [body,arm,src,low]=await Promise.all(['sunrise','arm','kite','flock'].map(load))
const scene=new T.Scene(),ship=firstLight(scene,body,arm,new T.Texture(),{})
const kite=kiteRig(scene,ship,src,{},low)
const all=[ship.root,kite.root,kite.swarm]
const index=[...Object.values(kite.batches),kite.swarm].map(batch=>({batch}))
const q=prepareSelection(ship.batches)
const aspect=held?391/843:16/9
const layout=procession(aspect)
const map={built:[0,1,3,2,5,6,8]}
const cases=held?[0,1,3,5,7]:[0,2,4,6]
let v=held?818201:104729
const random=()=>((v=(1664525*v+1013904223)>>>0)/4294967296)
const rays=new T.Raycaster()
const view=cases.map(camera=>{
 const formation={camera,index:Math.max(camera-2,0),frame:637}
 const d={map,formation,view:'sunrise',racks:[],phase:.88,panels:12,...stationAngles(.88)}
 const pose=groupShot(formation,aspect,true)
 const cam=new T.PerspectiveCamera(pose.fov,aspect,.012,3000)
 cam.position.copy(pose.pos);cam.lookAt(pose.look);cam.updateMatrixWorld()
 const clicks=[new T.Vector2(),...Array.from({length:12},()=>new T.Vector2(random()*1.48-.74,random()*1.25-.625))]
 for(let i=0;i<6;i++){
   const p=layout.places[i].position.clone().project(cam)
   if(p.z<1&&Math.abs(p.x)<1&&Math.abs(p.y)<1)clicks.push(new T.Vector2(p.x,p.y))
 }
 return {d,cam,clicks}
})
const quant=a=>{
 const v=a.slice().sort((a,b)=>a-b)
 return {median:v[Math.floor(v.length/2)],p95:v[Math.ceil(v.length*.95)-1]}
}
function series(){
 const hits=[],ms=[]
 for(const {d,cam,clicks} of view){
   ship.adjust(d,26,1/60,new T.Vector3(.01,-.46,-.908),1)
   kite.update(d,aspect,layout)
   scene.updateMatrixWorld(true)
   for(const point of clicks){
      rays.setFromCamera(point,cam)
      const now=performance.now()
      const pick=rays.intersectObjects(all,true).find(({object})=>{
        if(!object.isMesh)return false
        for(let m=object;m;m=m.parent)if(!m.visible)return false
        return true
      })
      ms.push(performance.now()-now)
      hits.push(pick?[pick.object.id,pick.instanceId,pick.faceIndex,pick.distance]:null)
   }
 }
 return {hits,ms}
}
const {hits}=series()
const passes=held?9:7
const data=[0,1].map(()=>({batches:[],startup:[],singles:[],bytes:0}))
for(let step=-1;step<passes;step++)for(const method of step%2?[1,0]:[0,1]){
 const row=data[method]
 const start=performance.now()
 const patch=method?prepareSelection(index):null
 const early=performance.now()-start
 const result=series()
 patch?.restore()
 for(const [i,h] of result.hits.entries()){
   const ref=hits[i]
   if(!ref||!h)assert.equal(h,ref)
   else{
     assert.deepEqual(h.slice(0,3),ref.slice(0,3))
     assert.ok(Math.abs(h[3]-ref[3])<1e-5)
   }
 }
 if(step<0)continue
 row.startup.push(early);row.bytes=patch?.bytes??0
 row.batches.push(result.ms.reduce((a,b)=>a+b,0));row.singles.push(...result.ms)
}
const rows=data.map(({batches,startup,singles,bytes})=>({bytes,setup:quant(startup),batch:quant(batches),click:quant(singles),batches}))
q.restore()
console.log(JSON.stringify({aspect,passes,rays:hits.length,hits:hits.filter(Boolean).length,original:rows[0],blocks:rows[1]},null,2))
assert.ok(rows[1].batch.median<rows[0].batch.median)
