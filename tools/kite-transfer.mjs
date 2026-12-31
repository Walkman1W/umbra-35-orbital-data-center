// Measure exported instance placements against the evaluated Blender hierarchy.
// Pass a trace and statistical report from kite-check.py, in that order.
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {kiteRig} from '../src/kite-rig.js'

export async function loadKite(){
 const bytes=readFileSync('public/models/kite.glb')
 const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
 const ship={root:new T.Group(),batches:{Array:{batch:{material:new T.MeshStandardMaterial()}}}}
 return kiteRig(new T.Scene(),ship,scene,{})
}
export const kiteNodes=[
 ['KiteCore',0],...[0,1].flatMap(i=>[
    ['KiteAz',i],['KiteMonocular',i],['KiteGlass',i],['KiteHub',i],
    ...[0,1,2].map(j=>['KitePanel'+j,i]),
    ...[0,1].flatMap(j=>[['KiteRest',2*i+j],['KiteVane',2*i+j]])
 ])
]
export async function transfer(path,report){
 const rig=await loadKite(),matrix=new T.Matrix4(),scale=new T.Vector3()
 const frames=JSON.parse(readFileSync(path,'utf8'))
 const {nodes}=JSON.parse(readFileSync(report,'utf8'))
 assert.equal(frames.length,720)
 assert.equal(nodes.length,kiteNodes.length)
 const result={frames:0,transforms:0,position:0,angle:0}
 const p=new T.Vector3(),q=new T.Quaternion()
 for(const [f,...rows] of frames){
   rig.update({view:'sunrise',kite:{frame:f}})
   assert.equal(rows.length,nodes.length)
   for(const [index,[bx,by,bz,w,x,y,z]] of rows.entries()){
      const [key,n]=kiteNodes[index]
      rig.batches[key].getMatrixAt(n,matrix)
      matrix.decompose(p,q,scale)
      const jp=p.distanceTo(new T.Vector3(bx,bz,-by))
      const jq=q.normalize().angleTo(new T.Quaternion(x,z,-y,w).normalize())
      if(jp>result.position)result.worstPosition=[f,nodes[index]]
      if(jq>result.angle)result.worstAngle=[f,nodes[index]]
      result.position=Math.max(result.position,jp)
      result.angle=Math.max(result.angle,jq)
      result.transforms++
   }
   result.frames++
 }
 assert.ok(result.position<1e-4&&result.angle<1e-4,JSON.stringify(result))
 return result
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
 console.log(JSON.stringify(await transfer(process.argv[2],process.argv[3]),null,2))
