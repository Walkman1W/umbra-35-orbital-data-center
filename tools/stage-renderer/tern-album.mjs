import {mkdir} from 'node:fs/promises'
import {ternFrame,ternStills} from '../../src/tern-shots.js'
import {testRig} from '../test-rig.mjs'
import {recorder} from './sequence.mjs'
const [folder='work/tern',size='1280x720',n='1',...ids]=process.argv.slice(2)
const [w,h]=size.split('x').map(Number)
const base=testRig({start:'#sunrise'}).inspect()
const frameAt=f=>({...base,quality:2,...ternFrame({frame:f||1,rail:true,clean:true,stillPreview:true})})
const reel=await recorder(w,h,+n,frameAt,true)
try{
  await mkdir(folder,{recursive:true})
  const list=ids.length?ids.map(Number):[1,...ternStills,265,483,618].sort((a,b)=>a-b)
  for(const f of list){
    await reel.capture(folder+'/'+f+'.jpg',f)
    const {triangles,calls}=reel.game.metrics.at(-1)
    console.log(f,triangles,calls)
  }
}finally{reel.release()}
