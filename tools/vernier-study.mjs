// Replay the camera controls near the instrument. The reference uses
// the old Y-up free orbit, same requested distance and angle samples.
import {guardBearing,bearingSky,bearingPose,handLimits,vernierStills,vernierFrame,standOff} from '../src/vernier-shots.js'
import {position} from '../src/vernier-drive.js'
import {rad,bound} from '../src/flight.js'
import {sunlight} from '../src/horizon.js'
import {vec} from '../src/rig.js'
import assert from 'node:assert/strict'

const dims=[[1280,720],[3440,1440],[568,320],[390,844],[320,568]]
const reference={samples:0,inCase:0,outOfBand:0},result={...reference,zoomReversal:0}
const take={frames:720,maxDisplacement:0,nearest:100,ndc:[]}
const near=({x,y})=>Math.hypot(x,y)
for(let f=1;f<=720;f++){
 const c=vernierFrame({frame:f,rail:true}).cross
 const {pos,look,up}=bearingPose(c,16,9,true)
 const step=pos.clone()
 guardBearing(step,look,c)
 take.maxDisplacement=Math.max(take.maxDisplacement,step.distanceTo(pos))
 take.nearest=Math.min(take.nearest,near(pos))
 assert.ok(Math.abs(up.dot(look.clone().sub(pos)))<1e-10)
 const limits=handLimits(c.camera)
 const diff=pos.clone().sub(look),az=Math.atan2(diff.x,diff.y),el=Math.acos(-diff.z/diff.length())
 assert.ok(az>=limits.minAzimuthAngle&&az<=limits.maxAzimuthAngle&&el>=limits.minPolarAngle&&el<=limits.maxPolarAngle&&diff.length()>=limits.minDistance)
 if(f===588){
   for(const [w,h] of dims){
      const {pos,look,fov,up}=bearingPose(c,w,h)
      const {frame,azimuth}=bearingSky(c)
      const sun=sunlight(frame,azimuth,587/720)
      const d=look.clone().sub(pos).normalize(),right=d.clone().cross(up).normalize()
      const ry=Math.tan(fov*.5*rad)*d.dot(sun)
      take.ndc.push([w,h,sun.dot(right)*h/w/ry,sun.dot(up)/ry])
   }
 }
}
function measure(pt,rec,id){
  rec.samples++
  if(near(pt)<standOff-1e-8)rec.inCase++
  if(id>0&&id<7&&(pt.z<position-1.12001||pt.z>position+.69001))rec.outOfBand++
}
const p=vec(),q=vec()
for(let id=0;id<8;id++){
  const {minPolarAngle:min,maxPolarAngle:max,minAzimuthAngle:left,maxAzimuthAngle:right,minDistance:stop,span}=handLimits(id)
  for(const [w,h] of dims){
    const phase=Math.min(1,w/h*.4)
    const c=vernierFrame({frame:vernierStills[id],rail:false,camera:id}).cross
    const {pos,look,fov,up}=bearingPose(c,w,h)
    const lateral=look.clone().sub(pos).cross(up).normalize()
    const pan=Math.min(span,pos.distanceTo(look)*Math.tan(fov*rad*.5))
    for(const [u,v] of [[0,0],[phase,0],[-1,0],[0,-1],[0,1]]){
      const aim=look.clone().addScaledVector(lateral,u*pan).addScaledVector(up,v*pan)
      for(let a=0;a<360;a+=10)for(let b=3;b<180;b+=9){
        const angle=(a>311?a-360:a)*rad
        const theta=bound(angle,left,right),phi=bound(b*rad,min,max)
        let last=Infinity
        for(const zoom of [11,7,4,2,1.25,.95,.75,.55,.43,.36,.25,.22,.19,.162,.127]){
          p.setFromSphericalCoords(zoom,b*rad,angle).add(aim)
          measure(p,reference,id)
          const distance=Math.max(zoom,stop)
          q.set(distance*Math.sin(phi)*Math.sin(theta),distance*Math.sin(phi)*Math.cos(theta),-distance*Math.cos(phi)).add(aim)
          guardBearing(q,aim,c)
          measure(q,result,id)
          const after=q.distanceTo(aim)
          if(last+1e-7<after)result.zoomReversal++
          last=after
        }
      }
    }
  }
}
console.log(JSON.stringify({dims,take,reference,result},null,2))
assert.ok(!result.inCase&&!result.outOfBand&&!result.zoomReversal)
assert.ok(take.maxDisplacement<.00001)
assert.ok(take.ndc.every(([, ,x,y])=>Math.hypot(Math.max(0,Math.abs(x)-.98),Math.max(0,Math.abs(y)-.98))===0))
