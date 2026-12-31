// Verify actual plate, vane and solar normals in the same instance order
// used by Blender. Write poses in the Blender component frame.
import {loadKite,kiteNodes} from './kite-transfer.mjs'
import {field,targetRig,telescopeDistance} from '../src/link-optics.js'
import {placeKite} from '../src/kite-rig.js'
import {passes,sunrise,path,dawnCross} from '../src/passes.js'
import {rad} from '../src/flight.js'
import {Hz} from '../src/survey.js'
import {vec} from '../src/rig.js'
import {writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
const data={hz:Hz,frames:0,instances:0,panels:0,vanes:0,eyes:0,neutral:0,tilted:0,increased:0,
   maxAim:0,minAim:0,maxVane:0,worstEye:0,worstNormal:0,worstProjection:0,
   boundingPoints:0,distance:telescopeDistance,tapeStep:8,groups:[]}
const x=vec(),y=vec(),z=vec()
const rig=await loadKite(),points={}
for(const [key,obj] of Object.entries(rig.batches)){
 const g=obj.geometry
 g.computeBoundingBox()
 const b=g.boundingBox
 points[key]=Array.from({length:8},(_,i)=>vec((i&1?b.min:b.max).x,(i&2?b.min:b.max).y,(i&4?b.min:b.max).z))
}
const order=Object.fromEntries(kiteNodes.map(([key,i],idx)=>[key+'/'+i,idx]))
const tape=[]
for(const [mode,list] of passes.entries())for(const o of list){
  const first=tape.length
  for(let j=o.open*Hz;j<=o.close*Hz;j++){
     const t=j/Hz
     const q=path(o,t),solar=vec(...sunrise(t-dawnCross(mode)))
     const {rotation,pose}=targetRig(q,solar,t)
     const local=rotation.clone().invert()
     const sun=solar.applyQuaternion(local)
     const target=vec(-q.x,-q.y,-q.z).multiplyScalar(1000).applyQuaternion(local)
     const ray=target.clone().normalize(),range=target.length()
     const sample=(j-o.open*Hz)%data.tapeStep===0||j===o.close*Hz
     const block=[]
     const aim=pose[0].aim/rad
     data.maxAim=Math.max(data.maxAim,aim);data.minAim=Math.min(data.minAim,aim)
     data.maxVane=Math.max(data.maxVane,Math.abs(pose[0].sweep[0])/rad)
     data.frames++
     placeKite(pose,(key,i,p,r)=>{
        data.instances++
        if(key==='KiteMonocular'){
          x.copy(target).sub(p).normalize()
          z.set(0,0,1).applyQuaternion(r)
          data.worstEye=Math.max(data.worstEye,x.distanceTo(z))
          data.eyes++
        }
        if(key.startsWith('KitePanel')){
          y.set(0,1,0).applyQuaternion(r)
          data.worstNormal=Math.max(data.worstNormal,y.distanceTo(sun))
          data.panels++
        }
        if(key==='KiteVane'){
          const a=Math.abs(Math.cos(pose[i>>1].cant)*sun.y)
          const b=Math.abs(y.set(0,1,0).applyQuaternion(r).dot(sun))
          data.neutral+=a
          data.tilted+=b
          if(b>a+1e-10)data.increased++
          data.vanes++
        }
        if(sample)block[order[key+'/'+i]]=[p.x,-p.z,p.y,r.w,r.x,-r.z,r.y].map(v=>+v.toFixed(9))
        for(const pt of points[key]){
           x.copy(pt).applyQuaternion(r).add(p)
           const axial=x.dot(ray)
           const rho=x.addScaledVector(ray,-axial).length()
           const trueScale=range/(range-axial),render=telescopeDistance/(telescopeDistance-axial)
           const err=Math.abs(trueScale-render)*rho/(range*field)
           if(err>data.worstProjection)data.worstAt={mode,id:o.id,j,key,i}
           data.worstProjection=Math.max(data.worstProjection,err)
           data.boundingPoints++
        }
     })
     if(sample){assert.equal(block.length,kiteNodes.length);tape.push(block)}
  }
  data.groups.push({mode,id:o.id,start:first,until:tape.length})
}
data.neutral/=data.vanes;data.tilted/=data.vanes
data.tape=tape.length
writeFileSync(process.argv[2]??'work/experiments/linkOptics.json',JSON.stringify(data,null,2))
console.log(JSON.stringify({...data,groups:undefined}))
assert.ok(data.worstEye<1e-7&&data.worstNormal<1e-7&&data.increased===0&&data.worstProjection<.005)
writeFileSync(process.argv[3]??'work/linkOptics.json',JSON.stringify(tape))
