import {stage} from './stage.mjs'
import {readFile,writeFile} from 'node:fs/promises'
import {vec} from '../../src/rig.js'
import {reference as makeFrame} from '../../src/horizon.js'
import {nose} from '../../src/firstlight.js'
import {rad} from '../../src/flight.js'
const lenses=JSON.parse(await readFile('work/experiments/lens.json'))
const w=await stage({width:1280,height:720})
for(const [name,{config}] of Object.entries(lenses)){
  const [x,y,z,u,v,a,fov,tilt,portTrim]=config
  const pos=vec(x,y,z+nose),look=vec(u,v,a+nose)
  const scale=Math.tan(fov*rad/2)/Math.tan(35.26*rad/2)
  const pose={pos,look,fov},gears={tilt,portTrim}
  const reference={frame:makeFrame(pos,look,-.044,.078*scale),azimuth:.216*16/9*scale}
  w.render({pose,gears,reference})
  await writeFile('work/experiments/'+name+'.png',w.toImage(w.read()))
}
w.release()
