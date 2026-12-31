import {stageGame} from './game.mjs'
import {testRig} from '../test-rig.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {compositor} from './supersample.mjs'
import {createCanvas,ImageData} from '@napi-rs/canvas'

import {dawnActuators,solarDisc} from '../../src/horizon.js'
const [folder='coldShots',size='768x432',spp='1',...names]=process.argv.slice(2)
const dir=folder.includes('/')?folder:'work/'+folder
const [width,height]=size.split('x').map(Number)
await mkdir(dir,{recursive:true})
const u=testRig({start:'#sunrise'})
const base=u.inspect()
function make(eye,selected=2,extension=1,phase=.805){
 return {stage:'brief',eye,selected,extension,lever:extension?1:0,loads:[4,4,0,3],offline:extension?selected:-1,failed:extension?-1:selected,phase,clean:true}
}
const cases={
 check:{...make(2),stage:'work',clean:false,shoe:2,reseat:1},rack:make(0),side:make(3),chips:make(2),front:make(1),closed:make(0,2,0),stowed:make(2,2,0),
 lever:make(0,2,.24),low:make(0,3),high:make(0,0),first:make(2,0),last:make(2,3),eclipse:make(0,2,1,.17),lift:make(0,2,1,.577),
 station:{focus:'vista'},bay:{focus:'compute'},ports:{focus:'collar'}
}
let data
const read=()=>data
function setup(a){
 const phase=a.phase??.805
 data={...base,phase,quality:2,focus:a.focus??'compute',cold:a.focus?null:a,day:solarDisc(phase),...dawnActuators(phase)}
}
setup(cases.rack)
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
   console.log(name,a.stage??a.focus,metrics.calls,metrics.triangles,metrics.hdr)
 }
}finally{game.release()}
