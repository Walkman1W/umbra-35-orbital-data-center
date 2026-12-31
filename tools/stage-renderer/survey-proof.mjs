import {mkdir,writeFile} from 'node:fs/promises'
import {stageGame} from './game.mjs'
import {batchLens} from './batch-lens.mjs'
import {pass,preview,playOrder} from '../../src/survey.js'
import {surveyFrame} from '../../src/survey-actions.js'
import {createCanvas,ImageData} from '@napi-rs/canvas'
const [dir='work/route',size='896x504',samples='1',flag='clean']=process.argv.slice(2)
const [width,height]=size.split('x').map(Number)
const canvas=createCanvas(width,height),ctx=canvas.getContext('2d')
const clean=flag==='clean'
const c={s:pass(2),eye:0,clean,now:0,pending:null}
let data={view:'sunrise',focus:'imager',quality:2,stats:true,freeze:true,film:0,panels:12,...surveyFrame(c)}
await mkdir(dir,{recursive:true})
const g=await stageGame({width,height,read:()=>data,clean})
let lens
if(+samples>1){
 lens=batchLens({render:({offsetX,offsetY})=>{
    Object.assign(g.surface,{offsetX,offsetY});g.render(0)
 },read:()=>g.readback()},g.surface.renderer,width,height,+samples)
}
const log=[]
const path=[3,7,9,13,25,23,19,29]
try{
 const take=async (i,eye)=>{
    c.eye=eye
    data={...data,...surveyFrame(c)}
    g.render(.02,true)
    const report=g.render(.05,false)
    const {cam,flagship:{tide}}=g.objects
    const name=dir+'/'+eye+'-'+i
    if(lens){
      const pixels=lens(()=>({}))
      ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer,pixels.byteOffset,pixels.byteLength),width,height),0,0)
      await writeFile(name+'.png',canvas.toBuffer('image/png'))
    }else await g.capture(name+'.jpg')
    log.push({name,xyz:cam.position.toArray(),fov:cam.fov,pose:data.survey.pose,clock:c.now,report})
    console.log(eye,i,c.now,cam.fov,report.calls,report.triangles)
 }
 for(let i=0;i<path.length;i++){
    for(const eye of [0,1,2])await take(i,eye)
    const plan=preview(c.s,path[i])
    c.s=playOrder(c.s,plan);c.now=c.s.clock
 }
 await writeFile(dir+'/angles.json',JSON.stringify(log))
}finally{lens?.release();g.release()}
