import {stageGame} from './game.mjs'
import {testRig} from '../test-rig.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {compositor} from './supersample.mjs'
import {createCanvas,ImageData} from '@napi-rs/canvas'
import {mote,motePhase,targets,commandMote,flyMote} from '../../src/mote.js'
import {dawnActuators,solarDisc} from '../../src/horizon.js'
const [dir='work/patrol',size='768x432',spp='1',...names]=process.argv.slice(2)
const [width,height]=size.split('x').map(Number)
await mkdir(dir,{recursive:true})
const u=testRig({start:'#sunrise'})
const base=u.inspect()
const make=(at,eye=1,travel=-1,index=1)=>{
 const a=mote()
 if(at<0)return {...a,eye}
 commandMote(a,'launch')
 a.eye=eye;a.count=index;a.elapsed=at;a.s=targets[index].s;a.h=targets[index].h
 if(travel>=0){
   commandMote(a,'grip')
   flyMote(a,travel)
 }
 return a
}
const cases={
  deck:{...make(-1,0),deck:true},mote:make(-1,0),flight:make(64),first:make(1,1,-1,0),dock:make(47,1,1.47),vision:make(56,2),
  transit:make(27,0),eclipse:make(9,0),dawn:make(71,0),
  open:make(63,1,2.1),hold:make(63,1,3.85),release:make(64,1,4.96),leaving:make(65,1,5.94),
  out:make(31,2,3.812),beam:make(11,1,3.755,0),owls:make(78,1,3.897,2),
  intro:make(-1,1),lens:make(-1,2),complete:make(53,1,6.7,2)
}
for(const [label,travel] of [['coming',.23],['dock',1.85],['lock',3.66],['depart',5.19],['return',6.33]]){
  for(const eye of [0,1,2])cases['rec'+label+eye]={...make(46,eye,travel),rec:true}
}
let data
const read=()=>data
function setup(a){
 const phase=motePhase(a)
 data={...base,phase,quality:2,focus:'vista',mote:a,day:solarDisc(phase),...dawnActuators(phase)}
}
setup(cases.mote)
const game=await stageGame({width,height,read,clean:true})
const api={render({offsetX=0,offsetY=0}){
  Object.assign(game.surface,{offsetX,offsetY})
  return game.render(.018)
 },read:()=>game.readback()}
const sample=compositor(api,width*height,+spp)
const canvas=createCanvas(width,height),ctx=canvas.getContext('2d')
try{
 for(const [name,a] of Object.entries(cases)){
   if(names.length&&!names.includes(name))continue
   setup(a)
   const metrics=game.render(.12,true)
   if(spp==='1'){
      api.render({})
      await game.capture(dir+'/'+name+'.jpg')
   }else{
      const px=sample(()=>({}))
      ctx.putImageData(new ImageData(new Uint8ClampedArray(px.buffer,px.byteOffset,px.byteLength),width,height),0,0)
      await writeFile(dir+'/'+name+'.png',canvas.toBuffer('image/png'))
   }
   console.log(name,a.stage,metrics.calls,metrics.triangles,metrics.hdr)
 }
}finally{game.release()}
