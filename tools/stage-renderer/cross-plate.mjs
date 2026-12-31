import {stageGame} from './game.mjs'
import {testRig} from '../test-rig.mjs'
import {mkdir} from 'node:fs/promises'
import {tangentFrame,tangentStill} from '../../src/cross-shot.js'
const [dir='work/terminal',size='1152x648',...keys]=process.argv.slice(2)
await mkdir(dir,{recursive:true})
const [width,height]=size.split('x').map(Number)
const u=testRig({start:''})
const base=u.inspect()
let data=base
const game=await stageGame({width,height,read:()=>data})
try{
 for(const key of keys.length?keys:tangentStill.map(String)){
   const [f,spin,roll,limb,sun,scale,fov,yaw,pitch]=key.split('_').map(Number)
   const k={frame:f,rail:true,clean:true}
   const v=tangentFrame(k)
   data={...base,view:'sunrise',focus:'wide',quality:2,...v}
   Object.assign(data.cross,{spin,roll,limb,sun,scale,fov})
   if(yaw!=null)data.cross.heads[0]={yaw:yaw*Math.PI/180,pitch:(pitch||0)*Math.PI/180,ready:true}
   game.render(.1,true)
   const m=game.render(.05,false)
   await game.capture(dir+'/'+key+'.jpg')
   console.log('CROSS',key,m.calls,m.triangles)
 }
}finally{game.release()}
