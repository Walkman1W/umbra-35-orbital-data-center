// Equal aperture crops at three angular sizes. No overlays, sprites, shadow map or post FX.
import {stage,getModel} from './stage.mjs'
import {kiteRig} from '../../src/kite-rig.js'
import {packPart} from '../../src/firstlight.js'
import {firstLightRig} from '../../src/lighting.js'
import {createCanvas,ImageData} from '@napi-rs/canvas'
import {writeFile,mkdir} from 'node:fs/promises'
import * as T from 'three'
import assert from 'node:assert/strict'
const [dir='work/flockStudy',mode='train']=process.argv.slice(2)
const held=mode==='held',size=held?190:304
const rows=[],a=held?[[173,25,31],[292,80,-22],[618,158,18]]:[[141,38,21],[246,-58,11],[525,120,-19]]
await mkdir(dir,{recursive:true})
const [v,k,proxy]=await Promise.all([stage({width:size,height:size,quality:0}),getModel('kite'),getModel('flock')])
const {scene,hero,horizon,cam,gl,rig,renderer}=v
const craft=kiteRig(scene,hero,k,horizon.uniforms)
craft.update({view:'sunrise',kite:{frame:588,solo:true,rotation:new T.Quaternion()}})
const g=packPart(proxy.getObjectByName('Flock'))
g.setAttribute('status',new T.InstancedBufferAttribute(new Float32Array([1,1]),2))
const revisedGeo=new T.InstancedMesh(g,craft.swarm.material,1)
revisedGeo.frustumCulled=false
scene.add(revisedGeo)
craft.swarm.count=1
hero.root.visible=horizon.mesh.visible=false
renderer.setClearColor(0x000000,1)
renderer.shadowMap.enabled=false
const bounds={triangles:g.index.count/3,original:craft.swarm.geometry.index.count/3,full:Object.values(craft.batches).reduce((n,m)=>n+m.count*m.geometry.index.count/3,0)}
assert.ok(bounds.triangles<bounds.full/6)
const proof=createCanvas(size*3,size*a.length),paper=proof.getContext('2d')
const zero=new T.Vector3()
const state={view:'sunrise',phase:.81,panels:12,racks:[]}
const light=new T.Vector3(...held?[-.426,.71,-.56]:[.395,.179,-.901]).normalize()
firstLightRig(scene,renderer,rig,light,{up:new T.Vector3(0,1,0)},.928,false,1)
hero.adjust(state,11,1/60,light,.928)
function grab(type){
   craft.root.visible=type===0
   craft.swarm.visible=type===1
   revisedGeo.visible=type===2
   renderer.render(scene,cam)
   if(type===2)assert.equal(renderer.info.render.calls,1)
   assert.equal(gl.getError(),gl.NO_ERROR)
   return new Uint8ClampedArray(v.read())
}
const score=(full,old,candidate)=>{
 let count=0,diffs=0,ed=0,over=0
 for(let i=0;i<full.length;i+=4){
   const fg=full[i+1]||full[i]||full[i+2],cg=candidate[i+1]||candidate[i]||candidate[i+2]
   if(!(fg||cg||old[i]||old[i+1]||old[i+2]))continue
   if(!!fg!==!!cg)ed++
   if(!fg&&cg)over++
   count++
   for(let k=i;k<i+3;k++)diffs+=(full[k]-candidate[k])**2
 }
 return {union:count,rmse:Math.sqrt(diffs/(count*3)),silhouette:ed/count,overflow:over/count}
}
try{
 for(const [i,[distance,h,v]] of a.entries()){
   const az=h*Math.PI/180,el=v*Math.PI/180
   cam.position.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(distance)
   cam.lookAt(zero)
   cam.fov=10.16
   cam.near=1;cam.far=1024;cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
   const full=grab(0),low=grab(1),revised=grab(2)
   const base=score(full,revised,low),next=score(full,low,revised)
   rows.push({distance,h,v,base,next})
   ;[full,low,revised].forEach((pixels,j)=>paper.putImageData(new ImageData(pixels,size,size),j*size,i*size))
   console.log(distance,h,base.rmse,next.rmse,base.silhouette,next.silhouette)
 }
 const total=key=>{
   const denom=rows.reduce((s,r)=>s+r[key].union,0)
   return Math.sqrt(rows.reduce((s,r)=>s+r[key].rmse**2*r[key].union,0)/denom)
 }
 const base=total('base'),revised=total('next')
 const change=1-revised/base
 await writeFile(dir+'/'+mode+'.png',proof.toBuffer('image/png'))
 await writeFile(dir+'/'+mode+'.json',JSON.stringify({mode,bounds,rows,base,revised,change},null,2))
 console.log('Summary',mode,bounds,base,revised,change)
 assert.ok(change>0&&rows.every(x=>x.next.rmse<x.base.rmse&&x.next.silhouette<x.base.silhouette))
}finally{v.release()}
