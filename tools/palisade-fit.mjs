import {pathToFileURL} from 'node:url'
import {ruler,boundedFit} from './pinhole.mjs'
import {mountPoint,wrap,devices} from '../src/palisade-frame.js'
import {vec} from '../src/rig.js'
import {sunlight} from '../src/horizon.js'
import {dawnFrame,dawnShot} from '../src/shots.js'
import {nose} from '../src/firstlight.js'
import {rad} from '../src/flight.js'

const aspect=1672/941,phase=.805
const {frame,azimuth}=dawnFrame(false,aspect)
const sun=sunlight(frame,azimuth,phase)
function marks15({xy,measure,add}){
 const front=nose+.274
 const poly=(r,z)=>Array.from({length:256},(_,i)=>xy(r*Math.cos(i*Math.PI/128),r*Math.sin(i*Math.PI/128),z))
 const extrema=(points,axis,fn)=>fn(...points.map(v=>v[axis]))
 const outer=poly(5.652,front),inner=poly(3.285,nose+.105)
 measure('outer trim',[975],[extrema(outer,0,Math.max)],1.45)
 measure('seal extents',[-9,638,100,847],[extrema(inner,0,Math.min),extrema(inner,0,Math.max),extrema(inner,1,Math.min),extrema(inner,1,Math.max)],1.09)
 add('hatch centre',[536,453],[0,0,nose-6.417],1.52)
 add('key locker',[862,451],[4.722,-.132,nose+.343],1.19)
 add('quick release',[922,343],[5.367,.544,nose+.346],1,false)
 add('tangent',[1610,560],sun.clone().multiplyScalar(1e7).toArray(),1.35)
 add('aft turret',[1611,306],[0,0,nose-59.68],.78)
 add('lower hinge',[1261,427],[4.97,-.816,nose-14.52],.67)
 add('end of spar',[1506,363],[4.97,-.816,nose-44.44],.95,false)
 add('cooling louvre',[1241,684],[4.1,-8.146,nose-14.52],.71,false)
 add('mast light',[1215,85],[0,6.479,nose-14.52],.29,false)
}
function marks34({xy,add}){
 const w=(name,goal,at,weight=1,fit=true)=>add(name,goal,wrap(...at).toArray(),weight,fit)
 const p=(name,goal,at,weight=1,fit=true)=>add(name,goal,mountPoint(...at).toArray(),weight,fit)
 for(let i=0;i<2;i++){
   const [x,y,z]=devices[i]
   p('retainer '+i,[[785,596],[935,698]][i],[x,y,z+.099],1.36)
   p('locking tab '+i,[[836,642],[998,750]][i],[x+.09,y-.057,z+.058],1,false)
   p('supply end '+i,[[801,693],[955,793]][i],[x,y-.162,z],1)
   p('strain relief '+i,[[757,402],[918,519]][i],[x,y+.277,z+.099],1.16)
   w('saddle '+i,[[728,176],[855,198]][i],[x,.431,.374],1,i===0)
 }
 w('apron upper left',[606,526],[-.543,-.082,.112],.97)
 w('apron lower left',[670,852],[-.543,-.584,.112],.97)
 w('apron upper right',[1242,635],[.532,-.082,.112],.97)
 w('apron lower right',[1304,895],[.532,-.584,.112],.91,false)
 w('glass lower edge',[1192,846],[.413,-.514,.124],1)
 w('left well',[680,712],[-.407,-.335,.116],.86,false)
 w('right well',[1058,749],[.268,-.335,.116],.89,false)
 w('asset stencil',[489,797],[-.787,-.509,.161],.91)
 w('caution plate',[437,455],[-.74,.019,.161],.77)
 w('silver support',[518,64],[-.422,.562,.274],.66)
 w('braid clasp',[1026,353],[.352,.168,.291],.69,false)
 add('tip',[1619,295],[0,0,nose-59.68],.52)
 add('fore rail',[1399,368],[4.97,-.816,nose-14.52],.57,false)
}
const summary=s=>{
 const d=s.map(x=>x.dist).sort((a,b)=>a-b)
 return {n:d.length,rms:Math.sqrt(d.reduce((u,v)=>u+v*v,0)/d.length),median:(d[d.length>>1]+d[d.length-1>>1])*.5,max:d.at(-1)}
}
function fit(id){
 const macro=id===34
 const cp=macro?mountPoint(.005,.008,.187):vec(0,0,nose+.274)
 const {pos,look,fov}=macro?{pos:cp.clone().add(vec(.932,.412,1.199)),look:cp,fov:40}:dawnShot('collar',aspect)
 const axis=pos.clone().sub(look).normalize(),a=Math.atan2(axis.x,axis.z)/rad,b=Math.asin(axis.y)/rad
 const normal=vec(axis.z,0,-axis.x).normalize(),vertical=axis.clone().cross(normal)
 const off=pos.clone().sub(cp)
 const labels=[['a',a,...(macro?[20,82]:[14,56])],['b',b,...(macro?[-10,48]:[-3,24])],
   ['tx',off.dot(normal),...(macro?[-.42,.42]:[-9,9])],['ty',off.dot(vertical),...(macro?[-.4,.4]:[-5,2])],
   ['distance',off.dot(axis),...(macro?[1.22,5.81]:[7.3,22])],['fov',fov,...(macro?[16,59]:[21,67])],
   ['c',0,-12,12]]
 const base=labels.map(x=>x[1])
 function analysis(v){
   const r=Object.fromEntries(labels.map(([l],i)=>[l,v[i]]))
   const {right,up}=ruler(r),norm=vec(...right).cross(vec(...up))
   const p=ruler({...r,tx:r.tx+cp.dot(vec(...right)),ty:r.ty+cp.dot(vec(...up)),distance:r.distance+cp.dot(norm)})
   ;(macro?marks34:marks15)(p)
   const eye=vec(...p.eye),target=eye.clone().addScaledVector(norm,-r.distance)
   const safety=macro?Math.hypot(eye.x,eye.y)-6.33:eye.z-nose-.746
   return {r,eye:p.eye,target:target.toArray(),up,safety,fit:summary(p.samples.filter(v=>v.fit)),held:summary(p.samples.filter(v=>!v.fit)),samples:p.samples}
 }
 const evalFit=v=>{
   const q=analysis(v)
   return [...q.samples.filter(x=>x.fit).flatMap(x=>x.error.map(y=>y*x.weight)),
      ...v.map((x,i)=>9*(x-base[i])/(labels[i][3]-labels[i][2])),
      Math.min(0,q.safety-.319)*800]
 }
 return {manual:analysis(base),camera:analysis(boundedFit(base,macro?7:6,labels,evalFit))}
}
export function survey(){return {aspect,phase,collar:fit(15),service:fit(34)}}
if(typeof process!=='undefined'&&process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(survey(),null,2))
