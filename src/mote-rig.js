import * as T from 'three'
import {mimoRig,serviceShot} from './mimo-rig.js'
import {vec,flare} from './rig.js'
import {objective} from './optics.js'
import {reference} from './horizon.js'
import {nose,packPart} from './firstlight.js'
import {targets,serviceX} from './mote.js'

// Four authored meshes share the flagship material. Occlusion and
// coating data are packed once, including both independent hinge pivots.
export function moteRig(flagship,src,map,earth,keyAsset){
 if(src.getObjectByName('Helmet'))return mimoRig(flagship,src,earth,moteCenter,slate,keyAsset)
 const root=new T.Group(),pod=new T.Group()
 root.name='Mote | service corridor'
 pod.name='Mote | velocity frame'
 root.visible=false;root.add(pod);flagship.root.add(root)
 pod.rotation.y=-Math.PI/2
 const mat=flagship.batches.Port.batch.material
 const parts={}
 function part(name,parent,n=1){
   const source=src.getObjectByName(name),geo=packPart(source)
   const status=new T.InstancedBufferAttribute(new Float32Array(n*2).fill(1),2)
   geo.setAttribute('status',status)
   const item=parts[name]=new T.InstancedMesh(geo,mat,n)
   item.position.copy(source.position)
   item.frustumCulled=false;item.castShadow=item.receiveShadow=true
   item.name='Mote | '+name;parent.add(item)
   return item
 }
 part('Mote',pod)
 const left=part('ClawL',pod),right=part('ClawR',pod)
 const port=part('Socket',root,targets.length)
 const rings=[]
 const indicator=new T.RingGeometry(.358,.37,48)
 const markerGeo=new T.RingGeometry(.46,.483,5,1,.033,.4)
 for(const [i,r] of targets.entries()){
    const z=nose-r.s
    port.setMatrixAt(i,new T.Matrix4().makeRotationY(-Math.PI/2).setPosition(serviceX,r.h,z))
    const m=new T.MeshBasicMaterial({color:0x80ddfa,toneMapped:false})
    const ring=new T.Group()
    const lens=new T.Mesh(indicator,m)
    ring.add(lens)
    const keys=new T.Group()
    for(let j=0;j<4;j++){
       const marker=new T.Mesh(markerGeo,m)
       marker.rotation.z=j*Math.PI/2-.233;keys.add(marker)
    }
    ring.add(keys)
    ring.position.set(serviceX-1.128,r.h-.176,z)
    ring.rotation.y=Math.PI/2
    root.add(ring)
    rings.push({m,keys,ring})
 }
 const surface=objective(earth)
 const clear=new T.SphereGeometry(.679,48,10,0,2*Math.PI,0,Math.PI/2)
 clear.rotateX(Math.PI/2)
 const glass=new T.Mesh(clear,surface)
 glass.position.set(0,-.043,.654)
 glass.scale.set(.196,.196,.052)
 pod.add(glass)
 const spot=flare(pod,map,0x56ceff,.178,0,.19,.534)
 const lamps=[-1,1].map(s=>flare(pod,map,0xffddb8,.315,s*.254,.037,.631))
 const amber=flare(pod,map,0xff913b,.136,-.086,.148,.587)
 const glow=new T.PointLight(0xffe3c2,0,4.25,2)
 glow.position.set(0,.085,.777)
 pod.add(glow)
 // Short unlit nitrogen jets. No persistent flame in vacuum.
 const plume=new T.CylinderGeometry(.076,.026,.288,14,1,true)
 const jetMaterial=new T.ShaderMaterial({
  transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
  uniforms:{amount:{value:0}},
  vertexShader:`varying vec2 v;
    void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 v;
    uniform float amount;
    void main(){
      vec3 c=mix(vec3(.69,.78,.86),vec3(.29,.51,.73),v.y);
      float stream=.724+.276*sin(v.x*157.+v.y*3.);
      gl_FragColor=vec4(c,amount*stream*(1.-v.y)*(1.-v.y));
      #include <colorspace_fragment>
    }`
 })
 const jets=[]
 for(const s of [-1,1])for(const axis of ['s','h']){
    for(const nozzle of axis==='s'?[s]:[-1,1]){
       const o=new T.Mesh(plume,jetMaterial)
       if(axis==='s'){
         o.position.set(1.159*s,.033,0)
         o.rotation.z=-s*Math.PI/2
       }else{
         o.position.set(.754*nozzle,s>0?.389:-.398,0)
         o.rotation.z=s>0?0:Math.PI
       }
       pod.add(o);jets.push({axis,s,o})
    }
 }
 const axis=vec(0,1,0)
 let stamp=''
 function update(d){
    const a=d.mote
    const before=root.visible
    root.visible=!!a
    if(!a)return before!==root.visible
    const v=a.grip
    pod.position.copy(moteCenter(a))
    pod.rotation.y=slate(a)?.184:-Math.PI/2
    left.quaternion.setFromAxisAngle(axis,-.412*(1-v))
    right.quaternion.setFromAxisAngle(axis,.412*(1-v))
    const pulse=Math.sin(a.elapsed*3.14)**2
    surface.uniforms.emitter.value.setRGB(.026*v,.71*v,.835*v)
    spot.material.opacity=.75+.22*pulse
    for(const o of lamps)o.material.opacity=.54+.28*v
    amber.material.opacity=.43+.42*pulse
    glow.intensity=.069+.082*v
    for(const {axis,s,o} of jets)o.visible=a.gas>0&&(axis==='s'?a.jetS===s:a.jetH===-s)
    jetMaterial.uniforms.amount.value=.385*Math.min(1,a.gas*6)
    for(const [j,{ring,m,keys}] of rings.entries()){
       ring.visible=a.stage!=='brief'
       keys.visible=j===a.count
       keys.rotation.z=d.reduce?0:a.elapsed*.477
       m.color.setHex(j<a.count?0x37eb9e:j===a.count?0xffb75d:0x7a96a2).multiplyScalar(j===a.count?1.67+.89*pulse:.774)
    }
    const key=[a.s,a.h,a.x,a.grip].join('/')
    const changed=key!==stamp||before!==root.visible
    stamp=key
    return changed
 }
 return {root,pod,parts,update}
}

