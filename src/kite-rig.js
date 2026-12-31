// KITE 35. Measurements in metres in the station body frame. +Z is forward.
// Port and starboard use the same physical origins as tools/kite.py.
import * as T from 'three'
import {packPart} from './firstlight.js'
import {vec} from './rig.js'
import {callSign} from './markings.js'
import {matrixAt} from './procession.js'
import {ramp,bound,rad,mix} from './flight.js'
import {reference,horizonFragment} from './horizon.js'

const side=[-1,1],x=vec(1,0,0),y=vec(0,1,0),z=vec(0,0,1)
const xf=1.533,yf=.574,zf=-7.878,span=2.136,seam=.0595
const rim=(axis,a)=>new T.Quaternion().setFromAxisAngle(axis,a)
const rx=a=>rim(x,a),ry=a=>rim(y,a),rz=a=>rim(z,a)
export const kitePivots=[vec(-1.913,1.691,7.315),vec(1.913,1.691,7.315)]
export function kiteMotion(frame=588){
  const f=bound(frame-1,0,719)
  const aim=rad*(-5.6+34.7*ramp(314,433,f)-22.3225*ramp(473,544,f)+9.5*ramp(607,719,f))
  const tilt=rad*(18-27*ramp(290,437,f)+11.1*ramp(463,539,f)+24.4*ramp(611,716,f))
  const yaw=rad*(27-50*ramp(295,455,f)+20.7*ramp(464,545,f)+18.1*ramp(616,719,f))
  return side.map((s,i)=>({
    az:s*yaw,tilt,aim,
    cant:rad*(10.8+37*ramp(68+i*22,248+i*32,f)-15.3*ramp(331,518,f)+15.6*ramp(616,719,f)),
    sweep:side.map(t=>{
      const bias=t>0?s>0?-24:4:s*5
      return rad*(bias*ramp(207,520,f)-17*s*ramp(635,719,f))
    }),
    theta:rad*88.6*(1-ramp(38+i*25,254+i*32,f))
  }))
}

// Each hinge is shared, including its offset from the blanket's centre plane.
// Scale stays unitary, so sockets, pipe radii and grids retain their dimensions.
export function placeKite(poses,place){
 place('KiteCore',0,vec(),new T.Quaternion())
 side.forEach((s,i)=>{
   const {az,tilt,cant,sweep,aim,theta}=poses[i]
   const turn=ry(az),sensor=turn.clone().multiply(rx(-tilt))
   const centre=kitePivots[i]
   place('KiteAz',i,vec(centre.x,1.072,centre.z),turn)
   place('KiteMonocular',i,centre,sensor)
   place('KiteGlass',i,centre,sensor)
   side.forEach((t,j)=>{
      const rot=rz(s*t*cant+(s<0?Math.PI:0)),p=vec(s*xf,t*yf,zf)
      place('KiteRest',i*2+j,p,rot)
      place('KiteVane',i*2+j,p,rot.clone().multiply(rx(sweep[j])))
   })
   const hinge=vec(s*2.817,.409,1.308)
   const axis=rx(aim).multiply(ry(s<0?Math.PI:0))
   place('KiteHub',i,hinge,axis)
   for(let j=0;j<3;j++){
     const sign=j===1?-1:1
     const q=axis.clone().multiply(rz(sign*theta))
     const base=hinge.clone()
     if(j)base.sub(vec(0,sign*seam,0).applyQuaternion(q))
     place('KitePanel'+j,i,base,q)
     hinge.copy(base).add(vec(span,-sign*seam,0).applyQuaternion(q))
   }
 })
}

// Both lenses see the same moving globe as the main camera. Clip reflected
// light on the real aperture, then add a pair of offset internal returns.
const opticalVertex=/* glsl */`
  centroid varying vec3 P,W,N,A,B,C;
  void main(){
    mat4 m=modelMatrix*instanceMatrix;
    P=position;
    W=(m*vec4(P,1.)).xyz;
    N=normalize(mat3(m)*normal);
    A=m[0].xyz;B=m[1].xyz;C=m[2].xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
  }
`
const opticalFragment=horizonFragment
  .replace('varying vec3 look;','centroid varying vec3 P,W,N,A,B,C;')
  .replace('vec3 ray=normalize(look);',`
    vec3 V=normalize(cameraPosition-W);
    vec3 norm=normalize(N);
    vec3 ray=reflect(-V,norm);
  `)
  .replace('gl_FragColor=vec4(color*exposure,1.);',`
    mat3 axes=mat3(A,B,C);
    vec3 local=ray*axes;
    vec3 gaze=V*axes;
    float F=.192+.61*pow(1.-clamp(dot(V,norm),0.,1.),4.);
    vec2 pass=P.xy+local.xy*((.501-P.z)/max(.001,local.z));
    float mask=(1.-smoothstep(.198,.219,length(pass)))*smoothstep(.01,.115,local.z);
    float tube=length(P.xy+.063*gaze.xy);
    float iris=length(P.xy-.018*gaze.xy);
    float flare=pow(max(0.,dot(ray,sunLoc)),122.)*visible;
    vec3 tint=mix(vec3(.166,.676,.814),vec3(.894,.98,1.),F);
    vec3 inset=vec3(.00074,.0032,.0052)+vec3(.004,.047,.044)*smoothstep(.072,.176,iris);
    inset+=vec3(.008,.114,.153)*(exp(-238.*abs(tube-.127))+.79*exp(-360.*abs(iris-.158)));
    inset+=vec3(.008,.092,.063)*exp(-129.*abs(tube-.115))*(1.-smoothstep(.12,.162,iris));
    vec3 returnRay=mask*(tint*F*color*exposure+flare*vec3(2.3,1.03,.31));
    gl_FragColor=vec4(inset+returnRay,1.);
  `)
