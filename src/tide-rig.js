import * as T from 'three'
import {vec} from './rig.js'
import {nose,packPart} from './firstlight.js'
import {prepareSelection} from './picking.js'
import {bound,ramp,rad} from './flight.js'
import {horizonFragment} from './horizon.js'

export const postAnchor=[0,-5.56,nose-7.04],stroke=1.9,post=1.13
export const lensCentre=[0,postAnchor[1]-stroke-post,nose-7.04]
export const hingeWidth=.915,hingeOffset=-1.154,fullOpen=150.7*rad
export const toSurveyPoint=(az,tilt)=>vec(Math.sin(tilt)*Math.sin(az),-Math.cos(tilt),Math.sin(tilt)*Math.cos(az))
export function cameraMotion(phase){
 const f=phase*720+1
 if(f<=720)return {
   lift:ramp(1,145,f),
   az:(-16.3+43.5*ramp(.094,.643,phase)+5.1*ramp(.7,1,phase))*rad,
   tilt:(17.3+13*ramp(0,.246,phase)+41.5*ramp(.259,.754,phase)+1.14*ramp(.7,1,phase))*rad,
   travel:ramp(.107,.319,phase)
 }
 const t=(f-721)/24
 return {
   lift:1-ramp(1056,1200,f),
   az:(32.3-46.3*ramp(.1,5.1,t)+31*ramp(5.1,12.8,t)-16*ramp(15.5,19.9,t))*rad,
   tilt:(72.94-24.94*ramp(.1,4.6,t)-23.1*ramp(4.61,14.2,t)-7.6*ramp(15.5,19.9,t))*rad,
   travel:1-ramp(15.5,19.82,t)
 }
}
const objectiveVertex=/* glsl */`
 centroid varying vec3 P;
 centroid varying vec3 W;
 centroid varying vec3 N;
 void main(){
   P=position.xyz;
   W=(modelMatrix*vec4(position,1.)).xyz;
   N=normalize(mat3(modelMatrix)*normal);
   gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
 }
`
// Sample the Earth shader along the reflected ray *at the real lens
// surface*. The inner lip and the pair of hinged covers intercept rays.
// The second reflection is a dim, slightly offset coating ghost. It is
// separate from the stars, horizon and surface, which share one frame.
const objectiveFragment=horizonFragment
 .replace('varying vec3 look;',`
  centroid varying vec3 P,W,N;
  uniform mat3 inverseHead;
  uniform float shade;
  uniform float reflection;
  float leaf(vec3 from, vec3 ray,float signX){
    float sn=-sin(shade)*signX;
    float cs=cos(shade);
    vec3 x=vec3(cs,-sn,0.);
    vec3 y=vec3(sn,cs,0.);
    vec3 p=from-vec3(signX*.915,-1.154,0.);
    float dotR=dot(y,ray);
    if(abs(dotR)<.00002)return 1.;
    float t=-dot(y,p)/dotR;
    if(t<0.)return 1.;
    vec3 at=p+t*ray;
    float inward=-signX*dot(x,at);
    float edge=max(max(.059-inward,inward-.909),max(abs(at.z)-.86,abs(at.z)-.398-inward));
    return smoothstep(-.009,.009,edge);
  }
 `)
 .replace('vec3 ray=normalize(look);',`
    vec3 V=normalize(cameraPosition-W);
    vec3 normal=normalize(N);
    vec3 ray=reflect(-V,normal);
 `)
 .replace('gl_FragColor=vec4(color*exposure,1.);',`
    vec3 local=inverseHead*ray;
    vec3 eye=inverseHead*V;
    float face=clamp(dot(normal,V),0.,1.);
    float fres=.125+.57*pow(1.-face,3.);
    vec3 intercept=P+local*((P.y+1.033)/max(.00001,-local.y));
    float mask=1.-smoothstep(.602,.68,length(intercept.xz));
    mask*=smoothstep(.0,.172,-local.y)*leaf(P,local,-1.)*leaf(P,local,1.);
    float rho=length(P.xz);
    float edge=smoothstep(.376,.593,rho);
    float slit=exp(-135.*abs(length(P.xz+.094*eye.xz)-.544));
    float back=exp(-45.*abs(length(P.xz+.181*eye.xz)-.529));
    float glint=pow(max(0.,dot(ray,sunLoc)),620.)*visible;
    float rim=exp(-79.*abs(length(P.xz-.035*eye.xz)-.586));
    vec3 coating=vec3(.00081,.0031,.00387)+vec3(.0023,.034,.025)*edge
      +vec3(.002,.101,.083)*(slit*.7+back*.41+rim)*(1.-max(eye.z,0.));
    vec3 tint=mix(vec3(.33,.542,.561),vec3(.612,.943,.813),fres);
    vec3 gloss=vec3(1.34,.737,.164)*glint;
    vec3 bloom=max(color-vec3(.063),vec3(0.));
    float e=max(.68,exposure);
    vec3 finalLight=coating+mask*reflection*(gloss+(color+.374*bloom)*e*tint);
    gl_FragColor=vec4(finalLight,1.);
 `)

