import assert from 'node:assert/strict'
import {writeFile,mkdir} from 'node:fs/promises'
import {compositor} from './supersample.mjs'
import {stageGame} from './game.mjs'
import {batchLens} from './batch-lens.mjs'
import {inspectionFrame} from '../../src/inspection.js'
const [tag='filmSmoke',size='944x530',spp='8',iterations='1']=process.argv.slice(2)
const n=Number(spp),[width,height]=size.split('x').map(Number),rounds=Number(iterations)
const held=width>=3500
const times=held?[1.75,8.93,14.1,23.13,26.731,30.923,37.774,42.95,49.91,55.23]:[.58,6.95,9.19,11.44,15,22.1,25.1,28.7,30.61,35.9,40.99,43.4,50.68,56.31]
let clock=0
const begin=performance.now()
const game=await stageGame({width,height,read:()=>inspectionFrame(clock),clean:true})
const {surface}=game,gl=surface.renderer.getContext()
const api={render({at,offsetX,offsetY}){
  clock=at;Object.assign(surface,{offsetX,offsetY})
  game.render(1/24)
 },read:game.readback}
const intro=performance.now()-begin
function setup(constructor){
 const before=performance.now(),run=constructor()
 gl.finish()
 return {ms:performance.now()-before,run}
}
const host=setup(()=>compositor(api,width*height,n))
const device=setup(()=>batchLens(api,surface.renderer,width,height,n))
const sample=(f,t)=>f.run(u=>({at:t+(u-.5)*.486/24}))
const report={tag,version:process.version,platform:process.platform,arch:process.arch,renderer:gl.getParameter(gl.RENDERER),
 gl:gl.getParameter(gl.VERSION),width,height,samples:n,rounds,times,sceneMs:intro,setupMs:[host.ms,device.ms],
 textures:4*width*height*n+65536+1024,error:[],batches:[]}
const bin=x=>Math.round(x*10000)/10000
function stats(data){
 const a=data.slice().sort((a,b)=>a-b),p=q=>a[Math.ceil(a.length*q)-1]
 return {count:a.length,median:bin((p(.5)+a[Math.floor(a.length*.5)])/2),p95:bin(p(.95))}
}
try{
 for(const t of times){
   const base=sample(host,t),test=sample(device,t)
   let max=0,sum=0,altered=0,alpha=0
   for(let j=0;j<base.length;j++){
     const d=Math.abs(base[j]-test[j])
     if(d){if(j%4===3)alpha++;else{max=Math.max(max,d);sum+=d;altered++}}
   }
   const mean=sum/(width*height*3)
   report.error.push({t,mean,max,altered,alpha})
   assert.ok(alpha===0&&max<=1&&mean<=.002,JSON.stringify(report.error.at(-1)))
 }
 console.log('Pixels pass',report.error.map(r=>r.altered))
 for(let i=0;i<rounds;i++){
   for(const target of (i%2?[device,host]:[host,device])){
     const frames=[]
     gl.finish()
     const start=performance.now()
     for(const t of times){
       const from=performance.now()
       const image=sample(target,t)
       if(image.byteLength!==width*height*4)throw Error('Truncated image')
       frames.push(bin(performance.now()-from))
     }
     gl.finish()
     const total=bin(performance.now()-start)
     const label=target===host?'host':'gpu'
     console.log(i,label,total)
     report.batches.push({label,round:i,total,frames})
   }
 }
 for(const name of ['host','gpu']){
   const runs=report.batches.filter(b=>b.label===name)
   report[name]={total:stats(runs.map(b=>b.total)),frames:stats(runs.flatMap(b=>b.frames))}
 }
 report.accept=report.gpu.total.median<=.8*report.host.total.median&&report.gpu.frames.p95<=1.05*report.host.frames.p95
 console.log(report.host,report.gpu,report.accept)
 await mkdir('work/experiments',{recursive:true})
 await writeFile('work/experiments/'+tag+'.json',JSON.stringify(report,null,2))
}finally{device.run.release();game.release()}