export const kiteCuts=[1,70,180,279,347,449,513,621]
export const kiteStill=[19,115,224,309,398,499,588,655]
export const kiteCamera=k=>k.rail?kiteCuts.findLastIndex(v=>v<=Math.max(1,k.frame)):k.camera
const takes=[
  [[5.892,4.684,5.988],[2.948,1.396,1.231],38.6],
  [[-12.71,3.286,12.318],[-3.473,1.1,1.701],34.7],
  [[2.986,1.041,-16.714],[.29,.208,-7.513],25.15],
  [[3.644,1.333,3.016],[2.137,.409,1.169],32.4],
  [[3.373,2.118,9.849],[1.862,1.627,7.301],50],
  [[-1.298,.478,11.54],[.084,.107,8.975],28.3],
  [[8.845953,7.293694,20.343321],[.599164,-1.063061,.195683],42.32],
  [[-15.281,2.717,-15.39],[-.452,.426,-.694],32.26]
]
// Bake camera roll into the craft and the celestial frame. OrbitControls
// therefore remains continuous on transition from the cut to hand flight.
const ray=vec(...takes[6][1]).sub(vec(...takes[6][0])).normalize()
const skyUp=vec(-.171028,.932898,-.316939).normalize()
const roll=rim(ray,Math.atan2(ray.dot(skyUp.clone().cross(y)),skyUp.dot(y)-skyUp.dot(ray)*y.dot(ray)))
// The same full-scale craft can read vertically on a narrow display.
// Roll the entire pass about the sight line. No local mesh stretch.
const turnFor=aspect=>-rad*(68*ramp(1.28,.49,aspect)+11*ramp(.49,.32,aspect))
const framing=aspect=>rim(ray,turnFor(aspect)).multiply(roll)
const inFlight=(p,q=roll)=>vec(...p).applyQuaternion(q)
export function kiteLayout(w,h){
 const tall=w/h<1
 if(tall)return h<660?-.092:h>800?-.018:-.044
 if(h<385)return -.037
 if(w<=1190)return h<=620?-.031:-.056
 return -.038
}
export function kiteShot(k,aspect,clean=false){
 const id=kiteCamera(k)??6
 const [from,to,lens]=takes[id]
 const q=framing(aspect)
 const pos=inFlight(from,q),look=inFlight(to,q)
 const portrait=bound((1.28-aspect)/.82)
 const scale=1+portrait*(id===6||id===7?1.15:.648)
  if(k.rail&&!k.steady){
   const q=bound((k.frame-kiteCuts[id])/((kiteCuts[id+1]||721)-kiteCuts[id]))
   const offset=(q-.5)*(id===6?.074:id===4?.155:.129)
   pos.sub(look).applyAxisAngle(y,offset).multiplyScalar(1-.32*offset).add(look)
 }
 if(id===6&&aspect<1.5){
    const narrow=ramp(.923,.46,aspect),ultra=ramp(.48,.31,aspect)
    const wideFit=10.125/lens*(16/9/aspect)*(clean?1:1.127)
    const compact=(clean?.583:.649)+ultra*.087
    const half=mix(wideFit,compact,narrow)
    const bias=ray.clone().cross(y).normalize().multiplyScalar(-narrow*(.52+.221*ultra))
    pos.add(bias);look.add(bias)
    return {pos,look,fov:Math.atan(half)*2/rad}
 }
 const margin=clean?1:1.092+portrait*.042
 const fit=Math.min(1.33,Math.max(1,16/9/aspect/scale))
 return {pos,look,fov:Math.atan(10.125/lens*margin*scale*fit)*2/rad}
}
export function kiteSky(aspect,tilt=0){
 const {pos,look}=kiteShot({camera:6},aspect,true)
 const portrait=bound((1.28-aspect)/.82)
 return {frame:reference(pos,look,tilt,mix(.075,.149,portrait)),azimuth:mix(.367,.211,portrait)-.053*ramp(.436,.32,aspect)}
}
export function kiteRig(scene,ship,src,sky,flock=null,makeCanvas=null){
 const root=new T.Group()
 root.name='KITE · First signal';root.quaternion.copy(roll);root.visible=false
 scene.add(root)
 const numbers=callSign(root,makeCanvas)
 const metal=ship.batches.Array.batch.material
 const glass=new T.ShaderMaterial({vertexShader:opticalVertex,fragmentShader:opticalFragment,uniforms:{...sky}})
 function create(name,n,lit=true,model=src){
    const g=packPart(model.getObjectByName(name))
    g.setAttribute('status',new T.InstancedBufferAttribute(new Float32Array(2*n).fill(1),2))
    const obj=new T.InstancedMesh(g,name==='KiteGlass'?glass:metal,n)
    obj.name=name
    obj.castShadow=obj.receiveShadow=lit
    obj.frustumCulled=false
    return obj
 }
 const batches={}
 for(const [name,n] of Object.entries({KiteCore:1,KiteAz:2,KiteMonocular:2,KiteGlass:2,KiteHub:2,KitePanel0:2,KitePanel1:2,KitePanel2:2,KiteRest:4,KiteVane:4})){
   const batch=create(name,n)
   root.add(batch)
   batches[name]=batch
 }
 const matrix=new T.Matrix4(),one=vec(1,1,1)
 const place=(name,i,p,q)=>batches[name].setMatrixAt(i,matrix.compose(p,q,one))
 const swarm=flock?create('Flock',10,false,flock):create('KiteFleet',10,false)
 swarm.visible=false
 scene.add(swarm)
 // A distant echelon. These are geography in the scene, never HUD sprites.
 // Its poses are fixed in 3D so orbital parallax is continuous on free orbit.
 const escort=swarm.clone()
 escort.name='KITE · echelon';escort.visible=false;escort.count=4
 scene.add(escort)
 const vista=kiteShot({camera:6},16/9,true)
 const heading=vista.look.clone().sub(vista.pos).normalize()
 const east=heading.clone().cross(y).normalize(),up=east.clone().cross(heading)
 const translations=[[.888,.24,359],[.94,.227,837],[.967,.22,1349],[.988,.214,2054]]
 for(const [idx,[u,v,dist]] of translations.entries()){
   const h=dist*20.25/42.32
   const pos=vista.pos.clone().addScaledVector(heading,dist)
     .addScaledVector(east,h*16/9*(u-.5)).addScaledVector(up,h*(.5-v))
   const turn=ry(-.74-.081*idx).multiply(rx(.118)).multiply(rz(.933))
   escort.setMatrixAt(idx,matrix.compose(pos,turn,one))
 }
 escort.instanceMatrix.needsUpdate=true
 let last=-1
 let priorAspect=0,assigned=false,prepared=''
 const update=(d,aspect=16/9,layout=null)=>{
    if(layout){
      const count=Math.min(layout.places.length,Math.max(0,d.map.built.length-1))
      const i=bound(d.formation?.index??0,0,count-1)
      const id=d.map.built[i+1]
      const stamp=[count,i,id,aspect].join('/')
      root.visible=count>0
      escort.visible=false
      swarm.visible=count>1
      if(stamp===prepared)return false
      numbers(id)
      prepared=stamp
      assigned=true
      if(!root.visible)return true
      const lead=layout.places[i]
      root.position.copy(lead.position)
      root.quaternion.copy(lead.attitude)
      let n=0
      for(let j=0;j<count;j++)if(j!==i)swarm.setMatrixAt(n++,matrixAt(layout.places[j],matrix))
      swarm.count=n;swarm.instanceMatrix.needsUpdate=true;swarm.boundingSphere=null
      placeKite(kiteMotion(588),place)
      for(const batch of Object.values(batches)){
        batch.instanceMatrix.needsUpdate=true
        batch.boundingSphere=null
      }
      last=588
      return true
    }
    if(prepared){
       numbers(0)
       root.position.set(0,0,0)
       swarm.visible=false
       prepared=''
    }
   const k=d.kite,visible=!!(k&&d.view==='sunrise')
   const changed=root.visible!==visible||visible&&aspect!==priorAspect
   if(visible&&k.rotation){
      root.quaternion.copy(k.rotation)
      assigned=true
   }else if(visible&&(assigned||aspect!==priorAspect)){
      root.quaternion.copy(framing(aspect));priorAspect=aspect
      if(assigned)last=-1
      assigned=false
   }
   root.visible=visible
   escort.visible=visible&&!k.solo
   if(!visible||!changed&&!k.pose&&last===k.frame)return changed
   placeKite(k.pose??kiteMotion(k.frame),place)
   for(const batch of Object.values(batches)){
     batch.instanceMatrix.needsUpdate=true
     batch.boundingSphere=null
   }
   last=k.pose?-1:k.frame
   return true
 }
 return {root,batches,update,swarm,escort}
}
