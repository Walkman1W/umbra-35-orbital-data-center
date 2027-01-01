import {unpackLanes} from './model-lanes.js'
// A normal GLB stays alongside each pre-compressed copy. A static server
// needs no encoding rules. A v2 header check also catches HTML fallbacks.
function valid(bytes,size){
 if(bytes.byteLength<12||size&&bytes.byteLength!==size)return false
 const view=new DataView(bytes)
 return view.getUint32(0,true)===0x46546c67&&view.getUint32(4,true)===2&&view.getUint32(8,true)===bytes.byteLength
}
export function inlineModel(file){
 const encoded=file.slice(file.indexOf(',')+1)
 if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(encoded).buffer
 const bytes=atob(encoded)
 const array=new Uint8Array(bytes.length)
 for(let i=0;i<bytes.length;i++)array[i]=bytes.charCodeAt(i)
 return array.buffer
}
export async function requestModel(file,pack,get=fetch){
 if(file.startsWith('data:'))return inlineModel(file)
 if(pack&&typeof DecompressionStream==='function'&&typeof Response==='function'){
   try{
     const zipped=await get(pack[0])
     if(zipped.ok&&zipped.body){
       const body=zipped.body.pipeThrough(new DecompressionStream('gzip'))
       const next=await new Response(body).arrayBuffer()
       if(next.byteLength===pack[1]&&valid(unpackLanes(next),pack[1]))return next
     }
   }catch{/* Older browsers and incomplete static mirrors can still use the original. */}
 }
 const raw=await get(file)
 if(!raw.ok)throw new Error('Model '+file+' ('+raw.status+')')
 const data=await raw.arrayBuffer()
 if(!valid(data))throw new Error('Incomplete model '+file)
 return data
}
