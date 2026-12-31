// Capture transforms from the same InstancedMesh graph that players see.
// The original Blender meshes (local basis) are used for the final render.
import {writeFile,mkdir} from 'node:fs/promises'
import {Matrix4} from 'three'
import {testRig} from '../test-rig.mjs'
import {stageGame} from './game.mjs'
import {craneScene,cranePose,craneCut} from '../../src/gantry-shot.js'
import {gantrySky} from '../../src/gantry-sky.js'
import {sunlight,solarDisc} from '../../src/horizon.js'
const work=process.argv[2]||'work/gantry'
await mkdir(work,{recursive:true})
const base=testRig({start:'#shipyard'}).inspect()
const engine=await stageGame({width:640,height:360,clean:true,read:()=>base})
const station=engine.objects.flagship.shipyard,plan=[],instances={}
const {frame:basis,azimuth}=gantrySky()
const gates=new Set(['FarFace','FarCabin','Habitat','Stack'])
const mat=new Matrix4(),head=new Matrix4().makeTranslation(0,0,31.26)
try{
 for(let f=1;f<=960;f++){
    const data=craneScene({frame:f,rail:true,clean:true})
    const {gantry:g,phase}=data
    station.update(data,f/24)
    const rollers=engine.objects.flagship.rollers
    rollers.update({...data,quality:0},engine.objects.cam,station)
    const transforms={}
    for(const [part,{batch:b}] of Object.entries({...station.batches,...station.machines.batches,...rollers.batches})){
       // Only the remote cap is needed. Use the full, single Scout mesh
       // in Blender at the permanently deployed idle position.
       if(part==='Witness')continue
       for(let i=0;i<b.count;i++){
         const slot=b.userData.slots[i]
         const id=part+' · '+(gates.has(part)?slot===6||slot===1?'cargo':'R'+slot:i)
         if(transforms[id])throw Error(id)
         b.getMatrixAt(i,mat)
         mat.premultiply(head)
         transforms[id]=mat.toArray().map(n=>+n.toFixed(8))
         instances[id]=part
       }
    }
    if(f>1&&Object.keys(transforms).length!==Object.keys(instances).length)throw Error('Dropping cargo on '+f)
    const {pos,look,fov}=cranePose(g,16/9,true)
    plan.push({frame:f,phase,disc:solarDisc(phase),sky:basis.up.toArray(),sun:sunlight(basis,azimuth,phase).toArray(),
       camera:craneCut(f),pos:pos.toArray(),look:look.toArray(),fov,transforms})
 }
 const staticParts={}
 for(const [id] of Object.entries(instances)){
    const m=plan[0].transforms[id]
    if(!plan.every(p=>p.transforms[id].every((v,i)=>v===m[i])))continue
    staticParts[id]=m
    for(const p of plan)delete p.transforms[id]
 }
 console.log([...new Set(Object.values(instances))].join(' '),Object.keys(instances).length,Object.keys(staticParts).length,plan.length)
 await writeFile(work+'/crane.json',JSON.stringify({plan,instances,staticParts}))
}finally{engine.release()}
