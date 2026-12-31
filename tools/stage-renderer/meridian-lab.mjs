// Isolated orbital sky shader. Field generation and PNG/JPEG IO are excluded.
import * as T from 'three'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createCanvas,ImageData} from '@napi-rs/canvas'
import {framebuffer,getPlate,invertRows} from './stage.mjs'
import {skyDome,sunlight} from '../../src/horizon.js'
import {orbitFrame,contactLight} from '../../src/orbit-frame.js'
import {dawnShot,dawnFrame,meridianShot} from '../../src/shots.js'
const argv=process.argv.slice(2),held=argv.includes('--held'),bench=argv.includes('--bench')
const w=+(process.env.UMBRA_WIDTH||0)||(held?864:1280),h=+(process.env.UMBRA_HEIGHT||0)||(held?1080:720)
const aspect=w/h
const dir=process.env.UMBRA_OUT||'work/meridian'
mkdirSync(dir,{recursive:true})
const {renderer,gl}=framebuffer(w,h)
renderer.toneMapping=T.ACESFilmicToneMapping
const errors=[]
renderer.debug.onShaderError=(gl,p,v,f)=>errors.push(gl.getShaderInfoLog(v)+' '+gl.getShaderInfoLog(f))
const [surfaceMap,cityMap,weatherMap,world,lights,clouds,strata]=await Promise.all(['day','night','weather','world','lights','clouds','strata'].map(getPlate))
const scene=new T.Scene(),cam=new T.PerspectiveCamera(34.16,aspect,.1,3000)
const sky=skyDome(scene,cam,renderer,{surfaceMap,cityMap,weatherMap},{world,lights,clouds,strata})
sky.mesh.visible=true
const uniforms=sky.uniforms
const item=sky.regional
const source=readFileSync(new URL('./meridian-reference.glsl',import.meta.url),'utf8')
const material=fragmentShader=>new T.ShaderMaterial({fragmentShader,uniforms,vertexShader:item.vertexShader,depthTest:false,depthWrite:false,fog:false})
const mats=[material(source),material(item.fragmentShader.replace('#define STRATA_SAMPLES 10','#define STRATA_SAMPLES 5')),item]
const coastal={lat:22.375,lon:121.067}
const phases=held?[.011,.291,.465,.585,.627,.795,.836,.939]:[0,.18,.452,.56,.654,.738,.9,1]
const poses=[]
for(const [i,phase] of phases.entries()){
  poses.push({phase,key:'meridian',...((held?i%3:i%2)?coastal:{})})
  if(i%2)poses.push({phase,key:'vista'})
}
for(const minute of (held?[17.43,45.6,66.1,81.92]:[5.32,29.1,51.7,76.23]))poses.push({minute})
const vec=(...n)=>new T.Vector3(...n)
function draw(slot,pose={},quality=2,enabled=true){
 const {phase,key,minute,lens}=pose
 if(minute==null){
   const {pos,look,fov}=key==='meridian'?meridianShot(aspect,lens):dawnShot(key,aspect,null,true,true)
   cam.position.copy(pos);cam.up.set(0,1,0)
   cam.fov=fov;cam.lookAt(look);cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
   const {frame,azimuth}=dawnFrame(false,aspect)
   sky.set(frame,azimuth,phase,quality,{})
   if(pose.lat!=null)sky.uniforms.subpoint.value.set(pose.lon,pose.lat)
 }else{
   const frame=orbitFrame(minute,held?-.382:.131,false)
   cam.position.set(0,0,0);cam.fov=held?51:39
   const pitch=held?.724:.515
   const forward=vec().addScaledVector(frame.up,-Math.cos(pitch)).addScaledVector(frame.north,Math.sin(pitch))
   cam.up.copy(frame.north).multiplyScalar(Math.cos(pitch)).addScaledVector(frame.up,Math.sin(pitch))
   cam.lookAt(forward);cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
   sky.set(frame,0,contactLight(frame),quality,{},true)
 }
 if(!enabled){
   // Force the same loading failure as an unavailable atlas, then use
   // the material chosen by the production function.
   const saved=strata.value
   strata.value=null
   const config=minute==null?dawnFrame(false,aspect):null
   if(config){
     sky.set(config.frame,config.azimuth,phase,quality,{})
     if(pose.lat!=null)sky.uniforms.subpoint.value.set(pose.lon,pose.lat)
   }
   strata.value=saved
 }
 if(!slot)sky.mesh.material=mats[0]
 else if(sky.mesh.material===item)sky.mesh.material=mats[slot]
 else assert.equal(sky.mesh.material,sky.fallback)
 renderer.render(scene,cam)
}
function validate(){
 assert.equal(errors.length,0,errors.join('\n'))
 assert.equal(gl.getError(),gl.NO_ERROR)
}
function capture(slot,pose,q,active=true){
 draw(slot,pose,q,active);validate()
 const raw=new Uint8Array(4*w*h)
 gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,raw)
 return invertRows(raw,w,h)
}
function image(b,id){
 const c=createCanvas(w,h)
 c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(b.buffer),w,h),0,0)
 writeFileSync(dir+'/'+id+'.jpg',c.toBuffer('image/jpeg',96))
}
function diff(a,b){
 let e=0,n=0,high=0,peak=0
 for(let i=0;i<a.length;i+=4)for(let j=0;j<3;j++){
   const d=Math.abs(a[i+j]-b[i+j]);e+=d;n++;peak=Math.max(peak,d)
   if(d>14)high++
 }
 return {mae:e/n,peak,high:high/n}
}
const stat=list=>{
 const a=[...list].sort((x,y)=>x-y)
 return {n:a.length,median:a[a.length>>1],p95:a[Math.ceil(a.length*.95)-1],min:a[0],max:a.at(-1)}
}
const digest=b=>createHash('sha256').update(b).digest('hex')
const prefix=held?'hold':'main'
const report={gpu:gl.getParameter(gl.RENDERER),gl:gl.getParameter(gl.VERSION),w,h,hashes:mats.map(m=>digest(m.fragmentShader)),
  data:digest(readFileSync('public/earth/strata.jpg')),poses}
