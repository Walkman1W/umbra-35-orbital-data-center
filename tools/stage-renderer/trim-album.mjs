import {mkdir} from 'node:fs/promises'
import {trimScene} from '../../src/trim-shots.js'
import {readTape,logbook} from '../../src/trim.js'
import {fly} from '../trim-study.mjs'
import {testRig} from '../test-rig.mjs'
import {recorder} from './sequence.mjs'
const [folder='work/trim',size='1248x702',n='4',...ids]=process.argv.slice(2)
const [w,h]=size.split('x').map(Number)
const base=testRig({start:'#sunrise'}).inspect()
const tapes=[0,1,2].map(m=>logbook(fly(m)))
const frameAt=f=>{
  const mode=Math.floor(f/100000),camera=Math.floor(f/10000)%10
  const s=readTape(mode,tapes[mode],f%10000)
  if(!s)throw Error('cannot play '+f)
  return {...base,quality:2,...trimScene({trim:{s,camera},clean:true})}
}
const reel=await recorder(w,h,+n,frameAt,true)
try{
  await mkdir(folder,{recursive:true})
  const list=ids.length?ids.map(Number):[1,425,722,1038,1168,110015,120341,130572,200003,210410,220230,220938,221183,230786,231186]
  for(const f of list){
    await reel.capture(folder+'/'+f+'.jpg',f)
    const {triangles,calls}=reel.game.metrics.at(-1)
    console.log(f,triangles,calls)
  }
}finally{reel.release()}