export function tideRig(ship,src,sky){
 const parent=new T.Group()
 parent.name='TIDE 35 | Earth observation'
 parent.position.set(...postAnchor)
 ship.root.add(parent)
 const skin=ship.batches.Array.batch.material
 const units={},batches={}
 const uniforms={...sky,shade:{value:0},inverseHead:{value:new T.Matrix3()},reflection:{value:1}}
 const glass=new T.ShaderMaterial({uniforms,vertexShader:objectiveVertex,fragmentShader:objectiveFragment})
 const root='imager'
 for(const k of ['Saddle','Sleeve1','Sleeve2','Sleeve3','Datum','Fork','Imager','ShadeL','ShadeR','Objective']){
   const geometry=packPart(src.getObjectByName(k))
   const isLens=k==='Objective'
   const obj=isLens?new T.Mesh(geometry,glass):new T.InstancedMesh(geometry,skin,1)
   if(!isLens){
     const status=new T.InstancedBufferAttribute(new Float32Array([1,1]),2)
     geometry.setAttribute('status',status)
     obj.setMatrixAt(0,new T.Matrix4())
     batches[k]={batch:obj}
   }
   obj.name='Tide / '+k;obj.userData.system=root
   obj.castShadow=obj.receiveShadow=true
   units[k]=obj
 }
 prepareSelection(batches)
 const {Saddle,Sleeve1,Sleeve2,Sleeve3,Datum,Fork,Imager,ShadeL,ShadeR,Objective}=units
 parent.add(Saddle,Sleeve1,Sleeve2,Sleeve3,Datum)
 Datum.add(Fork);Fork.add(Imager);Imager.add(ShadeL,ShadeR,Objective)
 ShadeL.position.set(-hingeWidth,hingeOffset,0)
 ShadeR.position.set(hingeWidth,hingeOffset,0)
 const work=new T.PointLight(0xffb978,0,5,2)
 work.position.set(1.73,-.831,2.291)
 Datum.add(work)
 const eye=new T.PointLight(0xa6d8ff,0,6,2)
 eye.position.set(-1.824,-.243,2.494)
 Datum.add(eye)
 const at=vec()
 let last=''
 const update=(d,cam)=>{
   const active=d.view==='film'||d.view==='sunrise'||d.view==='home'||d.view==='live'||d.view==='deploy'
   parent.visible=active
   if(!active){const was=!!last;last='';return was}
   const state=d.survey?.pose||d.tidePose||cameraMotion((d.view==='sunrise'||d.view==='film')?bound(d.phase??.805):d.view==='deploy'?0:.805)
   const {az,tilt,travel,lift=1}=state
   const stamp=[az,tilt,travel,lift].join('/')
   Sleeve1.position.y=-lift*stroke*.25
   Sleeve2.position.y=-lift*stroke*.5
   Sleeve3.position.y=-lift*stroke*.75
   Datum.position.y=-post-lift*stroke
   const wanted=cam.position.distanceToSquared(Datum.getWorldPosition(at))
   const glow=1-ramp(13,121,wanted)
   work.intensity=glow*6.13
   eye.intensity=glow*4.916
   Fork.rotation.y=az;Imager.rotation.x=-tilt
   ShadeL.rotation.z=-fullOpen*travel;ShadeR.rotation.z=fullOpen*travel
   uniforms.shade.value=fullOpen*travel
   Imager.updateWorldMatrix(true,false)
   uniforms.inverseHead.value.setFromMatrix4(Imager.matrixWorld).transpose()
   uniforms.reflection.value=d.tideReflection===false?0:1
   const changed=stamp!==last
   last=stamp
   return changed
 }
 return {parent,units,update,uniforms}
}
export const carriageOffset=phase=>(1-cameraMotion(bound(phase??.805)).lift)*stroke
export function tideShot(aspect,key='imager',opts={},phase=.805){
  const {x=3.498,y=1.284,z=4.334,tx=.851,ty=.13,tz=.148,lens=27.8}=opts
  const base=vec(...lensCentre)
  base.y+=carriageOffset(phase)
  const pos=vec(x,y,z).add(base)
  const look=vec(tx,ty,tz).add(base)
  let angle=2*Math.atan(18/lens/(16/9))
  const factor=Math.max(1,1.77/aspect)
  angle=2*Math.atan(Math.tan(angle*.5)*Math.min(factor,2.22))
  if(factor>1.15){
    const hand=ramp(1.15,3.1,factor)
    look.x*=1-.9*hand
    pos.x+=.405*hand
    pos.y-=.183*hand
  }
  return {pos,look,fov:angle/rad}
}

