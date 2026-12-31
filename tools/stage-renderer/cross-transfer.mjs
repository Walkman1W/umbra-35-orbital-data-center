// Exercise the actual GLB loader, mesh instances and matrix palette.
import {readFile,writeFile} from 'node:fs/promises'
import {stageGame} from './game.mjs'
import {testRig} from '../test-rig.mjs'
import {tangentFrame} from '../../src/cross-shot.js'
import * as T from 'three'
import assert from 'node:assert/strict'
const trace=JSON.parse(await readFile('work/terminal-trace.json','utf8'))
const u=testRig({start:''}),base=u.inspect()
let data={...base,view:'sunrise',focus:'wide',quality:2,...tangentFrame({frame:588,camera:6,clean:true})}
const game=await stageGame({width:720,height:405,read:()=>data,clean:true})
try{
 game.render(.2,true)
 const {cam,flagship}=game.objects
 const {cross}=flagship
 const m=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),scale=new T.Vector3()
 const axis=new T.Vector3(0,0,1)
 let metres=0,angle=0,pointing=0,checks=0,deform=0,perp=0
 const sources=new Set()
 const frames={}
 for(const [index,row] of trace.entries()){
   Object.assign(data,tangentFrame({frame:index+1,rail:true,clean:true}))
   cross.update(data,index/24,cam)
   for(const [j,k] of ['Foot','Fork','Scope','Glass'].entries()){
      const mesh=cross.near.meshes[k]
      const key=mesh.name
      sources.add(key)
      if(!frames[key])frames[key]=mesh.geometry.index.count/3
      assert.ok(mesh.count===2)
      for(const i of [0,1]){
         mesh.getMatrixAt(i,m);m.decompose(p,q,scale);q.normalize()
         const s=row[i*4+j]
         const a=new T.Vector3(...s.slice(0,3))
         const b=new T.Quaternion(...s.slice(3)).normalize()
         metres=Math.max(metres,p.distanceTo(a))
         angle=Math.max(angle,q.angleTo(b)*180/Math.PI)
         deform=Math.max(deform,scale.distanceTo(new T.Vector3(1,1,1)))
         if(j===3){
           const u=axis.clone().applyQuaternion(q)
           const v=axis.clone().applyQuaternion(b)
           pointing=Math.max(pointing,u.angleTo(v)*180/Math.PI)
           perp=Math.max(perp,Math.abs(u.dot(new T.Vector3(1,0,0).applyQuaternion(q))))
         }
         checks++
      }
   }
 }
 assert.ok(trace.length===720&&sources.size===4)
 const report={checks,trianglesPerHead:frames,metres,angle,pointing,deform,perp}
 console.log(report)
 await writeFile('work/experiments/crossTransfer.json',JSON.stringify(report,null,2))
 assert.ok(metres<.00002&&angle<.003&&pointing<.003&&deform<1e-6&&perp<1e-6)
}finally{game.release()}
