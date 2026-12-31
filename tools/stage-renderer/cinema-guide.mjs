// Sample the exact game rail, apertures and the three independent actuator
// channels. Coordinates in this file are already in the .blend frame.
import * as T from 'three'
import {createCanvas} from '@napi-rs/canvas'
import {writeFile,mkdir} from 'node:fs/promises'
import {dawnReel,dawnCameras,dawnShot,dawnFrame} from '../../src/shots.js'
import {dawnActuators,sunlight,solarDisc,sunRadius,orbitRadius} from '../../src/horizon.js'
import {nose} from '../../src/firstlight.js'
import {markings} from '../../src/markings.js'
import {rad} from '../../src/flight.js'
import {incidentMeter} from '../../src/lighting.js'
import {opticalHeads} from '../../src/optics.js'
import {getModel} from './stage.mjs'
const out='work/cinema'
await mkdir(out,{recursive:true})
const dir=({x,y,z})=>[x,-z,y]
const pos=({x,y,z})=>[x,nose-z,y]
const local=({x,y,z})=>[x,-z,y]
const rig=new T.Group()
const gimbal=opticalHeads(rig,await getModel('arm'),new T.Texture(),{},true)
const {frame,azimuth}=dawnFrame(false,16/9)
const cam=new T.PerspectiveCamera(36,16/9,.21,3000)
function take(phase,id){
 const {pos:p,look:c,fov,key}=id?dawnShot(id,16/9):dawnReel(phase,16/9)
 const {tilt,portTrim,shade}=dawnActuators(phase)
 const sun=sunlight(frame,azimuth,phase),lit=solarDisc(phase)
 cam.position.copy(p);cam.lookAt(c);cam.fov=fov;cam.updateMatrixWorld()
 gimbal({view:'sunrise',phase},phase*30)
 const heads=rig.children.map(base=>[Math.PI+base.rotation.y,base.getObjectByName(base.name.replace('Azimuth','Elevation')).rotation.x])
 return {phase,key:id||key,at:pos(p),look:pos(c),fov,tilt:tilt*rad,port:portTrim*rad,shade:(90-shade)*rad,
  sun:dir(sun),lit,heads,exposure:incidentMeter(cam,sun,lit)}
}
const frames=Array.from({length:720},(_,i)=>take((i+.5)/720))
const plates=new T.Group()
markings(plates,createCanvas)
const mark=plates.children[0]
const geom=mark.geometry
const shape={
 pos:Array.from({length:geom.attributes.position.count},(_,i)=>local(new T.Vector3().fromBufferAttribute(geom.attributes.position,i))),
 uv:Array.from(geom.attributes.uv.array),indices:Array.from(geom.index.array)}
await writeFile(out+'/stencils.png',mark.material.map.image.toBuffer('image/png'))
const preset=dawnCameras.map(id=>take(.805,id))
const halo={north:dir(frame.north),east:dir(frame.east),up:dir(frame.up),nose,azimuth,sunRadius,orbitRadius}
const bearings=rig.children.map(b=>[-b.position.x,nose-.76+b.position.z,b.position.y])
await writeFile(out+'/guide.json',JSON.stringify({frames,preset,shape,halo,bearings}))
// Repeatable patterned protective glass. Its UV pitch is 72 × 24 cells on a
// full strip and the two bus conductors are wider than the fine silver grid.
const cell=createCanvas(4608,1536),p=cell.getContext('2d')
p.fillStyle='#2a3557';p.fillRect(0,0,4608,1536)
let rand=35
for(let i=0;i<72;i++)for(let j=0;j<24;j++){
  rand=(Math.imul(1664525,rand)+1013904223)>>>0
  const gain=(rand>>>27)+12
  p.save();p.translate(i*64,j*64)
  p.fillStyle=`rgb(${10+gain*.23},${22+gain*.297},${54+gain*.96})`
  p.beginPath()
  for(const [x,y] of [[1,5],[5,1],[59,1],[63,5],[63,59],[59,63],[5,63],[1,59]])p.lineTo(x,y)
  p.fill()
  for(let n=0;n<15;n++){p.fillStyle='#9aadc783';p.fillRect(2+n*4,2,.53,60)}
  p.fillStyle='#788ca2';p.fillRect(1,20,61,1);p.fillRect(1,45,61,1)
  p.fillStyle='#9f8e76';p.fillRect(0,0,64,1);p.fillRect(0,0,1,64)
  p.restore()
}
await writeFile(out+'/wafer.png',cell.toBuffer('image/png'))
console.log(frames.length+' frames',preset.length+' presets',shape.indices.length/6+' decals',bearings)
