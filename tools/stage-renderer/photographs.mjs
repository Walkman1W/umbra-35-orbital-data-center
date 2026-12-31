// Photograph the actual production geometry, using the game aperture and
// view offsets. These poses are also reachable using free pan and dolly.
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {frames} from '../../src/portraits.js'
import {stageGame} from './game.mjs'
import {testRig} from '../test-rig.mjs'
import {dawnActuators} from '../../src/horizon.js'
const [dir='work/develop',size='1008x567',...chosen]=process.argv.slice(2)
const [width,height]=size.split('x').map(Number)
await mkdir(dir,{recursive:true})
const client=testRig({start:'#sunrise'})
const data={...client.inspect(),quality:2,photo:true,freeze:true,reduce:true}
const stage=await stageGame({width,height,read:()=>data,clean:true})
const {engine,objects:{cam,controls}}=stage,l=engine.lens
const list=[]
try{
 for(const [name,[focus,phase,diameter,,exposure,fov]] of Object.entries(frames)){
   if(chosen.length&&!chosen.includes(name))continue
   engine.photo(false)
   Object.assign(data,{focus,phase,...dawnActuators(phase)})
   stage.render(.01,true)
   engine.photo(true)
   engine.preset(name)
   stage.render(.01)
   const distance=l.depth
   const job={done:0,batch:4}
   do{stage.render(0,false,job)}while(job.done<job.total)
   assert.equal(job.total,diameter?64:16)
   const pose=[name,focus,phase,diameter,distance,fov,exposure,cam.position.toArray(),controls.target.toArray()]
   console.log(name,+distance.toFixed(3))
   await stage.capture(dir+'/'+name+'.jpg',98)
   list.push(pose)
 }
 await writeFile(dir+'/poses.json',JSON.stringify({width,height,fields:['id','camera','phase','pupilMm','focusM','angleDeg','exposure','position','target'],list},null,2)+'\n')
}finally{stage.release()}
