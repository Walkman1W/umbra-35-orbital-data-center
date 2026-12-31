import {stage} from './stage.mjs'
import {dawnReel} from '../../src/shots.js'
import {writeFile,mkdir} from 'node:fs/promises'
const [name='take',size='960x540']=process.argv.slice(2)
const [width,height]=size.split('x').map(Number)
const w=await stage({width,height})
const dir='work/boards/'+name
await mkdir(dir,{recursive:true})
for(const sec of [0,2.8,5.73,5.75,9,12.24,12.25,14.5,16.8,19.3,23.2,30]){
 const phase=sec/30
 const pose=dawnReel(phase,width/height)
 w.render({camera:pose.key,phase,pose})
 const file=dir+'/'+String(Math.round(sec*100)).padStart(4,'0')+'.jpg'
 await writeFile(file,w.toImage(w.read(),'jpeg'))
 console.log(file,pose.key)
}
w.release()
