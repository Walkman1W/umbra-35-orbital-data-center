// Real game meshes with their own PBR program. A standalone capture removes
// unrelated depth changes from the comparison across a hard LOD switch.
import {getModel,getPlate,framebuffer,invertRows,pixels} from './stage.mjs'
import {firstLight,nose} from '../../src/firstlight.js'
import {coldRig} from '../../src/cold-rig.js'
import {lightMap,vec} from '../../src/rig.js'
import {environment,lighting,firstLightRig} from '../../src/lighting.js'
import {createCanvas,ImageData} from '@napi-rs/canvas'
import {mkdir,writeFile} from 'node:fs/promises'
import * as T from 'three'
import assert from 'node:assert/strict'
const [dir='work/closecheck',mode='train']=process.argv.slice(2)
const train=[[25.79,0,0],[25.8,-22,9],[26,-49,19],[25.67,39,-12]]
const blind=[[25.73,23,25],[25.85,-67,-7],[25.008,61,16]]
const a=mode==='train'?train:blind
const size=304,span=3.946
await mkdir(dir,{recursive:true})
const {gl,renderer}=framebuffer(size,size)
const scene=new T.Scene()
const [hero,arm,rack,closed,plate]=await Promise.all(['sunrise','arm','coldplate','closed'].map(getModel).concat(getPlate('polyimide')))
const tex=lightMap(false,createCanvas)
const ship=firstLight(new T.Scene(),hero,arm,pixels(tex.image,tex),{},createCanvas,null,plate.value)
const stock=coldRig(ship,rack)
const option=coldRig(ship,rack,closed)
scene.add(stock.root,option.root)
const cam=new T.PerspectiveCamera(8,1,.1,130)
const output=new Uint8Array(size*size*4)
const bounds={pos:0,bytes:0,triangles:0}
const g=option.proxy.geometry
bounds.pos=g.attributes.position.count
bounds.bytes=g.index.array.byteLength+Object.values(g.attributes).reduce((s,o)=>s+o.array.byteLength,0)
bounds.triangles=g.index.count/3
assert.ok(bounds.bytes<2097152&&bounds.triangles<=12000)
const rig=lighting(scene)
scene.environment=environment(renderer)
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.setClearColor(0x000000)
const center=vec(4.414,1.48,nose-22)
const near={position:center},far={position:center.clone().add(vec(99,0,0))}
const roll={view:'sunrise'}
const fixed={view:'sunrise',phase:.805,panels:12,racks:[],extension:1,extensionFin:1,tilt:0,bus:0,shade:90}
const errors=[]
renderer.debug.onShaderError=(gl,p,v,f)=>errors.push(gl.getShaderInfoLog(v)+' '+gl.getShaderInfoLog(f))
function grab(set,level){
  stock.root.visible=stock===set
  option.root.visible=option===set
  set.update(roll,level)
  renderer.render(scene,cam)
  assert.deepEqual(errors,[])
  assert.equal(gl.getError(),gl.NO_ERROR)
  gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,output)
  return new Uint8ClampedArray(invertRows(output,size,size))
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
const proof=createCanvas(size*3,size*a.length),paper=proof.getContext('2d')
const rows=[]
try{
 for(const [i,[distance,h,v]] of a.entries()){
   const az=h*Math.PI/180,el=v*Math.PI/180
   cam.position.set(Math.cos(az)*Math.cos(el),Math.sin(el),-Math.sin(az)*Math.cos(el)).multiplyScalar(distance).add(center)
   cam.lookAt(center)
   cam.fov=Math.atan(.5*span/distance)*360/Math.PI
   cam.updateProjectionMatrix()
   const light=mode==='train'?vec(.395,.179,-.901).normalize():vec(-.426,.71,-.56).normalize()
   firstLightRig(scene,renderer,rig,light,{up:vec(0,1,0)},.928,false,1)
   ship.adjust(fixed,11,1/60,light,.928)
   const full=grab(stock,near)
   const low=grab(stock,far)
   const revised=grab(option,far)
   assert.equal(renderer.info.render.calls,1)
   const base=score(full,revised,low),next=score(full,low,revised)
   rows.push({distance,h,v,base,next})
   ;[full,low,revised].forEach((pixels,j)=>paper.putImageData(new ImageData(pixels,size,size),j*size,i*size))
   console.log(distance,h,base.rmse,next.rmse,base.silhouette,next.silhouette)
 }
 option.update({view:'sunrise',cold:{selected:1,eye:0,extension:1,lever:1,loads:[4,4,4,4],offline:1,failed:-1}},far)
 assert.equal(option.proxy.visible,false)
 const total=key=>{
   const denom=rows.reduce((s,r)=>s+r[key].union,0)
   return Math.sqrt(rows.reduce((s,r)=>s+r[key].rmse**2*r[key].union,0)/denom)
 }
 const base=total('base'),revised=total('next')
 const change=1-revised/base
 await writeFile(dir+'/'+mode+'.png',proof.toBuffer('image/png'))
 await writeFile(dir+'/'+mode+'.json',JSON.stringify({mode,bounds,rows,base,revised,change},null,2))
 console.log('Summary',mode,bounds,base,revised,change)
 assert.ok(change>=.35&&rows.every(x=>x.next.rmse<x.base.rmse))
}finally{gl.finish();gl.destroy()}
