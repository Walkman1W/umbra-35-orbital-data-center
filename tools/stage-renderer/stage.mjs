import {shadowCache,shadowKey} from '../../src/shadows.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import gles from 'node-gles-webgl2'
import {loadImage,createCanvas,ImageData} from '@napi-rs/canvas'
import {readFile} from 'node:fs/promises'
import {firstLight} from '../../src/firstlight.js'
import {lightMap} from '../../src/rig.js'
import {skyDome,dawnActuators,solarDisc} from '../../src/horizon.js'
import {dawnFrame,dawnShot} from '../../src/shots.js'
import {environment,lighting,firstLightRig,incidentMeter} from '../../src/lighting.js'
import {filmLens} from '../../src/glare.js'

// Windowless EGL pbuffer. This does not launch a browser or depend on the
// player's device scale, the desktop, any document, or the operating UI.
export function invertRows(bytes,width,height){
  const row=4*width,temp=new Uint8Array(row)
  for(let i=0;i<height>>1;i++){
    const a=i*row,b=(height-1-i)*row
    temp.set(bytes.subarray(a,a+row))
    bytes.copyWithin(a,b,b+row)
    bytes.set(temp,b)
  }
  return bytes
}
export function pixels(canvas,base=null){
  const {width,height}=canvas
  const data=canvas.getContext('2d').getImageData(0,0,width,height)
  const rgba=invertRows(new Uint8Array(data.data.buffer,data.data.byteOffset,data.data.byteLength),width,height)
  const t=new T.DataTexture(rgba,width,height,T.RGBAFormat)
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
  t.anisotropy=base?.anisotropy||4
  t.generateMipmaps=true
  t.colorSpace=base?.colorSpace??T.NoColorSpace
  t.needsUpdate=true
  return t
}
export const getModel=async name=>{
  const bytes=await readFile(new URL('../../public/models/'+name+'.glb',import.meta.url))
  const root=(await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene
  root.traverse(m=>{if(m.isMesh)m.castShadow=m.receiveShadow=true})
  return root
}
export async function getPlate(name){
  const img=await loadImage(await readFile(new URL('../../public/earth/'+name+(name==='coast'||name==='pacific'||name==='basalt'||name==='polyimide'||name==='ceramic'?'.png':'.jpg'),import.meta.url)))
  const canvas=createCanvas(img.width,img.height)
  canvas.getContext('2d').drawImage(img,0,0)
  const value=pixels(canvas)
  if(name==='lights'||name==='world'||name==='clouds')value.wrapS=T.RepeatWrapping
  return {value}
}
// ANGLE's Node addon exposes GLuint names. Three.js keys its draw-buffer
// state by WebGLFramebuffer object (WeakMap), as in the browser.
export function webGLHandles(native){
  const frames=new Map()
  const api={
    createFramebuffer(){
      const id=native.createFramebuffer()
      if(!id)return null
      const handle={id}
      frames.set(id,handle)
      return handle
    },
    bindFramebuffer:(target,fb)=>native.bindFramebuffer(target,fb?.id??fb??0),
    deleteFramebuffer(fb){
      if(!fb)return
      frames.delete(fb.id)
      return native.deleteFramebuffer(fb.id)
    },
    isFramebuffer:fb=>native.isFramebuffer(fb?.id??0),
    getParameter(p){
      const value=native.getParameter(p)
      if(p===native.FRAMEBUFFER_BINDING||p===native.READ_FRAMEBUFFER_BINDING)return frames.get(value)||null
      return value
    }
  }
  return new Proxy(api,{get(obj,key){
    if(key in obj)return obj[key]
    const value=native[key]
    return obj[key]=typeof value==='function'?value.bind(native):value
  }})
}
export function framebuffer(width,height){
  const gl=webGLHandles(gles.createWebGLRenderingContext({width,height,majorVersion:3,minorVersion:0}))
  console.log(gl.getParameter(gl.VERSION),gl.getParameter(gl.RENDERER))
  const canvas={width,height,style:{},addEventListener(){},removeEventListener(){},setAttribute(){}}
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:false})
  return {renderer,gl}
}
export async function stage({width=1280,height=720,quality=2}={}){
  const start=performance.now()
  const {renderer,gl}=framebuffer(width,height)
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.setClearColor(0x02050c)
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  const aspect=width/height
  const cam=new T.PerspectiveCamera(38,aspect,.21,3000),scene=new T.Scene()
  const [surfaceMap,cityMap,weatherMap,world,lights,clouds,strata,model,arm,sheet,ceramic]=await Promise.all([
    ...['day','night','weather','world','lights','clouds','strata'].map(getPlate),getModel('sunrise'),getModel('arm'),getPlate('polyimide'),getPlate('ceramic')
  ])
  const regional={surfaceMap,cityMap,weatherMap,day:{value:1},drift:{value:new T.Vector2()}}
  const horizon=skyDome(scene,cam,renderer,regional,{world,lights,clouds,strata})
  horizon.mesh.visible=true
  const rig=lighting(scene)
  scene.environment=environment(renderer)
  const {shadow}=rig.sun
  const scale=[1024,2048,3072][quality]
  shadow.mapSize.set(scale,scale)
  Object.assign(shadow.camera,{left:-48,right:48,top:48,bottom:-48,near:5,far:282})
  shadow.camera.updateProjectionMatrix()
  const tex=lightMap(false,createCanvas)
  const hero=firstLight(scene,model,arm,pixels(tex.image,tex),regional,createCanvas,null,sheet.value,ceramic.value)
  hero.root.traverse(o=>{
    if(o.material?.map?.isCanvasTexture)o.material.map=pixels(o.material.map.image,o.material.map)
  })
  const lens=quality>0?filmLens(renderer):null
  const buffer=new Uint8Array(4*width*height)
  const startUp=performance.now()-start
  const firstErrors=[]
  const requireDepth=shadowCache()
  renderer.debug.onShaderError=(gl,p,v,f)=>{
    firstErrors.push([gl.getProgramInfoLog(p),gl.getShaderInfoLog(v),gl.getShaderInfoLog(f)].join(' '))
  }
  function render({camera='vista',phase=.805,pose=null,reference=null,gears=null,exposure=1,halo=1,roll=0,time=phase*30,motion=false,refreshShadow=true,offsetY=0,offsetX=0,restart=null}={}){
    const view=pose||dawnShot(camera,aspect,motion?phase:null)
    cam.position.copy(view.pos);cam.lookAt(view.look);cam.fov=view.fov
    cam.setViewOffset(width,height,offsetX,offsetY,width,height)
    cam.updateMatrixWorld(true)
    const {frame,azimuth}=reference||dawnFrame(false,aspect,roll)
    const direction=horizon.set(frame,azimuth,phase,quality,{sun:halo})
    const sunlight=solarDisc(phase)
    firstLightRig(scene,renderer,rig,direction,frame,sunlight,false,exposure*incidentMeter(cam,direction,sunlight))
    const state={view:'sunrise',focus:camera,quality,phase,panels:12,racks:[],restart,...dawnActuators(phase),...gears}
    const changed=hero.adjust(state,time,1/24,direction,sunlight)
    const update=requireDepth(state.view,sunlight>0,shadowKey(state,direction),changed,!!rig.sun.shadow.map)
    if(refreshShadow==='eligible')refreshShadow=update
    renderer.shadowMap.autoUpdate=false
    renderer.shadowMap.needsUpdate=refreshShadow
    if(lens)lens.render(scene,cam,quality,direction,sunlight,halo)
    else renderer.render(scene,cam)
    if(firstErrors.length)throw Error(firstErrors[0])
    const err=gl.getError()
    if(err!==gl.NO_ERROR)throw Error('GL error '+err)
    return refreshShadow
  }
  function read(){
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
    return invertRows(buffer,width,height)
  }
  const toImage=(rgba,kind='png')=>{
    const dest=createCanvas(width,height)
    const src=new ImageData(new Uint8ClampedArray(rgba.buffer,rgba.byteOffset,rgba.byteLength),width,height)
    dest.getContext('2d').putImageData(src,0,0)
    return kind==='png'?dest.toBuffer('image/png'):dest.toBuffer('image/jpeg',97)
  }
  function release(){
    gl.finish()
    lens?.release()
    gl.destroy()
  }
  return {renderer,render,read,toImage,release,gl,startUp,scene,cam,hero,rig,lens,horizon}
}
