// Tape measure in plate 39 (1672x941). Fitted and independent points
// refer to hard surfaces and axle centres, not silhouettes in the art.
import {pathToFileURL} from 'node:url'
import {boundedFit,ruler} from './pinhole.mjs'
import {baseline,railSky} from '../src/rail-shots.js'
import {carAt,bayS,carPose,railCommand} from '../src/rail-drive.js'
import {vec} from '../src/rig.js'
import {rad} from '../src/flight.js'
import {sunlight,dip} from '../src/horizon.js'
const start=vec(...baseline),target=vec(...baseline.slice(3))
const n=start.clone().sub(target).normalize()
const x=vec(n.z,0,-n.x).normalize(),y=n.clone().cross(x)
const rows=[['a',Math.atan2(n.x,n.z)/rad,9,42],['b',Math.asin(n.y)/rad,3,19],['tx',target.dot(x),.043,1],
 ['ty',target.dot(y),.23,.98],['distance',start.dot(n),3.06,8.71],['fov',baseline[6],18,43]]
const initial=rows.map(v=>v[1])
function measure(v,fold=false){
 const r={c:0,...Object.fromEntries(rows.map(([k],i)=>[k,v[i]]))}
 const m=ruler(r),{add,xy,eye,samples,measure}=m
 const station=bayS(2),anchor=carAt(station)
 const original={s:station,az:77*rad,lift:143*rad,reach:-7*rad,pan:17*rad,tilt:-4*rad}
 const rig=carPose(fold?railCommand(station):original)
 const j=(name,a=[0,0,0])=>vec(...a).applyMatrix4(rig.joints[name][0]).sub(anchor).toArray()
 add('Front axle / inside hub',[328,654],[-.225,.117,.721])
 add('Front axle / outboard hub',[676,678],[.645,.117,.721])
 add('Left tread',[227,639],[-.435,.117,.838],.61)
 add('Right tread',[564,657],[.435,.117,.838],.61)
 add('R-35 hood badge',[297,486],[-.235,.491,.921],.92)
 add('Cell vent',[471,499],[.239,.5,.937],.92)
 add('Side data plate',[804,522],[.72,.399,.169],.8)
 add('Work lamp',[454,570],[.079,.392,1.031],.7)
 add('Near grab handle',[723,476],[.571,.562,.695],.97)
 add('Cowl / right corner',[618,523],[.636,.421,.989],.73)
 add('Cowl / left corner',[159,505],[-.636,.421,.989],.73)
 add('Front flange',[541,414],[0,.625,.357],1.1)
 add('Slew base',[543,344],[0,.75,0],1.38)
 add('Shoulder',[552,314],j('RailTurret'),1)
 add('Aft caster',[947,520],[.645,.117,-.721],1,false)
 add('Elbow cap',[431,165],j('RailFore',[-.129,0,0]),1,false)
 add('Wrist joint',[645,244],j('RailWrist'),1,false)
 add('Camera',[752,265],rig.sensor.clone().sub(anchor).toArray(),1,false)
 add('Rangefinder',[823,272],j('RailHead',[.068,0,.196]),1,false)
 add('Far end',[1455,303],[.435,0,station-55.48],1,false)
 const s=railSky(),sun=sunlight(s.frame,s.azimuth,.824)
 add('Solar centre',[1489,65],sun.clone().multiplyScalar(10000).toArray(),1.28)
 const gate=[]
 for(const X of [-.778,.778])for(const Y of [-.13,.717])for(const Z of [-.976,1]){
   const [a,b]=xy(X,Y,Z);gate.push(a,1672-a,b,941-b)
 }
 const [headX,headY]=xy(...j('RailFore',[0,.139,0]))
 const metric=fit=>{
   const a=samples.filter(p=>p.fit===fit).map(p=>p.dist).sort((a,b)=>a-b)
   return {n:a.length,rms:Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length),median:(a[(a.length-1)>>1]+a[a.length>>1])/2,max:a.at(-1)}
 }
 return {r,solution:[...eye,...m.target,r.fov],gate:Math.min(...gate,headY),fit:metric(true),held:metric(false),samples}
}
export function roofStudy(){
 const cost=v=>{
   const a=measure(v)
   return [...a.samples.filter(k=>k.fit).flatMap(k=>k.error.map(e=>e*k.weight)),
     ...v.map((x,i)=>(x-initial[i])*.17),Math.min(0,a.gate-36)*4]
 }
 const v=boundedFit(initial,initial.length,rows,cost)
 return {initial:measure(initial),candidate:measure(v),finalPose:measure(v,true)}
}
if(typeof process!=='undefined'&&process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(roofStudy(),null,2))
