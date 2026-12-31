import * as T from 'three'
import {vec,elbow,flare} from './rig.js'
import {manipulator,armStations,anchor,jawAngle,trackOffset} from './seating.js'
import {aligned,ramp} from './flight.js'
import {reference} from './horizon.js'

const up=vec(0,1,0)
const sockets=armStations.map(z=>vec(0,2.96,z))
const A=vec(...anchor)
const jigs=['Payload','Anvil','Index','Drive','HookL','HookR','Trunnion','Dog','Track']
const options={cell:'CellKit',cool:'PumpKit',laser:'LinkKit',solar:'SunKit'}

// Actuated head. Combine the material slots once, retain per-slot transforms
// for every moving assembly, including claws, dogs and the four hardware kits.
export function grappleRig(station,arm,detail,map,skin,packPart){
 const body=new T.Group()
 body.name='Manipulator | CM-07'
 station.add(body)
 const vector=new T.Vector3(),align=new T.Matrix4(),mat=new T.Matrix4()
 const root=new T.Matrix4(),base=new T.Matrix4(),tip=new T.Matrix4(),bearing=new T.Matrix4()
 const batch=new Map()
 for(const name of [...jigs,'SparA','SparB','Pedestal','Socket',...Object.values(options)]){
   const src=(jigs.includes(name)?detail:arm).getObjectByName(name)
   const geometry=packPart(src)
   const total=name==='Dog'?12: ['Socket','Anvil','Payload','Track',...Object.values(options)].includes(name)?3:1
   const status=new T.InstancedBufferAttribute(new Float32Array(total*2).fill(1),2)
   geometry.setAttribute('status',status)
   const unit=new T.InstancedMesh(geometry,skin,total)
   unit.name='Pallet / '+name
   unit.userData.system='arm'
   unit.userData.slots=new Int8Array(total).fill(-1)
   unit.castShadow=unit.receiveShadow=true
   unit.frustumCulled=false
   unit.count=0
   batch.set(name,{unit,status})
   body.add(unit)
 }
 function put(key,m,slot=-1,state=1,tint=1){
   const {unit,status}=batch.get(key)
   const i=unit.count++
   unit.setMatrixAt(i,m)
   status.setXY(i,state,tint)
   unit.userData.slots[i]=slot
 }
 function segment(key,start,end,axis){
   const y=end.clone().sub(start).normalize()
   const x=y.clone().cross(axis).normalize()
   mat.makeBasis(x,y,axis)
   put(key,mat.setPosition(start))
   return mat
 }
 const dash=new T.Group()
 const ringMat=new T.MeshBasicMaterial({color:0xffad57,toneMapped:false})
 for(let i=0;i<4;i++){
   const piece=new T.Mesh(new T.TorusGeometry(1.57,.019,5,28,1.14),ringMat)
   piece.rotation.set(-Math.PI/2,0,i*Math.PI/2+.215)
   dash.add(piece)
 }
 const guide=new T.Line(new T.BufferGeometry().setFromPoints([vec(),vec(0,1,0)]),
    new T.LineDashedMaterial({color:0xffb469,dashSize:.15,gapSize:.09,transparent:true,opacity:.81}))
 guide.computeLineDistances()
 body.add(dash,guide)
 const work=new T.PointLight(0xffebd6,0,7.6,2)
 const sky=new T.PointLight(0x72b9ff,0,7.1,2)
 body.add(work,sky)
 const markers=[]
 for(const [i,s] of sockets.entries())for(const sign of [-1,1]){
   const lamp=flare(body,map,0x5ceaff,.65,sign*2.16,s.y+.337,s.z+1.18)
   markers.push({i,lamp})
 }
 const aim=vec(),point=vec(),payload=vec(),axis=vec()
 let last='',yaw=0,oldSlot=-2
 function update(d,t,dt){
   const op=d.view==='arm'?d.arm:null
   const q=manipulator(op)
   const {holds,u,slot,which,lock,release,lift,opening}=q
   point.set(q.x,q.y,q.z)
   // The inactive hook stays above the tallest of the three add-ons.
   if(!holds)point.set(.233,7.675,armStations[0])
   const fixed=d.armEye||d.preview||d.reduce||op?.slide||op?.locked||d.freeze&&last===''||oldSlot!==which||!holds
   const factor=fixed?1:d.freeze?0:1-Math.exp(-dt*15.4)
   if(oldSlot!==which||fixed){aim.copy(point);yaw=q.angle}
   else{
      aim.lerp(point,factor)
      if(aim.distanceToSquared(point)<1e-10)aim.copy(point)
      yaw+=(q.angle-yaw)*factor
      if(Math.abs(q.angle-yaw)<1e-6)yaw=q.angle
   }
   oldSlot=which
   const alignMode=holds&&!op.locked&&!op.slide&&!d.preview
   const isAligned=holds&&aligned(op)
   dash.visible=guide.visible=alignMode&&!d.armEye
   if(dash.visible){
     dash.position.set(0,3.412,slot)
     dash.rotation.y=d.reduce?0:t*.2
     guide.position.set(aim.x,3.414,aim.z)
     guide.material.scale=guide.scale.y=Math.max(.002,aim.y-3.414-2.8)
     ringMat.color.setHex(isAligned?0x7df2d6:0xffa951)
     guide.material.color.copy(ringMat.color)
   }
   const lit=holds?1:0
   for(const {i,lamp} of markers){
     const enabled=holds&&which===i
     lamp.visible=!!d.racks?.[i]||enabled
     lamp.material.color.setHex(enabled&&!isAligned?0xff8f27:0x6defff)
     lamp.material.opacity=enabled?(d.reduce?.4:.57+.16*Math.sin(4*t)):.145
   }
   work.position.copy(aim).add(vector.set(-1.78,1.294,1.618))
   sky.position.copy(aim).add(vector.set(1.685,.68,-1.641))
   work.intensity=lit*(d.armEye===2?5.34:14.82)
   sky.intensity=lit*8.6
   const stamp=[aim.x,aim.y,aim.z,yaw,which,op?.item,u,...(d.racks||[])].join('/')
   if(last===stamp)return
   last=stamp
   for(const {unit} of batch.values())unit.count=0
   const mid=elbow(A,aim)
   axis.copy(aim).sub(A).cross(up).normalize()
   put('Pedestal',mat.makeTranslation(...anchor))
   segment('SparA',A,mid,axis)
   bearing.copy(segment('SparB',mid,aim,axis)).setPosition(aim)
   put('Trunnion',bearing)
   put('Index',mat.makeTranslation(...aim.toArray()))
   root.makeRotationY(yaw).setPosition(aim)
   put('Drive',root,which,1-opening)
   for(const sign of [-1,1]){
     mat.makeRotationZ(sign*opening*jawAngle).setPosition(.644*sign,-.66,0)
     put(sign<0?'HookL':'HookR',align.multiplyMatrices(root,mat))
   }
   for(const [i,seat] of sockets.entries()){
     base.makeTranslation(seat.x,seat.y,seat.z)
     put('Socket',base,i);put('Track',base,i)
     const carried=holds&&i===which
     const id=carried?op.item:d.racks?.[i]
     const engaged=carried?lock:id?1:0
     for(const side of [-1,1]){
       const [x,y]=trackOffset(side,engaged)
       for(const end of [-1,1]){
         mat.makeRotationY(side<0?Math.PI:0).setPosition(x,y,-end*.524)
         put('Dog',align.multiplyMatrices(base,mat),i,engaged)
       }
     }
     if(!id)continue
     if(carried&&release<.999){
       payload.copy(aim);payload.y-=2.8
       tip.makeRotationY(yaw).setPosition(payload)
     }else tip.makeTranslation(0,3.125,seat.z)
     put('Anvil',tip,i);put('Payload',tip,i)
     if(options[id])put(options[id],tip,i)
   }
   for(const {unit,status} of batch.values()){
     unit.visible=unit.count>0
     if(unit.count){unit.instanceMatrix.needsUpdate=status.needsUpdate=true;unit.boundingSphere=null}
   }
 }
 update.body=body;update.batch=batch
 return update
}

