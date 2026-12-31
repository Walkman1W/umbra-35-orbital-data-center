import * as T from 'three'
import {CPU} from './berth.js'

// The shipyard changes the equipment on the truss without altering the
// forward docking collar. Preserve that portion of the original atlas.
export function equipmentTags(rig,shell,makeCanvas){
  const original=shell.children.find(o=>o.name.startsWith('Flight markings'))
  if(!original)return null
  const forward=original.clone()
  forward.geometry=original.geometry.clone()
  forward.geometry.setDrawRange(28*6,forward.geometry.index.count-28*6)
  forward.name='Port and aft markings'
  forward.raycast=()=>{}
  rig.add(forward)
  const canvas=makeCanvas?makeCanvas(1024,1024):document.createElement('canvas')
  canvas.width=canvas.height=1024
  const ctx=canvas.getContext('2d')
  const ink='#1b2631'
  function stamp(i){
    const cpu=i<7,n=i%7
    ctx.save()
    ctx.translate(0,i*72)
    ctx.fillStyle=ink
    ctx.fillRect(7,5,1010,3);ctx.fillRect(7,11,102,56)
    ctx.fillStyle=cpu?'#fa7521':'#246590'
    ctx.fillRect(10,57,96,8)
    ctx.fillStyle='#fcfbf3';ctx.font='bold 49px Arial, sans-serif'
    ctx.fillText(cpu?'IT':'DC',26,51,72)
    ctx.fillStyle=ink
    ctx.font='bold 53px Arial, sans-serif'
    ctx.fillText(cpu?'COMPUTE':'STORAGE',124,60,298)
    ctx.fillRect(436,16,3,46)
    ctx.font='bold 26px Arial, sans-serif'
    ctx.fillText('ORBITAL SYSTEMS',457,37,272)
    ctx.fillText('SERIES 35    /    '+(n+301),457,63,269)
    let x=740
    for(let j=0;j<32;j++){
      const w=2+(17+3*j+31*n)%7
      ctx.fillRect(x,17,w,44);x+=w+2
    }
    ctx.restore()
  }
  for(let i=0;i<14;i++)stamp(i)
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
  const geo=new T.BufferGeometry(),points=new T.BufferAttribute(new Float32Array(14*4*3),3)
  const uv=new T.BufferAttribute(new Float32Array(14*4*2),2)
  geo.setAttribute('position',points);geo.setAttribute('uv',uv)
  const indices=[],normals=[]
  for(let i=0;i<14;i++){
    const j=i*4
    indices.push(j,j+1,j+2,j+2,j+1,j+3)
    for(let k=0;k<4;k++)normals.push(i%2?1:-1,0,0)
  }
  geo.setIndex(indices)
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  const tag=new T.Mesh(geo,new T.MeshStandardMaterial({map:tex,alphaTest:.18,metalness:.26,roughness:.539,
    side:T.FrontSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
  tag.name='Service plates'
  tag.frustumCulled=false;tag.raycast=()=>{}
  tag.receiveShadow=true
  rig.add(tag)
  let j=0
  return {
    bare(value){
      const n=value?6:forward.geometry.index.count-28*6
      forward.geometry.setDrawRange(forward.geometry.index.count-n,n)
    },
    begin(){j=0},
    add(i,unit,height,z,yaw=0,x=0){
      const offset=(unit===CPU?i:7+i)*72
      for(const s of [-1,1]){
        for(let v=0;v<2;v++)for(let u=0;u<2;u++){
          const dx=s*3.709,dz=-.144-(u-.5)*s*1.926
          points.setXYZ(j,x+dx*Math.cos(yaw)+dz*Math.sin(yaw),3.209+height+.244*(v-.5),z+dz*Math.cos(yaw)-dx*Math.sin(yaw))
          uv.setXY(j++,u,1-(offset+(1-v)*71)/1024)
        }
      }
    },
    commit(){
      geo.setDrawRange(0,j*1.5)
      points.needsUpdate=uv.needsUpdate=true
    }
  }
}