if(!bench){
 const sites=argv.includes('--sites')
 const slots=sites?[2]:argv.includes('--baseline')?[0]:[0,1,2]
 for(const slot of slots){
   const pics=sites?[15.25,21.18,23.42,24.95,26.57].flatMap(lat=>[117.72,120.67,122.1,123.51].map(lon=>({key:'meridian',phase:.738,lon,lat}))):argv.includes('--lenses')?[22.8,27.5,31,34.16,38.8,43.1].map(lens=>({key:'meridian',phase:.738,lens})):
    [{key:'meridian',phase:.738,...coastal},{key:'vista',phase:.805},{key:'meridian',phase:.21},{key:'meridian',phase:1,...coastal}]
   for(const [i,p] of pics.entries())image(capture(slot,p,2),prefix+slot+'-'+i)
   console.log('Plates',slot,flush())
 }
 function flush(){validate();return 'ok'}
}else{
 const rows=report.diff=[]
 for(const slot of [1,2]){
   for(const q of [0,1,2])for(const i of [0,5,8,13]){
      const old=capture(0,poses[i],q),next=capture(slot,poses[i],q,q<2)
      const d=diff(old,next)
      rows.push({slot,q,i,...d})
      assert.equal(d.peak,0,JSON.stringify(rows.at(-1)))
   }
 }
 const motion=report.motion=[]
 for(const j of [0,1,2]){
    let prev=null
    const frames=[]
    for(let k=0;k<18;k++){
       const next=capture(j,{key:'meridian',...coastal,phase:(held?.247:.769)+k/1800},2)
       if(prev)frames.push(diff(prev,next).mae)
       prev=next
    }
    const row=stat(frames)
    motion.push(row)
    assert.ok(row.max<row.median*3+.35,JSON.stringify(row))
 }
 function run(slot){
    const times=[]
    gl.finish();const start=performance.now()
    for(const pose of poses){
       const t=performance.now();draw(slot,pose);gl.finish();times.push(performance.now()-t)
    }
    const total=performance.now()-start;validate()
    return {slot,total,times}
 }
 const runs=report.runs=[]
 for(let i=0;i<3;i++)run(i)
 for(let i=0;i<9;i++)for(let j=0;j<3;j++)runs.push(run((i+((i&1)?2-j:j))%3))
 const result=report.summary=[0,1,2].map(i=>{
    const q=runs.filter(a=>a.slot===i)
    return {slot:i,total:stat(q.map(a=>a.total)),all:stat(q.flatMap(a=>a.times)),meridian:stat(q.flatMap(a=>a.times.filter((_,k)=>poses[k].key==='meridian')))}
 })
 console.log(JSON.stringify({motion,result}))
}
validate()
writeFileSync(dir+'/'+prefix+'.json',JSON.stringify(report,null,2))
gl.finish();gl.destroy()
