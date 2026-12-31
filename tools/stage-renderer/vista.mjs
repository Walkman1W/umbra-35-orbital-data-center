import {mkdir,writeFile} from 'node:fs/promises'
import {stageGame} from './game.mjs'
import {compareVista} from '../vista-fit.mjs'
import {dawnFrame} from '../../src/shots.js'
import {dawnActuators,sunlight} from '../../src/horizon.js'
import {vec} from '../../src/rig.js'
import {rad} from '../../src/flight.js'
const [dir,size='1672x941']=process.argv.slice(2)
const results=compareVista()
const {phase}=results
const [width,height]=size.split('x').map(Number)
const {frame,azimuth}=dawnFrame(false,width/height)
const sun=sunlight(frame,azimuth,phase)
const cosine=angle=>sun.dot(vec(-Math.sin(angle*rad),Math.cos(angle*rad),0))
await mkdir(dir,{recursive:true})
const data={view:'sunrise',focus:'vista',quality:2,phase,day:1,panels:12,load:100,freeze:true,stats:true,film:0,...dawnActuators(phase)}
const g=await stageGame({width,height,read:()=>data,clean:true})
try{
 for(const id of ['initial','camera','both']){
   const q=results[id],{tilt,portTrim,fov}=q.r
   const pos=vec(...q.eye),look=vec(...q.target).lerp(pos,18/q.r.distance)
   Object.assign(data,{tilt,portTrim,framing:{pos,look,fov}})
   g.render(.2,true)
   const m=g.render(.02)
   await g.capture(dir+'/'+id+'.jpg')
   console.log(id,pos.toArray(),look.toArray(),fov,m.triangles)
   q.dots=[cosine(tilt),cosine(portTrim)]
   q.sun=sun.toArray()
   q.look=look.toArray()
 }
 await writeFile(dir+'/result.json',JSON.stringify(results,null,2))
}finally{g.release()}
