import test from 'node:test'
import assert from 'node:assert/strict'
import {stat} from 'node:fs/promises'
import {levelOrder,levelRoot,textureLevels} from '../src/texture-levels.js'

const create=url=>({url,disposed:0,dispose(){this.disposed++}})
const full=name=>'./earth/'+name+(['polyimide','ceramic'].includes(name)?'.png':'.jpg')
test('all first-frame maps are available, with original cloud shadows and a compact dispatch inset',async()=>{
 const fetched=[],bound={},seen=[]
 const levels=textureLevels(async url=>{
   fetched.push(url)
   const file=await stat('public/'+url)
   assert.ok(file.size>1000)
   return create(url)
 },()=>seen.push(1))
 for(const name of levelOrder)levels.add(name,t=>bound[name]=t)
 await levels.ready()
 assert.equal(levels.size,9)
 assert.equal(seen.length,9)
 assert.equal(fetched.length,9)
 const early={...bound}
 assert.equal(early.weather.url,full('weather'))
 for(const key of levelOrder)if(key!=='weather')assert.ok(early[key].url.startsWith(levelRoot))
 const bay=await stat('public/'+levelRoot+'bay.webp')
 assert.ok(bay.size>0&&bay.size<160000)
 assert.ok((await stat('public/'+levelRoot+'weather.jpg')).size>1000)
 const task=levels.refine()
 assert.equal(task,levels.refine())
 await task
 for(const key of levelOrder){
   assert.equal(bound[key].url,full(key))
   assert.equal(early[key].disposed,key==='weather'?0:1)
 }
 assert.equal(seen.length,9)
 assert.equal(fetched.length,17)
 levels.dispose()
 levels.dispose()
 for(const t of Object.values(bound))assert.equal(t.disposed,1)
})
test('upgrades remain bounded, retain a working fallback on failure and never revive disposed textures',async()=>{
 let active=0,peak=0
 const record=[]
 const levels=textureLevels(async url=>{
   active++;peak=Math.max(peak,active)
   await new Promise(r=>setImmediate(r));active--
   if(url===full('lights')||url===levelRoot+'ceramic.png'||url===full('weather'))throw Error('simulated outage')
   return create(url)
 })
 for(const k of ['lights','world','ceramic','weather','polyimide'])levels.add(k,t=>record.push(t))
 await levels.ready()
 const lights=record.find(t=>t.url.endsWith('lights.jpg'))
 assert.ok(record.find(t=>t.url===full('ceramic')))
 peak=0
 await levels.refine()
 assert.equal(peak,2)
 assert.equal(lights.disposed,0)
 assert.equal(record.filter(t=>t.url.endsWith('ceramic.png')).length,1)
 levels.dispose()
 for(const t of record)assert.equal(t.disposed,1)
 let resolve
 const late=textureLevels(()=>new Promise(r=>resolve=r))
 const t=create('late')
 late.add('world',()=>assert.fail('late install'))
 late.dispose()
 resolve(t)
 await late.ready()
 assert.equal(t.disposed,1)
})
test('a partial static mirror uses originals and missing optional material maps do not block flight',async()=>{
 let calls=0
 const levels=textureLevels(async()=>{calls++;throw Error('missing')})
 levels.add('polyimide',()=>assert.fail())
 await levels.ready()
 await levels.refine()
 assert.equal(calls,2)
 assert.throws(()=>levels.add('polyimide',()=>{}))
 assert.throws(()=>levels.add('invalid',()=>{}))
})
