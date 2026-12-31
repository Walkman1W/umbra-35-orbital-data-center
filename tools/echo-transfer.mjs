// Compare the pose of each group in the Blender sweep with the live GLB.
import * as T from 'three'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {readEcho} from './echo-envelope.mjs'
import {echoRig} from '../src/echo-rig.js'

export async function loadReceiver(){
  const src=await readEcho()
  return echoRig(new T.Scene(),src,new T.Texture(),new T.Texture())
}
export async function transfer(trace,report){
  const rig=await loadReceiver()
  const frames=JSON.parse(readFileSync(trace,'utf8'))
  const objects=JSON.parse(readFileSync(report,'utf8')).nodes
  assert.equal(frames.length,960)
  assert.equal(objects.length,6)
  const result={frames:0,transforms:0,position:0,angle:0}
  for(const [f,...rows] of frames){
    rig.update({view:'sunrise',echo:{frame:f}})
    rig.root.updateMatrixWorld(true)
    assert.equal(rows.length,objects.length)
    for(const [index,[bx,by,bz,w,x,y,z]] of rows.entries()){
      const ob=rig.root.getObjectByName(objects[index])
      assert.ok(ob,objects[index])
      const p=ob.getWorldPosition(new T.Vector3())
      const q=ob.getWorldQuaternion(new T.Quaternion())
      const jp=p.distanceTo(new T.Vector3(bx,bz,-by))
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
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
 console.log(JSON.stringify(await transfer(...process.argv.slice(2)),null,2))
