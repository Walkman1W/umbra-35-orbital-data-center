// Export exactly the transforms and physical trajectories shown in the browser.
import * as T from 'three'
import {writeFile,mkdir} from 'node:fs/promises'
import {evaMovie,evaShot,evaSky,evaCut} from '../src/eva-shots.js'
import {evaPose,evaRoot,evaToWorld,suitParts} from '../src/eva-drive.js'
import {slots,stroke,opened,closed} from '../src/cold-rig.js'
import {sunlight,solarDisc} from '../src/horizon.js'
const work=process.argv[2]||'work/eva'
await mkdir(work,{recursive:true})
const {frame:sky,azimuth}=evaSky()
const instances={},plan=[],staticParts={}
const matrix=m=>evaRoot.clone().multiply(m).toArray().map(n=>+n.toFixed(9))
const tr=(x=0,y=0,z=0)=>new T.Matrix4().makeTranslation(x,y,z)
function part(id,key,m){instances[id]=key;staticParts[id]=matrix(m)}
const rack=evaMovie(602).eva.rack
part('Bay · 03','Cupboard',tr())
for(const [i,y] of slots.entries()){
 const suffix=' · '+(i+1),selected=rack.selected===i,z=selected?rack.extension*stroke:0
 part('Tray'+suffix,'Drawer',tr(0,y,z))
 part('Runner'+suffix,'Way',tr(0,y,z*.5))
 part('Latch'+suffix,'Interlock',new T.Matrix4().makeRotationZ(selected?-opened:-closed).setPosition(.679,y+.026,.089+z))
 part('Indicator'+suffix,'Diagnostic bars '+(i+1),tr(0,y,z))
 for(let j=0;j<4;j++){
    part('Tile '+(j+1)+suffix,j?'Shoe0'+(j+1):'Shoe',tr(j%2?.178:-.235,y,z-(j<2?.54:.237)))
 }
}
for(let f=1;f<=720;f++){
  const {phase,eva:k,shade,tilt,portTrim}=evaMovie(f)
  const {pos,look,fov}=evaShot(k,16/9,true)
  const pose=evaPose(k.command),transforms={}
  for(const key of suitParts){
     instances[key]=key
     const a=matrix(pose.meshes[key])
     if(['EvaDeck','EvaHold','EvaBootR','EvaBootL'].includes(key))staticParts[key]=a
     else transforms[key]=a
  }
  plan.push({frame:f,phase,shade,tilt,portTrim,camera:evaCut(f),disc:solarDisc(phase),
    pos:pos.toArray(),look:look.toArray(),fov,sky:sky.up.toArray(),sun:sunlight(sky,azimuth,phase).toArray(),
    line:pose.tether.map(v=>evaToWorld(v).toArray().map(x=>+x.toFixed(8))),transforms})
}
console.log('EVA',plan.length,Object.keys(instances).length,Object.keys(staticParts).length,new Set(plan.map(p=>p.camera)).size)
await writeFile(work+'/eva.json',JSON.stringify({instances,staticParts,plan}))
