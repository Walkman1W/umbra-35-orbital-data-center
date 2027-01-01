import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {gzipSync,gunzipSync} from 'node:zlib'
import {requestModel} from '../src/model-transfer.js'
import {packLanes,unpackLanes} from '../src/model-lanes.js'

const play=(process.env.UMBRA_BUILD||'outputs/UntilSunrise')+'/play'
const tag=b=>createHash('sha256').update(b).digest('hex').slice(0,14)

test('each model URL depends on U3L1 bytes before gzip and yields the exact source without fallback',async()=>{
  const app=await readFile(play+'/app.js','utf8')
  const names=(await readdir('public/models')).filter(n=>n.endsWith('.glb')&&n!=='mote.glb')
  for(const name of names){
    const raw=await readFile('public/models/'+name)
    const bytes=packLanes(raw)
    const file='models/'+name.slice(0,-4)+'.'+tag(bytes)+'.bin'
    assert.ok(app.includes('./'+file),name)
    const zipped=await readFile(play+'/'+file)
    assert.ok(gunzipSync(zipped).equals(bytes),name)
    assert.notEqual(tag(bytes),tag(raw),name)
    const log=[]
    const bin=await requestModel('./models/'+name,['./'+file,raw.length],async path=>{
      log.push(path)
      return new Response(zipped)
    })
    assert.deepEqual(log,['./'+file],name)
    assert.ok(raw.equals(Buffer.from(bin)),name)
    assert.ok(raw.equals(await readFile(play+'/models/'+name)),name)
    assert.equal(unpackLanes(bytes.buffer),bytes.buffer)
    assert.ok(raw.equals(bytes),name)
  }
})

test('a corrupt envelope and unsupported streaming both use the original GLB',async t=>{
  const raw=await readFile('public/models/closed.glb')
  const bytes=packLanes(raw)
  bytes[20]=0
  const log=[]
  const get=async path=>{
    log.push(path)
    return new Response(path==='zip'?gzipSync(bytes):raw)
  }
  assert.ok(raw.equals(Buffer.from(await requestModel('plain',['zip',raw.length],get))))
  assert.deepEqual(log,['zip','plain'])
  log.length=0
  const original=globalThis.DecompressionStream
  t.after(()=>{globalThis.DecompressionStream=original})
  globalThis.DecompressionStream=undefined
  assert.ok(raw.equals(Buffer.from(await requestModel('plain',['zip',raw.length],get))))
  assert.deepEqual(log,['plain'])
})
