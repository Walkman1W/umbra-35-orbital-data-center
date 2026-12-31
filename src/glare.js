import * as T from 'three'
import {expose,lensSample} from './focus.js'
import {vec} from './rig.js'
import {sunRadius} from './horizon.js'

// Linear HDR bloom. Test visibility on the rendered solar disc so the flare
// is occulted by the limb, hull, antennas and even a moving solar blanket.
const vertexShader=/* glsl */`
varying vec2 st;
void main(){st=position.xy*.5+.5;gl_Position=vec4(position.xy,.0,1.);}`
const shrink=/* glsl */`
varying vec2 st;
uniform sampler2D source;
uniform vec2 px;
uniform float extract;
vec3 sampleAt(vec2 d) {
  vec3 x=texture2D(source,st+px*d).rgb;
  if(extract<.5)return x;
  float brightness=max(x.x,max(x.y,x.z));
  float weight=smoothstep(.76,2.45,brightness);
  return min(vec3(25.),x)*weight;
}
void main(){
  vec2 d=vec2(.695);
  vec3 c=sampleAt(vec2(0.))*.25;
  c+=(sampleAt(d)+sampleAt(-d)+sampleAt(vec2(d.x,-d.y))+sampleAt(vec2(-d.x,d.y)))*.1875;
  gl_FragColor=vec4(c,1.);
}`
const blur=/* glsl */`
varying vec2 st;
uniform sampler2D source;
uniform vec2 px;
void main(){
  vec3 color=texture2D(source,st).rgb*.227027;
  vec2 v=1.384615*px;
  color+=(texture2D(source,st-v).rgb+texture2D(source,st+v).rgb)*.316216;
  v=3.230769*px;
  color+=(texture2D(source,st-v).rgb+texture2D(source,st+v).rgb)*.070270;
  gl_FragColor=vec4(color,1.);
}`
const combine=/* glsl */`
varying vec2 st;
uniform sampler2D picture, tight, broad, mist;
uniform vec2 solarAt;
uniform float beam, aspect, radius;
float sunImage(vec2 at){
  return smoothstep(15.,37.,texture2D(picture,at).r);
}
float rayTrace(vec2 d,vec2 axis,float tall){
  float u=abs(dot(d,axis));
  float v=dot(d,vec2(axis.y,-axis.x));
  float w=.00089+.013*u;
  float profile=w*w/(w*w+v*v);
  return profile/(1.+tall*(u+u*u*tall*.8));
}
float grain(vec2 u){
  return fract(52.982*.999*fract(dot(u,vec2(.06711056,.00583715))))-.5;
}
void main(){
  vec3 raw=texture2D(picture,st).rgb;
  vec3 nearGlow=texture2D(tight,st).rgb;
  vec3 midGlow=texture2D(broad,st).rgb;
  vec3 farGlow=texture2D(mist,st).rgb;
  vec3 finalLight=raw+.146*nearGlow+.176*midGlow+.118*farGlow;
  if(beam>.001) {
    vec2 dx=vec2(.49*radius/aspect,0.);
    vec2 dy=vec2(0.,.49*radius);
    float transmission=sunImage(solarAt)*.28+
      .18*(sunImage(solarAt+dx)+sunImage(solarAt-dx)+sunImage(solarAt+dy)+sunImage(solarAt-dy));
    vec2 d=(st-solarAt)*vec2(aspect,1.);
    float r=length(d);
    float flare=rayTrace(d,vec2(1.,0.),12.6)*1.71;
    flare+=rayTrace(d,vec2(.56,.82849),42.)*.67;
    flare+=rayTrace(d,vec2(.56,-.82849),42.)*.67;
    flare+=rayTrace(d,vec2(.866,.5),48.)*.46;
    flare+=rayTrace(d,vec2(.866,-.5),48.)*.46;
    float star=exp(-r*113.)*1.59+exp(-r*29.)*.27;
    float optics=1./(1.+d.y*d.y*29018.+d.x*d.x*82.);
    finalLight+=max(0.,min(1.5,beam))*clamp(transmission,0.,1.)*(vec3(1.56,.503,.052)*(star+clamp(flare,0.,4.1))+vec3(.53,.154,.016)*optics);
  }
  vec2 c=(st-.5)*vec2(1.14,1.);
  finalLight*=1.028-.243*dot(c,c);
  gl_FragColor=vec4(max(vec3(0.),finalLight),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb+=grain(gl_FragCoord.xy)*.0037;
}`

