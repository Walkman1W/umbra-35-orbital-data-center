// Verify actual Blender transforms against the packed WebGL hierarchy.
// Input comes from tools/tide-check.py with UMBRA_TRACE set to path.
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {tideRig,cameraMotion,lensCentre} from '../src/tide-rig.js'
import {nose} from '../src/firstlight.js'
import {dawnCameras,dawnShot,frameAlong,planTransfer} from '../src/shots.js'
import assert from 'node:assert/strict'
export const loadImager=async ()=>{
 const bytes=readFileSync('public/models/tide.glb')
 const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
 const ship={root:new T.Group(),batches:{Array:{batch:{material:new T.MeshStandardMaterial()}}}}
 return {ship,rig:tideRig(ship,scene,{})}
}
export async function transfer(path){
 const {rig,ship}=await loadImager()
 const frames=JSON.parse(readFileSync(path,'utf8'))
 const cam=new T.PerspectiveCamera()
 const objects=['Datum','Fork','Imager','Objective','ShadeL','ShadeR','Saddle','Sleeve1','Sleeve2','Sleeve3']
 assert.equal(frames.length,1200)
 const result={frames:0,transforms:0,position:0,angle:0}
 for(const [f,...rows] of frames){
   const pose=cameraMotion((f-1)/720)
   rig.update({view:'sunrise',tidePose:pose},cam)
   ship.root.updateMatrixWorld(true)
   assert.equal(rows.length,objects.length)
   for(const [index,[bx,by,bz,w,x,y,z]] of rows.entries()){
      const ob=rig.units[objects[index]]
      const p=ob.getWorldPosition(new T.Vector3())
      const q=ob.getWorldQuaternion(new T.Quaternion())
      const jp=p.distanceTo(new T.Vector3(bx,bz,nose-by))
      const jq=q.normalize().angleTo(new T.Quaternion(x,z,-y,w).normalize())
      if(jp>result.position)result.worstPosition=[f,objects[index]]
      if(jq>result.angle)result.worstAngle=[f,objects[index]]
      result.position=Math.max(result.position,jp)
      result.angle=Math.max(result.angle,jq)
      result.transforms++
   }
   result.frames++
 }
 assert.ok(result.position<1e-4&&result.angle<1e-4,JSON.stringify(result))
 return result
}
export function flights(){
 const frames=[0,.054,.1,.14,.21,.805]
 let lines=0,maxTime=0,nearest=Infinity
 const p=new T.Vector3(),q=p.clone()
 const anchor=new T.Vector3(...lensCentre)
 for(let w=31;w<=249;w++)for(const phase of frames){
    const aspect=w/100
    const a=dawnShot('imager',aspect,phase)
    for(const key of [...dawnCameras.filter(k=>k!=='imager'),'relay']){
       const b=dawnShot(key,aspect)
       const f={from:a.pos,start:a.look,to:b.pos,c:b.look}
       assert.ok(planTransfer(f),key+' '+phase+' '+w)
       assert.ok(f.duration<=2.32)
       for(let k=0;k<=200;k++){
          frameAlong(f,k/200,p,q)
          anchor.y=Math.max(lensCentre[1],Math.min(-3.2,p.y))
          nearest=Math.min(nearest,p.distanceTo(anchor))
       }
       maxTime=Math.max(maxTime,f.duration);lines++
    }
 }
 return {lines,aspect:[.31,2.49],frames,maxTime,nearest}
}
if(pathToFileURL(process.argv[1]).href===import.meta.url)
 console.log(JSON.stringify({transfer:await transfer(process.argv[2]),flights:flights()},null,2))
