import * as T from 'three'
const bound=x=>Math.min(1,Math.max(0,x))
export function environment(renderer){
  const w=512,h=256,data=new Float32Array(w*h*4)
  const color=new T.Color()
  for(let i=0;i<w*h;i++){
    const u=i%w/w,v=(Math.floor(i/w)+.5)/h
    const arc=.52+.1*Math.cos(u*6.283)
    const line=Math.exp(-Math.abs(v-arc)*64)
    const solar=Math.exp(-((u-.32)**2*390+(v-.712)**2*1750))*24
    const earth=bound((arc-v)*11)*(.42+.58*Math.sin(u*19)**2)
    color.setRGB(.025+line*.94+earth*.26+solar,.037+line*1.75+earth*.45+solar*.78,.067+line*3+earth*.78+solar*.49)
    color.toArray(data,i*4);data[i*4+3]=1
  }
  const tex=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType)
  tex.mapping=T.EquirectangularReflectionMapping;tex.needsUpdate=true
  const pm=new T.PMREMGenerator(renderer)
  const env=pm.fromEquirectangular(tex)
  tex.dispose();pm.dispose()
  return env.texture
}

