import {mkdir} from 'node:fs/promises'
import {survey} from '../palisade-fit.mjs'
import {stageGame} from './game.mjs'
import {testRig} from '../test-rig.mjs'
import {vec} from '../../src/rig.js'
import {dawnActuators} from '../../src/horizon.js'
import {mountPoint} from '../../src/palisade-frame.js'
const [dir='work/palisade',size='1280x720',...ids]=process.argv.slice(2)
const [width,height]=size.split('x').map(Number)
const base=testRig({start:'#sunrise'}).inspect()
const phase=.805
const state={...base,view:'sunrise',focus:'vista',quality:2,day:1,phase,load:100,freeze:true,...dawnActuators(phase)}
const a=survey()
const fit=o=>({pos:vec(...o.eye),look:vec(...o.target),fov:o.r.fov})
const detail=(x,y,z,fov,at=[0,0,.178])=>({pos:mountPoint(x,y,z),look:mountPoint(...at),fov})
const shots={
    base:fit(a.collar.manual),long:fit(a.collar.camera),first:fit(a.service.manual),second:fit(a.service.camera),
    close:detail(.043,-.26,1.32,27,[-.061,-.177,.294]),
    woven:detail(-.282,.126,.983,32,[-.129,.32,.298]),
    opened:detail(.146,-.832,1.33,29,[.02,-.155,.297]),window:detail(.234,-.516,.895,29,[.401,-.314,.131]),
    front:detail(-.42,.282,2.21,46),
    back:detail(1.773,.983,2.6,46),wide:detail(-3.25,1.5,3.43,36),vista:null
}
await mkdir(dir,{recursive:true})
const g=await stageGame({width,height,read:()=>state,clean:true})
try{
 for(const [name,framing] of Object.entries(shots)){
   if(ids.length&&!ids.includes(name))continue
   state.framing=framing
   state.palisade={turn:name==='opened'?[1,.71]:[0,0],level:name==='opened'?1:3}
   g.render(.128,true)
   const m=g.render(.1)
   if(!g.objects.flagship.palisade)throw Error('No hose model')
   await g.capture(dir+'/'+name+'.jpg')
   console.log(name,m.triangles,m.calls,g.objects.cam.position.toArray().map(x=>x.toFixed(3)).join(' '))
 }
}finally{g.release()}
