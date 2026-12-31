import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {recorder} from './sequence.mjs'
import {bayS} from '../../src/rail-drive.js'
import {roofFrame,roofMovie} from '../../src/rail-shots.js'
const [out,size='1152x648',samples='1',series='-']=process.argv.slice(2)
const [width,height]=size.split('x').map(Number)
const journey=series.startsWith('film')
const rows=journey?(series.split(':')[1]||'46,116,184,259,348,407,457,521,602,692').split(',').map(f=>[f]):series!=='-'?JSON.parse(await readFile(series,'utf8')):[
 ['roof',2,0,.824],['early',2,0,.375],['rise',2,0,.568],
 ['unfold',2,.53,.789],['sample',2,1,.831],['near',.434,0,.851],['far',5,0,.818],
 ['brake',2,0,.858,[1.4,.13,1.273,.454,.142,.756,25]],
 ['lens',2,0,.823,[.749,1.34,1.249,.397,1.079,.353,27]],
 ['arm',2,1,.842,[3.49,2.543,2.182,.56,.512,-.091,28]]
]
await mkdir(out,{recursive:true})
const sequence=rows.map(([name,i,v,t,l])=>journey?roofMovie(+name):roofFrame(bayS(i),v,Math.round(i),t,l))
const r=await recorder(width,height,+samples,t=>sequence[Math.floor(t)],+samples>1)
const report=[]
try{
 for(let i=0;i<rows.length;i++){
   const [key]=rows[i]
   await r.capture(out+'/'+key+(+samples>1?'.png':'.jpg'),i)
   const {cam,flagship}=r.game.objects
   if(!flagship.roof)throw Error('Missing roof vehicle')
   report.push({key,eye:cam.position.toArray(),fov:cam.fov,metrics:r.game.metrics.at(-1)})
   console.log(key)
 }
 await writeFile(out+'/lens.json',JSON.stringify(report,null,2))
}finally{r.release()}
