import {stageGame} from './game.mjs'
import {testRig} from '../test-rig.mjs'
import {craneScene,craneStills,craneCut} from '../../src/gantry-shot.js'
import {writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const stem=process.argv[2]||'work/gantry-check',width=Number(process.argv[3]||1280),height=Number(process.argv[4]||720)
const frames=process.argv.length>5?process.argv.slice(5).map(Number):[707,...craneStills.filter(f=>f!==707)]
const base=testRig({start:'#shipyard'}).inspect()
base.quality=2;base.freeze=true;base.reduce=true
let frame=base
await mkdir(stem,{recursive:true})
const game=await stageGame({width,height,clean:true,read:()=>frame})
const {scene,cam}=game.objects
const root=scene.getObjectByName('Far Shore | gantry')
const full=()=>{game.render(.025,true);return game.render(.025,true)}
const hash=()=>createHash('sha256').update(game.readback()).digest('hex')
try{
 const was=full(),before=hash()
 assert.ok(root&&!root.visible)
 const tests=[]
 for(const f of frames){
    const view=craneScene({frame:f,camera:craneCut(f),rail:true,clean:true})
    frame={...base,...view}
    const m=full()
    assert.ok(root.visible&&root.parent.visible)
    let tri=0,dc=0
    root.traverseVisible(o=>{if(o.isMesh){tri+=o.count*o.geometry.index.count/3;dc++}})
    const pos=cam.position.toArray(),fov=cam.fov
    await game.capture(stem+'/'+f+'.jpg',99)
    console.log(f,tri,dc,m.calls,m.triangles)
    tests.push({f,tri,dc,m,pos,fov})
    assert.ok(tri<300000&&dc<16)
 }
 frame=base
 const now=full(),after=hash()
 await writeFile(stem+'/review.json',JSON.stringify({before,after,was,now,tests},null,2))
 console.log('Same exit image',before===after,was.calls,now.calls)
 assert.equal(was.calls,now.calls)
 assert.equal(before,after)
}finally{game.release()}
