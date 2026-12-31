import {mkdir,writeFile} from 'node:fs/promises'
import {Matrix4} from 'three'
import {createCanvas} from '@napi-rs/canvas'
import {cupolaFrame,cupolaShot,seatMatrix,cockpitSky,cupolaCuts,cockpitState} from '../../src/cupola-shot.js'
import {instrument,dims} from '../../src/cupola-glass.js'
import {sunlight} from '../../src/horizon.js'
import {seat} from '../../src/cupola-seat.js'

const directory=process.argv[2]??'work/cupola'
await mkdir(directory,{recursive:true})
const aspect=16/9
const {frame:basis,azimuth}=cockpitSky(aspect)
const plan=[],columns=15,rows=12
for(let f=1;f<=720;f++){
 const {cupola:k,phase,day,tilt,portTrim,shade}=cupolaFrame({frame:f,rail:true,clean:true})
 const {pos,look,up,fov}=cupolaShot(k,aspect)
 const optics=new Matrix4().lookAt(pos,look,up).setPosition(pos)
 const rig=optics.clone().multiply(seatMatrix(k,aspect))
 const stats=cockpitState(k,day)
 const sun=sunlight(basis,azimuth,phase)
 plan.push({frame:f,phase,camera:k.camera,title:cupolaCuts[k.camera][1],fov,disc:day,tilt,portTrim,shade,
       pos:pos.toArray(),look:look.toArray(),up:up.toArray(),sun:sun.toArray(),sky:basis.up.toArray(),
       body:rig.toArray(),stats,filter:k.shade,knobs:[stats.energy/stats.capacity,stats.progress,stats.power/36,day]})
}
await writeFile(directory+'/seat.json',JSON.stringify({plan,columns,rows,seat}))
if(!process.argv.includes('--camera-only'))for(const [id,[w,h]] of dims.entries()){
 const atlas=createCanvas(w*columns,h*rows)
 const c=atlas.getContext('2d')
 for(let k=0;k<rows*columns;k++){
    c.save();c.translate(w*(k%columns),h*Math.floor(k/columns))
    c.beginPath();c.rect(0,0,w,h);c.clip()
    instrument(c,id,plan[k*4+2].stats)
    c.restore()
 }
 const buffer=atlas.toBuffer('image/png')
 await writeFile(directory+'/mfd-'+id+'.png',buffer)
 console.log('PLATE',id,w*columns,h*rows,buffer.length)
}
