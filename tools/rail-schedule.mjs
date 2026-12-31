// A 1:1 copy of the same rigid transforms used by the web game. Static
// matrices appear once. Independent rigs can be edited in the .blend.
import {writeFile,mkdir} from 'node:fs/promises'
import {roofMovie,railShot,railSky,roofCut} from '../src/rail-shots.js'
import {carPose,carParts} from '../src/rail-drive.js'
import {sunlight,solarDisc} from '../src/horizon.js'
const work=process.argv[2]||'work/rail'
await mkdir(work,{recursive:true})
const {frame:sky,azimuth}=railSky()
const instances={},plan=[],staticParts={}
for(let f=1;f<=720;f++){
  const {phase,roof:k,shade,tilt,portTrim}=roofMovie(f)
  const {pos,look,fov}=railShot(k,16/9,true)
  const pose=carPose(k.command),transforms={}
  for(const [key,mats] of Object.entries(pose.joints)){
    if(mats.length!==carParts[key])throw Error(key)
    for(const [j,mat] of mats.entries()){
       const id=key+' · '+j
       instances[id]=key
       const a=mat.toArray().map(n=>+n.toFixed(9))
       if(['RailSection','RailThermal','RailReader','RailBuffer'].includes(key))staticParts[id]=a
       else transforms[id]=a
    }
  }
  plan.push({frame:f,phase,shade,tilt,portTrim,travel:k.command.s,camera:roofCut(f),disc:solarDisc(phase),
    pos:pos.toArray(),look:look.toArray(),fov,sky:sky.up.toArray(),sun:sunlight(sky,azimuth,phase).toArray(),
    sensor:pose.sensor.toArray(),axis:pose.dirs.toArray(),transforms})
}
console.log('R35',plan.length,Object.keys(instances).length,Object.keys(staticParts).length,new Set(plan.map(p=>p.camera)).size)
await writeFile(work+'/rail.json',JSON.stringify({instances,staticParts,plan}))
