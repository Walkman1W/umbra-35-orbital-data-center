// Same renderer, controls, PBR shaders and player state as #formation.
import {stageGame} from './game.mjs'
import {testRig} from '../test-rig.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const [dir='work/groupCheck',size='1152x648',...wanted]=process.argv.slice(2)
const [width,height]=size.split('x').map(Number)
await mkdir(dir,{recursive:true})
const ui=testRig({start:'#formation'})
let data
const read=()=>data={...ui.inspect(),quality:2}
const g=await stageGame({width,height,read,clean:true}),observations=[]
try{
 const {flagship:base,cam}=g.objects
 for(const [f,i] of [[637,0],[71,0],[408,0],[637,1],[637,2],[637,3],[637,4],[637,5],[637,6],[637,7],[702,0]]){
   const name=i+'-'+f
   if(wanted.length&&!wanted.includes(name))continue
   ui.press('kiteView:'+i);ui.input('kiteClock',f)
   const m=g.render(.24,true)
   const {root,swarm,escort}=base.kite
   assert.ok(base.root.visible&&root.visible&&swarm.count===data.map.built.length-2&&!escort.visible)
   await g.capture(dir+'/'+name+'.'+(width>=1920?'png':'jpg'))
   console.log(name,m.calls,m.triangles,m.hdr)
   observations.push({name,position:cam.position.toArray(),fov:cam.fov,root:root.position.toArray(),...m})
 }
 ui.press('kiteGroup')
 g.render(.04,true)
 assert.equal(base.kite.root.position.length(),0)
 assert.equal(base.kite.swarm.visible,false)
 assert.equal(base.root.visible,false)
 ui.press('kiteExit');g.render(.04,true)
 assert.ok(base.root.visible&&!base.kite.root.visible)
 await writeFile(dir+'/rig.json',JSON.stringify(observations,null,2))
}finally{g.release()}
