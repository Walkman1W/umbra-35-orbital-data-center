import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {gzipSync} from 'node:zlib'
import {requestModel} from '../src/model-transfer.js'

test('all web packs and inline data produce the exact original Blender binary',async()=>{
 const names=(await readdir('public/models')).filter(n=>n.endsWith('.glb')&&n!=='mote.glb')
 for(const n of names){
    const raw=await readFile('public/models/'+n),compressed=gzipSync(raw,{level:6})
    const calls=[]
    const data=await requestModel(n,['zip',raw.length],async path=>{
      calls.push(path);return new Response(compressed)
    })
    assert.ok(raw.equals(Buffer.from(data)),n)
    assert.deepEqual(calls,['zip'])
    const offline=await requestModel('data:model/gltf-binary;base64,'+raw.toString('base64'),null,()=>assert.fail('offline cannot fetch'))
    assert.ok(raw.equals(Buffer.from(offline)),n)
 }
})

test('a missing or damaged copy triggers exactly one plain GLB request, not a broken scene',async()=>{
 const raw=await readFile('public/models/mimokey.glb')
 for(const mode of ['not found','aborted','truncated','html','wrong size']){
   const log=[]
   const data=await requestModel('plain',['zip',raw.length+Number(mode==='wrong size')],async path=>{
     log.push(path)
     if(path==='plain')return new Response(raw)
     if(mode==='aborted')throw Error('offline')
     if(mode==='not found')return new Response('',{status:404})
     if(mode==='html')return new Response('<html>404</html>')
     return new Response(gzipSync(mode==='wrong size'?raw:raw.subarray(0,50)))
   })
   assert.ok(raw.equals(Buffer.from(data)))
   assert.deepEqual(log,['zip','plain'])
 }
 await assert.rejects(requestModel('bad',null,async()=>new Response('bad')),/Incomplete model/)
 await assert.rejects(requestModel('bad',null,async()=>new Response('bad',{status:404})),/404/)
})
