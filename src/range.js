import * as T from 'three'
import {bound,ramp} from './flight.js'

// Vertex material channels keep each rigid assembly draw-call independent
// from the number of surface finishes in the artist's Blender document.
const type=name=>/Work light|Hood light|Marker/.test(name)?1:
  /Cast concrete|Pad \||Cement/.test(name)?2:/Wet runway|Tarmac/.test(name)?3:
  /grass|reeds|foliage/.test(name)?4:/Ceramic/.test(name)?5:
  /Carbon|Ribbed/.test(name)?6:/enamel|warning/i.test(name)?7:
  /Road marking/.test(name)?8:0
export function joinLaunchParts(node,material){
  const meshes=node.children.filter(m=>m.isMesh)
  if(!meshes.length||meshes.length!==node.children.length)return
  let points=0,corners=0
  for(const m of meshes){
    if(!m.geometry.index||m.position.lengthSq()>0||m.quaternion.w!==1||m.scale.x!==1||m.scale.y!==1||m.scale.z!==1)return
    points+=m.geometry.attributes.position.count
    corners+=m.geometry.index.count
  }
  const position=new Float32Array(3*points),normal=new Float32Array(3*points)
  const coat=new Uint8Array(4*points),quality=new Uint8Array(2*points)
  const index=new (points>65535?Uint32Array:Uint16Array)(corners)
  const g=new T.BufferGeometry()
  let k=0,j=0
  for(const m of meshes){
    const a=m.geometry.attributes,n=a.position.count,f=m.geometry.index
    const {name,color,roughness,metalness}=m.material
    const rgb=color.toArray().map(v=>Math.round(Math.sqrt(v)*255))
    const tag=type(name),r=Math.round(roughness*255),b=Math.round(metalness*255)
    for(let i=0;i<f.count;i++)index[j++]=k+f.getX(i)
    for(let i=0;i<n;i++,k++){
      position[k*3]=a.position.getX(i)
      position[k*3+1]=a.position.getY(i)
      position[k*3+2]=a.position.getZ(i)
      normal[k*3]=a.normal.getX(i)
      normal[k*3+1]=a.normal.getY(i)
      normal[k*3+2]=a.normal.getZ(i)
      coat[k*4]=rgb[0];coat[k*4+1]=rgb[1];coat[k*4+2]=rgb[2];coat[k*4+3]=tag
      quality[k*2]=r;quality[k*2+1]=b
    }
  }
  g.setIndex(new T.BufferAttribute(index,1))
  g.setAttribute('position',new T.BufferAttribute(position,3))
  g.setAttribute('normal',new T.BufferAttribute(normal,3))
  g.setAttribute('launchPaint',new T.BufferAttribute(coat,4,true))
  g.setAttribute('treatment',new T.BufferAttribute(quality,2,true))
  const surface=new T.Mesh(g,material)
  surface.name=node.name+' | finish'
  surface.castShadow=surface.receiveShadow=true
  for(const m of meshes)node.remove(m)
  node.add(surface)
  return surface
}
const fields=/* glsl */`
 varying vec4 vPaint;
 varying vec3 vLocal,vScene;
 varying vec2 vQuality;
 uniform vec3 padLive;
 uniform mat4 mirrorMatrix;
 uniform sampler2D mirrorMap;
 uniform float mirrorLive;
`
const noise=/* glsl */`
 float roughHash(vec2 c){
   vec3 p=fract(c.xyx*vec3(.1031,.103,.0973));
   p+=dot(p,p.yzx+33.33);
   return fract((p.x+p.y)*p.z);
 }
 float mottle(vec2 p){
   vec2 i=floor(p),f=fract(p);
   f=f*f*(3.-2.*f);
   return mix(mix(roughHash(i),roughHash(i+vec2(1.,0.)),f.x),
              mix(roughHash(i+vec2(0.,1.)),roughHash(i+1.),f.x),f.y);
 }
 float joint(float d,float w){
   return 1.-smoothstep(w*.2,w+fwidth(d)*.82,abs(fract(d+.5)-.5));
 }
 float sqrPad(float x){return x*x;}
 float relief(float x,float y,float r){
   return exp(-(x*x+y*y)*r);
 }
`
const coat=/* glsl */`
  float id=floor(vPaint.a*255.+.5);
  vec3 rgb=vPaint.rgb*vPaint.rgb;
  float rm=vQuality.x;
  float metal=vQuality.y;
  vec3 lamp=vec3(0.);
  vec3 p=vLocal;
  vec2 uv=vec2(p.x+.687*p.z,p.y+.311*p.z);
  float grain=roughHash(floor(uv*vec2(72.,41.)))-.5;
  float scale=length(fwidth(p));
  float micro=1.-smoothstep(.08,.43,scale);
  float grease=mottle(uv*vec2(4.17,.518));
  float wide=mottle(uv*vec2(1.87,1.23));
  float surface=.81+.15*wide+.14*(grease-.38)+micro*.114*grain;
  float wet=0.;
  float smear=0.;
  if(id==1.)lamp=rgb*4.45;
  if(id==2.){
    float seams=joint((p.x-p.z*.3)*.239,.013)*.34+joint(p.y*.49,.011)*.225;
    float pits=step(.449,grain)*micro;
    float drip=mottle(uv*vec2(8.1,.198));
    surface*=.76+wide*.26+drip*.193-.357*pits-.7*seams;
    rm+=.285*(grease-.69);
  }else if(id==3.){
    // Rotate domain to keep the puddles off the object grid.
    vec2 water=mat2(.776,.631,-.631,.776)*p.xz;
    float wave=mottle(water*vec2(.413,.627)+13.742);
    float fleck=mottle(p.xz*vec2(3.92,11.62));
    float cloud=mottle(water*.258-19.132);
    wet=smoothstep(.32,.67,.49*wave+.325*cloud+.185*fleck);
    wet*=.826+.215*micro*grain;
    smear=.178+.43*fleck+.35*wet;
    float cuts=max(joint(p.z*.133,.005),joint(p.x*.224,.004));
    surface*=.862+micro*.315*grain+fleck*.282-.38*wet-.381*cuts;
    rm=mix(.671,.314,wet);metal=.097+.12*wet;
    rgb*=vec3(1.07,1.089,1.146);
  }else if(id==4.){
    surface*=.352+1.02*wide+.45*grease;
    rgb*=vec3(.786,.841,.763);
  }else if(id==5.){
    float smoke=smoothstep(2.,6.,p.y)*(1.-smoothstep(7.,19.,p.y));
    float bands=joint((p.y+.22)*.582,.0027)*.118;
    float soot=.077*smoke*grease+.099*pow(1.-grease,3.)+.148*smoothstep(.451,.486,grain)*micro;
    float deposits=.067*mottle(vec2(uv.x*10.2,uv.y*.916))+.057*mottle(uv*1.53);
    surface=.843+deposits-soot-bands+.02*micro*grain;
    rgb*=vec3(.993,.981,.951);
    rm=.351+grease*.139;
    metal=.237;
  }else if(id==6.)surface*=.645;
  else if(id==8.)surface*=.74+.419*micro*grain;
  else if(id==0.){
    float scratches=mottle(uv*vec2(23.69,2.54));
    surface*=.939+scratches*.152;
    rm+=.24*(grease-.46)+.08*grain*micro;
  }
  diffuseColor.rgb=rgb*max(.08,surface);
`
const finish=/* glsl */`
  vec3 V=normalize(cameraPosition-vScene);
  vec3 N=inverseTransformDirection(normal,viewMatrix);
  float sunlit=pow(max(.0,dot(normalize(vec3(.87,.229,-.499)),N)),1.92);
  float edge=pow(1.-max(.0,dot(V,N)),3.);
  float launchDay=padLive.x;
  float ignition=padLive.y;
  vec3 warm=vec3(1.,.426,.116);
  vec3 cold=vec3(.072,.121,.228);
  if(id!=1.){
    #ifdef GROUNDS
      float low=smoothstep(-8.12,-5.99,p.y);
      float under=1.-smoothstep(-3.4,-1.43,p.y);
      float sides=smoothstep(10.,12.,abs(p.x));
      float contact=1.-.47*(1.-low)*(1.-sides)-.28*under*(1.-sides);
      outgoingLight*=max(.23,contact);
      if(id==3.){
        // Glints track the view at grazing incidence. Mirror the heights
        // of the lower fixtures to project streaks onto the wet asphalt.
        float grazing=pow(1.-max(0.,dot(V,N)),2.57);
        outgoingLight=mix(clamp(outgoingLight,vec3(0.),vec3(.071,.069,.079)),rgb*.72,.315);
        vec3 refl=reflect(-V,N);
        vec3 S=normalize(vec3(.435,.101,-1.));
        float sky=pow(max(0.,dot(refl,S)),46.);
        float sun=pow(max(0.,dot(refl,S)),426.);
        float mirror=(cameraPosition.y+8.2)/(cameraPosition.y+8.2+5.36);
        vec3 at=(p-cameraPosition)/max(.113,mirror)+cameraPosition;
        vec2 spacing=vec2(fract(at.x*.25+.5)-.5,at.z-16.);
        float repeated=exp(-sqrPad(spacing.x)*136.-sqrPad(spacing.y)*.027);
        float streak=(repeated*1.61+.26)*exp(-.0018*sqrPad(at.z-16.));
        float fresnel=(.038+.962*grazing)*(.145+.726*wet);
        if(mirrorLive>.5){
          vec4 proj=mirrorMatrix*vec4(vScene,1.);
          vec2 center=.5+.5*proj.xy/proj.w;
          vec2 offset=vec2(grain*.005,(wide-.5)*.061+grain*.042)*(.924-.722*wet);
          vec3 blurA=texture2D(mirrorMap,center+offset).rgb;
          vec3 blurB=texture2D(mirrorMap,center-offset).rgb;
          vec3 skyTone=cold*vec3(.57,.37,.197);
          vec3 image=clamp((blurA+blurB)*.54,skyTone,vec3(3.));
          outgoingLight=mix(outgoingLight,image,fresnel);
        }
        outgoingLight+=warm*(.29*sky+2.1*sun+.27*streak)*smear*fresnel;
        outgoingLight+=cold*wet*smear*(.239+.267*edge);
      }else if(id==2.||id==6.||id==0.){
        float row=1.-smoothstep(.21,4.21,abs(p.z-16.31));
        float stepX=abs(p.x)>22.?abs(p.x)-24.65:p.x;
        stepX=(fract(stepX/(abs(p.x)>22.?4.354:4.)+.5)-.5)*4.;
        float fall=relief(stepX,(p.y+2.879)*.61,1.232)*row;
        float trough=exp(-.003*sqrPad(p.z))*exp(-.017*sqrPad(p.x));
        float blast=ignition*trough;
        outgoingLight+=warm*(rgb+.084)*(.082+1.482*fall+blast*14.2);
      }
      if(id==4.)outgoingLight+=vec3(.093,.076,.031)*(.26+sunlit)*(.31+wide);
    #endif
    outgoingLight+=launchDay*edge*(.016*cold+warm*sunlit*(.073+metal*.283));
    outgoingLight+=warm*ignition*exp(-max(0.,vScene.y)*.69)*.27*(1.-smoothstep(9.,64.,length(vScene.xz)));
  }
  float dist=length(vScene-cameraPosition);
  float haze=smoothstep(103.,263.,dist)*.24;
  haze+=min(1.,exp(-.18*max(.0,vLocal.y+2.)))*.021;
  outgoingLight=mix(outgoingLight,vec3(.189,.148,.147)+warm*sunlit*.063,haze*launchDay);
  #include <opaque_fragment>
`
function finishMaterial(shared,ground){
  const material=new T.MeshStandardMaterial()
  material.name=ground?'U35 | Rain and concrete':'U35 | Cermet and frost'
  if(ground)material.defines={...material.defines,GROUNDS:1}
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shared)
    shader.vertexShader=fields+'attribute vec4 launchPaint; attribute vec2 treatment;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vPaint=launchPaint;vQuality=treatment;
      vLocal=position;vScene=(modelMatrix*vec4(position,1.)).xyz;
    `)
    shader.fragmentShader=fields+noise+shader.fragmentShader
      .replace('#include <color_fragment>',coat)
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=metal;')
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(rm,.08,.99);')
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance=lamp;')
      .replace('#include <opaque_fragment>',finish)
  }
  return material
}
export function rangeSurfaces(root){
  const state={padLive:{value:new T.Vector3(1,0,0)},mirrorMatrix:{value:new T.Matrix4()},mirrorMap:{value:null},mirrorLive:{value:0}}
  const solids=finishMaterial(state,false),ground=finishMaterial(state,true)
  for(const name of ['Gantry','Service0','Service1','Service2','Apron','Breakwater','Cryogenic','Core','ShroudL','ShroudR','Upper','SideL','SideR']){
    const node=root.getObjectByName(name)
    if(node)joinLaunchParts(node,['Apron','Breakwater','Cryogenic'].includes(name)?ground:solids)
  }
  // A second low-angle camera mirrors the actual geometry above the wet
  // film. Apply its full projection matrix, including asymmetric HUD crop.
  const spec=new T.PerspectiveCamera()
  const clip=new T.Plane(new T.Vector3(0,1,0))
  const planeList=[clip],point=new T.Vector3()
  const mirror=new T.WebGLRenderTarget(768,432,{depthBuffer:true})
  const road=root.getObjectByName('Breakwater')
  const pad=root.getObjectByName('Pad')
  let time=0
  function step(t,power){
    time=t
    state.padLive.value.set(1-ramp(4.2,14,t),power*(1-ramp(.4,3,t)),bound(t/14))
    state.mirrorLive.value=0
  }
  step.reflect=(scene,renderer,cam,lights,quality)=>{
    if(time>1.62||!road||!pad||!quality)return
    const height=pad.position.y-8.14
    if(cam.position.y<=height+.14)return
    cam.updateMatrixWorld(true)
    spec.position.copy(cam.position)
    spec.position.y=height*2-cam.position.y
    spec.up.set(0,1,0).applyQuaternion(cam.quaternion);spec.up.y*=-1
    cam.getWorldDirection(point)
    point.y*=-1
    spec.lookAt(point.add(spec.position))
    spec.near=cam.near;spec.far=cam.far
    spec.projectionMatrix.copy(cam.projectionMatrix)
    spec.projectionMatrixInverse.copy(cam.projectionMatrixInverse)
    spec.updateMatrixWorld(true)
    clip.constant=-height-.03
    state.mirrorMatrix.value.multiplyMatrices(spec.projectionMatrix,spec.matrixWorldInverse)
    const target=renderer.getRenderTarget(),planes=renderer.clippingPlanes
    const prior=lights.map(o=>o.visible),visible=road.visible
    const size=quality===2?926:566
    mirror.setSize(size,Math.round(Math.min(837,size/cam.aspect)))
    road.visible=false
    state.mirrorLive.value=0;state.mirrorMap.value=null
    for(const obj of lights)obj.visible=false
    try{
      renderer.clippingPlanes=planeList
      renderer.setRenderTarget(mirror)
      renderer.render(scene,spec)
      state.mirrorMap.value=mirror.texture;state.mirrorLive.value=1
      return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}
    }finally{
      renderer.clippingPlanes=planes
      renderer.setRenderTarget(target)
      road.visible=visible
      lights.forEach((obj,i)=>obj.visible=prior[i])
    }
  }
  return step
}
