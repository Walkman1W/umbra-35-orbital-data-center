// Real game frames. Only the subpixel lens offset varies between samples.
import {recorder} from './sequence.mjs'
import {previewFrame} from '../../src/prologue.js'
import {balance} from '../../src/berth.js'
import {mkdir} from 'node:fs/promises'
const [dir='outputs/Frames',size='3840x2160',spp='8',...names]=process.argv.slice(2)
const [width,height]=size.split('x').map(Number)
const list={trench:5.68,launch:9.44,ascent:11.2,separation:17.35,contact:31.87,assembly:43.5,tug:45.99,shipyard:50.35,fleet:68.4,custom:74.6}
const plan=[30,13,6,13,14,29,6]
const ship={plan,film:true,model:balance(2,plan),selected:2,move:null,cargo:-1,showLines:false}
if(!ship.model.valid)throw Error('Invalid custom berth')
let custom=false
function frameAt(t){
  const d=previewFrame(t)
  if(custom){
    d.view='berth'
    d.berth=ship
  }
  return d
}
await mkdir(dir,{recursive:true})
const r=await recorder(width,height,+spp,frameAt)
try{
  for(const [key,t] of Object.entries(list)){
    if(names.length&&!names.includes(key))continue
    custom=key==='custom'
    const file=dir+'/'+key+(+spp===1?'.jpg':'.png')
    await r.capture(file,t)
    const {triangles,calls}=r.game.metrics.at(-1)
    console.log(key,t,triangles,calls)
  }
}finally{r.release()}
