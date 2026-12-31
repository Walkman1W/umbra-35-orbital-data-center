import {recorder} from './sequence.mjs'
import {arcFrame,arcCuts,arcDuration} from '../../src/arc.js'
import {mkdir,writeFile} from 'node:fs/promises'
const [out='work/arc-guide',size='768x432',fractions='.04,.5,.96',...keys]=process.argv.slice(2)
await mkdir(out,{recursive:true})
const [width,height]=size.split('x').map(Number)
const r=await recorder(width,height,1,arcFrame)
const params=[]
try{
 for(const [i,[at,cut]] of arcCuts.entries()){
   if(keys.length&&!keys.includes(cut))continue
   for(const f of fractions.split(',').map(Number)){
     const t=(at+((arcCuts[i+1]?.[0]??24*arcDuration)-at)*f)/24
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
