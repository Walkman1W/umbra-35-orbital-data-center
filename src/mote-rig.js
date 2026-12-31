import * as T from 'three'
import {vec,flare} from './rig.js'
import {objective} from './optics.js'
import {ramp} from './flight.js'
import {nose,packPart} from './firstlight.js'
import {targets,serviceX} from './mote.js'

// Four authored meshes share the flagship material. Occlusion and
// coating data are packed once, including both independent hinge pivots.
export function moteRig(flagship,src,map,earth){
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

const slate=a=>!a.rec&&(a.stage==='brief'||a.stage==='success')&&a.eye===0
const moteCenter=a=>slate(a)?a.deck?vec(7.864,3.177,21.48):vec(24.211,3.906,25.91):vec(a.x,a.h,nose-a.s)
function portraitFov(fov,aspect,minAspect){
 return 360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*Math.max(1,minAspect/aspect))
}
export function moteShot(a,aspect,reduced=false,clean=false){
 const {x,eye}=a
 const origin=moteCenter(a)
 const shot=(pos,to,fov,width)=>({pos:vec(...pos).add(origin),look:vec(...to).add(origin),fov:portraitFov(fov,aspect,width)})
 if(slate(a)){
   const portrait=aspect<1
   return shot(portrait?[.441,1.768,2.725]:[1.177,.914,2.847],[.048,-.019,.083],portrait?31.9:clean?28.2:30.52,portrait?1.38:1.595)
 }
 const coupling=a.stage==='service'||a.action>0
 if(a.rec&&eye===2&&coupling){
   // Camera on the rack's inspection bracket, looking back toward Mote.
   return shot([serviceX-x-1.069,.764,.927],[-.44,-.082,-.086],52.9,1.06)
 }
 if(a.rec&&eye===0&&coupling){
   return shot([.59,.944,2.829],[-.41,-.06,-.016],33.45,1.487)
 }
 // Finish all foreground travel before cutting to the clamp camera.
 if(coupling&&!reduced&&a.action>=1.533&&a.action<=5.16){
   const creep=ramp(1.533,5.16,a.action)
   return shot([serviceX-x-.598,.396,.982+.518*creep],[serviceX-x-.869,-.146,.008],46.5,.96)
 }
 if(eye===2&&!coupling){
   return shot([-.708,-.043,0],[-4,-.043,0],63,1.04)
 }
 if(eye===0&&!coupling){
   const t=reduced?0:Math.sin((a.elapsed||0)*.12)
   return shot([-2.931-.242*t,.937,-.662+.283*t],[-.057,-.044,.035],27.6,1.547)
 }
 const toward=Math.min(1,Math.max(-1,(targets[Math.min(a.count,2)].s-a.s)*.52))
 const ahead=(aspect>1?.742:.319)*toward
 return shot([3.78,1.363,2.897],[-1.071,-.194,-.497-ahead],40.7,1.062)
}
