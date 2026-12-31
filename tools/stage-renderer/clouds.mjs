import {stage} from './stage.mjs'
import {writeFile,mkdir} from 'node:fs/promises'
const world=await stage({width:1152,height:648})
const dir='work/cloudstudy/'
await mkdir(dir,{recursive:true})
let n=0
for(const lat of [15.25,17.42,19.07,21.13])for(const lon of [114.5,117.72,120.45,123.37]){
   world.horizon.uniforms.subpoint.value.set(lon,lat)
   world.render({})
   const file=dir+String(n++).padStart(2,'0')+'.jpg'
   await writeFile(file,world.toImage(world.read(),'jpeg'))
   console.log(file,lon,lat)
}
world.release()
