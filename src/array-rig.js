import * as T from 'three'
import {packPart,nose} from './firstlight.js'
import {prepareSelection} from './picking.js'
import {vec} from './rig.js'
import {rad,mix,ramp} from './flight.js'
import {reference} from './horizon.js'
import {rollState,span} from './blanket.js'

const front=3.185
const flip=new T.Matrix4().makeRotationY(Math.PI)
const plane=new T.Matrix4(),step=new T.Matrix4(),spin=new T.Matrix4(),temp=new T.Matrix4()
const center=vec(),position=vec()
// Every rigid fitting rides on the yoke or on the end axle. Only the
// tangent length of stock and the radial thickness of the packet vary.
// The modular shipyard and the flight vehicle use identical gear.
export function addRollers(ship,source){
 const mount=ship.batches.Array
 const body=ship.batches.Drum.batch.parent
 const skin=mount.batch.material
 const sheet=packPart(source.getObjectByName('Blanket'))
 sheet.setAttribute('status',mount.status)
 mount.batch.geometry=sheet;mount.batch.boundingSphere=null
 mount.roll=true
 const group=new T.Group()
 group.name='Flight | Roll-out assemblies'
 body.add(group)
 const batches={}
 function add(k,n,sourceKey=k,accept=null){
   const geo=packPart(source.getObjectByName(sourceKey),accept)
   const status=new T.InstancedBufferAttribute(new Float32Array(n*2).fill(1),2)
   geo.setAttribute('status',status)
   const batch=new T.InstancedMesh(geo,skin,n)
   batch.count=0;batch.userData.system='solar';batch.name='Roll-out | '+k
   batch.frustumCulled=false;batch.castShadow=batch.receiveShadow=true
   const slots=new Int8Array(n).fill(-1)
   group.add(batch)
   return batches[k]={batch,status,slots}
 }
 const frame=add('Yoke',14),wrap=add('Packet',14)
 // Keep the navigation lamp and casing stationary even on distant ends.
 const shaft=m=>/^(Ferric |Ceramic |Carbon composite)/.test(m.name)
 const low=add('Scout',28,'Scout',m=>!shaft(m))
 const pin=add('Witness',28,'Scout',shaft)
 prepareSelection(batches)
 let cover,dial
 function detail(){
   if(cover)return
   cover=add('Carrier',1);dial=add('Rotor',1)
   prepareSelection({cover,dial})
 }
 const groups=[frame,wrap,low,pin]
 const joints=Array.from({length:14},()=>({seat:new T.Matrix4(),axle:new T.Matrix4(),q:0,health:1,slot:-1}))
 let previous='',close=-1
 const put=(block,m,slot,x,h)=>{
    const i=block.batch.count++
    block.batch.setMatrixAt(i,m)
    block.slots[i]=slot
    block.status.setXY(i,x,h)
 }
 function update(d,cam,yard){
   const dock=!!(d.view==='berth'&&yard)
   const live=dock?yard.batches:ship.batches
   const {batch:drive}=live.Drum
   const {batch:flat,status,slots}=live.Array
   const count=drive.count
   const key=[dock,count,drive.instanceMatrix.version,flat.instanceMatrix.version,status.version].join('/')
   if(previous!==key){
      for(let i=0;i<count;i++){
        const part=joints[i]
        drive.getMatrixAt(i,part.seat)
        const pose=rollState(status.getX(i)*span)
        part.q=pose.angle;part.f=pose.f;part.r=pose.radius
        part.health=status.getY(i);part.slot=slots?.[i]??i>>1
        part.axle.multiplyMatrices(part.seat,step.makeTranslation(pose.x,pose.y,0))
      }
   }
   // Resolve the single nearest cap to the observer, independent of the
   // rolled material and of the number of equipped shipyard bays.
   let best=-1,dist=d.quality===0&&!d.sail?0:8.5**2
   if(dist){
     position.copy(cam.position).applyAxisAngle(axis,-ship.root.rotation.z)
     position.z-=nose
     for(let i=0;i<count;i++)for(let j=0;j<2;j++){
       center.set(0,0,j?-front:front).applyMatrix4(joints[i].axle)
       const ds=position.distanceToSquared(center)
       if(ds<dist){dist=ds;best=2*i+j}
     }
   }
   if(close===best&&key===previous)return false
   if(best>=0&&!cover){detail();groups.push(cover,dial)}
   for(const {batch,slots} of groups){
     batch.count=0
     batch.userData.system=dock?'berth':'solar';batch.userData.slots=dock?slots:null
   }
   for(let i=0;i<count;i++){
      const {seat,axle,q,f,r,health,slot}=joints[i]
      put(frame,seat,slot,1,1)
      put(wrap,temp.multiplyMatrices(axle,step.makeScale(r,r,1)),slot,f,health)
      for(let j=0;j<2;j++){
        const sign=j?-1:1
        plane.multiplyMatrices(axle,step.makeTranslation(0,0,sign*front))
        if(j)plane.multiply(flip)
        spin.multiplyMatrices(plane,step.makeRotationZ(sign*q))
        if(i*2+j===best){
           put(cover,plane,slot,1,health);put(dial,spin,slot,1,health)
        }else{put(low,plane,slot,1,health);put(pin,spin,slot,1,health)}
      }
   }
   for(const {batch,status} of groups){
      batch.visible=batch.count>0
      batch.instanceMatrix.needsUpdate=true;status.needsUpdate=true
      batch.boundingSphere=null
   }
   previous=key;close=best
   return true
 }
 return {group,joints,batches,update}
}
const axis=vec(0,0,1)
// Follow the forward end of the port wing. Its flipped local Z axis
// points aft. A relative camera never stretches with the sheet.
export function sailPoint(s,offset,port=-10.71){
 const r=rollState(s)
 return vec(-r.x-offset[0],r.y+offset[2],0).applyAxisAngle(axis,port*rad)
   .add(vec(-4.97,-.816,nose-7.04+offset[1]))
}
export function sailLayout(w,h){
 const slim=h<=550&&w>=540&&w/h>=1.04
 const vertical=!slim&&(w<=785||w/h<=1.03)
 // Allow for a wrapping hint on narrow phones. Keep one steady horizon as
 // the panel goes from preview, to the extended instruments, to a result.
 const top=vertical?114:slim?12:36
 const bottom=vertical?268:slim?145:(w<=940||h<=620)?195:208+Math.max(18,h*.03)
 const free=Math.max(135,h-top-bottom)
 return {top,bottom,dy:top+.5*free-.5*h,free}
}
export function sailShot(o,aspect,clean=false,h=720){
 const layout=sailLayout(aspect*h,h)
 function lens(a,b,fov,minimum=1.24){
   const safety=o.eye===1?1.012:o.eye===2?.729:.80
   const scale=Math.max(1,minimum/aspect,clean?1:Math.max(1.129,h*safety/layout.free))
   return {pos:sailPoint(o.x,a,o.trim),look:sailPoint(o.x,b,o.trim),fov:2/rad*Math.atan(scale*Math.tan(fov*rad*.5))}
 }
 const extra=aspect>=1?0:.332
 if(o.eye===1)return lens([.172,4.392,.073],[.004,3.251,.019],31.34,.978)
 if(o.eye===2){
   // Arc round the outer bearing only after clearing the root drive.
   const p=ramp(1.12,3.73,o.x),arc=Math.sin(Math.PI*p)
   const eye=[mix(2.023,-1.242,p),mix(5.147,3.577,p)+.288*arc,mix(1.654,.568,p)+.191*arc]
   const target=[mix(-.561,-.252,p),mix(1.747,2.887,p),mix(-.341,.073,p)]
   return lens(eye,target,mix(38.19,34.5,p),aspect>=1?1.24:1.647)
 }
 if(o.eye===3){
   const look=vec(-6.25,-.32,6.552),pos=vec(-31,17,44.16)
   return {pos:pos.sub(look).multiplyScalar(Math.max(1,1.52/aspect,clean?1:h*.815/layout.free)).add(look),look,fov:49.8}
 }
 return lens([1.254,3.995,.431],[-.343,2.257+extra,-.246],34.15,1.236)
}

export function sailFrame(trim=-10.71,aspect=16/9){
 const {pos,look}=sailShot({eye:0,x:11,trim},16/9,true)
 return {frame:reference(pos,look,.033,.078),azimuth:.256*Math.min(aspect,1.84)}
}
