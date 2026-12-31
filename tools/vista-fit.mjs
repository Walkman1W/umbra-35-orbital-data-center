import {pathToFileURL} from 'node:url'
import {boundedFit,ruler} from './pinhole.mjs'
import {span,rootLead} from '../src/blanket.js'
import {rad} from '../src/flight.js'
import {dawnActuators,dip,sunlight} from '../src/horizon.js'
import {dawnFrame,dawnShot} from '../src/shots.js'
import {vec} from '../src/rig.js'
import {nose} from '../src/firstlight.js'

// The previous camera can be measured again after the new pose ships.
// Keep these values tied to the previous array and bearing placement.
const aspect=1672/941,phase=.805
const baseline=dawnShot('vista',aspect,null,true)
const {frame,azimuth}=dawnFrame(false,aspect)
const sun=sunlight(frame,azimuth,phase)
const axis=baseline.pos.clone().sub(baseline.look).normalize()
const right=vec(axis.z,0,-axis.x).normalize(),up=axis.clone().cross(right)
const a0=Math.atan2(axis.x,axis.z)/rad,b0=Math.asin(axis.y)/rad
const roll=dawnActuators(phase)
const rows=[
 ['a',a0,22,48],['b',b0,8,31],
 ['tx',baseline.look.dot(right),-9,3],['ty',baseline.look.dot(up),-19,-1],
 ['distance',baseline.pos.dot(axis),39,87],['fov',baseline.fov,24,54],
 ['tilt',roll.tilt,roll.tilt-6,roll.tilt+6],['portTrim',roll.portTrim,roll.portTrim-6,roll.portTrim+6]
]
const initial=rows.map(v=>v[1])
function stats(samples){
  const vals=samples.map(w=>w.dist).sort((a,b)=>a-b),n=vals.length
  return {count:n,median:(vals[(n-1)>>1]+vals[n>>1])/2,rms:Math.sqrt(vals.reduce((s,k)=>s+k*k,0)/n),max:vals[n-1]}
}
export function measureVista(v){
 const r={c:0,...Object.fromEntries(rows.map((q,i)=>[q[0],v[i]]))}
 const {eye,target,xy,add,measure,samples}=ruler(r)
 const ring=Array.from({length:128},(_,j)=>xy(5.688*Math.cos(j*Math.PI/64),5.688*Math.sin(j*Math.PI/64),nose+.298))
 const x=ring.map(p=>p[0]),y=ring.map(p=>p[1])
 const bounds=[Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)]
 const margin=[bounds[0],bounds[1],941-bounds[3]]
 for(const z of [6.95,14.52,44.44,54.7])margin.push(xy(0,6.48,nose-z)[1])
 add('seal',[333,490],[0,0,nose+.27],1.26)
 measure('front x',[70,630],[bounds[0],bounds[2]],1.07)
 measure('front y',[164,797],[bounds[1],bounds[3]],1.12)
 add('aft',[1477,84],[0,0,nose-59.68],1.15)
 const full=span+rootLead
 const trays=[[1572,449],[1593,363],[1614,309],[1624,265],[1631,231],[1641,205],[1650,182]]
 const port=[null,[6,167],[90,141],[209,122],[337,111],[433,99],[533,90]]
 for(const sign of [1,-1]){
   const t=rad*(sign===1?r.tilt:r.portTrim)
   for(let i=0;i<7;i++){
     const z=nose-7.04-7.48*i
     const tip=[sign*(4.97+full*Math.cos(t)),-.816+sign*full*Math.sin(t),z]
     const goal=(sign===1?trays:port)[i]
     if(!goal)continue
     const key=(sign===1?'stbd':'port')+i
     add(key,goal,tip,i%6===0?1.074:.77,sign===1?i!==2&&i!==4:i!==3)
     if(sign===1)for(const edge of [-3.27,3.27]){
       const point=xy(tip[0]+.162,tip[1],tip[2]+edge)
       margin.push(1672-point[0],point[1])
     }
   }
 }
 add('fore hinge',[916,366],[4.97,-.816,nose-7.04],.76)
 add('aft hinge',[1361,148],[4.97,-.816,nose-51.92],.8,false)
 const t=(90-roll.shade)*rad
 add('radiator',[780,632],[2.65+5*Math.sin(t),-3.341-5*Math.cos(t),nose-7.04],.9,false)
 // Use a ray many station lengths away. The sun is a physical direction.
 add('sun',[1428,590],sun.toArray().map(v=>v*1e8),1.85)
 return {r,eye,target,margin,air:Math.min(...margin),fit:stats(samples.filter(q=>q.fit)),held:stats(samples.filter(q=>!q.fit)),samples}
}
const solve=terms=>{
  const loss=values=>{
    const q=measureVista(values)
    return [...q.samples.filter(s=>s.fit).flatMap(s=>s.error.map(e=>e*s.weight)),
      ...values.map((v,i)=>(i>5?22:4)*(v-initial[i])/(rows[i][3]-rows[i][2])),
      ...q.margin.map(m=>Math.min(0,m-20)*14)]
  }
  return boundedFit(initial,terms,rows,loss)
}
export function compareVista(){
 return {aspect,phase,dip,initial:measureVista(initial),camera:measureVista(solve(6)),both:measureVista(solve(8))}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(compareVista(),null,2))
