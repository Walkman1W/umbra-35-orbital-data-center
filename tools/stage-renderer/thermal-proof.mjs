import {stageGame} from './game.mjs'
import {testRig} from '../test-rig.mjs'
import {mkdir} from 'node:fs/promises'
import {rebuild,cooling} from '../../src/thermostat.js'
import {plans} from '../thermal-study.mjs'
const [dir='work/union',size='1152x648',...targets]=process.argv.slice(2)
await mkdir(dir,{recursive:true})
const [width,height]=size.split('x').map(Number)
const u=testRig({start:'#sunrise'})
const base=u.inspect()
let data=base
const game=await stageGame({width,height,read:()=>data,clean:true})
try{
 for(const [name,eye,minute,trace] of [['regulator',0,1],['inlet',1,15],['fluid',1,34,true],['shield',2,42],['bearing',3,41],['cooling',0,60],['nightloop',1,78],['globe',2,90]]){
   if(targets.length&&!targets.includes(name))continue
   const s=rebuild(1,plans[1],minute*30),f=cooling(s)
   data={...base,quality:2,view:'sunrise',focus:'thermal',day:+f.sun,load:f.row[1],shade:f.shade,
     tilt:0,bus:0,panels:f.row[2],thermo:{eye,minute,valve:s.valve,distance:16.4,clean:!trace,trace}}
   game.render(.1,true)
   const meters=game.render(.7,false)
   await game.capture(dir+'/'+name+'.jpg')
   console.log(name,meters.calls,meters.triangles)
 }
}finally{game.release()}
