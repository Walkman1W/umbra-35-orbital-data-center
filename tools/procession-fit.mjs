// Solve the composition, never alter either pressure hull to fit the illustration.
// Distances in metres in the actual game frame. +Z points toward the collar.
import {pathToFileURL} from 'node:url'
import {boundedFit,ruler} from './pinhole.mjs'
import {span,rootLead} from '../src/blanket.js'
import {rad} from '../src/flight.js'
const keys=['a','b','tx','ty','distance','fov','tilt','portTrim','c']
const base=[
 [30,17,64],[12,-2,25],[8,0,24],[.6,-12,11],[63,44,105],[38,26,59],[10.32,-4,19],[-11.181,-16,6],[0,-13,13]
]
const relay=[
 [50,-45,95],[17,-21,58],[-13.39,-32,-4],[-9.24,-18,-4],[45,24,129],[38,28,57],[0,0,0],[0,0,0],[9,-58,46]
]
const unpack=v=>Object.fromEntries(v.map((x,i)=>[keys[i],x]))
const previous=[Math.atan2(-.887,.402)/rad,Math.atan2(.342,Math.hypot(.887,.402))/rad,19.5,1.75,99,38,3.9,3.9,0]
function assess(r,pack,edges){
 const {eye,target,up,fov,xy,samples}=pack
 const vals=edges.map(p=>xy(...p)),x=vals.map(e=>e[0]),y=vals.map(e=>e[1])
 const bounds=[Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)]
 const margin=Math.min(bounds[0],bounds[1],1672-bounds[2],941-bounds[3])
 const sorted=samples.filter(s=>s.fit).map(s=>s.dist).sort((a,b)=>a-b)
 const p=q=>sorted[Math.floor(q*sorted.length)]
 return {r,eye,target,up,fov,bounds,margin,samples,median:p(.5),p90:p(.9),held:samples.filter(s=>!s.fit).map(q=>q.dist)}
}
const sides=[-1,1]
export function hull(v){
 const r=unpack(v),pack=ruler(r),{add,measure,xy}=pack
 const ring=Array.from({length:64},(_,j)=>[5.668*Math.sin(j*Math.PI/32),5.668*Math.cos(j*Math.PI/32),31.31])
 const x=ring.map(w=>xy(...w)[0]),y=ring.map(w=>xy(...w)[1])
 const edges=[...ring]
 add('collar',[314,610],[0,0,31.35],1.37)
 measure('width',[103,528],[Math.min(...x),Math.max(...x)],.847)
 measure('height',[361,878],[Math.min(...y),Math.max(...y)],.835)
 add('aft',[1254,337],[0,0,-30.16],1.375)
 add('antenna',[980,312],[0,6.18,-13.18],.6,false)
 for(const s of sides){
   const t=rad*(s===1?r.tilt:r.portTrim),tip=span+rootLead
   const edge=z=>[s*(4.97+tip*Math.cos(t)),-.816+s*tip*Math.sin(t),z]
   const fore=24.22,back=-20.66
   add('fore'+s,s===1?[1275,624]:[75,323],edge(fore),.93)
   add('aft'+s,s===1?[1364,430]:[466,290],edge(back),1.1)
   add('mid'+s,s===1?[1348,495]:[279,302],edge((fore+back)*.5),.67)
   for(const z of [fore+3.26,back-3.26])edges.push(edge(z))
 }
 return assess(r,pack,edges)
}
export function kite(v){
 const r=unpack(v),pack=ruler(r),{add}=pack
 const edges=[]
 add('lensL',[1142,129],[-1.913,1.691,7.805],1.15)
 add('lensR',[1232,152],[1.913,1.691,7.805],1.15)
 add('arrayL',[1027,94],[-9.238,.409,1.308],1.37)
 add('arrayR',[1617,242],[9.238,.409,1.308],1.37)
 add('nose',[1174,214],[0,0,9.027],1.55)
 add('mast',[1369,77],[0,2.379,-6.927],.8,false)
 add('light',[1174,248],[0,-1,9.027],.71,false)
 add('vaneA',[1278,22],[-4.473,2.45,-7.878])
 add('vaneB',[1509,60],[4.473,2.45,-7.878])
 add('vaneC',[1471,169],[4.473,-2.45,-7.878],.72,false)
 for(const s of sides)for(const t of sides){
   edges.push([s*9.25,.409-t*.142,1.308+t*1.253],[s*1.31,t*1.31,9.04],[s*4.53,2.499*t,-7.87],[s*4.175,2.46*t,-9.27])
 }
 return assess(r,pack,edges)
}
function fit(f,rows,n,margin,indices=null){
 const order=indices??rows.map((_,i)=>i).slice(0,n)
 const p=order.map(i=>[''+i,...rows[i]])
 const merge=values=>rows.map(([v],i)=>order.includes(i)?values[order.indexOf(i)]:v)
 const loss=values=>{
   const q=f(merge(values))
   return [...q.samples.filter(w=>w.fit).flatMap(w=>w.error.map(k=>k*w.weight)),
     ...values.map((v,i)=>5*(v-p[i][1])/(p[i][3]-p[i][2])),12*Math.min(0,q.margin-margin)]
 }
 return merge(boundedFit(p.map(q=>q[1]),p.length,p,loss))
}
export function study(){
 const rows=[previous,fit(hull,base,5,31),fit(hull,base,8,31)].map(hull)
 const params=relay.map(a=>a.slice())
 params[5][0]=rows[2].fov
 const wing=kite(fit(kite,params,null,18,[0,1,2,3,4,8]))
 return {rows,wing}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const data=study()
 for(const {r,median,p90,held,margin} of [...data.rows,data.wing])console.error(median,p90,held,margin,r)
 console.log(JSON.stringify(data,null,2))
}
