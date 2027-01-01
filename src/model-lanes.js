// The compressed transport copy keeps the GLB JSON and all offsets intact.
// Each byte column of a vertex or index becomes small modulo-256 deltas.
// This never converts float values, so even the low bits round-trip exactly.
const glb=0x46546c67,lanesV1=0x314c3355 // glTF and U3L1, little endian
const block=384*1024
let scratch

function columns(bytes,decode){
  const head=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  if(head.getUint32(0,true)!==(decode?lanesV1:glb)||head.getUint32(4,true)!==2||
     head.getUint32(8,true)!==bytes.length)throw Error('Invalid model envelope')
  const binary=28+head.getUint32(12,true)
  const json=JSON.parse(new TextDecoder().decode(bytes.subarray(20,binary-8)))
  // Visit only complete, non-overlapping data in the embedded buffer.
  // A shared/interleaved view or padding can safely stay in original order.
  let next=binary
  scratch??=new Uint8Array(block)
  for(const a of json.accessors??[]){
    const v=json.bufferViews?.[a.bufferView]
    if(!v||v.buffer!==0||v.byteLength<64)continue
    const start=binary+(v.byteOffset??0),end=start+v.byteLength
    const step=v.byteLength/a.count
    if(!Number.isInteger(start)||!Number.isInteger(end)||start<next||end>bytes.length||
       !Number.isInteger(step)||step<2||step>32)continue
    next=end
    const chunk=block-block%step
    for(let p=start;p<end;p+=chunk){
      const size=Math.min(chunk,end-p)
      scratch.set(bytes.subarray(p,p+size))
      let k=0
      for(let lane=0;lane<step;lane++){
        let last=0
        if(decode){
          for(let j=lane;j<size;j+=step){
            last+=scratch[k++]
            bytes[p+j]=last
          }
        }else{
          for(let j=lane;j<size;j+=step){
            const value=scratch[j]
            bytes[p+k++]=value-last
            last=value
          }
        }
      }
    }
  }
  head.setUint32(0,decode?glb:lanesV1,true)
}

// Pack a copy at build time. Unpack in place to avoid a second full GLB.
export function packLanes(source){
  const bytes=new Uint8Array(source)
  columns(bytes,false)
  return bytes
}
export function unpackLanes(data){
  if(new DataView(data).getUint32(0,true)===lanesV1)columns(new Uint8Array(data),true)
  return data
}
