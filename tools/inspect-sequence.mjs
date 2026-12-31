import {readFile,writeFile,statfs} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const frames=[]
const known=new Set()
const size=await statfs('.')
assert.ok(size.bsize*size.bavail>2450000000)
for(let i=1;i<=720;i++){
  const name='F'+String(i).padStart(4,'0')+'.jpg'
  const data=await readFile('work/film/'+name)
  assert.equal(data.readUInt16BE(0),0xffd8,name)
  assert.equal(data.readUInt16BE(data.length-2),0xffd9,name)
  let ok=false
  for(let pos=2;pos<data.length-12;){
    const m=data.readUInt16BE(pos)
    const len=data.readUInt16BE(pos+2)
    if([0xffc0,0xffc1,0xffc2].includes(m)){
      const w=data.readUInt16BE(pos+7),h=data.readUInt16BE(pos+5)
      assert.deepEqual([w,h],[3840,1728],name)
      ok=true;break
    }
    assert.ok(len>1&&m!==0xffda,name)
    pos+=2+len
  }
  assert.ok(ok,name)
  const hash=createHash('sha256').update(data).digest('hex')
  frames.push([name,data.length,hash])
  known.add(hash)
}
console.log('Verified',frames.length,'frames.',known.size,'unique')
await writeFile('work/sequence.json',JSON.stringify(frames))
