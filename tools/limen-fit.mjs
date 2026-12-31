// A constrained reading of frame 32 in metres. Image-space annotations
// inform only the lens and manufacture dimensions, never the material.
import {ruler,boundedFit} from './pinhole.mjs'
import {writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
const terms=[
 ['a',-29,-47,-9],['b',4,-12,11],['c',0,0,0],['distance',11.8,7,27],
 ['fov',39,21,72],['tx',1.21,.18,2.45],['ty',0,-.61,.71],
 ['d',2.275,1.965,2.57],['foot',3.52,3.48,3.861],['spread',6.2,5.7,9.23],
 ['pin',2.484,2.446,2.593],['guide',1.83,1.752,2.033],['aperture',1.629,1.527,1.744]
]
const rad=Math.PI/180
const initial=terms.map(q=>q[1])
export function register(vec){
 const cfg=Object.fromEntries(terms.map(([k],i)=>[k,vec[i]]))
 const {samples,eye,target,up,fov,xy,add,measure}=ruler(cfg)
 const {d,foot,spread,pin,guide,aperture}=cfg
 const polar=(r,a,z)=>[r*Math.cos(a*rad),r*Math.sin(a*rad),z]
 const point=(n,x,y,r,a,z,w=1,use=true)=>add(n,[x,y],polar(r,a,z),w,use)
 const edge=(n,target,r,z,i,sign=1,fit=true,w=1)=>{
   let a=i===1?90:0
   if(sign<0)a+=180
   let l=a-84,h=a+84
   const pos=u=>xy(...polar(r,u,z))[i]
   for(let j=0;j<36;j++){
     const x=(l*2+h)/3,y=(l+h*2)/3
     if((pos(x)-pos(y))*sign*(i===1?-1:1)<0)l=x
     else h=y
   }
   measure(n,[target],[pos((l+h)/2)],w,fit)
 }
 edge('back shell · sun',1239,5.688,.29,0)
 edge('back shell · shade',138,5.688,.29,0,-1,false)
 edge('shield · left',361,4.124,.29,0,-1)
 edge('shield · right',1112,4.124,.29,0)
 edge('crown · left',526,2.288,d-.139,0,-1)
 edge('crown · right',1083,2.288,d-.139,0)
 edge('crown · top',161,2.288,d-.139,1,1)
 edge('crown · bottom',742,2.288,d-.139,1,-1)
 edge('passage · left',616,aperture,d,0,-1)
 edge('passage · right',1036,aperture,d,0)
 edge('passage · top',244,aperture,d,1)
 edge('passage · bottom',672,aperture,d,1,-1)
 for(const [j,[a,x,y,k,u,v,i,m,l,s,r,t]] of [
   [90,735,67,90,853,79,150,540,271,30,1045,303],
   [210,448,656,210,409,599,270,787,773,150,512,331],
   [330,1127,584,330,1084,643,30,1053,367,270,872,770]
 ].entries()){
   point('upper lug '+j,x,y,foot,a+spread,.762,.72,j!==1)
   point('lower lug '+j,u,v,foot,k-spread,.762,.72,j!==2)
   point('upper wrist '+j,m,l,pin,i-spread,d-.347,.64)
   point('lower wrist '+j,r,t,pin,s+spread,d-.347,.64)
 }
 point('guide north',854,285,guide,90,d+.285,1.3)
 point('guide port',716,567,guide,210,d+.285,1.2)
 point('guide starboard',979,563,guide,330,d+.285,1,false)
 point('hook sun',978,283,2.127,30,d+.151,1.18)
 point('hook shade',701,267,2.127,150,d+.151,1.18)
 point('hook lower',849,681,2.127,270,d+.151,1.18)
 point('remote hatch seam',873,512,0,0,-5.73,.3,false)
 const rms=q=>Math.sqrt(q.reduce((s,p)=>s+p.dist*p.dist,0)/q.length)
 const base=samples.filter(q=>q.fit),held=samples.filter(q=>!q.fit)
 return {cfg,eye,target,up,fov,samples,rms:rms(base),median:base.map(s=>s.dist).sort((a,b)=>a-b)[base.length>>1],held:rms(held),localHeld:rms(held.slice(0,-1))}
}
function align(n){
 return boundedFit(initial,n,terms,v=>[...register(v).samples.filter(s=>s.fit).flatMap(s=>s.error.map(x=>x*s.weight)),...terms.map((q,i)=>13*(v[i]-q[1])/(q[3]-q[2]||1))])
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const runs=[initial,align(7),align(terms.length)].map(register)
 for(const {rms,median,held,localHeld,cfg,eye,target} of runs)console.log([rms,median,held,localHeld].map(x=>x.toFixed(1)),JSON.stringify([cfg,eye,target]))
 const r=runs.at(-1)
 for(const {name,goal,model} of r.samples)console.log(name,goal.join(),model.map(Math.round).join())
 if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(runs,null,2)+'\n')
}
