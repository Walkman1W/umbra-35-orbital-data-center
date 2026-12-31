import {framebuffer,pixels,invertRows,getModel,getPlate} from './stage.mjs'
import {director} from '../../src/director.js'
import {createCanvas,ImageData} from '@napi-rs/canvas'
import {writeFile} from 'node:fs/promises'

// Production scene graph and cameras rendered into an ANGLE pbuffer.
// The game never imports the studio. Set scene view through a read callback.
export async function stageGame({width,height,read,clean=false}){
  const {renderer,gl}=framebuffer(width,height)
  const canvas=renderer.domElement
  const host={clientWidth:width,clientHeight:height,appendChild(){},style:{}}
  const size=4*width*height
  const frame=new Uint8Array(size)
  const dest=createCanvas(width,height)
  const raster=dest.getContext('2d')
  const metrics=[]
  const fault=[]
  const objects={}
  const names=['day','night','weather','world','lights','clouds','strata','coast','polyimide','ceramic']
  if(read().echo||read().preview?.arc)names.push('pacific','basalt')
  const plates=Object.fromEntries(await Promise.all(names.map(async name=>[name,(await getPlate(name)).value])))
  const world={world:{value:plates.world},lights:{value:plates.lights},clouds:{value:plates.clouds},strata:{value:plates.strata}}
  const surface={
    renderer,scale:1,clean,model:getModel,createCanvas,plates,world,label:()=>null,
    metrics:(now,d,calls,triangles,hdr)=>{metrics.push({now,view:d.view,calls,triangles,hdr})},
    assembled(scene,cam,controls,flagship){
      const atlas=new Map()
      scene.traverse(o=>{
        const mats=Array.isArray(o.material)?o.material:[o.material]
        for(const m of mats){
          const tex=m?.map
          if(!tex?.isCanvasTexture)continue
          if(!atlas.has(tex))atlas.set(tex,pixels(tex.image,tex))
          m.map=atlas.get(tex)
        }
      })
      Object.assign(objects,{scene,cam,controls,flagship})
    }
  }
  renderer.debug.onShaderError=(gl,p,v,f)=>{
    fault.push([gl.getProgramInfoLog(p),gl.getShaderInfoLog(v),gl.getShaderInfoLog(f)].join(' '))
  }
  let engine
  await new Promise((resolve,reject)=>{
    engine=director(host,read,()=>{},ok=>ok?resolve():reject(Error('Could not load rig')),null,surface)
  })
  let time=0
  function render(seconds=.1,fit=false,job){
    if(fit)engine.fit(true)
    time+=seconds*1000
    engine.render(time,seconds,job)
    const err=gl.getError()
    if(fault.length||err!==gl.NO_ERROR)throw Error('GL '+err+' '+fault.join('\n'))
    if(canvas.width!==width||canvas.height!==height)throw Error('Canvas dimension mismatch')
    return metrics.at(-1)
  }
  function readback(){
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,frame)
    return invertRows(frame,width,height)
  }
  async function capture(name,quality=96){
    const v=readback()
    raster.putImageData(new ImageData(new Uint8ClampedArray(v.buffer,v.byteOffset,v.byteLength),width,height),0,0)
    const png=name.endsWith('.png')
    return writeFile(name,png?dest.toBuffer('image/png'):dest.toBuffer('image/jpeg',quality))
  }
  function release(){gl.finish();gl.destroy()}
  return {render,engine,metrics,objects,readback,capture,release,surface}
}
