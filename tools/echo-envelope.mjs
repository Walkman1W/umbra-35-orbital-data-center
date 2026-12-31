// Conservative full-circle bound for the counterweight's rotational sweep.
// For each lateral strip, compare the tube vertex radii with the minimum
// YZ distance of each carrier triangle from the trunnion. Exclude the
// upper, outboard fixed journalling. Full BVH tests remain authoritative.
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import * as T from 'three'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
export async function readEcho(){
 const raw=readFileSync('public/models/echo.glb')
 const {scene}=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteLength+raw.byteOffset),'')
 return scene
}
export function envelope(scene,axis,squeeze=1){
 const cells=112
 const rad=new Float32Array(cells),clear=new Float32Array(cells).fill(12)
 const tags=[],details=[],part=new T.Triangle(),p=new T.Vector3()
 const triangles=(o,fn)=>o.traverse(m=>{
    if(!m.isMesh)return
    const {index,attributes:{position}}=m.geometry
    for(let j=0;j<index.count;j+=3){
      part.setFromAttributeAndIndices(position,index.getX(j),index.getX(j+1),index.getX(j+2))
      const {a,b,c}=part
      const right=Math.max(a.x,b.x,c.x),left=Math.min(a.x,b.x,c.x)
      const lo=Math.floor(Math.max(0,left,-right)*100),hi=Math.floor(Math.max(right,-left)*100)
      if(lo>=cells)continue
      fn(a,b,c,m.material.name,lo,Math.min(cells-1,hi))
    }
 })
 triangles(scene.getObjectByName('EchoTube'),(a,b,c,tag,lo,hi)=>{
   if(Math.min(a.z,b.z,c.z)>.33)return
   const reach=v=>Math.hypot(v.y,v.z<-.771?-.771+(v.z+.771)*squeeze:v.z)
   const value=Math.max(reach(a),reach(b),reach(c))
   for(let j=lo;j<=hi;j++)if(rad[j]<value){rad[j]=value;tags[j]=tag}
 })
 for(const key of ['EchoFoundation','EchoYoke'])triangles(scene.getObjectByName(key),(a,b,c,tag,lo,hi)=>{
   if(Math.min(a.y,b.y,c.y)>2)return
   // Orthogonal projection into the meridional plane.
   const pts=[a,b,c].map(v=>new T.Vector2(v.z,axis-v.y))
   const value=Math.min(...pts.map((v,j)=>{
     const d=pts[(j+1)%3].clone().sub(v)
     return v.clone().addScaledVector(d,T.MathUtils.clamp(-v.dot(d)/Math.max(1e-24,d.lengthSq()),0,1)).length()
   }))
   for(let j=lo;j<=hi;j++)if(value<clear[j]){clear[j]=value;details[j]=[tag,...part.getMidpoint(p).toArray().map(x=>+x.toFixed(3))]}
 })
 const sides=Array.from(rad,(r,i)=>[i,+(clear[i]-r).toFixed(4),+r.toFixed(4),tags[i],details[i]])
 return Array.from({length:12},(_,i)=>sides.slice(i*10,i*10+10).sort((a,b)=>a[1]-b[1])[0])
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const scene=await readEcho()
 for(const q of [[3.117,1],[3.287,.91],[3.43,.88]])console.log(q,...envelope(scene,...q).map(x=>x[1]))
 console.log(envelope(scene,3.287,.91))
}
