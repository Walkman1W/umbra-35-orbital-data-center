// Sky program only. Synchronized native draw timings exclude readback,
// warmup, model drawing, post processing, compositor and PNG encoding.
import * as T from 'three'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {framebuffer,getPlate} from './stage.mjs'
import {orbitFrame,contactLight} from '../../src/orbit-frame.js'
import {skyDome} from '../../src/horizon.js'
const held=process.argv.includes('--held')
const timed=process.argv.includes('--measure')
const width=held?864:1280,height=held?1080:720
const {renderer,gl}=framebuffer(width,height)
renderer.toneMapping=T.ACESFilmicToneMapping
const errors=[]
renderer.debug.onShaderError=(gl,p,v,f)=>errors.push(gl.getShaderInfoLog(v)+' '+gl.getShaderInfoLog(f))
const [surfaceMap,cityMap,weatherMap,world,lights,clouds]=await Promise.all(['day','night','weather','world','lights','clouds'].map(getPlate))
const scene=new T.Scene(),cam=new T.PerspectiveCamera(held?51:39,width/height,.1,200)
const sky=skyDome(scene,cam,renderer,{surfaceMap,cityMap,weatherMap},{world,lights,clouds})
sky.mesh.visible=true
const candidate=sky.mesh.material
const source=readFileSync(new URL('./sky-reference.glsl',import.meta.url),'utf8')
const original=new T.ShaderMaterial({fragmentShader:source,uniforms:sky.uniforms,vertexShader:candidate.vertexShader,depthTest:false,depthWrite:false,fog:false})
const vec=(...n)=>new T.Vector3(...n)
const materials=[original,candidate]
const poses=[]
const stat=list=>{
 const a=[...list].sort((x,y)=>x-y)
 return {n:a.length,p50:a[Math.floor(a.length/2)],p95:a[Math.ceil(a.length*.95)-1],min:a[0],max:a.at(-1)}
}
const frames=held?[.89,8.64,12.92,18.11,31.8,48.35,55.25,73.4]:[.6,5.3,12.04,17,33.09,51.8,59.5,81.5333]
for(const minute of frames){
 for(const pitch of [0,.724,1.279,1.755])poses.push({minute,pitch})
}
function draw(slot,pose,quality=2){
 const {minute,pitch,lon,lat}=pose
 const frame=orbitFrame(minute,held?-.382:.131,false)
 if(lon!=null)frame.longitude=lon
 if(lat!=null)frame.latitude=lat
 const forward=vec().addScaledVector(frame.up,-Math.cos(pitch)).addScaledVector(frame.north,Math.sin(pitch))
 cam.up.copy(frame.north).multiplyScalar(Math.cos(pitch)).addScaledVector(frame.up,Math.sin(pitch))
 cam.lookAt(forward);cam.updateMatrixWorld(true)
 sky.set(frame,0,contactLight(frame),quality,{},true)
 sky.mesh.material=materials[slot]
 renderer.render(scene,cam)
}
function capture(slot,pose,quality){
 draw(slot,pose,quality)
 const buf=new Uint8Array(4*width*height)
 gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,buf)
 assert.equal(gl.getError(),gl.NO_ERROR)
 assert.equal(errors.length,0)
 return buf
}
function delta(a,b){
 let e=0,n=0,peak=0,high=0
 for(let i=0;i<a.length;i+=4)for(let k=0;k<3;k++){
   const d=Math.abs(a[i+k]-b[i+k]);e+=d;n++;peak=Math.max(peak,d)
   if(d>8)high++
 }
 return {mean:e/n,peak,high:high/n}
}
const verify={}
for(const quality of [0,1]){
 const rows=poses.filter((_,i)=>i%5===0).map(p=>delta(capture(0,p,quality),capture(1,p,quality)))
 verify['fallback'+quality]=rows
 assert.ok(rows.every(r=>r.mean<=.05&&r.high<=.0005))
}
verify.overhead=poses.filter(p=>!p.pitch).map(p=>delta(capture(0,p),capture(1,p)))
verify.space=poses.filter(p=>p.pitch===1.755).map(p=>delta(capture(0,{...p,pitch:2.38}),capture(1,{...p,pitch:2.38})))
assert.ok(verify.space.every(r=>r.high===0&&r.mean<.01))
verify.seams=[]
for(const lat of [0,34.6,-71,89.93,90,-89.91,-90])for(const lon of [-180,-53]){
 const p={minute:19.23,pitch:0,lon,lat}
 const turn=delta(capture(1,p),capture(1,{...p,lon:lon+360}))
 verify.seams.push({lat,lon,...turn})
}
assert.ok(verify.seams.every(r=>r.mean<.34&&r.high<.005))
const temporal=[]
for(const lat of [89.99,-89.99,21.38]){
 let before
 const trail=[]
 for(let j=0;j<=12;j++){
    const shot=capture(1,{minute:18.81,pitch:.352,lon:-53+j*.005,lat:lat+(j-6)*.002})
    if(before)trail.push(delta(before,shot).mean)
    before=shot
 }
 temporal.push({lat,...stat(trail)})
}
assert.ok(temporal.every(r=>r.max<3*r.p50+.35))
const runs=[]
function run(which){
 const samples=[]
 gl.finish()
 const t=performance.now()
 for(const p of poses){
   const a=performance.now()
   draw(which,p)
   gl.finish()
   samples.push(performance.now()-a)
 }
 const total=performance.now()-t
 assert.equal(gl.getError(),gl.NO_ERROR);assert.equal(errors.length,0)
 return {which,total,samples}
}
let timing
if(timed){
 run(0);run(1)
 for(let i=0;i<10;i++){
   runs.push(run(i%2),run(1-i%2))
 }
 timing=[0,1].map(which=>{
   const list=runs.filter(r=>r.which===which)
   return {which,batch:stat(list.map(r=>r.total)),all:stat(list.flatMap(r=>r.samples)),
      down:stat(list.flatMap(r=>r.samples.filter((_,i)=>i%4===0)))}
 })
}
const sum=s=>createHash('sha256').update(s).digest('hex')
const report={renderer:gl.getParameter(gl.RENDERER),gl:gl.getParameter(gl.VERSION),held,width,height,poses,
 hashes:[sum(source),sum(candidate.fragmentShader)],verify,temporal,timing,runs}
mkdirSync('work/experiments',{recursive:true})
writeFileSync('work/experiments/sky'+(held?'-held':'')+(timed?'':'-verify')+'.json',JSON.stringify(report))
console.log('Seam max mean',Math.max(...verify.seams.map(v=>v.mean)),'motion',temporal.map(r=>r.max))
if(timed)console.log('Timing',JSON.stringify(timing))
gl.finish();gl.destroy()
