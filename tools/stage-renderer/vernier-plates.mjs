import {stageGame} from './game.mjs'
import {testRig} from '../test-rig.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {crossTake} from '../../src/cross-track.js'
import {dawnActuators} from '../../src/horizon.js'
import {rad} from '../../src/flight.js'
const [folder='work/vernierTest',size='1280x720',kind='eye']=process.argv.slice(2)
const [width,height]=size.split('x').map(Number)
await mkdir(folder,{recursive:true})
const r=testRig({start:'#relay'})
const base=r.inspect()
let data={...base,quality:2}
const g=await stageGame({width,height,read:()=>data,clean:true})
const {flagship,cam}=g.objects
const results=[]
async function plate(id,settings={},overrides={}){
 const {phase=.748,bus=0}=overrides
 data={...base,quality:2,phase,bus,day:1,deck:-bus,...dawnActuators(phase),...overrides,
    cross:{studio:true,bearing:true,rail:true,camera:0,heads:crossTake(16),clean:true,active:0,frame:420,...settings}}
 if(id.startsWith('relay'))data={...base,quality:2,cross:{...base.cross,camera:Number(id.at(-1))}}
 g.render(.1,true)
 const q=g.render(.44)
 await g.capture(folder+'/'+id+'.jpg')
 const p=cam.position.toArray(),up=cam.up.clone().set(0,1,0).applyQuaternion(cam.quaternion).toArray()
 const rp=flagship.vernier
 results.push({id,settings,overrides,p,up,...q,near:rp?.near?.visible})
}
try{
 await plate('zero')
 if(kind==='scan'){
    for(const [i,a] of [139,229,319,92,102,114,122].entries()){
      const q={anchor:a*rad,roll:.18,limb:-.11,sun:.16}
      await plate('phi'+a,q,{phase:.621,bus:0})
    }
 }
 if(kind==='eye'){
    await plate('sunset',{}, {phase:.545})
    await plate('broad',{lens:20},{bus:5})
    await plate('dawn',{lens:16,roll:-.2,limb:-.041,sun:.198},{bus:1,phase:.682})
    await plate('side',{eye:[-1.11,-.596,1.135],lens:24},{bus:84,phase:.658})
    await plate('relay0');await plate('relay1')
 }
 console.log(results.map(a=>[a.id,a.triangles,a.calls,a.near]))
 await writeFile(folder+'/stats.json',JSON.stringify(results,null,2))
}finally{g.release()}
