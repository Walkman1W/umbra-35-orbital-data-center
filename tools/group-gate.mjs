// Independent final-stage test on all vertices of the full assembly.
import {loadKite} from './kite-transfer.mjs'
import {points,proj} from './kite-gate.mjs'
import {groupShot,procession,processionShot} from '../src/procession.js'
import {sunlight} from '../src/horizon.js'
import {pathToFileURL} from 'node:url'
import * as T from 'three'
import assert from 'node:assert/strict'
const V=(...v)=>new T.Vector3(...v)
const build=[[1280,720],[375,812],[320,568],[568,320],[600,600],[768,1024],[1920,800]]
const unseen=[[328,997],[400,875],[432,768],[740,360],[852,393],[810,1024],[1194,834],[1060,612],[2560,1080],[1080,1664],[1400,1190],[1365,768]]
export const docks=[
  [[-6.01,-5.9,-34.76],[6.01,6.5,32.41]],
  [[-5.34,-1,-11.45],[5.34,11.98,13.24]],
  [[-24.66,-2,-25.08],[-4.3,5.253,28.212]],
  [[4.3,-2,-25.08],[24.66,5.253,28.212]],
  [[-8.36,-12.24,-30.77],[8.36,0,29.281]]
].map(([a,b])=>new T.Box3(V(...a),V(...b)))
function gap(a,b){
 let best=-Infinity
 for(const axis of ['x','y','z'])best=Math.max(best,b.min[axis]-a.max[axis],a.min[axis]-b.max[axis])
 return best
}
function cast(s,point,a){
 const cam=new T.PerspectiveCamera(s.fov,a,.21,3000)
 cam.position.copy(s.pos);cam.lookAt(s.look);cam.updateMatrixWorld()
 const q=point.clone().project(cam)
 return [(q.x+1)*.5,(1-q.y)*.5]
}
export async function planes(held=false){
 const rig=await loadKite()
 rig.update({view:'sunrise',kite:{frame:588}},16/9)
 const pts=points(rig),box=new T.Box3().setFromArray(pts)
 const rows=[],margins=[]
 let margin=1,minSep=Infinity,monitors=0,leastKite=1e4,baseGap=1e4
 const key=new T.Matrix4()
 for(const [w,h] of held?unseen:build){
   const a=w/h
   const {places,frame,azimuth}=procession(a)
   const shell=places.map(({position,attitude})=>box.clone().applyMatrix4(key.makeRotationFromQuaternion(attitude).setPosition(position)))
   for(const [i,b] of shell.entries()){
      for(const fixed of docks){minSep=Math.min(minSep,gap(b,fixed));monitors++}
      for(const x of shell.slice(i+1)){minSep=Math.min(minSep,gap(b,x));monitors++}
   }
   const end=processionShot(28.37,a)
   const aspectReport={w,h,sol:cast(end,sunlight(frame,azimuth,.89).multiplyScalar(1000).add(end.pos),a)}
   const {position:p,attitude:q}=places[0]
   aspectReport.lead=proj(pts,{pos:end.pos.clone().sub(p),look:end.look.clone().sub(p),fov:end.fov},a,q)
   const list=[]
   for(let clean of [true,false])for(let camera=2;camera<12;camera++){
     const view=groupShot({camera,frame:637},a,clean,h,w)
     const {attitude,position}=places[camera-2]
     const r={pos:view.pos.clone().sub(position),look:view.look.clone().sub(position),fov:view.fov}
     const {w:width,h:height,x0,y0,x1,y1}=proj(pts,r,a,attitude)
     const corner=Math.min(x0,y0,1-x1,1-y1)
     margin=Math.min(margin,corner)
     margins.push(corner)
     list.push({clean,camera,width,height,x0,y0,x1,y1,corner})
   }
   aspectReport.plates=list
   aspectReport.extents=[Math.min(...list.map(i=>i.corner)),... [0,1].map(clean=>Math.max(...list.filter(q=>q.clean===!!clean).map(q=>q.width)))]
   rows.push(aspectReport)
   for(let i=0;i<=696;i++){
     const shot=processionShot(17.3+i/60,a)
     for(const relay of shell)leastKite=Math.min(leastKite,relay.distanceToPoint(shot.pos))
     for(const solid of docks)baseGap=Math.min(baseGap,solid.distanceToPoint(shot.pos))
   }
 }
 const summary={samples:rows.length,vertices:pts.length/3,margin,minSep,leastKite,baseGap,monitors,views:margins.length}
 return {summary,rows}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const p=await planes(process.argv.includes('--held'))
 for(const r of p.rows)console.error(r.w,r.h,[...r.extents,...r.sol,r.lead.x0,r.lead.y0,r.lead.x1].map(x=>(100*x).toFixed(2)).join(' '))
 console.error(p.summary)
 console.log(JSON.stringify(p,null,1))
 assert.ok(p.summary.minSep>0&&p.summary.margin>=.02&&p.summary.leastKite>1&&p.summary.baseGap>1)
}
