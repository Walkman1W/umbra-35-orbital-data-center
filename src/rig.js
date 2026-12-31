import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import {bound,mix,aligned} from './flight.js'
import {manipulator} from './seating.js'

export const vec=(...xyz)=>new T.Vector3(...xyz)
const up=vec(0,1,0)
export const asset=(key,path)=>window.orbitAssets?.[key]||'./'+path
export const model=async name=>{
  const file=asset(name,'models/'+name+'.glb')
  let data
  if(file.startsWith('data:')){
    const bytes=atob(file.slice(file.indexOf(',')+1))
    const array=new Uint8Array(bytes.length)
    for(let i=0;i<bytes.length;i++)array[i]=bytes.charCodeAt(i)
    data=array.buffer
  }else data=await (await fetch(file)).arrayBuffer()
  const root=(await new GLTFLoader().parseAsync(data,'')).scene
  root.traverse(m=>{if(m.isMesh)m.castShadow=m.receiveShadow=true})
  return root
}
export function lightMap(smoke=false,makeCanvas=()=>document.createElement('canvas')){
  let canvas=makeCanvas(256,256)
  canvas.width=canvas.height=256
  let ctx=canvas.getContext('2d')
  const g=ctx.createRadialGradient(128,128,0,128,128,128)
  for(let [t,a] of smoke?[[0,.98],[.29,.78],[.55,.38],[.85,.11],[1,0]]:[[0,1],[.035,.95],[.13,.42],[.26,.11],[.58,.024],[1,0]]){
    g.addColorStop(t,'rgba(255,255,255,'+a+')')
  }
  ctx.fillStyle=g
  ctx.fillRect(0,0,256,256)
  if(smoke){
    const px=ctx.getImageData(0,0,256,256)
    for(let i=0;i<px.data.length;i+=4){
      const x=(i/4)%256,y=Math.floor(i/1024)
      const a=.64+.18*Math.sin(.056*x+.75*Math.sin(y*.12))+.06*Math.sin(x*.17+y*.14)+Math.random()*.12
      px.data[i+3]*=a
    }
    ctx.putImageData(px,0,0)
  }
  return new T.CanvasTexture(canvas)
}
export function flare(parent,map,color,radius,x,y,z){
  const sprite=new T.Sprite(new T.SpriteMaterial({map,color,blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false}))
  sprite.scale.setScalar(radius)
  sprite.position.set(x,y,z)
  parent.add(sprite)
  return sprite
}
const slots=[10.38,3.92,-2.54]
const base=vec(-3.35,3.47,3.92)
const colors={ai:0xff6712,cell:0x62c6ee,cool:0x27d7ac,laser:0xb183f7,solar:0xffbc2b}
// A pole vector fixes the elbow plane so neither joint flips as the target passes the bus.
export function elbow(a,b){
  const dir=b.clone().sub(a)
  const d=dir.length()
  dir.normalize()
  const along=(6.25**2-6.2**2+d*d)/(2*d)
  const pole=up.clone().addScaledVector(dir,-dir.y).normalize()
  return a.clone().addScaledVector(dir,along).addScaledVector(pole,Math.sqrt(Math.max(0,6.25**2-along**2)))
}
export function fitArm(station,src,map){
  const pick=n=>src.getObjectByName(n)
  const mount=new T.Group()
  mount.name='U35 | service manipulator'
  station.add(mount)
  mount.add(src)
  const a=pick('SparA'),b=pick('SparB'),p=pick('Pedestal')
  const hand=pick('Chuck'),jaws=[pick('JawL'),pick('JawR')]
  const socket=pick('Socket'),crate=pick('Crate')
  // Reuse the measured container, keep the bolt-on hardware independent of
  // the socket so it moves with the cartridge, including during capture.
  const kits={cell:pick('CellKit'),cool:pick('PumpKit'),laser:pick('LinkKit'),solar:pick('SunKit')}
  for(const o of Object.values(kits))o.removeFromParent()
  const racks=[],lights=[]
  p.position.copy(base)
  for(let j=0;j<3;j++){
    const s=j?socket.clone():socket
    const c=j?crate.clone():crate
    mount.add(s,c)
    s.position.set(0,2.96,slots[j])
    s.traverse(n=>{n.userData={system:'arm',slot:j}})
    const lines=[]
    c.traverse(n=>{
      if(n.material?.name.startsWith('Rescue')){
        n.material=n.material.clone()
        lines.push(n.material)
      }
      n.userData={system:'arm',slot:j}
    })
    const extra=Object.entries(kits).map(([type,src])=>{
      const addon=src.clone()
      c.add(addon)
      addon.traverse(n=>{n.userData={system:'arm',slot:j}})
      return {type,addon}
    })
    racks.push({s,c,lines,extra})
    lights.push([-1,1].map(t=>flare(mount,map,0x5ceaff,1.16,t*1.9,3.31,slots[j]+1.2)))
  }
  mount.traverse(m=>{if(!m.userData.system)m.userData.system='arm'})
  const shine=flare(mount,map,0x6af3ff,1.85,0,0,0)
  const spot=new T.PointLight(0x82dfff,0,6,1.65)
  mount.add(spot)
  const dash=new T.Group()
  mount.add(dash)
  const ringMat=new T.MeshBasicMaterial({color:0xffad57,toneMapped:false})
  for(let i=0;i<4;i++){
    const piece=new T.Mesh(new T.TorusGeometry(1.59,.024,5,24,1.03),ringMat)
    piece.rotation.set(-Math.PI/2,0,i*Math.PI/2+.29)
    dash.add(piece)
  }
  const guide=new T.Line(new T.BufferGeometry().setFromPoints([vec(0,0,0),vec(0,1,0)]),new T.LineDashedMaterial({color:0xffb469,dashSize:.15,gapSize:.09,transparent:true,opacity:.89}))
  guide.computeLineDistances()
  mount.add(guide)
  const pose=(obj,start,end)=>{
    obj.position.copy(start)
    const y=end.clone().sub(start).normalize()
    const z=end.clone().sub(base).cross(y)
    // Local +Z is the bearing axis, parallel for both booms.
    z.copy(armAxis)
    const x=y.clone().cross(z).normalize()
    obj.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
  }
  const armAxis=vec(0,0,1)
  let prev=-1
  let aim=vec(1.35,6.95,10.38),angle=0,lastSlot=-1
  return (d,t,dt)=>{
    const op=d.view==='arm'?d.arm:null
    const {which,holds:holding,slot:at,u,x,y,z,drop,release,angle:targetYaw}=manipulator(op)
    const easing=d.preview||op?.slide||op?.locked||d.reduce||d.armEye?1:1-Math.exp(-dt*14)
    const point=vec(x,y,z)
    if(prev<0||lastSlot!==which&&holding){
      aim.copy(point)
      angle=targetYaw
    }
    prev=t;lastSlot=which
    aim.lerp(point,easing)
    angle=mix(angle,targetYaw,easing)
    if(drop>.995)aim.y=point.y
    const E=elbow(base,aim)
    armAxis.copy(aim).sub(base).cross(up).normalize()
    pose(a,base,E)
    pose(b,E,aim)
    hand.position.copy(aim)
    hand.rotation.y=angle
    jaws.forEach((j,i)=>{
      j.rotation.y=angle
      j.position.copy(aim).add(vec((i*2-1)*(holding?release*.244:.17),0,0).applyAxisAngle(up,angle))
    })
    dash.visible=guide.visible=holding&&u===0&&!op.slide&&!d.armEye
    if(holding){
      dash.position.set(0,3.37,at)
      dash.rotation.y=t*.2
      guide.position.set(aim.x,3.37,aim.z)
      guide.scale.y=aim.y-3.37-2.8
      guide.material.scale=guide.scale.y
      ringMat.color.setHex(aligned(op)?0x6df1d5:0xffaa62)
      guide.material.color.copy(ringMat.color)
    }
    shine.position.set(aim.x,aim.y-.74,aim.z+.415)
    shine.material.opacity=holding?.7:.14
    spot.position.copy(aim).y-=1.4
    spot.intensity=holding?3+12*Math.sin(drop*Math.PI):0
    const items=d.racks
    for(const [j,{c,lines,extra}] of racks.entries()){
      const carried=holding&&which===j
      const type=carried?op.item:items[j]
      c.visible=!!type
      for(const k of extra)k.addon.visible=k.type===type
      c.position.set(0,3.125,slots[j])
      c.rotation.y=0
      if(carried&&release<.99){
        c.position.copy(aim)
        c.position.y-=2.8
        c.rotation.y=angle
      }
      for(const m of lines)m.color.setHex(colors[type]||colors.ai)
      for(const l of lights[j]){
        l.material.color.setHex(carried?ringMat.color.getHex():(colors[type]||0x658096))
        l.material.opacity=carried?.68+.25*Math.cos(t*6):type?.44:.08
      }
    }
  }
}
