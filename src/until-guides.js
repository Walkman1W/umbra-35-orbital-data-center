// All five lenses face real events on the polar orbit. +Y is Sun-locked.
// No camera alters the solar state, attitude, contact time or joint drives.
import {Vector3,Raycaster,Matrix4} from 'three'
import {rad} from './flight.js'
const lenses=[
 [-21,28,-59,-.41,-1.84,-21.7,47],            // PV 13 / 14, aft
 [6.29,-12.5,-25,.77,-6.4,-12.59,39],         // both sides of the last bank
 [27,-104,11,.2,0,-1,47.3],                   // last glint at 55 minutes
 [-5.52,-5.09,-44,-.3,0,-29.9,36],            // the two optical heads
 [-37,17,-43,0,0,.4,52]                       // start of external service
]
export const guideSlots=(step,panels)=>step===0?[12,13]:step===1?panels===8?[10,11,8,9]:[10,11]:[]
export function consoleSpace(w,h){
 const portrait=w<=720&&w<h||w<540,slim=h<=550&&w>h
 if(portrait)return {portrait,x:0,scale:Math.max(1.94,1.13*h/w)}
 const desk=slim?Math.min(w*.49,374):w<=1000?Math.min(w*.44,363):Math.min(428,Math.max(347,.303*w))
 const offset=Math.max(Math.min(w*.178,219),(desk+Math.min(62,w*.038))*.5)
 return {portrait,x:-offset,scale:Math.max(.982,1.105*h/(w-2*offset))}
}
export function commissioningShot(step,scale){
 const [x,y,z,a,b,c,deg]=lenses[step]
 return {pos:new Vector3(x,y,z),look:new Vector3(a,b,c),fov:2/rad*Math.atan(Math.tan(deg*rad/2)*scale)}
}

// A pin belongs to an articulated mesh, never to a screen corner. Use
// the same accelerated rigid-triangle queries as equipment selection.
// Ignore surfaces within the thickness of the target panel itself.
const ray=new Raycaster(),point=new Vector3(),direction=new Vector3(),ndc=new Vector3()
export function panelMarkers(cam,batches,step,panels,w,h){
 const key=step===0?'Array':'FinTip'
 const entries=Object.values(batches).filter(k=>k.batch.visible&&k.batch.count>0)
 for(const {batch} of entries)batch.updateWorldMatrix(true,false)
 const active=batches[key]
 return guideSlots(step,panels).map(index=>{
   if(index>=active.batch.count)return null
   const node=active.anchors[index]
   if(step===0)point.set(9.7,-.19,0)
   else point.set(0,-1.32,0)
   node.localToWorld(point)
   ndc.copy(point).project(cam)
   if(![ndc.x,ndc.y,ndc.z].every(n=>n>=-1&&n<=1))return null
   const distance=cam.position.distanceTo(point)
   ray.set(cam.position,direction.subVectors(point,cam.position).normalize())
   ray.near=cam.near;ray.far=distance-.075
   for(const {batch} of entries){
     const hits=ray.intersectObject(batch,false)
     if(hits.some(hit=>batch!==active.batch||hit.instanceId!==index))return null
   }
   return {index,x:(ndc.x+1)*w/2,y:(1-ndc.y)*h/2,good:active.status.getY(index)>0}
 })
}

const touches=(a,b)=>a.left<b.right+5&&a.right+5>b.left&&a.top<b.bottom+5&&a.bottom+5>b.top
// A card may obscure the projected point, especially after resizing or
// free orbiting. Drop a pin rather than sliding it to an unrelated object.
export function placeMarkers(markers,boxes,blocked,w,h){
 const taken=[...blocked]
 return markers.map((pt,i)=>{
   if(!pt||!boxes[i])return null
   const {width,height}=boxes[i]
   const length=h<590||w<650?15:26
   for(const dir of [-1,1]){
     const box={left:pt.x-width*.5,right:pt.x+width*.5,
       top:pt.y+(dir<0?-height-length:-6),bottom:pt.y+(dir<0?6:height+length)}
     if(box.left<5||box.right>w-5||box.top<4||box.bottom>h-4||taken.some(a=>touches(a,box)))continue
     taken.push(box)
     return {...pt,dir,length}
   }
   return null
 })
}
export function makeGuides(){
 const lens=new Matrix4(),view=new Matrix4()
 let last='',points
 return (s,cam,batches,w,h)=>{
   const root=document.querySelector('.usPins')
   if(!root)return
   const stamp=[s.step,s.panels,w,h].join('/')
   const recalc=stamp!==last||!lens.equals(cam.projectionMatrix)||!view.equals(cam.matrixWorld)
   if(recalc){
     points=panelMarkers(cam,batches,s.step,s.panels,w,h)
     view.copy(cam.matrixWorld);lens.copy(cam.projectionMatrix);last=stamp
   }else if(root.dataset.placed)return
   const pins=Array.from(root.children)
   const occupied=['#nav','.usLead','.usConsole'].map(sel=>document.querySelector(sel)?.getBoundingClientRect()).filter(Boolean)
   const placed=placeMarkers(points,pins.map(n=>n.getBoundingClientRect()),occupied,w,h)
   pins.forEach((n,i)=>{
      const a=placed[i]
      n.style.visibility=a?'visible':'hidden'
      if(a){
         n.style.left=a.x.toFixed(1)+'px';n.style.top=a.y.toFixed(1)+'px'
         n.style.setProperty('--stem',a.length+'px')
         n.dataset.side=a.dir<0?'up':'down'
         n.dataset.health=a.good?'on':'off'
      }
   })
   root.dataset.placed='1'
 }
}
