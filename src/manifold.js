import * as T from 'three'
import {vec} from './rig.js'
import {nose,packPart} from './firstlight.js'
import {prepareSelection} from './picking.js'
import {bound,radiatorFold,ramp,rad} from './flight.js'

const origin=vec(2.65,-4.151,nose-19.245)
const site=(x,y,z)=>vec(x,y,z).add(origin)
const rotation=k=>(120-40*k)*rad
// Keep the rolling element, pointer and static graduations in the same
// local metric frame as the authored part. The hand wheel projects forward.
export function dialPosition(k,r=.309){
 return site(-Math.sin(rotation(k))*r,Math.cos(rotation(k))*r,.296)
}
export function sampleDial(ray){
 if(ray.direction.z>=-.001)return -1
 const t=(origin.z+.296-ray.origin.z)/ray.direction.z
 if(t<=0)return -1
 const hit=ray.at(t,vec()).sub(origin)
 const r=Math.hypot(hit.x,hit.y)
 const a=Math.atan2(hit.x,hit.y)/rad
 if(r<.144||r>.466||Math.abs(a)>142)return -1
 return bound(Math.round((a+120)/40),0,6)
}
// Below the portrait toolbar, reserve space for the panel at its actual
// responsive breakpoint, so even the high detent stays tappable.
export function thermalLayout(w,h){
 const mobile=(w<780||w/h<1.04)&&!(w>h&&h<=550)
 if(!mobile)return {top:0,bottom:0,dx:-Math.min(w*(h<=550?.237:.19),201),dy:.009*h,scale:1.32}
 const top=110,base=w<=360||h<=685?301:404
 const bottom=Math.min(base,.55*h+11)
 return {top,bottom,dx:0,dy:(top-bottom)/2,scale:Math.max(1.89,h*.835/Math.max(h-top-bottom,120))}
}
export function thermalShot(o,aspect,clean=false,height=0){
 function pose(pos,look,fov,limit=1){
   const wide=aspect>=1.04
   const scale=Math.max(1,limit/aspect,clean?1:height?thermalLayout(aspect*height,height).scale:wide?1.32:1.92)
   return {pos,look,fov:2/rad*Math.atan(Math.tan(fov*rad*.5)*scale)}
 }
 if(o.eye===1)return pose(site(1.64,-1.17,2.314),site(.612,.625,.027),44.75,1.273)
 if(o.eye===2)return pose(vec(-32.526,-32.828,57.557),vec(1.56,-2.63,3.468),43.67,1.871)
 if(o.eye===3)return pose(site(.742,.531,-.277),site(.044,.776,-.517),24.21,1.576)
 return pose(site(.471,-.295,2.096),site(clean?.224:.049,.007,.263),32.19,1.123)
}

