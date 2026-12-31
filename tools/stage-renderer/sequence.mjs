import {previewFrame,sequence,duration} from '../../src/prologue.js'
import {stageGame} from './game.mjs'
import {batchLens} from './batch-lens.mjs'
import {compositor} from './supersample.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {createCanvas,ImageData} from '@napi-rs/canvas'
import {pathToFileURL} from 'node:url'
export async function recorder(width,height,n=1,frameAt=previewFrame,fast=false){
 let clock=0
 const read=()=>frameAt(clock)
 const game=await stageGame({width,height,read,clean:true})
 const api={
  render({at,offsetX=0,offsetY=0}){
   clock=at
   Object.assign(game.surface,{offsetX,offsetY})
   game.render(.041666667)
  },
  read:()=>game.readback()
 }
 const sample=fast&&n>1?batchLens(api,game.surface.renderer,width,height,n):compositor(api,width*height,n)
 const frame=(time,shutter=0)=>sample(u=>({at:time+(u-.5)*shutter}))
 const canvas=createCanvas(width,height),ctx=canvas.getContext('2d')
 async function capture(name,time){
   if(n===1){api.render({at:time});return game.capture(name)}
   const px=frame(time)
   ctx.putImageData(new ImageData(new Uint8ClampedArray(px.buffer,px.byteOffset,px.byteLength),width,height),0,0)
   return writeFile(name,canvas.toBuffer(name.endsWith('.png')?'image/png':'image/jpeg',97))
 }
 return {frame,game,capture,release:()=>{sample.release?.();game.release()}}
}
async function main(){
 const [folder='work/rehearsal',size='960x540',spp='1',step='.5',...only]=process.argv.slice(2)
 const [width,height]=size.split('x').map(Number)
 await mkdir(folder,{recursive:true})
 const r=await recorder(width,height,+spp)
 const metadata=[]
 try{
   for(const [index,[f,key]] of sequence.entries()){
     if(only.length&&!only.includes(key))continue
     for(const fraction of step.split(',').map(Number)){
       const at=(f+((sequence[index+1]?.[0]??duration*24)-f)*fraction)/24
       const name=key+(step.includes(',')?'-'+Math.round(fraction*100):'')
       await r.capture(folder+'/'+name+(+spp>1?'.png':'.jpg'),at)
       const {cam}=r.game.objects
       const m=r.game.metrics.at(-1)
       const record={name,at,position:cam.position.toArray(),fov:cam.fov,draws:m.calls,triangles:m.triangles}
       metadata.push(record);console.log(key,at.toFixed(3),m.calls,m.triangles)
     }
   }
   await writeFile(folder+'/sequence.json',JSON.stringify(metadata,null,2))
 }finally{r.release()}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href)await main()
