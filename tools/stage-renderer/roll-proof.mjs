import {stageGame} from './game.mjs'
import {testRig} from '../test-rig.mjs'
import {mkdir} from 'node:fs/promises'
import {dawnActuators} from '../../src/horizon.js'
const [dir='work/roll',size='1152x648',...targets]=process.argv.slice(2)
await mkdir(dir,{recursive:true})
const [width,height]=size.split('x').map(Number)
const u=testRig({start:'#sunrise'})
const base=u.inspect()
let data=base
const game=await stageGame({width,height,read:()=>data,clean:true})
try{
 for(const [name,eye,x,phase] of [['latch',0,0,.293],['free',0,4,.528],['sail',0,14,.818],['windings',1,9.655,.794],['tape',2,15,.83],['lead',2,1,.84],['unroll',0,17.8,.92],['port',3,13,.82],['ahead',4,18.2,.805],['portside',5,18.2,.82],['combo',6,0,.74],['stowed',6,0,0]]){
   if(targets.length&&!targets.includes(name))continue
   data={...base,quality:2,view:'sunrise',focus:'solar',day:1,phase,...dawnActuators(phase)}
   if(eye<4)Object.assign(data,{tilt:9.16,portTrim:-10.71,sail:{eye,x,trim:-10.71,clean:true}})
   if(eye===4)data.focus='vista'
   if(eye===6)Object.assign(data,{view:'deploy',extension:phase,extensionFin:0,focus:'overview',tilt:10,bus:-40})
   game.render(.1,true)
   const meters=game.render(.5,false)
   await game.capture(dir+'/'+name+'.jpg')
   console.log(name,meters.calls,meters.triangles)
 }
}finally{game.release()}
