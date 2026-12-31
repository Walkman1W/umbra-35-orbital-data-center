import {stage} from './stage.mjs'
import {writeFile,mkdir} from 'node:fs/promises'
const [dest='work/stage-preview',size='1280x720',...keys]=process.argv.slice(2)
const [width,height]=size.split('x').map(Number)
if(!(width>=120&&height>=120&&width*height<=12500000))throw Error('Unexpected output dimensions')
await mkdir(dest,{recursive:true})
const frames=keys.length?keys:['vista','.56','.05','collar','compute','solar','thermal','wide']
const world=await stage({width,height,quality:Number(process.env.UMBRA_QUALITY??2)})
console.log('Stage startup',Math.round(world.startUp),'ms')
try{
 for(const code of frames){
   if(!/^(?:\.\d{1,4}|vista|collar|compute|solar|thermal|wide|network)$/.test(code))throw Error('Unknown view')
   const camera=code.includes('.')?'vista':code
   const phase=camera!==code?Number(code):.805
   const name=camera!==code?'T'+Math.round(phase*1000):code
   const start=performance.now()
   world.render({camera,phase})
   const bytes=world.read()
   const elapsed=performance.now()-start
   const img=world.toImage(bytes,process.env.UMBRA_JPG?'jpg':'png')
   await writeFile(dest+'/'+name+(process.env.UMBRA_JPG?'.jpg':'.png'),img)
   console.log(name,img.length,Math.round(elapsed)+'ms raster and transfer')
 }
}finally{world.release()}
