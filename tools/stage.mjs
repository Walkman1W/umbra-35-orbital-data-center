// Sample the live station and its IK into an editable Blender timeline.
// Standalone CLI: node tools/stage.mjs, then run tools/orbit.py in Blender.
import fs from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {createStation} from '../src/station.js'
import {fitArm} from '../src/rig.js'
import {opticalHeads} from '../src/optics.js'
import {ramp} from '../src/flight.js'

const out='work/stage'
await fs.mkdir(out,{recursive:true})
const rig=await fs.readFile('public/models/arm.glb')
const source=(await new GLTFLoader().parseAsync(rig.buffer.slice(rig.byteOffset,rig.byteOffset+rig.byteLength),'')).scene
const station=createStation()
const glow=new T.Texture()
const lens=opticalHeads(station.root,source,glow,{})
const grip=fitArm(station.root,source,glow)
const nodes=[],members=new Map(),geo=new Map(),mats=new Map(),chunks=[]
const frames=720,fps=24
const deck={fps,frames,nodes,meshes:[],materials:[]}
let length=0
const binary=a=>{
  const address=length
  const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength)
  chunks.push(b);length+=b.length
  return address
}
function geoId(g){
  if(geo.has(g))return geo.get(g)
  const id=geo.size
  const a=g.attributes
  const f=name=>a[name]?binary(new Float32Array(a[name].array)):null
  const j=g.index?Uint32Array.from(g.index.array):Uint32Array.from({length:a.position.count},(_,i)=>i)
  deck.meshes.push({count:a.position.count,indices:j.length,position:f('position'),color:f('color'),normal:f('normal'),uv:f('uv'),faces:binary(j)})
  geo.set(g,id)
  return id
}
function matId(o){
  const m=o.material
  if(mats.has(m))return mats.get(m)
  const id=mats.size
  const name=m.isShaderMaterial?'Objective':m.bumpMap?'MLI':o.name==='PV blanket'?'Solar glass':m.name||o.name
  deck.materials.push({name,color:m.color?.toArray(),rough:m.roughness,metal:m.metalness,
    emission:m.emissive?.toArray(),strength:m.emissiveIntensity??0,glow:!!m.isMeshBasicMaterial})
  mats.set(m,id)
  return id
}
function crawl(o,parent=-1){
  if(o.isSprite||o.isLine||o.isLight||o.material?.transparent||o.material?.type==='LineDashedMaterial')return
  if(['Supply','Return','Current to array joint','Optical trunk flow'].includes(o.name))return
  // Skip the temporary reticle and guidance rings.
  if(o.geometry?.type==='TorusGeometry')return
  const index=nodes.length
  const node={i:index,parent,name:o.name||o.userData?.system||'Joint',keys:[]}
  if(o.isMesh){
    node.geo=geoId(o.geometry)
    node.mat=matId(o)
  }
  nodes.push(node)
  members.set(o,node)
  for(const child of o.children)crawl(child,index)
}
const tuple=o=>[...o.position.toArray(),...o.quaternion.toArray(),...o.scale.toArray(),+o.visible].map(x=>Math.round(x*1e6)/1e6)
for(let frame=1;frame<=frames;frame++){
  const time=frame/fps
  const k=ramp(210,293,frame)
  const action=Math.min(1,Math.max(0,(frame-296)/92))
  const arm={item:'ai',installed:[],x:-1.5*(1-k),z:.9*(1-k),yaw:-30*(1-k),action}
  const d={view:'arm',focus:'overview',day:1,sunlit:1,load:.92,panels:12,
    racks:['','laser','cell'],extension:ramp(7,126,frame),extensionFin:ramp(118,225,frame),arm}
  station.update(time,d)
  grip(d,time,1/fps)
  lens(d,time)
  if(!members.size)crawl(station.root)
  for(const [o,node] of members){
    const v=tuple(o)
    if(!node.keys.length||v.some((x,i)=>x!==node.keys.at(-1)[i+1])){
      const prev=node.keys.at(-1)
      if(prev&&prev[0]<frame-1)node.keys.push([frame-1,...prev.slice(1)])
      node.keys.push([frame,...v])
    }
  }
}
const cells=station.arrays[0].obj.children[0].material.map.image
await fs.writeFile(out+'/cells.rgba',Buffer.from(cells.data))
await fs.writeFile(out+'/station.bin',Buffer.concat(chunks))
await fs.writeFile(out+'/station.json',JSON.stringify(deck))
console.log({nodes:nodes.length,meshes:geo.size,materials:mats.size,bytes:length,keys:nodes.reduce((a,n)=>a+n.keys.length,0)})

