import fs from 'node:fs'
import os from 'node:os'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {firstLight} from '../src/firstlight.js'
import {dawnShot} from '../src/shots.js'
import {dawnActuators} from '../src/horizon.js'
import {vec} from '../src/rig.js'
const name=process.argv[2]||'baseline'
const held=name==='holdout'
const repeat=held?13:9
const loader=new GLTFLoader()
const model=async f=>{
  const bytes=fs.readFileSync('public/models/'+f+'.glb')
  return (await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene
}
let seed=held?0xD1CF21:0x35DA70
const initialSeed=seed
const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const timer=()=>performance.now()
const init=timer()
const [a,b]=await Promise.all([model('sunrise'),model('arm')])
const load=timer()-init
const scene=new T.Scene()
const create=timer()
const ship=firstLight(scene,a,b,new T.Texture(),{})
const pack=timer()-create
const cases=[]
const casts=new T.Raycaster()
const frame=(view,aspect=16/9,d={})=>{
  const cam=new T.PerspectiveCamera(38,aspect,.21,3000)
  const {pos,look,fov}=dawnShot(view,aspect)
  if(d.special){
    pos.set(...d.special)
    look.set(...d.target)
  }
  cam.fov=fov;cam.position.copy(pos);cam.lookAt(look);cam.updateProjectionMatrix();cam.updateMatrixWorld()
  const list=[]
  for(let r=0;r<4;r++)for(let k=0;k<6;k++){
    const point=new T.Vector2((k+rand())/3-1,(r+rand())/2-1)
    casts.setFromCamera(point,cam);list.push(casts.ray.clone())
  }
  for(const [x,y] of [[0,0],[.23,.08],[-.53,-.09],[0,.31],[-.19,.215]]){
    casts.setFromCamera(new T.Vector2(x,y),cam);list.push(casts.ray.clone())
  }
  cases.push({camera:view,d,cam,list})
}
if(held){
  frame('thermal',1.433,{extensionFin:.331,bus:18,tilt:-37})
  frame('wide',.532,{extension:.31,bus:4})
  frame('collar',1.6,{special:[.4,-.25,34.84],target:[.1,0,24.51]})
  frame('solar',1.52,{special:[-9.2,6.63,-5.88],target:[2,.42,15]})
  frame('vista',.79,{special:[-26,-11,37],target:[-4,0,19],extensionFin:.632})
  frame('compute',2.05,{special:[6.4,6.26,-26.41],target:[1,.4,-27]})
}else{
  frame('vista');frame('collar');frame('solar');frame('compute')
  frame('vista',.462);frame('collar',1.256,{extension:.554,extensionFin:.72})
}
function batch(){
  const ticks=[],results=[],byView=[]
  for(const run of cases){
    ship.adjust({view:'sunrise',focus:run.camera,load:100,panels:12,failed:false,racks:[],...dawnActuators(.805),...run.d},1,1/60,vec(0,1,-.18),1)
    scene.updateMatrixWorld(true)
    casts.camera=run.cam
    const elapsed=timer()
    for(const ray of run.list){
      casts.ray.copy(ray)
      const at=timer()
      const hits=casts.intersectObject(ship.root,true)
      const hit=hits.find(i=>{
        if(!i.object.userData.system)return false
        for(let m=i.object;m;m=m.parent)if(!m.visible)return false
        return true
      })
      ticks.push(timer()-at)
      results.push(hit?[hit.object.id,hit.instanceId,hit.faceIndex,hit.distance]:null)
    }
    byView.push([run.camera,timer()-elapsed])
  }
  return {ticks,results,byView,time:ticks.reduce((a,b)=>a+b,0)}
}
function quant(data){
 const a=data.slice().sort((a,b)=>a-b)
 return {median:a[Math.floor(a.length/2)],p95:a[Math.ceil(a.length*.95)-1],min:a[0],max:a[a.length-1]}
}
const pickers=name==='baseline'?{}:await import('../src/picking.js')
const variants=name==='baseline'?['original']:['original','box','blocks']
const samples=Object.fromEntries(variants.map(k=>[k,[]]))
const ref=batch()
for(let k=-2;k<repeat;k++){
 const order=variants.slice()
 if(k%2)order.reverse()
 if(variants.length===3&&k>1&&k%3===0)order.push(order.shift())
 for(const method of order){
   const stamp=timer()
   const ready=method==='original'?null:pickers.prepareSelection(ship.batches,method)
   const startup=timer()-stamp
   const {ticks,results,byView,time}=batch()
   const leave=timer()
   ready?.restore()
   const cleanup=timer()-leave
   const bad=results.findIndex((v,i)=>{
     const r=ref.results[i]
     if(!v||!r)return v!==r
     return v.slice(0,3).some((n,j)=>n!==r[j])||Math.abs(v[3]-r[3])>.00001
   })
   if(bad!==-1)throw Error('Mismatch '+JSON.stringify({method,bad,actual:results[bad],expected:ref.results[bad]}))
   if(k>=0)samples[method].push({round:k,startup,cleanup,extra:ready?.bytes??0,ticks,byView,time})
 }
}
const hash=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const sources=['public/models/sunrise.glb','src/firstlight.js','src/shots.js','tools/picking-lab.mjs']
if(variants.length>1)sources.push('src/picking.js')
const output={initialSeed,load,pack,rays:ref.results.length,hits:ref.results.filter(Boolean).length,
 platform:process.platform,arch:process.arch,hardware:os.cpus()[0].model,node:process.version,three:T.REVISION,held,
 hash:Object.fromEntries(sources.map(f=>[f,hash(f)])),samples,summary:{}}
for(const [method,runs] of Object.entries(samples)){
  output.summary[method]={batchMs:quant(runs.map(b=>b.time)),clickMs:quant(runs.flatMap(b=>b.ticks)),setup:quant(runs.map(b=>b.startup)),bytes:runs[0].extra}
}
fs.mkdirSync('work/experiments',{recursive:true})
fs.writeFileSync('work/experiments/'+name+'.json',JSON.stringify(output))
console.log(name,output.rays,output.hits,JSON.stringify(output.summary,(k,v)=>typeof v==='number'?+v.toFixed(4):v))
