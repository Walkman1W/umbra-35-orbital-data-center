import {pathToFileURL} from 'node:url'
import {boundedFit,ruler} from './pinhole.mjs'
import {gantrySky} from '../src/gantry-sky.js'
import {sunlight,dip} from '../src/horizon.js'
import {vec} from '../src/rig.js'
import {rad} from '../src/flight.js'
import {bridge} from '../src/gantry-drive.js'
import {deck,socket} from '../src/mover.js'
import {bayZ} from '../src/berth.js'
const {frame,azimuth}=gantrySky()
export const phase=.805
const sun=sunlight(frame,azimuth,phase)
const base=bayZ(1)+socket
const rows=[['lift',2.114,0,6.04],['b',4.8,1,15],['tx',0,-1.5,1.5],['ty',6.8,5.4,9.1],['distance',35,23,72],['fov',25,12.5,41]]
const seed=rows.map(row=>row[1])
function report(r){
 const lift=r.lift??2.114
 const {eye,target,xy,add,measure,samples,right,up}=ruler(r)
 const normal=vec(...eye).sub(vec(...target)).normalize()
 const ground=(x,y)=>vec(...right).multiplyScalar(x).addScaledVector(vec(...up),y).sub(normal).normalize()
 const f=.5*941/Math.tan(rad*r.fov*.5)
 let lo=-Math.tan(rad*66),hi=-lo
 for(let i=0;i<60;i++){
    const m=(lo+hi)*.5
    if(ground(0,m).dot(frame.up)<-Math.sin(dip))lo=m
    else hi=m
 }
 measure('limb',[836,224],[836,470.5-f*(lo+hi)/2],1.25)
 add('sun',[1611,244],sun.toArray().map(v=>v*1e7),1,false)
 for(const d of [-1,1]){
    const l=d<0
    add('blanket '+d,l?[402,101]:[1267,76],[d*5.986,13.29,.836])
    add('orange '+d,l?[484,102]:[1146,82],[d*5.047,13.109,1.151],.63)
    add('foot '+d,l?[431,663]:[1149,708],[d*5.46,2.824,1.026])
    add('wheel '+d,l?[413,762]:[1137,812],[d*5.46,bridge.track,1.176])
    add('lamp '+d,l?[671,198]:[1008,189],[d*2.486,11.75,.703],1,false)
    add('cargo upper '+d,l?[599,428]:[982,432],[d*3.347,3.253+lift,2.94-socket])
    add('cargo lower '+d,l?[604,632]:[960,644],[d*3.347,-.506+lift,2.94-socket],1,false)
 }
 add('swivel',[829,377],[0,deck+lift+.34,.475])
 add('roof',[815,51],[0,14.214,1.064])
 add('column',[1183,424],[5.46,7.87,.797])
 const stats=fit=>{
   const set=samples.filter(q=>q.fit===fit)
   return {n:set.length,mean:set.reduce((a,e)=>a+e.dist,0)/set.length,max:Math.max(...set.map(e=>e.dist))}
 }
 const margin=[],gate={top:941,bottom:941}
 for(const d of [-1,1]){
   for(const dz of [-1.28,1.28]){
      margin.push(xy(6.703*d,14.25,dz)[1])
      margin.push(941-xy(6.13*d,.53,dz)[1])
   }
   margin.push(xy(4.104*d,14.629,0)[1])
 }
 for(let i=0;i<margin.length;i++){
    if(i%5===1||i%5===3)gate.bottom=Math.min(gate.bottom,margin[i])
    else gate.top=Math.min(gate.top,margin[i])
 }
 const fresh=[['left break',[443,418],[-5.46,7.79,.797]],['right edge',[1273,135],[5.986,12.442,1.147]],['ram stud',[849,218],[.677,11.889-(11.889-deck-lift-.964)/5+.084,.782]]].map(([name,goal,p])=>{
   const model=xy(...p)
   return {name,goal,model,dist:Math.hypot(model[0]-goal[0],model[1]-goal[1])}
 })
 return {r,eye,target,gate,fresh,fit:stats(true),held:stats(false),margin:Math.min(...margin),samples}
}
const label=v=>({c:0,a:21.5,...Object.fromEntries(rows.map((q,i)=>[q[0],v[i]]))})
function standard(){
 const e=vec(-48.2,37,41.6).normalize(),right=vec(e.z,0,-e.x).normalize(),up=e.clone().cross(right)
 const dist=Math.max(69/(1672/941*.94),42/.91)/(2*Math.tan(19*rad))
 const centre=vec(0,-.5,.82-base)
 return {c:0,fov:38,a:Math.atan2(e.x,e.z)/rad,b:Math.asin(e.y)/rad,
    tx:centre.dot(right),ty:centre.dot(up),distance:dist+centre.dot(e)}
}
export function fitGantry(){
 const cost=v=>{
    const q=report(label(v))
    return [...q.samples.filter(s=>s.fit).flatMap(s=>s.error.map(d=>d*s.weight)),
      Math.min(0,q.margin-16)*11,...v.map((n,i)=>(n-seed[i])*.21)]
 }
 const tele=report(label(boundedFit(seed,6,rows,cost)))
 // Restore the original 25° field and heading. The image at the earlier
 // point in the lift is used as the cabin-safe, full aperture live view.
 const pose={...label(seed),lift:tele.r.lift}
 const f=470.5/Math.tan(pose.fov*rad*.5)
 // Crop guard using the extrema of the loaded rig only.
 for(let j=0;j<5;j++){
    const {top,bottom}=report(pose).gate
    pose.ty+=(bottom-top)*pose.distance/(2*f)
    pose.distance*=Math.max(1,(941-top-bottom)/(941-2*24))
 }
 const camera=report(pose)
 return {phase,base,initial:report(standard()),draft:report(label(seed)),tele,camera}
}
if(typeof process!=='undefined'&&process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 console.log(JSON.stringify(fitGantry(),null,2))
