// Spatial supersampling using a rotated 2x2 pattern. Frame accumulation
// happens in linear display light, never in gamma-coded sRGB bytes.
export const decode=Float64Array.from({length:256},(_,i)=>{
  const x=i/255
  return x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4)
})
export const encode=Uint8Array.from({length:65536},(_,i)=>{
  const x=i/65535
  return Math.round(255*(x<=.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-.055))
})
export const patterns=[
  [-.375,-.125],[.125,-.375],[-.125,.375],[.375,.125],
  [.1875,.1875],[-.4375,.4375],[.4375,-.4375],[-.1875,-.1875]
]
export function compositor(w,dim,count=4){
  if(![1,4,8].includes(count))throw Error('Expected 1, 4 or 8 subframes')
  const sum=new Float32Array(4*dim)
  const factor=65535/count
  return function frame(options){
    if(count===1){w.render(options(.5));return w.read()}
    sum.fill(0)
    for(let j=0;j<count;j++){
      const [offsetX,offsetY]=patterns[j]
      w.render({...options((.5+j)/count),offsetX,offsetY})
      const sub=w.read()
      for(let i=0;i<sum.length;i++)sum[i]+=decode[sub[i]]
    }
    const out=Buffer.allocUnsafe(sum.length)
    for(let i=0;i<out.length;i++)out[i]=encode[(sum[i]*factor+.5)|0]
    return out
  }
}
