import {mkdir,writeFile} from 'node:fs/promises'
import {testRig} from '../test-rig.mjs'
import {recorder} from './sequence.mjs'
import {meridianTracks} from '../../src/shots.js'
import {dawnActuators,solarDisc} from '../../src/horizon.js'
const [folder='work/meridian',size='1280x720',sample='1',...ids]=process.argv.slice(2)
const [w,h]=size.split('x').map(Number)
const base=testRig({start:'#meridian'}).inspect()
const observation=(index,phase)=>({...base,focus:index<0?'vista':'meridian',meridian:index<0?undefined:index,quality:2,
   phase,day:solarDisc(phase),...dawnActuators(phase)})
let sub=0
const reel=await recorder(w,h,+sample,t=>observation(sub,t),true)
const results=[]
try{
  await mkdir(folder,{recursive:true})
  for(const i of [0,1,2,-1]){
    const phases=ids.length?ids.map(Number):i<0?[.31,.54,.622,.805]:[.206,.549,.738,.982]
    sub=i
    reel.game.render(0,true)
    for(const phase of phases){
       const stem=(i<0?'station':['coast','storm','ocean'][i])+'-'+Math.round(phase*1000)
       await reel.capture(folder+'/'+stem+'.jpg',phase)
       const {calls,triangles,hdr}=reel.game.metrics.at(-1)
       results.push({stem,phase,calls,triangles,hdr,site:meridianTracks[i]})
       console.log(stem,triangles,calls,hdr)
    }
  }
  await writeFile(folder+'/plates.json',JSON.stringify({w,h,sample:+sample,results},null,2))
}finally{reel.release()}