export function surveyLayout(w,h){
 const slim=h<=555&&w>h
 const portrait=!slim&&w<=810&&h>w*.89
 const pane=portrait?Math.min(w-22,447):slim?Math.min(w*.535,380):Math.min(473,Math.max(384,w*.327))
 const dx=portrait?0:-.5*(pane+Math.min(w*.041,60))
 const chartHeight=Math.min(.43*w*9/16,h-95)
 const dy=portrait?-Math.min(h<716?h*.328:h*.285,255):slim?-Math.max(0,(chartHeight-38)*.5):0
 return {slim,portrait,pane,dx,dy}
}
export function surveySky(q){
 // Equatorial training interval. +X points to the bottom of the
 // simulated plate, +Y to the local zenith and -Z along the orbit.
 const angle=q.time*(Math.PI*2/5400),pitch=.377+angle
 return {up:vec(0,1,0),north:vec(-1,0,0),east:vec(0,0,-1),sun:vec(0,Math.sin(pitch),-Math.cos(pitch)),
     longitude:116.15+angle/rad,latitude:0,stellarPitch:angle}
}
export function surveyShot(q,w,h,clean=false){
 const {slim,portrait,dx,dy}=surveyLayout(w,h)
 const pose=q.pose
 const right=vec(Math.cos(pose.az),0,-Math.sin(pose.az))
 const base=vec(...lensCentre)
 const eye=q.eye
 let pos,look,lens
 if(eye===1){
    pos=base.clone().add(vec(4.23,-1.82,4.642))
    look=base.clone().add(vec(.17,-.272,.17));lens=32.4
 }else if(eye===2){
    pos=base.clone().add(vec(14.92,10.53,17.2))
    look=base.clone().add(vec(.15,1.926,-4.7));lens=25.75
 }else{
    pos=base.clone().addScaledVector(toSurveyPoint(pose.az,pose.tilt),4.31)
       .addScaledVector(right,1.4)
    look=base.clone().add(vec(0,-.38,0));lens=25.52
 }
 const freeW=clean?w:Math.max(180,w+2*dx)
 const freeH=clean?h:Math.max(98,h+2*dy-(portrait?66:slim?104:122))
 const aspect=freeW/freeH
 const factor=Math.max(1,1.76/aspect)
 const fov=2*Math.atan(18/lens/(16/9)*factor*h/freeH)/rad
 return {pos,look,fov:Math.min(136,fov)}
}
