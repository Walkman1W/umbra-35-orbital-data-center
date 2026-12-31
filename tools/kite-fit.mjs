// Perspective study for illustration 26. No image data is fitted or
// projected onto the asset. Ordinary pinhole projection, metres in Three.
import {pathToFileURL} from 'node:url'
import {ruler,boundedFit} from './pinhole.mjs'
const rad=Math.PI/180
const parameters=[
 ['a',33,19,46],['b',13.5,6,21],['c',0,-3.3,3.3],['distance',21,15.5,38],['fov',26,16,41],['tx',0,-2,2],['ty',.36,-1.3,2.1],
 ['nose',1.31,1.091,1.531],['eyeX',1.81,1.62,2.411],['eyeY',1.45,1.12,2.034],['eyeZ',7.31,6.605,7.86],
 ['joint',2.32,1.925,2.85],['wing',7.5,6.45,9.3],['chord',2.73,2.35,3.85],['rise',.22,-.066,.612],['run',.1,-1.45,1.328],['roll',11,0,22],
 ['rear',-7.7,-8.35,-7.15],['rx',1.52,1.27,1.744],['ry',.68,.52,.836],['rib',4.05,3.4,5.21],['angle',36,29.3,44],['taper',1.41,1.075,1.76],
 ['aerial',2.63,2.25,3.5]
]
const a0=parameters.map(q=>q[1])
const object=v=>Object.fromEntries(parameters.map(([key],i)=>[key,v[i]]))
export function kiteLayout(v){
 const r=Array.isArray(v)?object(v):v
 const {samples,eye,target,up,fov,xy,add,measure}=ruler(r)
 add('face',[343,689],[0,0,9],1.63)
 const nose=Array.from({length:8},(_,i)=>{
    const q=Math.PI/4*(i+.5)
    return xy(r.nose/Math.cos(Math.PI/8)*Math.cos(q),r.nose/Math.cos(Math.PI/8)*Math.sin(q),8.91)
 })
 const xs=nose.map(q=>q[0]),ys=nose.map(q=>q[1])
 measure('noseWidth',[205,483],[Math.min(...xs),Math.max(...xs)],.91)
 measure('noseHeight',[535,841],[Math.min(...ys),Math.max(...ys)],.91)
 add('eyeL',[218,416],[-r.eyeX,r.eyeY,r.eyeZ],1.19)
 add('eyeR',[614,493],[r.eyeX,r.eyeY,r.eyeZ],1.19)
 add('portLamp',[232,490],[-r.eyeX,r.eyeY-.612,r.eyeZ-.068],1,false)
 add('starLamp',[626,561],[r.eyeX,r.eyeY-.612,r.eyeZ-.068],1,false)
 const panel=(s,e,t)=>[s*(r.joint+e*r.wing),r.rise-t*.5*r.chord*Math.sin(r.roll*rad),r.run+t*.5*r.chord*Math.cos(r.roll*rad)]
 for(const [name,s,goals] of [['L',-1,[[30,281],[154,218],[449,365],[577,291]]],['R',1,[[1609,581],[1633,471],[946,459],[1014,371]]]]){
   for(let i=0;i<4;i++)add('wing'+name+i,goals[i],panel(s,i<2?1:0,i%2?-1:1),i<2?1.05:.74)
 }
 add('mast',[1014,84],[0,r.aerial,r.rear+.92],1.1)
 add('tip',[1063,246],[.4,0,-8.7],1,false)
 for(const [s,name,hi,lo,base] of [[-1,'L',[808,59],[768,364],[924,176]],[1,'R',[1315,78],[1286,379],[1110,210]]]){
    add('hinge'+name,base,[s*r.rx,r.ry,r.rear],.63)
    for(const j of [1,-1]){
      if(j<0&&s<0)continue
      const x=s*(r.rx+r.rib*Math.cos(rad*r.angle)),y=j*(r.ry+r.rib*Math.sin(rad*r.angle))
      add('aero'+name+j,j===1?hi:lo,[x,y,r.rear],.92)
    }
 }
 const all=samples.filter(q=>q.fit)
 const dist=all.map(q=>q.dist).sort((a,b)=>a-b)
 const main=all.filter(q=>q.name.startsWith('wing')||q.name==='face'||q.name.startsWith('aero'))
 const margin=main.reduce((m,{model:[x,y]})=>Math.min(m,x,1672-x,y,941-y),1e6)
 return {r,eye,target,up,fov,margin,samples,median:dist[Math.floor(dist.length/2)],p90:dist[Math.floor(dist.length*.9)],held:samples.filter(q=>!q.fit).map(q=>q.dist)}
}
export function fit(v=a0,terms=parameters.length){
 function residuals(p){
   const {samples,margin}=kiteLayout(p)
   return [...samples.filter(q=>q.fit).flatMap(q=>q.error.map(z=>q.weight*z)),
     ...parameters.map((q,j)=>14*(p[j]-q[1])/(q[3]-q[2])), Math.min(0,margin-34)*2]
 }
 return boundedFit(v,terms,parameters,residuals)
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const rows=[a0,fit(a0,7),fit()].map(kiteLayout)
 for(const row of rows)console.error(row.median,row.p90,row.margin,row.held)
 console.log(JSON.stringify(rows,null,2))
}
