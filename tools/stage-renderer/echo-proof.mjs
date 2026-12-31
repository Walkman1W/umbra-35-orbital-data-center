import {mkdir,writeFile} from 'node:fs/promises'
import {stageGame} from './game.mjs'
import {batchLens} from './batch-lens.mjs'
import {echoStills,echoCamera} from '../../src/echo-rig.js'
import {createCanvas,ImageData} from '@napi-rs/canvas'
const [dir='work/echo',size='896x504',samples='1',flag='clean',...jobs]=process.argv.slice(2)
const [width,height]=size.split('x').map(Number)
const canvas=createCanvas(width,height),ctx=canvas.getContext('2d')
const clean=flag==='clean'
const k={frame:696,camera:7,clean,rail:false}
const data={view:'sunrise',focus:'wide',quality:2,stats:true,freeze:true,film:0,panels:12,echo:k,phase:.82}
await mkdir(dir,{recursive:true})
const g=await stageGame({width,height,read:()=>data,clean})
let lens
if(+samples>1){
 lens=batchLens({render:({offsetX,offsetY})=>{
    Object.assign(g.surface,{offsetX,offsetY});g.render(0)
 },read:()=>g.readback()},g.surface.renderer,width,height,+samples)
}
const log=[]
try{
 for(const spec of jobs.length?jobs:echoStills.map((f,i)=>String(i))){
    let [key,f]=spec.split('@')
    k.frame=+(f||echoStills[key]);k.rail=key==='cut';k.camera=+key||0
    data.phase=(k.frame-1)/960
    g.render(.02,true)
    const report=g.render(.05,false)
    const {cam,flagship:{echo}}=g.objects
    if(!echo.root.visible)throw Error('Missing echo mesh')
    const name=dir+'/'+echoCamera(k)+'-'+k.frame
    if(lens){
      const pixels=lens(()=>({}))
      ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer,pixels.byteOffset,pixels.byteLength),width,height),0,0)
      await writeFile(name+'.png',canvas.toBuffer('image/png'))
    }else await g.capture(name+'.jpg')
    log.push({name,xyz:cam.position.toArray(),fov:cam.fov,frame:k.frame,report})
    console.log(name,cam.fov,report.calls,report.triangles)
 }
 await writeFile(dir+'/angles.json',JSON.stringify(log))
}finally{lens?.release();g.release()}
