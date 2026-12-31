// Calibrate the orbital chase shot against 38-seed.png at native resolution.
// The emitter and horizon remain independent from the hardware parameters.
import {ruler,boundedFit} from './pinhole.mjs'
import {reference,dip,sunlight} from '../src/horizon.js'
import {rad} from '../src/flight.js'
import {vec} from '../src/rig.js'
import {pathToFileURL} from 'node:url'

const rows=[['a',14,5,29],['b',12,3,27],['c',5.4,-9,12],['distance',12,7,29],
    ['fov',16.5,8,27],['tx',0,-.41,.41],['ty',-.13,-.5,.18]]
const h=[[4,5.6,-12,16],[3,.05,-.1,.2],[2,16,-2,32],[1,2.8,.5,8]]
const pack=v=>Object.fromEntries(rows.map(([name],i)=>[name,v[i]]))
const score=values=>({n:values.length,mean:values.reduce((s,v)=>s+v.dist,0)/values.length,max:Math.max(...values.map(v=>v.dist))})
function report(v){
 const r=pack(v),{xy,target,eye,right,up,samples,add}=ruler(r)
 add('aperture',[737,439],[0,0,1.018],1.28)
 add('visor shoulder',[719,304],[0,.378,1.027],.63)
 for(const d of [-1,1]){
    const left=d<0
    add('rim '+d,left?[590,425]:[880,452],[.44*d,0,.993])
    add('front crown '+d,left?[555,180]:[953,208],[.605*d,.792,.822])
    add('sill '+d,left?[550,631]:[941,662],[.605*d,-.792,.822])
    add('bearing '+d,left?[482,361]:[1082,415],[.95*d,.053,.235])
    add('outboard top '+d,left?[47,171]:[1657,339],[2.967*d,.543,.235])
    add('outboard low '+d,left?[11,442]:[1621,600],[2.967*d,-.437,.235])
    add('small jet high '+d,left?[575,220]:[944,245],[.584*d,.612,.971],1,false)
    add('small jet low '+d,left?[562,595]:[919,627],[.584*d,-.612,.971],1,false)
    add('radiator tip '+d,left?[388,751]:[1010,831],[d*(.608+.60*Math.sin(43*rad)),-.803-.6*Math.cos(43*rad),.659],1,false)
 }
 add('status',[745,246],[0,.587,.965],1,false)
 add('visor front',[674,338],[0,.378,1.283],1,false)
 const ps=[]
 for(const d of [-1,1])for(const y of [-.438,.544])for(const x of [1.056,2.967])ps.push(xy(d*x,y,.235))
 for(const d of [-1,1])for(const z of [-.68,.682]){
   ps.push(xy(d*.338,1.012,z),xy(d*1.06,-1.279,z))
 }
 const gate=[Math.min(...ps.map(p=>p[0])),1672-Math.max(...ps.map(p=>p[0])),Math.min(...ps.map(p=>p[1])),941-Math.max(...ps.map(p=>p[1]))]
 return {r,eye,target,right,up,gate,fit:score(samples.filter(a=>a.fit)),held:score(samples.filter(a=>!a.fit)),samples}
}
function sphere(p,fov){
 const [roll,limb,a,phase]=p
 const frame=reference(vec(0,0,1),vec(),roll*rad,limb)
 const sun=sunlight(frame,a*rad,phase)
 const f=.5*941/Math.tan(rad*fov*.5)
 const model=[836-f*sun.x/sun.z,470.5+f*sun.y/sun.z]
 const errors=[model[0]-1661,model[1]-277]
 const y=[]
 for(const [screen,j] of [[12,559],[757,615],[1654,733]]){
    let lo=-2,hi=2
    for(let i=0;i<48;i++){
       const mid=(lo+hi)*.5
       if(vec((screen-836)/f,mid,-1).normalize().dot(frame.up)<-Math.sin(dip))lo=mid
       else hi=mid
    }
    const m=470.5-f*(lo+hi)/2
    errors.push(m-j);y.push(m)
 }
 return {p,y,model,errors}
}
export function seedFit(){
 const first=rows.map(row=>row[1])
 const error=v=>{
    const a=report(v)
    return [...a.samples.filter(q=>q.fit).flatMap(q=>q.error.map(d=>d*q.weight)),
      ...a.gate.map(m=>Math.min(m-20,0)*9),...v.map((k,j)=>(k-first[j])*.317)]
 }
 const x=boundedFit(first,first.length,rows,error)
 const camera=report(x)
 const p=boundedFit(h.map(row=>row[1]),4,h,x=>sphere(x,camera.r.fov).errors)
 return {initial:report(first),camera,sky:sphere(p,camera.r.fov)}
}
if(typeof process!=='undefined'&&process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 console.log(JSON.stringify(seedFit(),null,2))
