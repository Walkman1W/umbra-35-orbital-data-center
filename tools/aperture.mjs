import {dawnShot,dawnReel,dawnFrame} from '../src/shots.js'
import {dawnActuators,sunlight,reference} from '../src/horizon.js'
import {nose} from '../src/firstlight.js'
import {vec} from '../src/rig.js'
import {rad} from '../src/flight.js'
import {PerspectiveCamera} from 'three'
// Screen coordinates are vertical fractions of the sensor, down positive.
// Compare the four PV edges against the solar limb, including lamp housings.
export function clearance(aspect,pitch=null,track=null){
  const {pos:p,look:c}=dawnShot('vista',aspect)
  const {frame,azimuth}=dawnFrame(false,aspect)
  const cam=new PerspectiveCamera(35.176,aspect,.21,3000)
  const top=pitch==null?frame:reference(p,c,-.044,pitch)
  let least=1e6,low=0,hi=0,item=null
  for(const phase of [.43,.48,.56,.69,.805,.91,1]){
    const {tilt}=dawnActuators(phase)
    for(const id of track==null?[0,1,2]:[track]){
      const {pos,look,fov}=id===2?dawnReel(phase,aspect):dawnShot('vista',aspect,id===1?phase:null)
      cam.fov=fov;cam.position.copy(pos);cam.lookAt(look);cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
      const sun=sunlight(top,azimuth,phase)
      const image=pos.clone().addScaledVector(sun,100).project(cam)
      low=Math.max(low,.5-.5*image.y)
      hi=Math.max(hi,.5+.5*image.x)
      const tx=.013/aspect
      for(let k=0;k<7;k++){
        const corner=[]
        for(const [a,b] of [[0,3.07],[18.46,3.07],[18.46,-3.07],[0,-3.07]]){
          corner.push(vec(4.97+a*Math.cos(tilt*rad),-1.02+a*Math.sin(tilt*rad),nose-7.04+b-7.48*k).project(cam))
        }
        for(let j=0;j<4;j++){
          const A=corner[j],B=corner[(j+1)%4]
          if(A.x<image.x-tx&&B.x<image.x-tx||A.x>image.x+tx&&B.x>image.x+tx)continue
          const r=Math.min(1,Math.max(0,(image.x-A.x)/(B.x-A.x)))
          const y=A.y+r*(B.y-A.y)
          const gap=(y-image.y)*.5
          if(gap<least){least=gap;item=[id,phase,k]}
        }
      }
    }
  }
  return [least,low,hi].map(x=>+x.toFixed(3)).concat(item||[])
}
if(process.argv[1].includes('aperture')){
 for(const a of [.388,.426,.461,.51,.56,.61,.65,.68,.72,.775,.8,.82,.88,.92,.96,1,1.05,1.14,1.21,1.33,1.46,1.65,1.78,2.39]){
   console.log(a,...clearance(a))
 }
}
