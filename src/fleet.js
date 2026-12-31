import * as T from 'three'
import {vec,flare} from './rig.js'
import {mix,ramp,rad} from './flight.js'
import {preludeShot,processionShot} from './procession.js'

export const endTime=28.9
export const shots=[5.55,11.23,17.3]
const normal=vec(-.887,.342,.402).normalize()
const right=vec(normal.z,0,-normal.x).normalize()
const up=normal.clone().cross(right).normalize()
// A cinematic formation. Angular positions are composed for the shot,
// not geodetic elements: the network map is the source of line-of-sight.
const procession=[
  [.57,.29,319],[.8,.36,455],[.91,.46,708],[.688,.414,859],
  [.32,.176,900],[.894,.238,1280],[.48,.373,1330],[.168,.25,1170],
  [.712,.153,1702],[.104,.398,1001]
]
const portraitPositions=[[.23,.315],[.76,.327],[.533,.217],[.712,.27],[.89,.413],[.206,.224],[.093,.37],[.826,.166],[.399,.309],[.44,.166]]
const wide=(aspect)=>Math.max(1,1.54/aspect)
function composition(aspect){
  const tall=aspect<.93,q=wide(aspect)
  const pivot=right.clone().multiplyScalar(tall?0:19.5).addScaledVector(up,tall?4.4:1.75)
  const eye=pivot.clone().addScaledVector(normal,99*(tall?q*.64:q))
  return {eye,pivot,tall}
}
function convoy(scene,sat,map,getLod){
  const count=10,root=new T.Group()
  scene.add(root)
  root.visible=false
  const mounts=[]
  const white=0xf7f7ec,silver=0xa3afba,graph=0x394653,gold=0xe69632
  const boxes=[],solar=[]
  function piece(batch,hue,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const pose=new T.Matrix4().compose(vec(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'ZXY')),vec(w,h,d))
    batch.push([pose,new T.Color(hue)])
  }
  piece(boxes,graph,0,0,.48,4.6,4.1,57.49)
  piece(boxes,gold,0,0,23.5,4.69,4.39,10.3)
  for(const s of [-1,1]){
    piece(boxes,silver,s*4.15,0,-9,.38,.65,44.8)
    for(let j=0;j<7;j++){
      const z=-28.38+6.46*j
      piece(boxes,silver,0,0,z,12.77,.55,.61)
      piece(solar,0xffffff,6.38*s,0,z,1,1,1,-.123,s<0?Math.PI:0,.159)
      piece(boxes,graph,2.51*s,-.32,z,1.7,2.64,4.98)
      piece(boxes,j===0?gold:white,s*2.55,1.78,z,1.41,1.33,5.47)
    }
    for(let j=0;j<8;j++){
      const z=-31.41+6.46*j
      piece(boxes,silver,15.374*s,s*1.436,z,18.16,.176,.115,0,0,.159)
    }
    piece(boxes,silver,24.44*s,2.888*s,-8.68,.253,.257,44.29,-.123)
    for(let j=0;j<3;j++){
      const z=16.66+4.34*j
      piece(boxes,silver,3.46*s,-.6,z,7,.4,.45)
      piece(boxes,white,9.06*s,-5.2,z,10.12,.18,4.05,0,0,-s*1.148)
    }
    piece(boxes,silver,s*2.1,0,28.4,1.94,2.3,4.85)
  }
  for(let k=0;k<7;k++)piece(boxes,white,0,.04,-28.38+6.46*k,5.86,5.29,5.6)
  piece(boxes,white,0,0,20,3.67,3.74,7.55)
  piece(boxes,silver,-2.18,4.9,6.65,.68,6.1,.68,.16,0,-.27)
  piece(boxes,white,-.94,7.39,8.5,.74,4.06,.74,1,0,.26)
  const batches=[]
  for(const [geo,mat,parts] of [
    [new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.37,metalness:.4}),boxes],
    [sat.arrays[0].obj.children[0].geometry,sat.arrays[0].obj.children[0].material,solar]
  ]){
    const body=new T.InstancedMesh(geo,mat,count*parts.length)
    body.frustumCulled=false
    batches.push({body,parts})
    root.add(body)
  }
  for(let i=0;i<count;i++){
    const f=flare(root,map,0xb2d7ff,14.32,0,0,0)
    const sun=flare(root,map,0xffbe71,28.67,0,0,0)
    mounts.push({f,sun})
  }
  let old='',total=0
  const matrix=new T.Matrix4(),tmp=new T.Matrix4()
  function set(d,aspect,visible){
    const lod=getLod()
    if(lod)lod.visible=visible
    root.visible=visible
    if(!visible)return
    const stamp=!!lod+' '+aspect+' '+d.map.built.join(',')
    if(stamp!==old){
      old=stamp
      const {eye,tall}=composition(aspect)
      total=Math.min(count,d.map.built.length-1)
      for(let i=0;i<count;i++){
        const {f,sun}=mounts[i]
        f.visible=sun.visible=i<total
        if(i>=total)continue
        let [x,y,depth]=procession[i]
        if(tall){
          ;[x,y]=portraitPositions[i]
          depth*=.97/aspect
        }
        if(lod)depth*=.426
        const span=depth*2*Math.tan(19*rad)
        const pos=eye.clone().addScaledVector(normal,-depth)
          .addScaledVector(right,(x-.5)*span*aspect).addScaledVector(up,(.5-y)*span)
        const attitude=new T.Quaternion().setFromEuler(new T.Euler(.07*Math.sin(i),.086*Math.cos(i*1.3),(.19+.12*Math.sin(i*2.47))))
        if(lod){
          attitude.setFromEuler(new T.Euler(.063-.036*Math.sin(i*.661),-.12+.0164*Math.cos(i),.573+.11*Math.cos(2.4*i),'YZX'))
          matrix.compose(pos,attitude,vec(1,1,1))
          f.position.set(0,1.991,-6.927).applyMatrix4(matrix)
          sun.position.set(-8.9,1.1,1.31).applyMatrix4(matrix)
          f.scale.setScalar(4.86);sun.scale.setScalar(8.77)
          lod.setMatrixAt(i,matrix)
          continue
        }
        matrix.compose(pos,attitude,vec(1,1,1))
        f.position.set(-2.4,.25,30.7).applyMatrix4(matrix)
        sun.position.set(-18,3.6,-15.9).applyMatrix4(matrix)
        for(const {body,parts} of batches)for(let j=0;j<parts.length;j++){
          const [pose,color]=parts[j]
          const id=i*parts.length+j
          body.setMatrixAt(id,tmp.multiplyMatrices(matrix,pose))
          body.setColorAt(id,color)
        }
      }
      if(lod){
        lod.count=total;lod.instanceMatrix.needsUpdate=true
      }
      for(const {body,parts} of batches){
        body.visible=!lod
        body.count=total*parts.length
        body.instanceMatrix.needsUpdate=true
        if(body.instanceColor)body.instanceColor.needsUpdate=true
      }
    }
    for(let i=0;i<total;i++){
      const {f,sun}=mounts[i]
      f.material.opacity=.35+.6*Math.sin(d.film*2+i)**4
      sun.material.opacity=.09+.59*Math.cos(d.film*.69+i*3.71)**10
    }
  }
  return set
}
export function finale(scene,sat,map,getLod=()=>null){
  const set=convoy(scene,sat,map,getLod)
  const pos=vec(),look=vec()
  return function(d,aspect){
    const t=d.film,opening=t<shots[0],pass=t>=shots[2]
    const premium=d.view==='film'&&!opening&&!!getLod()
    set(d,aspect,d.view==='film'&&pass&&!premium)
    if(d.view!=='film')return
    if(premium)return pass?processionShot(t,aspect):preludeShot(t,aspect)
    let day=1,roll=.16,level=.1,x=.55,sun=1
    const q=wide(aspect)
    if(opening){
      const k=ramp(0,6.2,t)
      pos.set(-.27+.69*k,.17-.29*k,1).setLength(mix(108,70,k)*Math.max(1,.96/aspect))
      look.set(0,0,0)
      level=-1.97;sun=0
    }else if(t<shots[1]){
      const k=ramp(4.7,12.5,t)
      look.set(4.12-4.21*k,.37,-28.91+.17*k)
      pos.set(2.35-1.56*k,.76+1.79*k,-4.45-7.35*k).multiplyScalar(Math.max(1,.97/aspect)).add(look)
      day=.08+.18*k
      level=.01-.26*k;roll=-.23;sun=.24
    }else if(!pass){
      const k=ramp(9.81,18.3,t)
      look.set(-.33,4.05,8.24-12.39*k)
      pos.set(18.2-k*4.64,5.45+7.37*k,6.33+3.55*k).multiplyScalar(Math.max(1,.95/aspect)).add(look)
      day=.22+.36*k
      level=.325-.21*k;roll=.225;sun=.56
    }else{
      const {eye,pivot,tall}=composition(aspect)
      const k=ramp(shots[2]-2,27.8,t)
      const e=ramp(shots[2],endTime,t)
      pos.copy(eye).addScaledVector(normal,-(1-k)*42*Math.min(1.6,q)).addScaledVector(right,6.5*(1-e))
      look.copy(pivot).addScaledVector(right,(tall?8:12)*(1-k)).addScaledVector(up,(1-k)*2)
      x=tall?.29:.895*aspect*.61
      day=.38+.62*ramp(17.1,22.54,t)
      level=(tall?.14:.165)+.158*(1-e)
      roll=.186-.08*e
      sun=.63+.59*ramp(18,22.4,t)
    }
    return {pos,look,opening,sky:{roll,level,x,sun},day}
  }
}