export const slate=a=>!a.rec&&(a.stage==='brief'||a.stage==='success')&&a.eye===0
export const portrait={x:37,y:12,z:34,tilt:.17,height:-.081,azimuth:.291,dist:[.876,.406,2.98]}
export const moteCenter=a=>slate(a)?a.deck?vec(7.864,3.177,21.48):vec(portrait.x,portrait.y,portrait.z):vec(a.x,a.h,nose-a.s)
export function mimoSky(tilt=0){
 // One fixed inertial datum for every angle, including the macro shots.
 const frame=reference(vec(...portrait.dist),vec(0,.007,.079),portrait.tilt+tilt,portrait.height)
 return {frame,azimuth:portrait.azimuth}
}
function portraitFov(fov,aspect,minAspect){
 return 360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*Math.max(1,minAspect/aspect))
}
export function moteShot(a,aspect,reduced=false,clean=false){
 const {x,eye}=a
 const origin=moteCenter(a)
 const shot=(pos,to,fov,width)=>({pos:vec(...pos).add(origin),look:vec(...to).add(origin),fov:portraitFov(fov,aspect,width)})
 if(slate(a)){
   const narrow=aspect<1
   if(a.deck&&a.stage==='brief'){
     return shot(narrow?[.831,.348,2.91]:[1.177,.379,3.167],[0,.033,.067],narrow?33.6:clean?29.4:31.8,1.428)
   }
   if(Number.isFinite(a.wake)){
     return shot(narrow?[.807,.734,2.799]:portrait.dist,[0,.007,.079],narrow?29.1:clean?23.4:28.23,narrow?1.403:1.437)
   }
   const receipt=a.stage==='success'
   return shot(narrow?[.807,.734,2.799]:portrait.dist,[0,receipt?.078:.011,.079],narrow?32.68:clean?30.35:32.45,1.474)
 }
 const coupling=a.stage==='service'||a.action>0
 if(coupling)return serviceShot(a,aspect,origin,reduced,clean)
 if(eye===2&&!coupling){
   return shot([-.499,.019,0],[-4,.019,0],63,1.04)
 }
 if(eye===0&&!coupling){
   const t=reduced?0:Math.sin((a.elapsed||0)*.12)
   return shot([-2.671-.242*t,.674,-.704+.283*t],[-.107,-.021,.021],26.6,1.461)
 }
 const toward=Math.min(1,Math.max(-1,(targets[Math.min(a.count,2)].s-a.s)*.52))
 const ahead=(aspect>1?.742:.319)*toward
 return shot([3.78,1.363,2.897],[-1.071,-.194,-.497-ahead],40.7,1.062)
}

// The existing 60-second patrol uses its own declared edits. Never cut
// inside one of its shots even as the live controller changes stage.
export function moteReelShot(a,aspect,key,q){
 const at=moteCenter(a)
 const shot=(eye,to,fov,width=1.47)=>({
   pos:at.clone().add(vec(...eye)),look:at.clone().add(vec(...to)),
   fov:portraitFov(fov,aspect,width)
 })
 if(key==='skating')return shot([-2.614+.184*q,.575,-.803+.193*q],[0,.009,.018],26.2)
 if(key==='braking')return shot([3.78-.31*q,1.363,2.897],[-1.071,-.194,-.944+.437*q],40.7,1.18)
 if(key==='approach')return shot([2.56-.42*q,.853,-2.19-.41*q],[-.152,-.07,-.04],30.2)
 if(key==='fingers'){
   const r=targets[Math.min(a.count,targets.length-1)]
   const p=vec(serviceX,r.h,nose-r.s)
   return {pos:p.clone().add(vec(-.694,1.632-.579*q,-.176+.233*q)),
      look:p.clone().add(vec(-.942-.072*q,-.126-.046*q,0)),up:vec(1,0,0),
      fov:portraitFov(34.5-9*q,aspect,1.493)}
 }
 return shot([-.683+1.608*q,.845+.412*q,-3.26+.713*q],[-.423,-.104,0],30.2)
}