export function armLens(op,eye,aspect,{clean=true,freeHeight=1,freeWidth=1,offset=true}={}){
 const q=manipulator(op)
 const mount=vec(0,offset?.86:0,offset?-2.14:0)
 const n=q.holds?q.which:Math.max(0,op.installed.length-1)
 const head=vec(q.holds?q.x:.233,q.holds?q.y:7.675,q.holds?q.z:armStations[0]).add(mount)
 const floor=vec(0,2.96,armStations[n]).add(mount)
 const load=q.holds?vec(q.x,q.height,q.z).add(mount):floor.clone().add(vec(0,.165,0))
 function take(center,from,to,fov,turn=0,limit=1.23){
    const pos=vec(...from).applyAxisAngle(up,turn).add(center)
    const look=vec(...to).applyAxisAngle(up,turn).add(center)
    // Match the centre of the live area, leaving space for either the
    // side console or its compact portrait equivalent.
    const f=clean?Math.max(1,limit/aspect):Math.max(1,limit/(aspect*freeWidth),.887/freeHeight)
    return {pos,look,fov:360/Math.PI*Math.atan(f*Math.tan(fov*Math.PI/360))}
 }
 if(eye===1){
    const a=op.item==='ai'?-.847:-.421
    const l=q.lift
    return take(load,[a-.27*l,2.982+.787*l,4.67+1.54*l],[.012,2.111+.509*l,.104],29.1+4.59*l,q.angle,1.42)
 }
 if(eye===2){
    const v=ramp(.001,1.808,load.y-floor.y-.165)
    return take(floor,[3.31+.99*v,.90+v*1.644,1.292+.733*v],[2.119-.13*v,.377+v*.74,.532],23.65+12.53*v,0,1.23)
 }
 if(eye===3)return take(head,[-2.103,.307,2.64],[-.059,-.34,.036],27.34,0,1.24)
 if(eye===4)return take(floor,[5.32,9.52,5.53],[.024,1.284,.154],38.64,0,1.09)
 return take(floor,[-10.9,6.126,11.56],[-.931,3.44,-.911],37.87,0,.97)
}

export function assemblyFrame(tilt=0){
  // A fixed local vertical for the assembly worksite. The boom can swing
  // through the light; neither the horizon nor the solar vector follows it.
  const eye=vec(-.847,2.982,4.67),target=vec(.012,2.111,.104)
  return reference(eye,target,.091+tilt,-.081)
}
