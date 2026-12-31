import * as T from 'three'
import {vec} from './rig.js'
import {packPart} from './firstlight.js'
import {suitParts,evaRoot,evaPose,evaToWorld} from './eva-drive.js'
import {horizonFragment} from './horizon.js'

export function flightGlass(sky){
  const vertexShader=/* glsl */`
   varying vec3 look,surfaceAxis,inside;
   void main(){
      mat4 space=modelMatrix*instanceMatrix;
      vec4 p=space*vec4(position,1.);
      look=p.xyz-cameraPosition;
      surfaceAxis=mat3(space)*normal;
      inside=position;
      gl_Position=projectionMatrix*viewMatrix*p;
   }
  `
  // One local colour probe for the station. The sky, including solar
  // occultation, is evaluated on the true reflected world-space ray.
  // The clear alpha in the probe denotes unobstructed space.
  const fragmentShader=horizonFragment.replace('varying vec3 look;',`
     varying vec3 look,surfaceAxis,inside;
     uniform samplerCube mirror;
     uniform float capture;
  `).replace('vec3 ray=normalize(look);',`
     vec3 incident=normalize(look);
     vec3 film=normalize(surfaceAxis);
     vec3 ray=reflect(incident,film);
  `).replace('gl_FragColor=vec4(color*exposure,1.);',`
     float edge=1.-clamp(dot(-incident,film),0.,1.);
     float f2=edge*edge;
     vec4 environment=textureCube(mirror,ray);
     vec3 body=max(environment.rgb,vec3(0.));
     float sharp=pow(edge,3.);
     vec3 skyL=vec3(.83,.451,.161);
     vec3 gold=vec3(.947,.439,.088);
     vec3 reflected=mix(color*skyL*vec3(2.1,2.25,2.85),body*gold*(.5+.9*visible),clamp(environment.a*capture,0.,1.));
     float grazing=exp(-43.*abs(inside.y+.138));
     vec3 tint=vec3(.009,.004,.002)+vec3(.073,.031,.009)*f2;
     vec3 shell=tint+reflected*(.519+1.164*sharp);
     float spec=pow(max(dot(sunLoc,ray),0.),246.)*visible;
     shell+=vec3(1.,.469,.061)*(.021*grazing+.235*spec);
     shell*=.67+.33*smoothstep(-.153,-.019,inside.y);
     gl_FragColor=vec4(shell*exposure,1.);`)
  return new T.ShaderMaterial({name:'EVA | gold eyeshade',uniforms:{...sky,mirror:{value:null},capture:{value:0}},vertexShader,fragmentShader,fog:false})
}
function lifeline(){
 const geometry=new T.BufferGeometry(),count=29,n=12
 const vertices=new T.BufferAttribute(new Float32Array(3*n*count),3).setUsage(T.DynamicDrawUsage)
 const normal=new T.BufferAttribute(new Float32Array(3*n*count),3).setUsage(T.DynamicDrawUsage)
 const index=[],uv=[],color=[]
 for(let i=0;i<count;i++)for(let j=0;j<n;j++){
    uv.push(j/n,i/(count-1))
    const k=i*n+j,q=i*n+(j+1)%n
    if(i<count-1)index.push(k,q,k+n,k+n,q,q+n)
    const t=i===0||i===1||i===count-1||i===count-2
    color.push(...(t?[.77,.29,.038]:[.379,.336,.264]))
 }
 geometry.setIndex(index);geometry.setAttribute('position',vertices)
 geometry.setAttribute('normal',normal);geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setAttribute('color',new T.Float32BufferAttribute(color,3))
 const mat=new T.MeshStandardMaterial({metalness:.428,roughness:.371,vertexColors:true})
 mat.onBeforeCompile=sh=>{
    sh.vertexShader='varying vec2 pointUV;\n'+sh.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\npointUV=uv;')
    sh.fragmentShader='varying vec2 pointUV;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float textile=sin(6.28318*(pointUV.y*157.+pointUV.x*7.));
      float rate=1.-smoothstep(.00086,.0035,fwidth(pointUV.y));
      diffuseColor.rgb*=.84+rate*.316*textile;`)
 }
 const mesh=new T.Mesh(geometry,mat)
 mesh.name='EVA | safety tether';mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false
 mesh.userData.system='eva'
 function update(points){
    let axis=vec(-.75,1,0)
    for(let i=0;i<count;i++){
       const centre=points[i]
       const forward=points[Math.min(i+1,count-1)].clone().sub(points[Math.max(i-1,0)]).normalize()
       axis.addScaledVector(forward,-axis.dot(forward)).normalize()
       const second=forward.clone().cross(axis),r=i<=1||i>=count-2?.0122:.0085
       for(let j=0;j<n;j++){
          const a=j*2*Math.PI/n,m=i*n+j
          const v=axis.clone().multiplyScalar(Math.cos(a)).addScaledVector(second,Math.sin(a))
          vertices.setXYZ(m,centre.x+r*v.x,centre.y+r*v.y,centre.z+r*v.z)
          normal.setXYZ(m,v.x,v.y,v.z)
       }
    }
    vertices.needsUpdate=normal.needsUpdate=true;geometry.computeBoundingSphere()
 }
 return {mesh,update}
}
export function evaRig(ship,asset,sky){
 if(!asset||suitParts.some(name=>!asset.getObjectByName(name)))return null
 const root=new T.Group(),batches={},belt=lifeline(),tint=flightGlass(sky)
 const paint=ship.batches.Port.batch.material
 root.name='EVA · External operations'
 root.matrix.copy(evaRoot);root.matrixAutoUpdate=false
 ship.root.add(root)
 root.add(belt.mesh)
 for(const name of suitParts){
    const mesh=packPart(asset.getObjectByName(name))
    const status=new T.InstancedBufferAttribute(new Float32Array([45,1]),2)
    mesh.setAttribute('status',status)
    const batch=new T.InstancedMesh(mesh,name==='EvaVisor'?tint:paint,1)
    batch.userData.system='eva';batch.name=name
    batch.frustumCulled=false;batch.castShadow=batch.receiveShadow=true
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
    root.add(batch);batches[name]={batch}
 }
 root.visible=false
 let signature='',pose=null,probe=null,buffer=null,ready=false
 function update(k){
    const changed=root.visible!==!!k
    root.visible=!!k
    if(!k)return changed
    const sig=JSON.stringify(k.command)
    if(signature===sig)return changed
    signature=sig
    pose=evaPose(k.command)
    for(const [name,m] of Object.entries(pose.meshes)){
       const batch=batches[name].batch
       batch.setMatrixAt(0,m)
       batch.instanceMatrix.needsUpdate=true
       batch.computeBoundingSphere()
    }
    belt.update(pose.tether)
    return true
 }
 // Isolate the reflection from shadow-map history and the phase of
 // the first frame. Bake only close, rigid geometry in a separate scene.
 // The planet and sky beyond the rail still move in real time.
 function capture(renderer,cabinet){
    const cell=new T.Scene(),coat=new T.ShaderMaterial({
       vertexShader:`
        attribute vec4 coating,alloy;
        varying vec3 value;
        void main(){
           mat4 transform=modelMatrix*instanceMatrix;
           vec3 dir=normalize(mat3(transform)*normal);
           vec3 axis=normalize(vec3(.72,.51,.35));
           float lit=.215+max(0.,dot(dir,axis))*.79;
           float spec=pow(max(0.,dot(dir,normalize(vec3(.92,.15,.19)))),7.);
           value=(coating.rgb*coating.rgb*lit+alloy.r*(.034+.219*spec))*coating.a;
           if(alloy.w>.4)value+=vec3(.74,.58,.32);
           gl_Position=projectionMatrix*viewMatrix*transform*vec4(position,1.);
        }`,
       fragmentShader:'varying vec3 value; void main(){gl_FragColor=vec4(value,1.);}'})
    const layers=[...Object.values(cabinet.batches),batches.EvaDeck]
    for(const {batch} of layers){
       const copy=new T.InstancedMesh(batch.geometry,coat,batch.count)
       copy.instanceMatrix.copy(batch.instanceMatrix)
       copy.matrix.copy(evaRoot);copy.matrixAutoUpdate=false
       cell.add(copy)
    }
    const clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
    const shadow=renderer.shadowMap.needsUpdate
    try{
       renderer.setClearColor(0x000000,0)
       renderer.shadowMap.needsUpdate=false
       probe.position.copy(evaToWorld(evaPose().visor))
       probe.update(renderer,cell)
       tint.uniforms.mirror.value=buffer.texture
       ready=true
    }finally{
       for(const node of cell.children)node.dispose()
       coat.dispose()
       renderer.setClearColor(clear,alpha)
       renderer.shadowMap.needsUpdate=shadow
    }
 }
 function reflect(renderer,cabinet,k,q){
    if(!k)return
    const glass=batches.EvaVisor.batch
    glass.material=k.reflection===0?paint:tint
    if(!q||!cabinet||k.reflection===0||k.reflection===-1){
        tint.uniforms.capture.value=0
        return
    }
    if(!ready){
       if(!probe){
          buffer=new T.WebGLCubeRenderTarget(256,{type:T.UnsignedByteType,minFilter:T.LinearMipmapLinearFilter,
             magFilter:T.LinearFilter,generateMipmaps:true})
          probe=new T.CubeCamera(.049,132,buffer)
       }
       capture(renderer,cabinet)
    }
    tint.uniforms.capture.value=1
 }
 return {root,batches,get pose(){return pose},update,reflect,reset(){ready=false},dispose(){buffer?.dispose()}}
}
