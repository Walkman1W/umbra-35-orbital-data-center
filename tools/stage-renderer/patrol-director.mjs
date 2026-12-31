// Native, independently editable lighting, optics, articulated hardware
// and 20 cuts. A 24 Hz sampling of precisely the game preview.
import * as T from 'three'
import {writeFile,readFile} from 'node:fs/promises'
import {inspectionFrame,inspectionLens,patrolCuts,patrolDuration} from '../../src/inspection.js'
import {opticalHeads} from '../../src/optics.js'
import {getModel} from './stage.mjs'
import {nose} from '../../src/firstlight.js'
import {dawnFrame} from '../../src/shots.js'
import {sailFrame} from '../../src/array-rig.js'
import {sunlight,solarDisc} from '../../src/horizon.js'
import {orbitFrame,contactLight} from '../../src/orbit-frame.js'
import {rad} from '../../src/flight.js'
import {span,rollState} from '../../src/blanket.js'
import {serviceX,targets} from '../../src/mote.js'
import {slots,stroke,closed,opened} from '../../src/cold-rig.js'
import {incidentMeter} from '../../src/lighting.js'
const original=JSON.parse(await readFile('work/cinema/guide.json','utf8'))
const xyz=({x,y,z})=>[x,-z,y]
const at=({x,y,z})=>[x,nose-z,y]
const rig=new T.Group(),cam=new T.PerspectiveCamera(36,16/9,.012,3000)
const gimbal=opticalHeads(rig,await getModel('arm'),new T.Texture(),{},true)
const cameraNames=['Power return','Yoke','Eddy brake','Tape spring','Payout','End stop','Proportioning valve','Quick disconnect','Bypass','Drawers','Reseat','Interlock','Transit','Counter-thrust','Clock port','Soft capture','Keep out','Acquisition','Handover','First light']
const cuts=patrolCuts.map(([n,id],i)=>[cameraNames[i],n+1,patrolCuts[i+1]?.[0]||patrolDuration*24,id])
let lastMote
function frameAt(i){
 const time=(i+.5)/24
 const d=inspectionFrame(time),key=d.preview.key
 const {pos,look,fov}=inspectionLens(d,16/9)
 cam.position.copy(pos);cam.lookAt(look);cam.fov=fov;cam.updateMatrixWorld()
 gimbal(d,time)
 const heads=rig.children.map(base=>[Math.PI+base.rotation.y,base.getObjectByName(base.name.replace('Azimuth','Elevation')).rotation.x])
 const {frame,azimuth}=d.sail?sailFrame(d.sail.trim,16/9):d.thermo?{frame:orbitFrame(d.thermo.minute,0,false)}:dawnFrame(false,16/9)
 const sun=frame.sun??sunlight(frame,azimuth,d.phase),lit=d.thermo?contactLight(frame):solarDisc(d.phase)
 const scale=d.sail?.x??span
 const {radius,angle}=rollState(scale)
 const a=d.mote,b=d.cold
 if(a)lastMote={position:[a.x,a.s,a.h],grip:a.grip,gas:a.gas,jetS:a.jetS,jetH:a.jetH}
 return {time,key,phase:d.phase,at:at(pos),look:at(look),fov,heads,lit,sun:xyz(sun),
  up:xyz(frame.up),north:xyz(frame.north),east:xyz(frame.east),lat:frame.latitude??15.25,lon:frame.longitude??117.72,
  exposure:incidentMeter(cam,sun,lit),tilt:d.tilt*rad,port:d.portTrim*rad,shade:(90-d.shade)*rad,
  payout:scale,radius,rotation:angle,axle:[.94+scale,0,-radius],
  dial:(120-40*(d.thermo?.valve??4))*rad,
  drawer:stroke*(b?.extension??0),handle:closed+(opened-closed)*(b?.lever??0),shim:.032*(b?.reseat||0),
  mote:a?lastMote:null,beam:d.handoff?.active??-1,track:d.handoff?.tracking??0}
}
const frames=Array.from({length:patrolDuration*24},(_,i)=>frameAt(i))
const points=targets.map(r=>[serviceX,r.s,r.h])
const body=JSON.stringify({...original,frames,points,slots,cuts},(k,v)=>{
 if(typeof v==='number'&&!Number.isFinite(v))throw Error('Invalid value for '+k)
 return v
})
await writeFile('work/cinema/patrol.json',body)
for(const [name,a,b] of cuts){
 const {at,lit,phase,key}=frames[(a+b>>1)-1]
 console.log(name,a,b,at.map(v=>+v.toFixed(3)).join(' '),lit.toFixed(2),phase.toFixed(3))
}
