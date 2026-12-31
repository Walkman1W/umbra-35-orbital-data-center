import {recorder} from './sequence.mjs'
import {inspectionFrame,patrolCuts,patrolDuration} from '../../src/inspection.js'
import {mkdir,writeFile} from 'node:fs/promises'
const [out='work/patrol-guide',size='768x432',fractions='.04,.5,.96',...keys]=process.argv.slice(2)
await mkdir(out,{recursive:true})
const [width,height]=size.split('x').map(Number)
const r=await recorder(width,height,1,inspectionFrame)
const params=[]
try{
 for(const [i,[at,cut]] of patrolCuts.entries()){
   if(keys.length&&!keys.includes(cut))continue
   for(const f of fractions.split(',').map(Number)){
     const t=(at+((patrolCuts[i+1]?.[0]??24*patrolDuration)-at)*f)/24
     const name=cut+'-'+Math.round(f*100)
     await r.capture(out+'/'+name+'.jpg',t)
     const {cam}=r.game.objects
     const m=r.game.metrics.at(-1)
     params.push({name,t,pos:cam.position.toArray(),rot:cam.quaternion.toArray(),fov:cam.fov,draws:m.calls,triangles:m.triangles})
   }
   console.log(cut)
 }
 await writeFile(out+'/camera.json',JSON.stringify(params,null,2))
}finally{r.release()}