export function filmLens(renderer){
  if(!renderer.extensions.has('EXT_color_buffer_float'))return null
  const vert=new T.BufferGeometry()
  vert.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  function material(fragmentShader,values,toneMapped=false){
    const uniforms={}
    for(const [name,value] of Object.entries(values))uniforms[name]={value}
    return new T.ShaderMaterial({uniforms,fragmentShader,vertexShader,toneMapped,depthWrite:false,depthTest:false,fog:false})
  }
  const filter=material(shrink,{source:null,px:new T.Vector2(),extract:0})
  const split=material(blur,{source:null,px:new T.Vector2()})
  // RGBA16F allows blending with WebGL2. Running mean in linear space,
  // so tiny highlights survive occlusion and contribute to bloom only once.
  const layer=material(`
    varying vec2 st;
    uniform sampler2D raw;
    uniform float weight;
    void main(){gl_FragColor=vec4(texture2D(raw,st).rgb,weight);}
  `,{raw:null,weight:1})
  Object.assign(layer,{transparent:true,blending:T.CustomBlending,
    blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendEquation:T.AddEquation})
  const finish=material(combine,{picture:null,tight:null,broad:null,mist:null,solarAt:new T.Vector2(),beam:0,aspect:1,radius:0},true)
  const camera=new T.Camera()
  const pass=new T.Mesh(vert,filter)
  pass.frustumCulled=false
  const make=(depthBuffer=false)=>new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer,stencilBuffer:false
  })
  const src=make(true),half=make(),quarter=make(),small=make(),ping=make(),wide=make(),pong=make()
  const negative=make()
  let accumulating=false
  function eject(){
    if(accumulating)negative.dispose()
    accumulating=false
  }
  const tip=vec()
  let old=''
  function fit(width,height,q){
    const samples=width*height>3600000?0:Math.min(q===2?4:2,renderer.capabilities.maxSamples)
    const key=width+'/'+height+'/'+samples
    if(key===old)return
    old=key
    if(src.samples!==samples){src.dispose();src.samples=samples}
    src.setSize(width,height)
    for(const [target,div] of [[half,2],[quarter,4],[small,8],[ping,8],[wide,20],[pong,20]])
      target.setSize(Math.max(1,Math.ceil(width/div)),Math.max(1,Math.ceil(height/div)))
  }
  function run(m,target){
    renderer.setRenderTarget(target)
    pass.material=m
    renderer.render(pass,camera)
  }
  function down(input,output,mask=0){
    const u=filter.uniforms
    u.source.value=input.texture;u.px.value.set(1/input.width,1/input.height);u.extract.value=mask
    run(filter,output)
  }
  function soften(a,b){
    const u=split.uniforms
    u.source.value=a.texture;u.px.value.set(1/a.width,0);run(split,b)
    u.source.value=b.texture;u.px.value.set(0,1/a.height);run(split,a)
  }
  function release(){
    eject()
    if(!old)return
    old=''
    for(const t of [src,half,quarter,small,ping,wide,pong])t.dispose()
  }
  function render(scene,cam,quality,unitSun,visibility,strength,still){
    const {width,height}=renderer.domElement
    fit(width,height,quality)
    let image=src,calls=0,triangles=0
    function draw(){
      renderer.setRenderTarget(src)
      renderer.render(scene,cam)
      calls+=renderer.info.render.calls
      triangles+=renderer.info.render.triangles
    }
    if(still){
      image=negative
      if(still.start===still.end&&accumulating)return {calls:0,triangles:0}
      negative.setSize(width,height)
      accumulating=true
      const clear=renderer.autoClear
      try{
        for(let i=still.start;i<still.end;i++){
          expose(cam,still.sky,still,lensSample(i,still.count,still.diameter),draw)
          layer.uniforms.raw.value=src.texture
          layer.uniforms.weight.value=1/(i+1)
          renderer.autoClear=!i
          run(layer,negative)
          renderer.autoClear=clear
          calls++;triangles++
        }
      }finally{
        renderer.autoClear=clear
        renderer.setRenderTarget(null)
      }
    }else draw()
    if(still&&still.end-still.start>1&&still.end<still.count)return {calls,triangles}
    down(image,half,1)
    down(half,quarter)
    down(quarter,small);soften(small,ping)
    down(small,wide);soften(wide,pong)
    const u=finish.uniforms
    u.picture.value=image.texture
    u.tight.value=quarter.texture;u.broad.value=small.texture;u.mist.value=wide.texture
    u.aspect.value=cam.aspect
    u.radius.value=.5*sunRadius/Math.tan(cam.fov*Math.PI/360)
    if(unitSun){
      tip.copy(cam.position).addScaledVector(unitSun,120).project(cam)
      u.solarAt.value.set(.5+.5*tip.x,.5+.5*tip.y)
      u.beam.value=tip.z<1&&Math.max(Math.abs(tip.x),Math.abs(tip.y))<1&&visibility>.001?strength:0
    }else u.beam.value=0
    run(finish,null)
    return {calls:calls+9,triangles:triangles+9}
  }
  return {render,release,eject}
}
