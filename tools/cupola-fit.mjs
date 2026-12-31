import {pathToFileURL} from 'node:url'
import {boundedFit,ruler} from './pinhole.mjs'
import {span,rootLead} from '../src/blanket.js'
import {rad} from '../src/flight.js'
import {dawnActuators,dip,sunlight} from '../src/horizon.js'
import {dawnFrame,dawnShot} from '../src/shots.js'
import {vec} from '../src/rig.js'
import {nose} from '../src/firstlight.js'
import {seat} from '../src/cupola-seat.js'

// 36, manually labelled on the unmodified reference. The shoulder of
// the skiff and the observer share one pinhole, horizontal fov 79.8°.
export const aspect=1672/941,phase=.805
const baseline=dawnShot('vista',aspect,null,true,true)
const {frame,azimuth}=dawnFrame(false,aspect)
const sun=sunlight(frame,azimuth,phase)
const axis=baseline.pos.clone().sub(baseline.look).normalize()
const right=vec(axis.z,0,-axis.x).normalize(),up=axis.clone().cross(right)
const a0=Math.atan2(axis.x,axis.z)/rad,b0=Math.asin(axis.y)/rad
const roll=dawnActuators(phase)
const FOV=2*Math.atan(.5*941*seat.scale/seat.eye)/rad
const rows=[['a',a0,12,49],['b',b0,3,34],['tx',baseline.look.dot(right),-7,5],
            ['ty',baseline.look.dot(up),-16,4],['distance',baseline.pos.dot(axis),42,125]]
const initial=rows.map(w=>w[1])
function stats(rows){
 const n=rows.length
 const mean=rows.reduce((a,b)=>a+b.dist,0)/n
 const rms=Math.sqrt(rows.reduce((a,b)=>a+b.dist**2,0)/n)
 return {n,mean,rms,max:Math.max(...rows.map(s=>s.dist))}
}
const portMargin=([x,y])=>Math.min(651-Math.abs(x-836),264-Math.abs(y-375),
 (768-Math.abs(x-836)-Math.abs(y-375))/Math.SQRT2)
export function measureCupola(v,fov=FOV){
 const r={c:0,fov,...Object.fromEntries(rows.map((q,i)=>[q[0],v[i]]))}
 const {eye,target,xy,add,measure,samples,right,up}=ruler(r)
 const forward=vec(...target).sub(vec(...eye)).normalize()
 const ring=Array.from({length:96},(_,j)=>xy(5.688*Math.cos(j*Math.PI/48),5.688*Math.sin(j*Math.PI/48),nose+.298))
 const x=ring.map(p=>p[0]),y=ring.map(p=>p[1])
 const bounds=[Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)]
 const margin=ring.map(portMargin)
 add('seal',[536,398],[0,0,nose+.27],2)
 measure('front x',[412,674],[bounds[0],bounds[2]],.99)
 measure('front y',[249,552],[bounds[1],bounds[3]],1.034)
 add('aft',[1130,185],[0,0,nose-59.68],1.02)
 const full=span+rootLead
 for(const z of [6.95,14.52,44.44,54.7])margin.push(portMargin(xy(0,6.48,nose-z)))
 const trays=[[1337,398],[1357,347],[1379,304],[1398,266]]
 const far=[[243,246],[314,229],[380,216],[437,204]]
 for(const sign of [1,-1]){
    const t=rad*(sign===1?roll.tilt:roll.portTrim)
    for(let i=0;i<7;i++){
       const z=nose-7.04-7.48*i
       const tip=[sign*(4.97+full*Math.cos(t)),-.816+sign*full*Math.sin(t),z]
       for(const edge of [3.27,-3.27])margin.push(portMargin(xy(tip[0]+.89*sign,tip[1]+.72,tip[2]+edge)))
       if(i<4)add((sign===1?'near':'far')+i,(sign===1?trays:far)[i],tip,i===0?1.22:.59,sign===1?i!==2:i!==1)
    }
 }
 add('fore hinge',[799,392],[4.97,-.816,nose-7.04],.85)
 add('aerial',[1035,144],[0,6.45,nose-45.14],.804)
 const t=(90-roll.shade)*rad
 const root=[2.65+5*Math.sin(t),-3.341-5*Math.cos(t),nose-7.04]
 add('radiator',[743,565],root,.85)
 margin.push(portMargin(xy(...root)))
 const horizon=(offset=0)=>{
    let lo=-.6,hi=.6
    for(let i=0;i<34;i++){
       const m=(lo+hi)/2
       const dir=forward.clone().addScaledVector(vec(...up),m).addScaledVector(vec(...right),offset).normalize()
       if(frame.up.dot(dir)<-Math.sin(dip))lo=m
       else hi=m
    }
    return [836,470.5-941*.5*Math.tan(rad*fov*.5)**-1*(lo+hi)/2]
 }
 measure('horizon',[836,505],horizon(),1.21)
 add('sun',[1317,520],sun.toArray().map(v=>v*1e8),1,false)
 margin.push(portMargin(xy(...sun.toArray().map(v=>v*1e8))))
 // The two screen corners are fixed by the mesh. These and the sun
 // are blind labels, never targets of the fit.
 for(const [x,y,w,h] of [seat.screens[1]]){
   for(const e of [-1,1]){
     const v=vec(x+e*w,y-e*h,seat.face).applyAxisAngle(vec(1,0,0),seat.pitch).add(vec(...seat.panel))
     const unit=seat.eye/((seat.eye-v.z)*seat.scale)
     measure('glass '+e,e>0?[1071,846]:[611,715],[836+v.x*unit,470.5-v.y*unit],1,false)
   }
 }
 return {r,eye,target,margin,air:Math.min(...margin),fit:stats(samples.filter(q=>q.fit)),held:stats(samples.filter(q=>!q.fit)),samples}
}
export function compareCupola(){
 const cost=v=>{
    const q=measureCupola(v)
    return [...q.samples.filter(s=>s.fit).flatMap(s=>s.error.map(e=>e*s.weight)),
            ...v.map((value,i)=>.1*(value-initial[i])),
            ...q.margin.map(m=>Math.min(0,m-18)*17)]
 }
 const x=boundedFit(initial,5,rows,cost)
 return {aspect,phase,initial:measureCupola(initial,baseline.fov),camera:measureCupola(x)}
}
if(typeof process!=='undefined'&&process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 console.log(JSON.stringify(compareCupola(),null,2))
