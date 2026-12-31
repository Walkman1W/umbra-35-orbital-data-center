// Studio acceptance. The secondary audit raycasts simplified rectangular
// collectors against each other and the central barrel only. Separate from
// the game energy model. It is NOT a model of bus wiring, MPPT, load or heat.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import * as T from 'three'
import {crossFrame,epochTime,steps} from '../src/cross-track.js'
import {heading,pointContact,projections} from '../src/vernier-drive.js'
import {rad} from '../src/flight.js'
import {span,rootLead} from '../src/blanket.js'
const samples=[
 {name:'fixed',pose:()=>({bus:0,tilt:7,portTrim:-7,shade:86,deck:0})},
 {name:'mirrored',pose:(m,t,s)=>({bus:0,tilt:heading(s),portTrim:-heading(s),shade:90-heading(s),deck:0})},
 {name:'coaxial',pose:pointContact}
]
function shadows(p,s,n=14,width=4){
 const c=Math.cos(-p.bus*rad),d=Math.sin(-p.bus*rad)
 const dx=c*s[0]-d*s[1],dy=d*s[0]+c*s[1],dz=s[2]
 const banks=[p.tilt,p.portTrim].map((v,i)=>{
   const f=i?-1:1,a=Math.cos(rad*v),b=Math.sin(rad*v)
   return {x:f*4.97,y:-.816,ux:f*a,uy:f*b}
 })
 let hits=0,count=0
 for(let k=0;k<2;k++){
    const a=banks[k],other=banks[1-k]
    const dot=(x,y)=>x*(-other.uy)+y*other.ux
    const slope=dot(dx,dy)
    for(let j=0;j<n;j++){
       const u=rootLead+span*(j+.5)/n
       const x=a.x+u*a.ux,y=a.y+u*a.uy
       const b=x*dx+y*dy
       const behind=b<0&&b*b>=(dx*dx+dy*dy)*(x*x+y*y-3.4*3.4)
       const t=-(dot(x-other.x,y-other.y))/slope
       const h=(x-other.x+t*dx)*other.ux+(y-other.y+t*dy)*other.uy
       const mask=t>0&&h>=rootLead&&h<=rootLead+span
       for(let bay=0;bay<7;bay++)for(let f=0;f<width;f++){
          const z=bay*7.48-3+6*(f+.5)/width
          const look=z-t*dz
          const a=Math.round(look/7.48)
          if(behind||mask&&a>=0&&a<7&&Math.abs(look-7.48*a)<=3)hits++
          count++
       }
    }
 }
 return [hits,count]
}
function test(f){
 const out={name:f.name,n:0,min:1,maxFin:0,shadowed:0,rays:0,net:0,averaged:0,weight:0,normalError:0,centre:0,peakRollRate:0}
 for(let m=0;m<3;m++){
   let prev
   for(let i=0;i<=steps[m]*120;i++){
      const t=epochTime(m,0)+i*.1
      const s=crossFrame(m,t).sun,body=f.pose(m,t,s),q=projections(body,s)
      const R=new T.Matrix4().makeRotationZ(body.bus*rad),d=new T.Vector3(...s)
      const aft=R.clone().multiply(new T.Matrix4().makeRotationZ(body.deck*rad))
      const bed=new T.Vector3(4.41,.437,-29.28)
      out.centre=Math.max(out.centre,bed.clone().applyMatrix4(aft).distanceTo(bed))
      for(let j=0;j<2;j++){
         const angle=[body.tilt,body.portTrim][j]
         const L=new T.Matrix4().makeRotationZ(angle*rad)
         const F=new T.Matrix4().makeRotationZ((j?-1:1)*(90-body.shade)*rad)
         const normal=x=>Math.abs(d.dot(x.applyMatrix4(R)))
         out.normalError=Math.max(out.normalError,
            Math.abs(q.solar[j]-normal(new T.Vector3(0,1,0).applyMatrix4(L))),
            Math.abs(q.heat[j]-normal(new T.Vector3(1,0,0).applyMatrix4(F))))
      }
      if(prev)out.peakRollRate=Math.max(out.peakRollRate,10*Math.abs(body.bus-prev.bus))
      prev=body
      out.n++;out.min=Math.min(q.collection,out.min);out.maxFin=Math.max(out.maxFin,q.incidence)
      if(!(i%10)){
        const [hits,total]=shadows(body,s,36,13)
        out.rays+=total;out.shadowed+=hits
        out.net+=q.collection*(total-hits)/total
        out.averaged+=q.collection;out.weight++
      }
   }
 }
 out.averaged/=out.weight;out.net/=out.weight
 assert.ok(out.normalError<1e-10&&out.centre<1e-10)
 return out
}
const trials=samples.map(test)
console.table(trials)
writeFileSync('work/experiments/vernierSolar.json',JSON.stringify(trials,null,2))
const chosen=trials[2]
assert.ok(chosen.min>=.98&&chosen.maxFin<=.05&&chosen.net>trials[1].net&&chosen.peakRollRate<.1)
