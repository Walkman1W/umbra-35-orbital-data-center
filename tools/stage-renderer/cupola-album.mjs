import {mkdir,writeFile} from 'node:fs/promises'
import {testRig} from '../test-rig.mjs'
import {recorder} from './sequence.mjs'
import {cupolaFrame,cupolaStills} from '../../src/cupola-shot.js'
const [folder='work/cupola-review',size='1248x702',samples='1',...ids]=process.argv.slice(2)
const [w,h]=size.split('x').map(Number)
const base=testRig({start:'#sunrise'}).inspect()
const observation=frame=>({...base,quality:2,...cupolaFrame({frame,rail:true,shade:0,clean:true})})
const reel=await recorder(w,h,+samples,observation,true)
const results=[]
try{
 await mkdir(folder,{recursive:true})
 for(const f of ids.length?ids.map(Number):cupolaStills){
   await reel.capture(folder+'/'+f+'.jpg',f)
   const {calls,triangles,hdr}=reel.game.metrics.at(-1)
   const pose=observation(f)
   results.push({f,calls,triangles,hdr,pose:pose.cupola})
   console.log(f,triangles,calls,hdr)
 }
 await writeFile(folder+'/review.json',JSON.stringify({w,h,samples:+samples,results},null,2))
}finally{reel.release()}
