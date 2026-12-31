import {writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {testRig} from '../test-rig.mjs'
import {stageGame} from './game.mjs'
import {vec} from '../../src/rig.js'
import {dawnActuators,solarDisc} from '../../src/horizon.js'
import {dawnShot,behindStation} from '../../src/shots.js'
const held=process.argv.includes('--held')
const [width,height]=held?[786,1056]:[1152,648]
const base=testRig({start:'#meridian'}).inspect()
let state={...base,freeze:true,quality:2}
const frames=[]
const push=(key,phase,site=0,angle=null)=>{
   const f={...state,...dawnActuators(phase),phase,day:solarDisc(phase),focus:key,meridian:key==='meridian'?site:undefined}
   if(angle!=null){
      const {pos}=dawnShot('meridian',width/height)
      const look=vec().subVectors(vec(.46,.1,-6.),pos).normalize().applyAxisAngle(vec(0,1,0),angle).multiplyScalar(21.37).add(pos)
      f.framing={pos,look,fov:48}
   }
   frames.push(f)
}
push('vista',.87)
const samples=held?[.137,.21,.438,.531,.614,.76,.813,.872,.931,.95,.98]:[.046,.17,.37,.452,.505,.56,.597,.685,.739,.833,.922]
for(const [i,p] of samples.entries())push('meridian',p,i%3)
for(const yaw of held?[2.93,1.98,.92,.25,-.019,-.39,-1.52,-2.22]:[3.01,1.83,1.01,.096,0,-.22,-.89,-2.43])push('meridian',.777,1,yaw)
push('meridian',.937,1)
push('vista',.937);push('solar',.937);push('collar',.94)
const game=await stageGame({width,height,read:()=>state,clean:true})
const {objects}=game,gl=game.surface.renderer.getContext()
const digest=b=>createHash('sha256').update(b).digest('hex')
const stat=items=>{
 const a=[...items].sort((x,y)=>x-y)
 return {n:a.length,median:a[a.length>>1],p95:a[Math.ceil(.95*a.length)-1],min:a[0],max:a.at(-1)}
}
async function main(){
 const probe=async(force)=>{
    const rows=[]
    game.surface.testBehind=force
    for(const [i,d] of frames.entries()){
       state=d
       const m=game.render(.04,true)
       const pixels=game.readback()
       const hidden=!objects.flagship.root.visible
       rows.push({i,focus:d.focus,phase:d.phase,case:d.framing?'turn':d.focus,hash:digest(pixels),hidden,front:!behindStation(objects.cam),calls:m.calls,triangles:m.triangles})
    }
    return rows
 }
 const full=await probe(false),candidate=await probe(true)
 for(const q of candidate){
    assert.equal(q.hash,full[q.i].hash,'Unmatched frame '+q.i)
    if(q.case==='meridian')assert.equal(q.hidden,true)
    if(q.case!=='meridian'&&q.case!=='turn'||q.front)assert.equal(q.hidden,false)
 }
 console.log('Checks',full.length,candidate.filter(q=>q.hidden).length)
 const runs=[]
 function run(slot){
    game.surface.testBehind=slot===1
    gl.finish()
    const start=performance.now(),times=[]
    for(const frame of frames){
       state=frame
       const t=performance.now()
       game.render(.04,true)
       gl.finish()
       times.push(performance.now()-t)
    }
    const total=performance.now()-start
    assert.equal(gl.getError(),gl.NO_ERROR)
    return {slot,total,times}
 }
 run(0);run(1)
 for(let i=0;i<9;i++){runs.push(run(i%2),run(1-i%2))}
 const summary=[0,1].map(slot=>{
   const series=runs.filter(r=>r.slot===slot)
   const key=k=>stat(series.flatMap(a=>a.times.filter((_,i)=>candidate[i].case===k)))
   return {slot,batch:stat(series.map(r=>r.total)),orbit:key('meridian'),turn:key('turn'),vista:key('vista')}
 })
 const renderer=gl.getParameter(gl.RENDERER)
 console.log(JSON.stringify(summary))
 await mkdir('work/experiments',{recursive:true})
 await writeFile('work/experiments/meridian-frame'+(held?'-held':'')+'.json',JSON.stringify({width,height,renderer,full,candidate,summary,runs},null,2))
}
try{await main()}finally{game.release()}
