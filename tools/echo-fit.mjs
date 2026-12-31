// A single concept sheet cannot identify absolute scale. Nominal clear
// aperture 1.6 m anchors the ECHO silhouette. All dimensions in metres.
import {pathToFileURL} from 'node:url'
import {ruler,boundedFit} from './pinhole.mjs'
const deg=Math.PI/180
const parameters=[
  ['a',-52,-73,-31],['b',-1.48,-5,4],['c',0,-1,1],['distance',10.52,6.9,19.28],
  ['fov',32,19,45],['tx',1.34,.43,2.38],['ty',2.24,1.57,3.45],
  ['pitch',15,7.5,22],['axis',3.24,2.978,4.12],['nose',2.61,1.89,3.21],
  ['rear',2,1.61,2.47],['cap',.93,.84,.997],['tail',.766,.605,.844],
  ['leg',1.47,1.29,1.625],['trunnion',.575,.46,.7],
  ['pad',2.779,2.17,3.75],['base',1.8,1.6,2.13],['gear',1.489,1.18,1.948],
  ['drive',.91,.72,1.109],['pivot',1.366,1.074,1.708],['ring',.382,.317,.508],
  ['back',-.478,-.73,-.17],['deck',5.574,4.2,8.74]
]
const v0=parameters.map(q=>q[1]),get=v=>Object.fromEntries(parameters.map(([key],i)=>[key,v[i]]))
export function echoLayout(v){
 const r=Array.isArray(v)?get(v):v
 const {samples,eye,target,up,fov,xy,add,measure}=ruler(r)
 const cos=Math.cos(r.pitch*deg),sin=Math.sin(r.pitch*deg)
 const p=(x,y,z)=>[x,r.axis+y*cos+z*sin,z*cos-y*sin]
 const range=(name,goal,points,j,w=1,fit=true)=>{
   const a=points.map(a=>xy(...a)[j])
   measure(name,goal,[Math.min(...a),Math.max(...a)],w,fit)
 }
 const angles=Array.from({length:128},(_,j)=>Math.PI*j/64)
 const front=Array.from({length:8},(_,j)=>{
   const a=Math.PI/4*(j+.5)
   return p(Math.cos(a)*r.cap/Math.cos(Math.PI/8),Math.sin(a)*r.cap/Math.cos(Math.PI/8),r.nose)
 })
 const span=(z,h)=>angles.map(a=>p(Math.cos(a)*h,Math.sin(a)*h,z))
 const ring=(h,y)=>angles.map(a=>[Math.sin(a)*h,y,Math.cos(a)*h])
 // Optical axis and octagonal rim, not the reflection.
 add('optic',[995,207],p(0,0,r.nose),.948)
 range('faceX',[868,1127],front,0,1.173)
 range('faceY',[18,389],front,1,1.5)
 range('pupilX',[882,1081],span(r.nose-.113,.8),0,1.15)
 range('pupilY',[67,352],span(r.nose-.113,.8),1,1.15)
 add('spider',[966,216],p(0,0,r.nose-.174),.951)
 const tail=span(-r.rear,r.tail)
 range('tailY',[252,446],tail,1,.782)
 const back=span(r.back,.914)
 range('housing',[343,556],back,0,.46)
 measure('tailEdge',[261],[Math.min(...tail.map(pt=>xy(...pt)[0]))])
 // Rotary bases and ground plane horizon.
 for(const [name,h,y,bounds] of [['platform',r.pad,.078,[164,1101,766,898]],['anchor',r.base,.104,[299,914,768,854]],
       ['gear',r.gear,r.drive,[364,871,660,735]],['flange',r.gear*.973,r.pivot,[385,841,593,648]]]){
   const pts=ring(h,y)
   range(name+'X',bounds.slice(0,2),pts,0,.9)
   range(name+'Y',bounds.slice(2),pts,1,.94)
 }
 const axis=angles.map(a=>[-r.leg+.194,r.axis+Math.sin(a)*r.trunnion,r.trunnion*Math.cos(a)])
 add('trunnion',[442,329],[-r.leg,r.axis,0],1.3)
 add('inner motor',[520,331],[-1.025,r.axis,0],.8)
 range('bearing',[232,426],axis,1,.92)
 range('gear drive',[673,734],[[0,r.drive+r.ring/2,r.gear*.57],[0,r.drive-r.ring/2,r.gear*.57]],1,.82)
 add('foot',[570,626],[-r.leg+.15,r.pivot+.032,.847],.62)
 add('upper fork',[854,578],[r.leg-.104,r.pivot+.282,.925],.71)
 add('horizon',[836,522],[Math.sin(r.a*deg)*-1e5,0,Math.cos(r.a*deg)*-1e5],1.15)
 const rail=ring(r.deck,1.041)
 measure('handrail',[645],[Math.min(...rail.map(q=>xy(...q)[1]))],.55)
 // Reserved data.
 for(const [name,pt,goal] of [
    ['upper tab',p(0,r.cap,r.nose),[991,33]],['lower tab',p(0,-r.cap,r.nose),[1032,377]],
    ['inner tab',p(-r.cap,0,r.nose),[875,186]],['outer tab',p(r.cap,0,r.nose),[1118,213]],
    ['guide',p(-.585,r.cap+.296,.811),[640,96]]
 ])add(name,goal,pt,1,false)
 const distances=samples.filter(o=>o.fit).map(o=>o.dist).sort((a,b)=>a-b)
 const margin=Math.min(...front.map(q=>xy(...q)[1]))
 return {r,eye,target,up,fov,margin,samples,median:distances[distances.length>>1],p90:distances[Math.floor(.9*distances.length)],held:samples.filter(q=>!q.fit).map(q=>q.dist)}
}
export function solve(terms=parameters.length){
 return boundedFit(v0,terms,parameters,values=>{
   const {samples,margin,r}=echoLayout(values)
   return [...samples.filter(o=>o.fit).flatMap(o=>o.error.map(x=>o.weight*x)),
    ...parameters.map((q,j)=>16*(values[j]-q[1])/(q[3]-q[2])),
    Math.min(0,margin-20)*2.2,Math.min(0,r.axis-r.rear-r.pivot-.156)*139]
 })
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 console.log(JSON.stringify([v0,solve(7),solve()].map(echoLayout),null,2))
