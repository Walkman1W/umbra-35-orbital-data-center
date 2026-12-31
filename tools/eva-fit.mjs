// Compare concept 40 with the optical axis of the assembled rig.
// All landmarks are in the native rack frame, with no image warping.
import {pathToFileURL} from 'node:url'
import {boundedFit,ruler} from './pinhole.mjs'
import {evaPose,guardHand,hardpoint,boltAt,evaRoot} from '../src/eva-drive.js'
import {evaInitial,evaSky} from '../src/eva-shots.js'
import {vec} from '../src/rig.js'
import {rad} from '../src/flight.js'
import {sunlight} from '../src/horizon.js'
const eye=vec(...evaInitial),target=vec(...evaInitial.slice(3))
const n=eye.clone().sub(target).normalize()
const right=vec(n.z,0,-n.x).normalize(),up=n.clone().cross(right)
const rows=[['a',Math.atan2(n.x,n.z)/rad,-78,-50],['b',Math.asin(n.y)/rad,.5,13],['tx',target.dot(right),.39,1.25],
 ['ty',target.dot(up),-.19,.331],['distance',eye.dot(n),2.72,6.99],['fov',evaInitial[6],19,42]]
const original=rows.map(d=>d[1])
const p=evaPose(),s=evaSky()
const sun=sunlight(s.frame,s.azimuth,.832).transformDirection(evaRoot.clone().invert())
function pose(pars){
 const frame={c:0,...Object.fromEntries(rows.map(([name],i)=>[name,pars[i]]))}
 const m=ruler(frame),{add,xy,samples}=m
 const on=(name,v)=>vec(...v).applyMatrix4(p.meshes['Eva'+name]).toArray()
 add('Helmet',[855,109],p.head.toArray(),1.26)
 add('Lens',[822,137],p.visor.toArray(),.94)
 add('Eye lamp',[904,93],p.lamp.toArray(),1.11,false)
 add('Counter',[848,278],on('Chest',[0,.416,-.291]),.41,false)
 add('Badge',[979,232],p.badge.toArray(),.83)
 add('Backpack side bar',[1081,134],on('Chest',[-.278,.429,.316]),.74,false)
 add('Grab rail',[616,104],guardHand.toArray(),.762)
 add('Front joint',[975,573],p.bones.L.knee.toArray(),.93)
 add('Back knee',[823,534],p.bones.R.knee.toArray(),.81,false)
 add('Elbow',[901,337],p.bones.L.elbow.toArray(),.74)
 add('Driver grip',[698,388],on('Grip',[-.07,-.102,.363]),1.14)
 add('Working tip',[487,380],boltAt(0).toArray(),1.48)
 add('Upper socket',[490,271],boltAt(1).toArray(),.748)
 add('Tether eye',[457,735],hardpoint.toArray(),.76)
 add('Waist link',[950,411],p.ring.toArray(),.69,false)
 add('Near restraint',[953,845],p.boot.L.toArray(),1.32)
 add('Far restraint',[803,773],p.boot.R.toArray(),1.18)
 add('Deck edge',[581,820],[-.382,-.942,.278],.52,false)
 add('Sun',[1541,137],sun.clone().multiplyScalar(1e4).toArray(),1.34)
 const metric=fit=>{
    const a=samples.filter(t=>t.fit===fit).map(u=>u.dist).sort((a,b)=>a-b)
    return {n:a.length,rms:Math.sqrt(a.reduce((s,t)=>s+t*t,0)/a.length),max:a.at(-1)}
 }
 const gate=[xy(...on('Helmet',[0,.226,0]))[1],xy(...on('Chest',[0,.81,.354]))[1],
   941-xy(-.391,-.97,1.412)[1],941-xy(-.24,-.97,.825)[1]]
 const z=vec(...m.target)
 z.lerp(vec(...m.eye),-(.541)/frame.distance)
 return {frame,solution:[...m.eye,...z.toArray(),frame.fov],fit:metric(true),held:metric(false),gate,samples}
}
export function evaStudy(){
 const residual=v=>{
   const {samples,gate}=pose(v)
   return [...samples.filter(t=>t.fit).flatMap(t=>t.error.map(e=>e*t.weight)),...v.map((x,i)=>.5*(x-original[i])),
      ...gate.map(g=>Math.min(g-28,0)*6)]
 }
 const v=boundedFit(original,original.length,rows,residual)
 return {initial:pose(original),candidate:pose(v)}
}
if(typeof process!=="undefined"&&process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(evaStudy(),null,2))
