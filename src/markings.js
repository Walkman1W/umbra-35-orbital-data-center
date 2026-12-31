import * as T from 'three'
import {vec} from './rig.js'

// Shared stencil atlas. All plates are positioned in the local metre frame
// of the berth, so the marks keep their scale and perspective at any zoom.
export function markings(parent,makeCanvas){
  if(!makeCanvas&&typeof document==='undefined')return
  const canvas=makeCanvas?makeCanvas(2048,1024):document.createElement('canvas')
  const S=256,W=8,H=4
  canvas.width=S*W;canvas.height=S*H
  const c=canvas.getContext('2d')
  const ink='#15202b',paint='#ee7126',white='#f7f1da'
  function line(str,x,y,h,w,color=ink){
    c.fillStyle=color;c.font='bold '+h+'px Arial, sans-serif'
    c.fillText(str,x,y,w)
  }
  function block(x,y,w,h,color=ink){
    c.fillStyle=color;c.fillRect(x,y,w,h)
  }
  function stamp(i,draw){
    c.save();c.translate(i%W*S,Math.floor(i/W)*S)
    draw();c.restore()
  }
  function scan(x,y,n,height){
    for(let j=0;j<11;j++){
      const w=(n*17+j*5)%4+1
      block(x,y,w,height);x+=w+2
    }
  }
  const ids=['PWR','HPC','HPC','MEM','HPC','BUS','OPT']
  for(let i=0;i<7;i++){
    stamp(i,()=>{
      block(5,32,246,9)
      block(5,50,74,168,ink)
      block(5,198,74,20,[paint,'#347693','#347693',paint,'#347693','#b48636','#14665c'][i])
      line('0'+(i+1),10,177,136,64,white)
      line('U35',90,185,154,69)
      block(166,55,2,143)
      line(ids[i],178,143,117,64)
      scan(178,161,12+i,39);block(230,161,12,39)
    })
  }
  for(let i=0;i<16;i++){
    stamp(8+i,()=>{
      // Plates are read upright when approaching the hatch from +Z.
      // The captain's key plate at ten o'clock carries the station ID.
      if(i>4&&i<=12){c.translate(S,S);c.rotate(Math.PI)}
      if(i===6){
        block(7,25,230,10)
        line('35',8,199,202,232)
        block(105,46,4,155,'#dfddd1')
        block(12,215,165,11,paint);block(188,215,51,11)
        return
      }
      block(16,20,185,9);block(16,37,22,52,paint)
      line('PORT  /  A',47,80,49,173)
      line((i+1).toString().padStart(2,'0'),11,194,132,174)
      block(13,208,191,5)
      line('U35   LOCK',17,237,22,160)
      scan(165,117,i,43)
    })
  }
  stamp(24,()=>{
    block(8,24,240,208);line('U 3 5',16,172,123,222,white)
    block(24,192,201,15,paint)
  })
  stamp(25,()=>{
    block(8,24,240,208,paint);line('AIR',27,118,84,204);line('LOCK',27,205,84,204)
  })
  stamp(26,()=>{
    for(let i=0;i<4;i++){
      c.beginPath();c.moveTo(13+i*59,193);c.lineTo(32+i*59,62);c.lineTo(57+i*59,62);c.lineTo(38+i*59,193);c.fillStyle=paint;c.fill()
    }
  })
  stamp(27,()=>{
    line('U M B R A',8,141,103,240,ink)
    block(10,159,238,31,paint);block(10,198,238,7,ink)
  })
  stamp(28,()=>{
    block(36,14,186,12)
    line('35',37,213,214,185)
  })
  const vertices=[],uv=[],index=[]
  function plate(tile,center,right,up){
    const id=vertices.length/3
    for(const [i,j] of [[0,0],[1,0],[1,1],[0,1]]){
      const p=center.clone().addScaledVector(right,i-.5).addScaledVector(up,j-.5)
      vertices.push(...p.toArray())
      uv.push((tile%W+.01+.98*i)/W,1-(Math.floor(tile/W)+.99-.98*j)/H)
    }
    index.push(id,id+1,id+2,id,id+2,id+3)
  }
  for(let j=0;j<7;j++)for(const s of [-1,1]){
    const z=-7.04-7.48*j
    plate(j,vec(s*3.807,2.219,z-.018),vec(0,0,-1.384*s),vec(0,.351,0))
    plate(27,vec(s*1.29,3.49,z-.865),vec(-1.294,0,0),vec(0,0,.427))
  }
  for(let j=0;j<16;j++){
    const a=Math.PI*j/8-.028,cs=Math.cos(a),sn=Math.sin(a)
    const center=vec(4.722*cs,4.722*sn,.343)
    plate(8+j,center,vec(.311*cs,.311*sn,0),vec(-.313*sn,.313*cs,0))
  }
  for(const s of [-1,1]){
    plate(s===-1?24:25,vec(.493*s,-.65,-5.604),vec(.461,0,0),vec(0,.286,0))
    plate(26,vec(.493*s,-.211,-5.696),vec(.438,0,0),vec(0,.176,0))
  }
  const aftIndex=vertices.length/3
  plate(28,vec(0,1.261,-59.866),vec(-.389,0,0),vec(0,.284,0))
  const atlas=new T.CanvasTexture(canvas)
  atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=8
  const mat=new T.MeshStandardMaterial({map:atlas,transparent:true,depthWrite:false,roughness:.61,
    metalness:.22,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(index);geo.computeVertexNormals()
  const object=new T.Mesh(geo,mat)
  object.name='Flight markings · U35';object.receiveShadow=true
  object.raycast=()=>{}
  parent.add(object)
  return roll=>{
     const co=Math.cos(roll),si=Math.sin(roll)
     const p=geo.attributes.position
     for(let i=aftIndex;i<aftIndex+4;i++){
       const x=vertices[3*i],y=vertices[3*i+1]
       p.setXY(i,co*x-si*y,si*x+co*y)
     }
     p.needsUpdate=true
  }
}

// One tile per flight call sign. UV ranges follow the two 45° flats of each
// replaceable ceramic cartridge, so lettering does not stay screen-upright.
export function callSign(root,makeCanvas){
  if(!makeCanvas&&typeof document==='undefined')return ()=>{}
  const ab='UABCDEFGHJK',cols=4,rows=3
  const w=256,h=96
  const canvas=makeCanvas?makeCanvas(w*cols,h*rows):document.createElement('canvas')
  canvas.width=w*cols;canvas.height=h*rows
  const c=canvas.getContext('2d')
  for(let i=0;i<ab.length;i++){
    c.save()
    c.translate(i%cols*w,Math.floor(i/cols)*h)
    c.fillStyle='#242837';c.font='bold 74px Arial, sans-serif'
    c.fillText(ab[i],14,72,62)
    c.fillStyle='#cb5c21';c.fillRect(81,20,7,55)
    c.fillStyle='#242837';c.font='bold 29px Arial, sans-serif'
    c.fillText('KITE  35',99,42,143)
    for(let x=99;x<231;x+=4){
      const s=Math.floor(((x+i*7)**2%67)/23)
      c.fillRect(x,52,s+1,20)
    }
    c.restore()
  }
  const atlas=new T.CanvasTexture(canvas)
  atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4
  const mesh=new T.BufferGeometry()
  const vertices=[],indices=[],uv=[]
  for(const z of [4.684-4.046/3,-3.084+4.282/3])for(const s of [-1,1]){
    const center=vec(1.363*s*Math.SQRT1_2,1.363*Math.SQRT1_2,z)
    const right=vec(0,0,-s*1.006)
    const up=vec(-s,1,0).setLength(.371)
    const n=vertices.length/3
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      vertices.push(...center.clone().addScaledVector(right,u-.5).addScaledVector(up,v-.5).toArray())
      uv.push(u/cols,1-(1-v)/rows)
    }
    indices.push(n,n+1,n+2,n,n+2,n+3)
  }
  mesh.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2));mesh.setIndex(indices)
  mesh.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({map:atlas,depthWrite:false,transparent:true,
    roughness:.57,metalness:.12,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  const badge=new T.Mesh(mesh,mat)
  badge.receiveShadow=true;badge.visible=false
  badge.name='KITE | flight number'
  badge.raycast=()=>{}
  root.add(badge)
  const attr=mesh.attributes.uv
  return id=>{
    badge.visible=id>0&&id<ab.length
    if(!badge.visible)return
    // Offset the geometry's local atlas coordinates. The studio may
    // replace the canvas with a pixel texture before this runs.
    for(let j=0;j<attr.count;j++)attr.setXY(j,uv[2*j]+id%cols/cols,uv[2*j+1]-Math.floor(id/cols)/rows)
    attr.needsUpdate=true
  }
}
