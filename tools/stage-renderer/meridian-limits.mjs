import * as T from 'three'
import {testRig} from '../test-rig.mjs'
import {stageGame} from './game.mjs'
import {dawnActuators,solarDisc} from '../../src/horizon.js'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const state=testRig({start:'#meridian'}).inspect()
state.quality=2;state.freeze=true
const game=await stageGame({width:448,height:252,clean:true,read:()=>state})
game.surface.testBehind=false
const {flagship}=game.objects
const bound=new T.Box3(),box=new T.Box3(),local=new T.Matrix4(),world=new T.Matrix4()
let meshes=0,instances=0
const count=51
try{
 for(let j=0;j<count;j++){
   const phase=j/(count-1)
   Object.assign(state,{phase,meridian:j%3,day:solarDisc(phase),...dawnActuators(phase)})
   game.render(.04,true)
   flagship.root.updateMatrixWorld(true)
   flagship.root.traverseVisible(m=>{
     if(!m.isMesh&&!m.isLine&&!m.isPoints&&!m.isSprite)return
     meshes++
     if(!m.geometry.boundingBox)m.geometry.computeBoundingBox()
     const b=m.geometry.boundingBox
     if(m.isInstancedMesh){
       for(let i=0;i<m.count;i++){
          m.getMatrixAt(i,local);world.multiplyMatrices(m.matrixWorld,local)
          bound.union(box.copy(b).applyMatrix4(world))
          instances++
       }
     }else bound.union(box.copy(b).applyMatrix4(m.matrixWorld))
   })
 }
}finally{game.release()}
const volume=new T.Box3(new T.Vector3(-42,-30,-60),new T.Vector3(42,30,60))
const margin=Math.min(...bound.min.clone().sub(volume.min).toArray(),...volume.max.clone().sub(bound.max).toArray())
const result={count,meshes,instances,box:[bound.min.toArray(),bound.max.toArray()],margin}
console.log(JSON.stringify(result))
assert.ok(margin>.14)
await writeFile('work/experiments/meridian-envelope.json',JSON.stringify(result,null,2))
