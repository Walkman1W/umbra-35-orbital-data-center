import * as T from 'three'
import {mix,bound,ramp} from './flight.js'
import {vec} from './rig.js'

// Specular illumination from the pale blue planet, a narrow solar strip
// and the warm terminator. The station has no surrounding room to reflect.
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
export function lighting(scene){
  const sun=new T.DirectionalLight(0xffe3c4,4)
  sun.castShadow=true
  sun.shadow.bias=-.000105
  sun.shadow.normalBias=.024
  const edge=new T.DirectionalLight(0xffa55d,2)
  edge.position.set(-19,4,-27)
  const blue=new T.DirectionalLight(0x92c3ff,1)
  blue.position.set(-4,-2,3)
  const fill=new T.HemisphereLight(0xc0d2ff,0x4384b4,.28)
  scene.add(sun,sun.target,edge,blue,fill)
  return {sun,edge,blue,fill}
}

// When the camera orbits behind the Sun, meter the lit shielding instead
// of leaving exposure locked to the entrance tunnel on the opposite face.
const opticalAxis=vec()
export function incidentMeter(cam,sun,light){
  cam.getWorldDirection(opticalAxis)
  const frontLit=-opticalAxis.dot(sun)
  return 1/(1+1.92*ramp(.14,.92,frontLit)*light)
}
export function firstLightRig(scene,renderer,{sun,edge,blue,fill},direction,frame,ratio,home,exposure=1){
  sun.position.copy(direction).multiplyScalar(115)
  sun.intensity=ratio*6.92
  sun.color.setRGB(1,mix(.38,.713,ratio),mix(.129,.377,ratio))
  blue.intensity=.327+.079*ratio
  blue.position.copy(frame.up).multiplyScalar(-1.51).add(vec(0,.092,1.14))
  edge.position.set(home?-36:41,19.4,12.89)
  edge.intensity=ratio*1.63
  edge.color.setHex(0xffb56d)
  fill.intensity=.118+.049*ratio
  scene.environmentIntensity=.148+.313*ratio
  renderer.toneMappingExposure=exposure*1.04
}

export function passRig(scene,renderer,{sun,edge,blue,fill},direction,frame,ratio,exposure=1){
  // The solar direction is shared by the normals, the sky and the
  // shadow camera. Retain a dim blue return on the shaded hull.
  const edgeTint=1-ramp(-.358,.035,frame.up.dot(direction))
  sun.position.copy(direction).multiplyScalar(115).add(sun.target.position)
  sun.intensity=(4.26+.89*edgeTint)*ratio
  sun.color.setRGB(1,.876-.405*edgeTint,.749-.582*edgeTint)
  blue.position.copy(frame.up).multiplyScalar(-2.74).add(vec(-.31,.51,1.68))
  blue.intensity=.746-ratio*.136
  edge.position.set(-17,14,-23)
  edge.intensity=.298+ratio*1.121
  edge.color.setHex(0xffc792)
  fill.intensity=.292-.045*ratio
  scene.environmentIntensity=.339+.261*ratio
  renderer.toneMappingExposure=exposure*(1.224-.24*ratio)
}
