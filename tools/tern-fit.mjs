// Match the concept lens, not an orthographic trace. Local +Z points aft.
import {pathToFileURL} from 'node:url'
import {boundedFit,ruler} from './pinhole.mjs'
const R=Math.PI/180
export const centre=7.12
const rows=[
 ['a',132,98,163],['b',35,8,68],['c',-8,-53,38],
 ['tx',0,-3.25,3.25],['ty',0,-3,3],['distance',19.6,13,61],['fov',28,10,53],
 ['r',3.437,3.24,3.59],['panel',1.267,1.14,1.379],['photo',2.566,2.396,2.741]
]
const initial=rows.map(q=>q[1])
function stats(s){
 const x=s.map(t=>t.dist).sort((a,b)=>a-b),n=x.length
 return {n,median:.5*(x[n>>1]+x[(n-1)>>1]),rms:Math.sqrt(x.reduce((k,v)=>k+v*v,0)/n),max:x.at(-1)}
}
export function assess(v){
 const r=Object.fromEntries(rows.map(([k],i)=>[k,v[i]]))
 const {eye,target,right,up,samples,add,xy,measure}=ruler(r)
 const p=(x,y,z)=>[x,y,z-centre]
 const a=(r,d,z,t=0)=>p(r*Math.cos(d*R)-t*Math.sin(d*R),r*Math.sin(d*R)+t*Math.cos(d*R),z)
 const margins=[]
 const rim=(points,name,min,max,w=1)=>{
    const q=points.map(pt=>xy(...pt)),x=q.map(p=>p[0]),y=q.map(p=>p[1])
    const low=[Math.min(...x),Math.min(...y)],high=[Math.max(...x),Math.max(...y)]
    if(low) margins.push(...low,1672-high[0],941-high[1])
    if(name){measure(name+' low',min,low,w);measure(name+' high',max,high,w)}
 }
 const circle=(r,z)=>Array.from({length:64},(_,i)=>a(r,i*360/64,z))
 rim(circle(2.282,.092),'hatch',[1294,389],[1564,774],1.21)
 add('hub',[1432,571],p(0,0,.379),1.39)
 rim([...circle(r.r+.051,2.936),...circle(r.r+.052,12.895),...circle(3.17,13.168)],'outer',[102,48],[1542,803],.78)
 add('tail jet A',[179,416],a(4.17,0,11.715),1.037)
 add('tail jet B',[220,68],a(4.17,90,11.715),1.037)
 add('lower brake',[1171,782],a(4.022,0,3.215),1.15)
 add('upper brake',[1295,314],a(4.022,90,3.215),1.15)
 add('lower camera',[1274,727],a(r.photo,0,.964),.81,false)
 add('upper camera',[1322,410],a(r.photo,90,.964),.81,false)
 add('camera mount',[1341,387],a(r.photo+.264,90,1.322),.462)
 for(let i=0;i<3;i++){
   const z=4.575+i*3.52
   const x=a(r.r+.013,45,z)
   add('door '+i,[[979,525],[594,414],[238,294]][i],x,i===1?1.21:.953)
   add('rail '+i,[[1019,297],[657,201],[305,125]][i],a(r.r,68,z),.64)
   add('clasp '+i,[[981,425],[590,323],[246,217]][i],a(r.r+.013,45,z,.778),.81)
   if(i<2){
     add('panel fore '+i,[[1113,575],[740,455]][i],a(r.r,45,z-r.panel),.77)
     add('blanket '+i,[[811,472],[390,336]][i],a(r.r-.172,45,z+1.76),1.18)
   }
   if(i===1){
     add('stencil high',[538,343],a(r.r+.019,45,z+.551,.557),.52,false)
     add('stencil low',[643,478],a(r.r+.019,45,z-.551,-.557),.52,false)
   }
 }
 for(const h of [4.465,11.715])for(const az of [0,90,180,270]){
    const hull=[]
    for(const d of [-1,1])for(const b of [-1,1])hull.push(a(4.496,az,h+d*.97,b*.622),a(4.632,az,h+.17,b*.183),a(4.194,az,h+(h<6?-1:1)*1.25,b*.54))
    rim(hull)
 }
 const axial=-(eye[2]+centre)
 const face=axial/Math.hypot(eye[0],eye[1],axial)
 return {r,eye,target,right,up,axial,face,margin:Math.min(...margins),margins,fit:stats(samples.filter(v=>v.fit)),held:stats(samples.filter(v=>!v.fit)),samples}
}
const solve=terms=>{
 const loss=x=>{
   const stage=assess(x)
   return [...stage.samples.filter(t=>t.fit).flatMap(q=>q.error.map(e=>e*q.weight)),
    ...stage.margins.map(m=>Math.min(0,m-26)*8),
    Math.min(0,stage.axial-4.7)*187, Math.min(0,stage.face-.472)*2200,
    ...x.map((n,i)=>(n-initial[i])/(rows[i][3]-rows[i][2])*(i<7?4:30))]
 }
 return boundedFit(initial,terms,rows,loss)
}
export function compare(){
 return {initial:assess(initial),camera:assess(solve(7)),both:assess(solve(10))}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(compare(),null,2))
