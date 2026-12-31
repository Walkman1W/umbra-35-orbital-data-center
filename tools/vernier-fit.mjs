// Station-scale calibration of concept 31. Unwrapped u increases to
// camera-right, v points aft, h is the radial stand-off on the curved drum.
import {ruler,boundedFit} from './pinhole.mjs'
import {writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
export const radius=3.288
const terms=[
 ['a',-31,-54,-6],['b',-27,-47,-9],['c',-11,-31,3],['distance',1.26,.66,2.73],
 ['fov',29,13,49],['tx',.048,-.07,.25],['ty',.089,.03,.273],
 ['slot',-.246,-.39,-.128],['aperture',.307,.223,.464],['arch',.194,.152,.213],
 ['shoe',.22,.134,.316],['sensor',.193,.135,.261],['bracket',.133,.087,.17],
 ['read',.083,.067,.115],['ID',.312,.211,.497],['screw',.045,-.026,.087]
]
const initial=terms.map(q=>q[1])
export const develop=(u,v,h=0)=>[(radius+h)*Math.sin(u/radius),v,(radius+h)*Math.cos(u/radius)-radius]
export function register(vec){
 const r=Object.fromEntries(terms.map(([k],i)=>[k,vec[i]]))
 const {samples,eye,target,up,fov,xy,add,measure}=ruler(r)
 const point=(n,x,y,u,v,h,w=1,use=true)=>add(n,[x,y],develop(u,v,h),w,use)
 const edge=(n,x,y,v,h,w=1,use=true)=>{
   let l=-1.49,a=2.1
   for(let i=0;i<32;i++){
      const s=.5*(l+a)
      if(xy(...develop(s,v,h))[0]<x)l=s
      else a=s
   }
   measure(n,[y],[xy(...develop(l,v,h))[1]],w,use)
 }
 for(const [x,y] of [[25,508],[334,532],[768,599],[940,634],[1280,747],[1510,843]])edge('split '+x,x,y,0,0,1.45)
 edge('race shoulder',92,386,.078,.002,1.035)
 edge('shell',462,143,.216,.025)
 edge('code track',466,590,-.038,-.013)
 edge('service line',1444,369,.303,.017,.9)
 const left=r.slot-r.aperture*.5,right=left+r.aperture
 point('portal left',170,391,left,.079,.026)
 point('portal right',660,460,right,.079,.026)
 point('portal upper',261,194,left+.045,r.arch,.026)
 point('portal return',641,275,right-.045,r.arch,.026)
 point('upper hinge',942,448,r.shoe-r.sensor*.27,r.bracket,.047)
 point('fibre socket',928,267,r.shoe-.093,.259,.049)
 point('flight number',1141,258,r.ID,.298,.039)
 point('lock bolt',751,336,r.screw,.174,.028)
 point('housing west',990,596,r.shoe-r.sensor*.5,.016,r.read,.9)
 point('housing east',1221,597,r.shoe+r.sensor*.5,.048,r.read,.9)
 point('arrow',1064,648,r.shoe-r.sensor*.159,-.021,r.read,1.5)
 point('roller centre',408,416,r.slot,.095,.002,1,false)
 point('status LED',1199,631,r.shoe+.40*r.sensor,.019,r.read+.003,1,false)
 edge('index holdout',1453,860,-.039,-.013,1,false)
 edge('upper holdout',783,300,.216,.025,1,false)
 const rms=q=>Math.sqrt(q.reduce((s,p)=>s+p.dist*p.dist,0)/q.length)
 const base=samples.filter(q=>q.fit),held=samples.filter(q=>!q.fit)
 return {r,eye,target,up,fov,samples,rms:rms(base),median:base.map(s=>s.dist).sort((a,b)=>a-b)[base.length>>1],held:rms(held)}
}
function align(n){
 return boundedFit(initial,n,terms,v=>[...register(v).samples.filter(s=>s.fit).flatMap(s=>s.error.map(x=>x*s.weight)),...terms.map((q,i)=>16*(v[i]-q[1])/(q[3]-q[2]))])
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const runs=[initial,align(7),align(terms.length)].map(register)
 for(const q of runs)console.log('RMS',q.rms,'median',q.median,'held',q.held)
 const s=runs.at(-1)
 console.log(s.r)
 console.log(s.samples.map(p=>p.name+' '+p.error.map(Math.round).join('/')).join('    '))
 writeFileSync('work/experiments/vernierFit.json',JSON.stringify(runs,null,2))
}
