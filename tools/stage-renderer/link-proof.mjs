import {mkdir,writeFile} from 'node:fs/promises'
import {stageGame} from './game.mjs'
import {batchLens} from './batch-lens.mjs'
import {tapes} from '../link-study.mjs'
import {linkFrame} from '../../src/link-optics.js'
import {command,advance,chassis,Hz} from '../../src/downlink.js'
import {createCanvas,ImageData} from '@napi-rs/canvas'
const [dir='work/link',size='1152x648',samples='1',flag='panel',...jobs]=process.argv.slice(2)
const [width,height]=size.split('x').map(Number)
const canvas=createCanvas(width,height),ctx=canvas.getContext('2d')
const clean=flag==='clean'
function dataFor(mode,t,eye){
 const s=chassis(mode)
 for(const [sec,code] of tapes[mode][2]){
   if(sec>t)break
   advance(s,Math.round(sec*Hz));command(s,code)
 }
 advance(s,Math.round(t*Hz))
 const c={s,finder:eye===1}
 const d=linkFrame(c,false)
 return {view:'sunrise',focus:'wide',quality:2,stats:true,freeze:true,film:0,panels:12,...d}
}
await mkdir(dir,{recursive:true})
let data=dataFor(0,0,0)
const g=await stageGame({width,height,read:()=>data,clean})
let lens
if(+samples>1){
 lens=batchLens({render:({offsetX,offsetY})=>{
    Object.assign(g.surface,{offsetX,offsetY});g.render(0)
 },read:()=>g.readback()},g.surface.renderer,width,height,+samples)
}
const log=[]
try{
 for(const spec of jobs.length?jobs:['0-0-0','0-2-1','0-25-0','0-25-1','0-55-1','1-101-0','2-90-0','2-90-1','2-137-1','2-225-0','2-225-1','2-258-0']){
    const [mode,t,eye]=spec.split('-').map(Number)
    data=dataFor(mode,t,eye)
    g.render(.02,true)
    const report=g.render(.05,false)
    const {cam,flagship:{echo,kite}}=g.objects
    if(!echo.root.visible||kite.root.visible!==!!data.kite)throw Error('Check layer selection')
    const name=dir+'/'+spec
    if(lens){
      const pixels=lens(()=>({}))
      ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer,pixels.byteOffset,pixels.byteLength),width,height),0,0)
      await writeFile(name+'.png',canvas.toBuffer('image/png'))
    }else await g.capture(name+'.jpg')
    const {link}=data.echo
    log.push({name,xyz:cam.position.toArray(),fov:cam.fov,type:link.q.type,optic:link.optic,report})
    console.log(name,cam.fov,link.q.type,link.optic,report.calls,report.triangles)
 }
 await writeFile(dir+'/angles.json',JSON.stringify(log))
}finally{lens?.release();g.release()}
