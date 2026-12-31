// Seek the exact same real-time frame from both directions. Compare RGBA
// and world/projection transform, including cuts that change the up axis.
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {recorder} from './sequence.mjs'
import {arcFrame,arcCuts,arcDuration} from '../../src/arc.js'
import {inspectionFrame,patrolCuts,patrolDuration} from '../../src/inspection.js'
import {evaCuts,evaMovie} from '../../src/eva-shots.js'
const eva=[t=>evaMovie(t*24+1),evaCuts.map((v,i)=>[v-1,i]),30]
const [job='arc',size='672x378',file='work/seek.json']=process.argv.slice(2)
const [frame,cuts,end]=({eva,arc:[arcFrame,arcCuts,arcDuration],patrol:[inspectionFrame,patrolCuts,patrolDuration]})[job]
const [width,height]=size.split('x').map(Number)
const lens=await recorder(width,height,1,frame)
const points=[]
for(const [i,[at,key]] of cuts.entries()){
 const a=at/24,b=(cuts[i+1]?.[0]??end*24)/24
 for(const t of [a+.5/60,.5*(a+b),b-.5/60])points.push({key,t})
}
const report={job,width,height,points:points.length,clockHz:60,tests:[],faults:0}
function capture(t){
 const bytes=Buffer.from(lens.frame(t))
 const {cam}=lens.game.objects
 const pose=[...cam.matrixWorld.elements,...cam.projectionMatrix.elements]
 assert.ok(pose.every(Number.isFinite))
 const digest=createHash('sha256').update(bytes).digest('hex')
 return {pose,bytes,digest}
}
try{
 const base=points.map(({t})=>capture(t))
 for(let i=points.length-1;i>=0;i--){
   const {key,t}=points[i],a=base[i],b=capture(t)
   const pose=Math.max(...a.pose.map((v,k)=>Math.abs(v-b.pose[k])))
   let diff=0,peak=0,total=0
   if(a.digest!==b.digest){
     for(let k=0;k<a.bytes.length;k++){
       const v=Math.abs(a.bytes[k]-b.bytes[k])
       if(v){diff++;peak=Math.max(peak,v);total+=v}
     }
   }
   const mean=total/(width*height*3)
   if(diff||pose)report.faults++
   report.tests.push({key,t,pose,diff,mean,peak,sha256:a.digest})
   if(diff||pose)console.log(key,t.toFixed(3),'pose',pose,'diff',diff,'mean',mean.toPrecision(3),'peak',peak)
 }
 console.log(job,size,report.points,'mismatches',report.faults)
 await writeFile(file,JSON.stringify(report,null,2))
 if(report.faults)process.exitCode=1
}finally{lens.release()}
