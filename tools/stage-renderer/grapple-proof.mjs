// Art and mechanical sign-off. This runs the live meshes, IK and lights.
import {stageGame} from './game.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {armState} from '../../src/flight.js'
import {newSlide} from '../../src/seating.js'
import {createCanvas,ImageData} from '@napi-rs/canvas'
import {batchLens} from './batch-lens.mjs'
const [dir='work/grip',size='1152x648',samples='1',...only]=process.argv.slice(2)
const [width,height]=size.split('x').map(Number)
const canvas=createCanvas(width,height),ctx=canvas.getContext('2d')
await mkdir(dir,{recursive:true})
let data={view:'arm',focus:'slot',arm:armState(),quality:2,stats:true,load:100,film:0,day:1,panels:12,racks:[],armEye:1}
const g=await stageGame({width,height,read:()=>data,clean:true})
const obs=[]
let lens
if(+samples>1){
 lens=batchLens({render:({offsetX,offsetY})=>{
    Object.assign(g.surface,{offsetX,offsetY});g.render(0)
 },read:()=>g.readback()},g.surface.renderer,width,height,+samples)
}
async function shot(name,eye,k=0,part='ai',move={}){
 if(only.length&&!only.includes(name))return
 const racks=part==='ai'?[]:['ai']
 const a={...armState(),item:part,installed:racks,x:0,z:0,yaw:0,action:k,locked:k>0,...move}
 data={...data,arm:a,armEye:eye,racks}
 g.render(.2,true)
 const metrics=g.render(.1,false)
 const {cam}=g.objects
 if(lens){
   const pixels=lens(()=>({}))
   ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer,pixels.byteOffset,pixels.byteLength),width,height),0,0)
   await writeFile(dir+'/'+name+'.png',canvas.toBuffer('image/png'))
 }else await g.capture(dir+'/'+name+'.jpg')
 obs.push({name,eye,k,part,move,xyz:cam.position.toArray(),angles:cam.quaternion.toArray(),fov:cam.fov,metrics})
 console.log(name,metrics.calls,metrics.triangles)
}
try{
 await shot('align',1,0,'ai',{x:-1.5,z:.9,yaw:-30})
 await shot('chuck',1,.063)
 await shot('drive',3,.062)
 await shot('transfer',1,.344)
 await shot('bed',2,.281)
 await shot('dog',2,.527)
 await shot('lock',2,.642)
 await shot('pins',1,.632)
 await shot('release',1,.793)
 await shot('lift',1,.936)
 await shot('work',4,.321)
 await shot('side',0,.179)
 for(const part of ['cell','cool','laser']){
   await shot(part+'-aim',1,0,part,{x:1.32,z:-1.12,yaw:45})
   await shot(part+'-crown',1,.264,part)
   await shot(part+'-shoe',2,0,part,{slide:{...newSlide(),gap:.025}})
   await shot(part+'-drive',3,.236,part)
   await shot(part+'-clear',1,.927,part)
 }
 await writeFile(dir+'/angles.json',JSON.stringify(obs,null,2))
}finally{lens?.release();g.release()}
