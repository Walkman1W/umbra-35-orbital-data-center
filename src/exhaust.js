import * as T from 'three'
import {bound,ramp} from './flight.js'

// A deterministic, lit density field. One RGBA8 texel stores cloud
// luminance, the sunward edge, dark folds and integrated opacity.
// Octaves are built once, instead of ray marching every billboard.
export function condensationField(n=192){
  const seed=new Float32Array(16384)
  let rand=156845
  for(let j=0;j<seed.length;j++){
    rand=(Math.imul(rand,1664525)+1013904223)>>>0
    seed[j]=rand/4294967296
  }
  const tex=new Uint8Array(n*n*4)
  const sample=(x,y)=>seed[(x&127)+(y&127)*128]
  const noise=(x,y)=>{
    const i=Math.floor(x),j=Math.floor(y)
    x-=i;y-=j
    x=x*x*(3-2*x);y=y*y*(3-2*y)
    return ((1-x)*sample(i,j)+x*sample(i+1,j))*(1-y)+((1-x)*sample(i,j+1)+x*sample(i+1,j+1))*y
  }
  const bank=new Float32Array(n*n)
  for(let i=0;i<n*n;i++){
    const x=(i%n+.5)/n*2-1,y=(Math.floor(i/n)+.5)/n*2-1
    let u=3.48*x+1.496*noise(2.483*y,1.786*x)+15.71
    let v=3.15*y+1.758*noise(2.124*x,1.67*y)+76.11
    let amp=.58,depth=0
    for(let j=0;j<6;j++){
      const k=noise(u,v)
      depth+=amp*(1.041-Math.abs(k*2-1)*1.157)
      const t=u*1.724+v*1.302
      v=v*1.724-u*1.302;u=t
      amp*=.543
    }
    const r=Math.sqrt(x*x+y*y)
    const cloud=bound(.27+depth-r*.932)
    bank[i]=cloud*cloud*(3-2*cloud)*(1-ramp(.718,.994,r))
  }
  const at=(i,j)=>bank[i+j*n]||0
  for(let i=0;i<n*n;i++){
    const x=i%n,y=i/n|0,h=bank[i]
    const shadow=at(x+6,y+4)*.504+at(x+15,y+13)*.332+at(x+25,y+18)*.164
    const slope=at(x-3,y-2)-at(x+3,y+2)
    tex[4*i]=255*bound(.934-shadow*.627+slope*.35)
    tex[4*i+1]=255*bound(.17+(h-shadow)*1.47+slope*.756)
    tex[4*i+2]=255*bound(shadow*.41+h*.59)
    tex[4*i+3]=255*bound(1.11*h)
  }
  return tex
}
const vertexShader=/* glsl */`
 attribute vec4 puff,shade;
 varying vec2 st;
 varying vec4 hue;
 void main(){
   vec4 mv=modelViewMatrix*vec4(puff.xyz,1.);
   vec2 v=position.xy*puff.w;
   float c=cos(shade.x),s=sin(shade.x);
   mv.xy+=mat2(c,s,-s,c)*v;
   st=uv;
   hue=shade;
   gl_Position=projectionMatrix*mv;
 }`
