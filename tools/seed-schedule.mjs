// Game drives the editable Cycles source: 24 Hz samples, no baked pixels.
import {seedFrame,seedShot} from '../src/seed-shot.js'
import {seedPose,seedSky} from '../src/seed-drive.js'
import {mkdir,writeFile} from 'node:fs/promises'
const stem=process.argv[2]||'work/seed'
const plan=[],instances={}
await mkdir(stem,{recursive:true})
for(let f=1;f<=720;f++){
 const {seed,phase}=seedFrame({camera:7,rail:true,frame:f,clean:true})
 const {joints,orbit,energy}=seedPose(seed)
 const tr={}
 for(const [key,items] of Object.entries(joints)){
    items.forEach((matrix,j)=>{
       const name=key+' · '+j
       tr[name]=matrix.toArray().map(v=>+v.toFixed(9))
       instances[name]=key
    })
 }
 const {frame}=seedSky()
 const {pos,look,fov}=seedShot(seed,16/9,true)
 plan.push({frame:f,t:phase,phase:Math.min(1,phase),disc:orbit.day,sky:frame.up.toArray(),sun:orbit.ray.toArray(),
   camera:seed.camera,pos:pos.toArray(),look:look.toArray(),fov,transforms:tr,pv:energy.watts,cooling:energy.rejection})
}
console.log(Object.keys(instances).length,plan.length)
await writeFile(stem+'/seed.json',JSON.stringify({instances,plan,staticParts:{}}))
