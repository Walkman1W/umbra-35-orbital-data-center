import {stageGame} from './game.mjs'
import {testRig} from '../test-rig.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {vernierFrame,vernierStills,vernierCuts,bearingSky,bearingPose} from '../../src/vernier-shots.js'
import {solarDisc,sunlight} from '../../src/horizon.js'
const [dir='work/verTest',size='960x540',...keys]=process.argv.slice(2)
const [width,height]=size.split('x').map(Number)
await mkdir(dir,{recursive:true})
const base=testRig({start:'#tangent'}).inspect()
let data=base
const g=await stageGame({width,height,read:()=>data,clean:true})
const at=f=>vernierFrame({frame:f,clean:true,rail:true})
const list=[]
try{
 const samples=keys[0]==='cuts'?vernierCuts.flatMap((f,i)=>[f,vernierStills[i],(vernierCuts[i+1]??721)-1]):keys.length?keys.map(Number):vernierStills
 for(let i=1;i<=720;i++){
   const q=at(i),c=q.cross
   const {pos,look,up,fov}=bearingPose(c,16,9,true)
   const {frame,azimuth}=bearingSky(c)
   const solar=sunlight(frame,azimuth,q.phase)
   list.push({frame:i,eye:pos.toArray(),target:look.toArray(),up:up.toArray(),fov,sun:solar.toArray(),
      sky:frame.up.toArray(),solar:solarDisc(q.phase),camera:c.camera,heads:c.heads,tilt:q.tilt,port:q.portTrim,shade:q.shade,roll:q.bus})
   if(!samples.includes(i))continue
   data={...base,...q,view:'sunrise',focus:'wide',quality:2}
   g.render(.1,true)
   const r=g.render(.25)
   console.log(i,r.calls,r.triangles,g.objects.flagship.vernier.near?.visible)
   await g.capture(dir+'/'+i+'.jpg')
 }
 await writeFile('work/vernierTake.json',JSON.stringify(list))
}finally{g.release()}
