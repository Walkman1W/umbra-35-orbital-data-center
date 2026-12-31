import {stageGame} from './game.mjs'
import {testRig} from '../test-rig.mjs'
import {cupolaFrame,cupolaSession,cupolaStills} from '../../src/cupola-shot.js'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Vector3} from 'three'
const base=testRig({start:'#sunrise'}).inspect()
base.quality=2;base.freeze=true
let frame=base
const game=await stageGame({width:1152,height:648,clean:true,read:()=>frame})
const {scene,cam}=game.objects
const cabin=scene.getObjectByName('Cupola')
const full=()=>{game.render(.025,true);return game.render(.025,true)}
const hash=()=>createHash('sha256').update(game.readback()).digest('hex')
try{
 const was=full(),before=hash()
 assert.ok(cabin&&!cabin.visible)
 const results=[]
 for(const f of cupolaStills){
    const view=cupolaFrame({...cupolaSession(),rail:true,frame:f})
    frame={...base,...view}
    const m=full()
    assert.ok(cabin.visible)
    let count=0,tri=0
    const windows=[]
    cabin.traverseVisible(o=>{
       if(!o.isMesh)return
       count++
       tri+=o.geometry.index.count/3
       if(o.userData.display==null)return
       const c=new Vector3().setFromMatrixPosition(o.matrixWorld).project(cam)
       windows.push([.5+c.x*.5,.5-c.y*.5])
    })
    const glass=hash()
    frame={...frame,cupola:null,framing:{pos:cam.position.clone(),look:game.objects.controls.target.clone(),fov:cam.fov}}
    const plain=full()
    assert.ok(!cabin.visible)
    results.push({f,windows,tri,count,calls:m.calls,delta:m.calls-plain.calls,triangles:m.triangles,glass})
    assert.ok(count<=16&&tri<160000)
    assert.ok(plain.calls+16>=m.calls)
    if(f===580)for(const pt of windows)assert.ok(pt.every(x=>x>.09&&x<.92))
 }
 frame=base
 const now=full(),after=hash()
 assert.equal(before,after)
 assert.equal(was.calls,now.calls)
 const data={before,after,was,now,results}
 console.log('Same exit image',before===after,was.calls,now.calls)
 console.log(results.map(q=>[q.f,q.tri,q.count,q.delta]))
 await writeFile('work/experiments/cupola-web.json',JSON.stringify(data,null,2))
}finally{game.release()}
