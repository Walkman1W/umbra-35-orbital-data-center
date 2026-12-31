import {stage} from './stage.mjs'
import {compositor} from './supersample.mjs'
import {dawnCameras,dawnReel} from '../../src/shots.js'
import {mkdir,writeFile,statfs} from 'node:fs/promises'
const [folder='outputs/Frames',size='3840x2160',...chosen]=process.argv.slice(2)
const [width,height]=size.split('x').map(Number)
const views=Object.fromEntries(dawnCameras.map(camera=>[camera,{phase:.805,camera}]))
Object.assign(views,{
  airlock:{phase:.052,pose:dawnReel(.052,width/height),camera:'collar'},
  eclipse:{phase:.097},halfSun:{phase:.56},firstRay:{phase:.483},
  afterglow:{phase:.996},copper:{phase:.387,pose:dawnReel(.387,width/height),camera:'compute'}
})
const queue=chosen.length?chosen:Object.keys(views)
const free=await statfs('.')
if(free.bsize*free.bavail<2200000000+width*height*queue.length*3)throw Error('Storage reserve')
await mkdir(folder,{recursive:true})
const w=await stage({width,height})
const capture=compositor(w,width*height,8)
try{
 for(const name of queue){
   const params=views[name]
   if(!params)throw Error('Unknown photo '+name)
   const buf=capture(()=>({...params,refreshShadow:'eligible'}))
   const out=w.toImage(buf)
   await writeFile(folder+'/'+name+'.png',out)
   console.log(name,width,height,out.length)
 }
}finally{w.release()}