const fragmentShader=/* glsl */`
 varying vec2 st;
 varying vec4 hue;
 uniform sampler2D billow;
 void main(){
   vec4 density=texture2D(billow,st);
   float a=density.a*hue.y;
   if(a<.003)discard;
   vec3 edge=vec3(1.45,.789,.372)*density.g;
   vec3 steam=vec3(.482,.548,.637)*(.327+.694*density.x)+edge*.41;
   vec3 soot=vec3(.105,.119,.151)+vec3(.416,.358,.306)*pow(density.r,1.285)+edge*.284;
   vec3 rgb=mix(steam,soot,hue.z);
   rgb+=vec3(1.34,.381,.048)*hue.w*(.286+.71*density.r);
   gl_FragColor=vec4(rgb,clamp(a,0.,.932));
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`
function batch(parent,material,count,order){
  const geometry=new T.InstancedBufferGeometry()
  const rect=new T.PlaneGeometry()
  geometry.setAttribute('position',rect.getAttribute('position'))
  geometry.setAttribute('uv',rect.getAttribute('uv'))
  geometry.setIndex(rect.index)
  const colors=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
  const sizes=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
  colors.setUsage(T.DynamicDrawUsage);sizes.setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('puff',sizes);geometry.setAttribute('shade',colors)
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false;mesh.renderOrder=order;mesh.visible=false
  mesh.name='Steam | '+parent.name
  parent.add(mesh)
  const cells=Array.from({length:count},()=>new Float32Array(9))
  const indices=[]
  let id=0
  return {
    add(x,y,z,width,roll,opacity,soot=0,heat=0){
      if(!(opacity>.003&&width>.1)||id>=count)return
      const q=cells[id++]
      q[0]=x;q[1]=y;q[2]=z;q[3]=width;q[4]=roll;q[5]=opacity;q[6]=soot;q[7]=heat
      indices.push(q)
    },
    submit(eyeX,eyeY,eyeZ){
      if(id){
        for(const q of indices)q[8]=(eyeX-q[0])**2+(eyeY-q[1])**2+(eyeZ-q[2])**2
        indices.sort((a,b)=>b[8]-a[8])
        for(let j=0;j<id;j++){
          const q=indices[j]
          sizes.setXYZW(j,q[0],q[1],q[2],q[3])
          colors.setXYZW(j,q[4],q[5],q[6],q[7])
        }
        sizes.needsUpdate=true;colors.needsUpdate=true
      }
      geometry.instanceCount=id
      mesh.visible=id>0
      id=0;indices.length=0
    }
  }
}
export function padWeather(pad,body){
  const tex=new T.DataTexture(condensationField(),192,192,T.RGBAFormat)
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true;tex.needsUpdate=true
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{billow:{value:tex}},transparent:true,depthWrite:false})
  const exhaust=batch(pad,material,195,4)
  const frost=batch(body,material,142,3)
  const local=new T.Vector3(),inv=new T.Quaternion()
  return (t,clock,power,eye,quality)=>{
    const budget=quality===0?.55:1
    // Condensation is entrained at actual vents on each tank. The wind
    // pushes it down the coast, toward screen right.
    if(t<2.45){
      for(let i=0;i<92*budget;i++){
        const v=i%5
        const a=(clock*(.247+.013*v)+i*.38731)%1
        const life=Math.sin(Math.PI*a)**.71
        const border=1-ramp(-.45,1.81,t)
        const direction=v===0||v===3?-1:1
        const dist=direction*(1.69*a+2*a*a)+a*a*2.76
        const alt=[43,27.85,7.74,7.09,1.31][v]
        const x=[-4.24,8.66,4.072,-8.48,6.15][v], side=v===4?2.91:1.64
        const wiggle=Math.sin(8.4*i+a*5.64)
        frost.add(x+dist+wiggle*a,alt-a*(4.31+2.48*a)+.827*wiggle*life,side+1.27*a+Math.cos(i*3.61)*life,
          .86+a*(v===4?7.14:5.915),i*1.742+a*direction*.875,(.379-.154*a)*life*border,.08,power*.33)
      }
    }
    // Start under the flame table and emerge at both ends. A rolled
    // vortex billows over the deflector while the inner flow stays hot.
    if(t>-.6&&t<5.51){
      for(let i=0;i<186*budget;i++){
        const leg=i%3
        const sign=leg===1?-1:1
        const a=(t+.59-(i%29)*.069)/3.933
        if(a<=0||a>=1)continue
        const lead=Math.sqrt(a)
        const phase=i*2.39996+3.24*a
        const plume=leg===2
        const k=plume?.391:.854
        const fan=plume?1:1.21
        const x=lead*(Math.sin(phase)*(11+20*a)+(plume?(i%2?-1:1)*29:2.421))*fan
        const z=(lead*(32+7*Math.cos(phase)+13.64*a)+3.44*a)*sign*k
        const y=(plume?-2.87:-7.34)+lead*(plume?6.175:1.74)+a*(12.6+7.11*Math.sin(phase+.4))
        const width=2.68+lead*(10.691+i%7)+18.1*a
        const opacity=(.563+.149*Math.sin(i*4.45))*ramp(0,.059,a)*(1-ramp(.451,1.,a))*(plume?.671:1)
        const burn=power*(1-ramp(.61,3.28,t))
        const heat=burn*(1-ramp(4,33,Math.hypot(x,z)))*(plume?.481:.96)
        exhaust.add(x,y,z,width,i*3.12+2.1*a*sign,opacity,.772-.161*lead,heat)
      }
    }
    // A brief wet-air vapour collar follows the shoulders of the
    // fairing as the illustrative speed crosses Mach one near T+3.3.
    const mist=ramp(2.963,3.298,t)*(1-ramp(3.392,4.157,t))
    if(mist>0){
      for(let i=0;i<86*budget;i++){
        const a=(i*.16729+clock*1.769)%1,ang=i*2.39996
        const r=5.062+6.38*a
        frost.add(Math.cos(ang)*r,56.471-7.17*a,Math.sin(ang)*r,
          2.83+a*4.768,ang-.529*a,mist*Math.sin(a*Math.PI)*.362,.01)
      }
    }
    if(t>1.27&&t<13){
      for(let i=0;i<44*budget;i++){
        const a=(clock*.623+i/44)%1
        const dist=4+123*a
        const opacity=ramp(1.27,3.29,t)*(1-ramp(7.34,13,t))*(1-ramp(.4,1,a))*.43
        frost.add(Math.cos(i*3.749)*7*a,-dist,Math.sin(i*1.7)*a*4,11+a*39,i*.878+a*1.67,opacity,.35,.39*power*Math.exp(-8*a))
      }
    }
    local.copy(eye).applyQuaternion(inv.copy(body.quaternion).invert())
    frost.submit(local.x,local.y,local.z)
    exhaust.submit(eye.x,eye.y-pad.position.y,eye.z)
  }
}
