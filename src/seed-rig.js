import * as T from 'three'
import {packPart} from './firstlight.js'
import {seedParts,seedPose} from './seed-drive.js'
import {horizonFragment} from './horizon.js'

// Trace a ray from the camera to each point of the meniscus, reflect
// it into the same sky model as the main view. No screen history is
// involved, so the off-screen Earth and solar limb stay in the glass.
export function sapphire(uniforms,radius=.302){
 const vertexShader=/* glsl */`
   varying vec3 look,axis;
   varying vec2 mXY;
   void main(){
     mat4 basis=modelMatrix*instanceMatrix;
     vec4 P=basis*vec4(position,1.);
     axis=mat3(basis)*normal;
     look=P.xyz-cameraPosition;
     mXY=position.xy/${radius.toFixed(6)};
     gl_Position=projectionMatrix*viewMatrix*P;
   }
 `
 const fragmentShader=horizonFragment
    .replace('varying vec3 look;','varying vec3 look,axis; varying vec2 mXY;')
    .replace('vec3 ray=normalize(look);',`
      vec3 incident=normalize(look);
      vec3 coat=normalize(axis);
      vec3 ray=reflect(incident,coat);`)
    .replace('gl_FragColor=vec4(color*exposure,1.);',`
      float f=1.-clamp(dot(-incident,coat),0.,1.);
      float rho=length(mXY);
      float bleed=.48*pow(f,3.)+.08*smoothstep(.63,1.,rho);
      float violet=exp(-16.*abs(ray.y-.52))*smoothstep(-.16,.54,ray.x);
      float ghost=exp(-55.*length((mXY-vec2(.12,.49))*vec2(.8,1.)));
      float soft=exp(-3.*length(mXY-vec2(-.34,.54)));
      float ring=exp(-99.*abs(rho-.93));
      vec3 film=vec3(.001,.0024,.0091)+vec3(.021,.032,.138)*soft+
        violet*vec3(.027,.016,.073)+ghost*vec3(.068,.57,.61);
      vec3 reflected=color*(vec3(.48,.61,.81)+bleed);
      vec3 outColor=film*(.34+.76*visible)+reflected+ring*vec3(.063,.039,.114);
      outColor*=1.-.82*smoothstep(.828,1.,rho);
      gl_FragColor=vec4(outColor*exposure,1.);`)
 return new T.ShaderMaterial({name:'SEED | orbital objective',uniforms,vertexShader,fragmentShader,fog:false})
}
export function seedRig(scene,ship,asset,sky){
 if(!asset||Object.keys(seedParts).some(n=>!asset.getObjectByName(n)))return null
 const root=new T.Group(),batches={}
 root.name='SEED 35 · edge processor'
 const hull=ship.batches.Armor.batch.material
 const lens=sapphire(sky)
 for(const [key,n] of Object.entries(seedParts)){
   const g=packPart(asset.getObjectByName(key))
   const marks=new T.InstancedBufferAttribute(new Float32Array(n*2).fill(1),2)
   for(let i=0;i<n;i++)marks.setX(i,45)
   g.setAttribute('status',marks)
   const batch=new T.InstancedMesh(g,key==='SeedLens'?lens:hull,n)
   batch.name=key
   batch.castShadow=batch.receiveShadow=true
   batch.frustumCulled=false;batch.userData.system='seed'
   batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
   root.add(batch)
   batches[key]={batch}
 }
 root.visible=false
 scene.add(root)
 let stamp='',pose=null
 function update(d){
    const k=d.seed
    const changed=root.visible!==!!k
    root.visible=!!k
    if(!k)return changed
    const key=[k.phase,k.roll,k.pitch,k.yaw,k.pan,k.nod,k.track,k.wings,k.rads,k.solar,k.cool,k.turn,k.tilt].join('|')
    if(key===stamp)return changed
    stamp=key
    pose=seedPose(k)
    for(const [name,ms] of Object.entries(pose.joints)){
       const {batch}=batches[name]
       ms.forEach((m,i)=>batch.setMatrixAt(i,m))
       batch.instanceMatrix.needsUpdate=true
       batch.computeBoundingSphere()
    }
    return true
 }
 return {root,batches,update,get pose(){return pose}}
}
