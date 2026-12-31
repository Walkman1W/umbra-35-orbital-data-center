// Optical terminal registration, illustration 30. All units in metres.
// Retain the two real deck axes (4.41 m symmetric spacing, height -1.484).
import {ruler,boundedFit} from './pinhole.mjs'
import {pathToFileURL} from 'node:url'
const param=[
 ['a',-32,-49,-18],['b',5,-1,15],['c',0,-4,4],['distance',6.31,4.22,13],['fov',26,12,39],['tx',.08,-.41,.412],['ty',-.54,-.79,.06],
 ['front',.96,.788,1.115],['rim',.925,.882,.97],['clear',.677,.611,.725],['depth',.255,.173,.352],
 ['outer',1.278,1.251,1.324],['joint',.317,.248,.355],['foot',1.115,1.021,1.172],['top',-1.188,-1.348,-1.16],
 ['table',.956,.89,1.046]
]
const start=param.map(q=>q[1])
const object=v=>Object.fromEntries(param.map(([key],i)=>[key,v[i]]))
export function terminalLayout(v){
 const r=Array.isArray(v)?object(v):v
 const {samples,eye,target,up,fov,xy,add,measure}=ruler(r)
 function ring(name,pos,n,rad,goal,w=1,fit=true){
   const ps=Array.from({length:180},(_,j)=>{
     const x=rad*Math.cos(j*Math.PI/90),y=rad*Math.sin(j*Math.PI/90)
     return xy(...pos.map((v,k)=>k===n?v:v+((n+1)%3===k?x:y)))
   })
   const xs=ps.map(p=>p[0]),ys=ps.map(p=>p[1])
   measure(name+' W',[goal[0],goal[1]],[Math.min(...xs),Math.max(...xs)],w,fit)
   measure(name+' H',[goal[2],goal[3]],[Math.min(...ys),Math.max(...ys)],w,fit)
 }
 ring('crown',[0,0,r.front],2,r.rim,[751,1257,18,602],1.28)
 ring('entrance pupil',[0,0,r.front-r.depth],2,r.clear,[799,1162,109,523],1.16)
 add('motor',[468,342],[-r.outer,0,0],1.21)
 ring('trunnion',[-r.outer+.088,0,0],0,r.joint,[438,555,235,449],1.02)
 ring('foot',[0,-1.836,0],1,r.foot,[495,1233,732,928],.91)
 ring('table',[0,r.top,0],1,r.table,[562,1177,596,699],.84)
 add('inner bearing',[579,307],[-1.1,r.joint*.356,r.joint*.919],1,false)
 add('collar fastener',[1014,716],[0,r.top-.121,r.table],1,false)
 const base=samples.filter(s=>s.fit),test=samples.filter(s=>!s.fit)
 const rms=q=>Math.sqrt(q.reduce((s,p)=>s+p.dist*p.dist,0)/q.length)
 return {r,eye,target,up,fov,samples,rms:rms(base),median:base.map(q=>q.dist).sort((a,b)=>a-b)[Math.floor(base.length/2)],held:rms(test)}
}
export function fit(v=start,n=param.length){
 function residuals(p){
   return [...terminalLayout(p).samples.filter(q=>q.fit).flatMap(q=>q.error.map(z=>z*q.weight)),
     ...param.map((q,j)=>14*(p[j]-q[1])/(q[3]-q[2]))]
 }
 return boundedFit(v,n,param,residuals)
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const rows=[start,fit(start,7),fit()].map(terminalLayout)
 for(const row of rows)console.error(row.rms,row.median,row.held)
 console.log(JSON.stringify(rows,null,2))
}