// Both runs mirror the actual control points used by the Blender braid.
// These particles show direction and approximate relative speed only.
function path(a){
 const v=a.map(([x,y,z])=>vec(x,z,-y)),p=new T.CurvePath()
 p.add(new T.CubicBezierCurve3(...v.slice(0,4)))
 p.add(new T.CubicBezierCurve3(...v.slice(3)))
 return p
}
const paths=[
 path([[.597,.111,.128],[.904,.111,.128],[1.205,.071,.197],[1.236,.066,.645],[1.267,.061,1.093],[1.317,.021,1.343],[1.085,.021,1.535]]),
 path([[.597,-.102,-.128],[.995,-.102,-.128],[1.516,-.434,-.054],[1.531,-.456,.819],[1.546,-.478,1.692],[1.5,-.477,2.011],[1.147,-.477,2.011]])
]
export function manifold(flagship,source){
 const hub=new T.Group()
 hub.name='03 | Thermal control'
 hub.position.copy(origin)
 hub.visible=false
 flagship.root.add(hub)
 const M=new T.Matrix4()
 const axis=vec(0,1,0)
 const mesh=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,10),new T.MeshStandardMaterial({metalness:.61,roughness:.41}),22)
 mesh.count=0;mesh.castShadow=mesh.receiveShadow=true;mesh.userData.system='thermal';hub.add(mesh)
 function pipe(a,b,r,c){
   const d=b.clone().sub(a)
   const rot=new T.Quaternion().setFromUnitVectors(axis,d.clone().normalize())
   M.compose(a.clone().lerp(b,.5),rot,vec(r,d.length(),r))
   mesh.setMatrixAt(mesh.count,M);mesh.setColorAt(mesh.count++,new T.Color(c))
 }
 pipe(vec(0,0,-.282),vec(0,0,.258),.422,0x9a9995)
 pipe(vec(0,0,.222),vec(0,0,.36),.335,0x22232a)
 pipe(vec(0,0,.327),vec(0,0,.424),.129,0xef6921)
 pipe(vec(0,.197,-.274),vec(0,.808,-.411),.144,0x666872)
 pipe(vec(0,.81,-.334),vec(0,.81,-.62),.069,0x9f8569)
 for(const run of paths){
   const pts=[vec(.21,run.getPoint(0).y,run.getPoint(0).z),...run.getSpacedPoints(6),run===paths[0]?vec(.955,1.661,-.021):vec(.986,2.011,.477)]
   for(let j=1;j<pts.length;j++)pipe(pts[j-1],pts[j],j===1?.096:.064,j===1?(run===paths[0]?0x2155a7:0xbc3008):0x79736a)
 }
 // Only pack the close meshes on first approach. On budget devices they
 // stay out of the selection tree and the GPU until opening the drill.
 let ready=false,spindle,pointer,beads,work,rim
 const batches={},detail=new T.Group()
 detail.name='03 | Machined parts';hub.add(detail)
 function detailLevel(){
   if(ready)return
   const add=name=>{
     const g=packPart(source.getObjectByName(name))
     g.setAttribute('status',new T.InstancedBufferAttribute(new Float32Array([1,1]),2))
     const o=new T.InstancedMesh(g,flagship.batches.Port.batch.material,1)
     o.name='Radiator / '+name
     o.castShadow=o.receiveShadow=true
     o.frustumCulled=false;o.userData.system='thermal'
     o.setMatrixAt(0,M.identity())
     batches[name]={batch:o}
     detail.add(o)
     return o
   }
   for(const k of ['Junction','Couplers','Lines'])add(k)
   spindle=add('Spindle')
   pointer=add('Bypass')
   prepareSelection(batches)
   work=new T.PointLight(0xfff2de,4.89,5)
   work.position.set(-1.13,.852,1.678)
   rim=new T.PointLight(0x86baff,4.226,4.2)
   rim.position.set(1.64,-.19,1.04)
   beads=new T.InstancedMesh(new T.ConeGeometry(.04,.088,8),new T.MeshBasicMaterial({toneMapped:false}),16)
   beads.name='Loop / return and supply';beads.raycast=()=>{};beads.frustumCulled=false
   for(let j=0;j<16;j++)beads.setColorAt(j,new T.Color(j<8?0x31e6ff:0xff570b).multiplyScalar(2.5))
   detail.add(work,rim,beads)
   ready=true
 }
 let stamp=''
 function update(d,cam){
   const visible=hub.visible
   const o=d.thermo
   hub.visible=!d.berth&&(d.fins??3)>=2&&['sunrise','home','deploy','arm','live','yard','outpost','rendezvous','film'].includes(d.view)
   if(!hub.visible)return visible
   const far=o?o.eye===2:d.quality===0||cam.position.distanceToSquared(origin)>338
   if(far){
     const changed=!mesh.visible||!visible
     mesh.visible=true;detail.visible=false
     return changed
   }
   detailLevel()
   const entering=!detail.visible||!visible
   detail.visible=true;mesh.visible=false
   work.visible=rim.visible=!!o
   beads.visible=!!o?.trace&&!o.clean&&o.eye===1
   if(beads.visible){
     const q=new T.Quaternion(),scale=vec(1,1,1)
     for(let j=0;j<16;j++){
       const cold=j<8,sign=cold?-1:1
       const path=paths[+!cold]
       const v=(o.distance/4+j/8)%1,t=cold?1-v:v
       const p=path.getPoint(t)
       p.z+=.081
       q.setFromUnitVectors(axis,path.getTangent(t).multiplyScalar(sign))
       beads.setMatrixAt(j,M.compose(p,q,scale))
     }
     beads.instanceMatrix.needsUpdate=true
   }
   const angle=rad*(90-(d.shade??67))*ramp(.6,1,radiatorFold(d.extensionFin??1,1))
   const turn=rotation(o?.valve??4)
   const key=angle+','+turn
   if(!entering&&key===stamp)return false
   stamp=key
   spindle.setMatrixAt(0,M.makeRotationZ(angle).setPosition(0,.81,0))
   pointer.setMatrixAt(0,M.makeRotationZ(turn))
   pointer.instanceMatrix.needsUpdate=spindle.instanceMatrix.needsUpdate=true
   pointer.boundingSphere=spindle.boundingSphere=null
   return true
 }
 return {hub,batches,update}
}
