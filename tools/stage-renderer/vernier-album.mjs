import {mkdir} from 'node:fs/promises'
import {vernierFrame,vernierStills} from '../../src/vernier-shots.js'
import {testRig} from '../test-rig.mjs'
import {recorder} from './sequence.mjs'
const [folder='work/bearing',size='3840x2160',n='8',...ids]=process.argv.slice(2)
const [w,h]=size.split('x').map(Number)
const base=testRig({start:'#vernier'}).inspect()
const frameAt=f=>({...base,quality:2,...vernierFrame({frame:f||1,rail:true,clean:true})})
const reel=await recorder(w,h,+n,frameAt,true)
try{
  await mkdir(folder,{recursive:true})
  const list=ids.length?ids.map(Number):[1,...vernierStills,545,627,720].sort((a,b)=>a-b)
  for(const f of list){
    await reel.capture(folder+'/'+f+'.jpg',f)
    const {triangles,calls}=reel.game.metrics.at(-1)
    console.log(f,triangles,calls)
  }
}finally{reel.release()}
