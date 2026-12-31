import {writeFileSync,mkdirSync} from 'node:fs'
import {ternFrame,ternShot,ternSky} from '../src/tern-shots.js'
import {autoFocus,nozzles,ternPulse,hullPose,fixtures,optic,shroudZero} from '../src/tern-drive.js'
import {sunlight,solarDisc} from '../src/horizon.js'
const {frame:sky,azimuth}=ternSky(16/9)
const mount=fixtures()
const places=Object.fromEntries(Object.entries(mount).map(([k,v])=>[k,v.map(p=>p.toArray())]))
const jets=nozzles().map(j=>({...j,at:j.at.toArray(),axis:j.axis.toArray()}))
const plan=Array.from({length:720},(_,i)=>{
 const frame=i+1
 const {tern,phase}=ternFrame({frame,rail:true,clean:true})
 const {pos,look,fov}=ternShot(tern,16/9,true)
 const focus=autoFocus(frame)
 const burns=jets.map((j,i)=>[i,ternPulse(frame,j.name)]).filter(k=>k[1]>0)
 return {frame,phase,camera:tern.camera,pos:pos.toArray(),look:look.toArray(),fov,focus,burns,
   sun:sunlight(sky,azimuth,phase).toArray(),disc:solarDisc(phase),sky:sky.up.toArray()}
})
mkdirSync('work/experiments',{recursive:true})
writeFileSync('work/ternTake.json',JSON.stringify({plan,places,jets,hull:hullPose.toArray(),shroudZero}))
console.log(plan.length,'frames',Object.keys(places).length,'prototypes',jets.length,'nozzles')
