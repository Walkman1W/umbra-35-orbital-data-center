// Native, offscreen checks for the actual game and an independent edge oracle.
import * as T from 'three'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {stageGame} from './game.mjs'
import {framebuffer} from './stage.mjs'
import {filmLens} from '../../src/glare.js'
import {testRig} from '../test-rig.mjs'
import {dawnActuators} from '../../src/horizon.js'

const [dir='work/focus',size='896x504',...target]=process.argv.slice(2)
const [width,height]=size.split('x').map(Number)
await mkdir(dir,{recursive:true})
const report={width,height,cases:{}}
function probes(renderer){
  const render=renderer.render.bind(renderer)
  const p={}
  renderer.render=(obj,cam)=>{
    render(obj,cam)
    if(obj.isScene)p.source=renderer.getRenderTarget()
    if(obj.material?.uniforms?.weight&&obj.material.uniforms.raw)p.mean=renderer.getRenderTarget()
  }
  return p
}
function values(renderer,rt){
  const {width:w,height:h}=rt,gl=renderer.getContext()
  const prev=renderer.getRenderTarget()
  const buffer=new Float32Array(w*h*4)
  renderer.setRenderTarget(rt)
  gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,buffer)
  renderer.setRenderTarget(prev)
  assert.equal(gl.getError(),gl.NO_ERROR)
  return buffer
}
function oracle(){
  const w=384,h=192
  const {renderer,gl}=framebuffer(w,h)
  renderer.capabilities.maxSamples=0
  const fx=filmLens(renderer),p=probes(renderer)
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(90,w/h,.1,500)
  const rig=new T.Group()
  scene.add(rig)
  const thin=0.335,slope=.127,base=138.727,cut=113.48
  function quad(x0,x1,y0,y1,k,z,clr){
    const pos=(x,y)=>[(x+k*y-w*.5)*2*z/h,(y-h*.5)*2*z/h,-z]
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([...pos(x0,y0),...pos(x1,y0),...pos(x1,y1),...pos(x0,y1)],3))
    g.setIndex([0,1,2,0,2,3])
    rig.add(new T.Mesh(g,new T.MeshBasicMaterial({color:clr,toneMapped:false})))
  }
  quad(base,base+thin,-2,h+2,slope,6,0xffffff)
  quad(0,w,cut,h+2,0,2,0)
  renderer.setClearColor(0,1)
  const draw=plate=>fx.render(scene,cam,2,null,0,1,plate)
  draw()
  const single=values(renderer,p.source)
  draw({start:0,end:16,count:16,diameter:0,depth:6,width:w,height:h})
  const pin=values(renderer,p.mean)
  draw({start:0,end:64,count:64,diameter:160,depth:6,width:w,height:h})
  const pupil=values(renderer,p.mean)
  // Rectangular pixel integration and analytic area of a circular segment
  // at the closer edge. Independent of the renderer's sampling positions.
  const radius=h*.5*.08*(1/2-1/6)
  const frac=t=>t<=-1?0:t>=1?1:.5+(Math.asin(t)+t*Math.sqrt(1-t*t))/Math.PI
  let a=0,b=0,c=0,n=0,energy=0
  for(let j=0;j<h;j++)for(let i=135;i<167;i++){
    let x=0,y=0
    for(let u=0;u<1024;u++){
      const along=j+(u+.5)/1024
      const line=base+slope*along
      const width=Math.max(0,Math.min(line+thin,i+1)-Math.max(line,i))
      if(along<cut)x+=width/1024
      y+=width*frac((cut-along)/radius)/1024
    }
    const k=(j*w+i)*4
    a+=(x-single[k])**2
    b+=(x-pin[k])**2
    c+=(y-pupil[k])**2
    energy+=pupil[k]
    n++
  }
  report.edge={single:Math.sqrt(a/n),sharp:Math.sqrt(b/n),aperture:Math.sqrt(c/n),energy,expected:thin*cut,n}
  console.log('Edge RMS',report.edge)
  assert.ok(a>b&&a>c&&Math.abs(energy-thin*cut)<2)
  gl.destroy()
}
oracle()
const client=testRig({start:'#sunrise'})
let data={...client.inspect(),quality:2,photo:true,freeze:true,reduce:true}
const stage=await stageGame({width,height,read:()=>data,clean:true})
const {engine,objects:{cam},surface:{renderer}}=stage,l=engine.lens,p=probes(renderer)
const views={
  hull:['collar',.805,160,[-1]],
  iris:['collar',.805,160,[.533,.425]],
  bare:['collar',.805,0,[.533,.425]],
  relay:['network',.941,80,[.69,.458]],
  array:['solar',.732,160,[.636,.37]],
  dawn:['vista',.668,32,[.31,.427]],
  hold:['compute',.963,160,[.37,.52]],
  aft:['network',.73,160,[.35,.52]]
}
try{
 for(const [key,[focus,phase,pupil,point]] of Object.entries(views)){
   if(target.length&&!target.includes(key))continue
   engine.photo(false)
   Object.assign(data,{focus,phase,...dawnActuators(phase)})
   stage.render(.01,true)
   engine.photo(true)
   l.diameter=pupil
   stage.render(.01)
   if(point.length===2)engine.focusAt(...point)
   else l.distance=-1
   let draws=0
   const cam0=cam.matrixWorld.clone()
   do{
     stage.render(.016)
     draws++
   }while(l.samples<l.total&&draws<120)
   assert.equal(l.samples,l.total)
   assert.ok(cam.matrixWorld.elements.every((v,i)=>Math.abs(v-cam0.elements[i])<1e-6))
   await stage.capture(dir+'/'+key+'.jpg',98)
   const v=values(renderer,p.mean)
   let nonfinite=0,excess=0,negative=0,peak=0,total=0
   for(let i=0;i<v.length;i+=4){
     const m=Math.max(v[i],v[i+1],v[i+2])
     if(!Number.isFinite(m)){nonfinite++;continue}
     if(m>256)excess++
     if(Math.min(v[i],v[i+1],v[i+2])<0)negative++
     peak=Math.max(peak,m);total+=m
   }
   report.cases[key]={pupil,distance:l.distance,draws,nonfinite,excess,negative,peak,mean:total/width/height}
   console.log(key,report.cases[key])
   if(nonfinite||negative||excess||total<=1)process.exitCode=1
 }
}finally{
  await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n')
  stage.release()
}
