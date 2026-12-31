// TANGENT · symmetric optical deck. All transforms use the same hinge
// positions as the Blender rig, in metres. +Z in the mount frame is aft.
import * as T from 'three'
import {packPart} from './firstlight.js'
import {rad,ramp} from './flight.js'
import {vec} from './rig.js'
import {horizonFragment} from './horizon.js'
import {headAngles} from './handoff.js'
import {bedX,bedZ,bearingHeight} from './cross-track.js'
import {prepareSelection} from './picking.js'

const pin=[vec(bedX,bearingHeight,bedZ),vec(-bedX,bearingHeight,bedZ)]
const axisX=vec(1,0,0),axisY=vec(0,1,0),unit=vec(1,1,1)
const normal=new T.Quaternion().setFromAxisAngle(axisY,Math.PI)
const xRotate=new T.Quaternion(),drive=new T.Quaternion(),elevate=new T.Quaternion()
export const headBases=()=>pin.map(v=>v.clone())
export function placeCross(heads,place){
 for(const [i,{yaw,pitch}] of heads.entries()){
    const at=pin[i]
    drive.setFromAxisAngle(axisY,Math.PI+yaw)
    elevate.copy(drive).multiply(xRotate.setFromAxisAngle(axisX,pitch))
    place('Foot',i,at,normal)
    place('Fork',i,at,drive)
    place('Scope',i,at,elevate)
    place('Glass',i,at,elevate)
 }
}
export function standbyHead(d,t,i){
 if(d.cross)return d.cross.heads[i]
 if(d.handoff)return headAngles(d.handoff,i)
 const side=i*2-1,movie=d.view==='film'
 const sec=d.view==='sunrise'?(d.phase??.805)*30:d.view==='home'?.82:
  movie?d.film:d.view==='live'?d.orbitTime??0:['deploy','yard','outpost'].includes(d.view)?5.7:t
 return {yaw:side*(d.view==='rendezvous'?.141:movie?.021:.057+.051*Math.sin(.238*sec+side)),
         pitch:movie?.076*Math.cos(d.film-7.5):.151*Math.sin(.37*sec+side)}
}
// The convex vertex normals now steer a second view through the actual
// sky dome. Aperture vignetting depends on both ray paths through the
// baffle, so the glass disappears behind the housing when viewed edge on.
const vertex=/* glsl */`
 centroid varying vec3 vPoint,vSurface,vCoat,vA,vB,vC,vPilot;
 uniform vec3 lamps[2];
 void main(){
   mat4 m=modelMatrix*instanceMatrix;
   vPoint=position;
   vSurface=(m*vec4(position,1.)).xyz;
   vCoat=normalize(mat3(m)*normal);
   vA=m[0].xyz;vB=m[1].xyz;vC=m[2].xyz;
   vPilot=lamps[gl_InstanceID];
   gl_Position=projectionMatrix*viewMatrix*vec4(vSurface,1.);
 }
`
const fragment=horizonFragment
 .replace('varying vec3 look;','centroid varying vec3 vPoint,vSurface,vCoat,vA,vB,vC,vPilot;')
 .replace('vec3 ray=normalize(look);',`
    vec3 V=normalize(cameraPosition-vSurface);
    vec3 norm=normalize(vCoat);
    vec3 ray=reflect(-V,norm);
 `)
 .replace('gl_FragColor=vec4(color*exposure,1.);',`
    mat3 optic=mat3(vA,vB,vC);
    vec3 gaze=V*optic,leave=ray*optic;
    vec2 onRing=vPoint.xy+(1.102-vPoint.z)*leave.xy/max(.005,leave.z);
    float through=(1.-smoothstep(.755,.79,length(onRing)))*smoothstep(.04,.149,leave.z);
    float incidence=1.-clamp(dot(V,norm),0.,1.);
    float F=.342+.533*incidence*incidence;
    vec3 tint=mix(vec3(.765,.815,1.),vec3(1.,.872,.983),sqrt(F));
    float r=length(vPoint.xy);
    float outArc=length(vPoint.xy+.086*gaze.xy);
    float rim=length(vPoint.xy-.027*gaze.xy);
    vec2 offset=vPoint.xy+.129*gaze.xy-vec2(.071,.147);
    float sparkle=length(offset);
    float coat=.009+.231*pow(.882*incidence+.67*r,3.);
    vec3 residual=vec3(.0022,.00036,.006)+vec3(.106,.009,.174)*coat;
    residual+=vec3(.009,.0008,.024)*exp(-281.*abs(outArc-.554));
    residual+=vec3(.072,.009,.206)*(.21+.79*smoothstep(-.96,.67,-gaze.x+vPoint.x-vPoint.y))*(exp(-232.*abs(rim-.601))+.6*exp(-365.*abs(rim-.587)));
    residual+=vec3(.114,.016,.189)*exp(-22.*abs(r-.628))*max(0.,vPoint.y-vPoint.x);
    residual+=vec3(.078,.021,.151)*exp(-40.*length(vec2(1.,5.)*(mat2(.84,.543,-.543,.84)*(vPoint.xy+vec2(.204,-.286)+.121*gaze.xy))));
    // Pilot is a tiny instrument reticle within the clear aperture. It is
    // attached to the glass and therefore cannot shine through machinery.
    float streak=exp(-abs(offset.x)*476.-abs(offset.y)*38.)+exp(-abs(offset.y)*478.-abs(offset.x)*31.);
    vec3 beacon=vPilot*(2.16*exp(-sparkle*156.)+.354*streak+.052*exp(-sparkle*26.)+.004*exp(-108.*abs(r-.581)));
    vec3 reflected=1.036*F*tint*min(color,vec3(16.))*exposure;
    reflected+=color*vec3(.594,.412,.263)*(1.-smoothstep(-.22,-.01,dot(ray,upLoc)))*through;
    gl_FragColor=vec4(residual+reflected*through+beacon,1.);
 `)
function stencil(root,s){
 const part=new T.BufferGeometry()
 const pts=[],faces=[]
 for(const sign of [-1,1]){
   function line(x0,y0,x1,y1,t=.0094){
     const p=new T.Vector2(x0,y0),v=new T.Vector2(x1,y1)
     const dx=v.x-p.x,dy=v.y-p.y
     const perp=new T.Vector2(-dy,dx).setLength(t)
     const id=pts.length/3
     for(const [c,d] of [[p,1],[v,1],[v,-1],[p,-1]]){
        const py=c.y+d*perp.y
        pts.push(sign*(1.119+.544*py),-1.013+py,-sign*(c.x+d*perp.x))
     }
     faces.push(id,id+1,id+2,id,id+2,id+3)
   }
   if(s===0){
     line(-.044,-.053,0,.055);line(.044,-.053,0,.055);line(-.026,-.024,.026,-.024)
   }else{
     line(-.034,-.06,-.034,.06)
     for(const y of [-.051,0]){
       line(-.033,y,.021,y)
       line(.021,y,.041,y+.019)
       line(.041,y+.014,.041,y+.038)
       line(.041,y+.034,.021,y+.051)
     }
     line(-.033,.051,.021,.051)
   }
 }
 part.setAttribute('position',new T.Float32BufferAttribute(pts,3));part.setIndex(faces)
 const tag=new T.Mesh(part,new T.MeshBasicMaterial({color:0x040710,side:T.DoubleSide}))
 tag.raycast=()=>{};tag.name='Tangent | '+('AB'[s]);tag.matrixAutoUpdate=false
 root.add(tag)
 return tag
}
function miniGlass(){
 // Sample the same spherical segment using five meridians for the far pair.
 const a=.64,h=.117,R=(a*a+h*h)/(2*h)
 const pts=Array.from({length:6},(_,j)=>{
    const u=a*(5-j)/5
    return new T.Vector2(u,.925+h-R+Math.sqrt(R*R-u*u))
 })
 return new T.LatheGeometry(pts,24).rotateX(Math.PI/2)
}
export function crossRig(flagship,src,sky){
 const metal=flagship.batches.Array.batch.material
 const lamps={value:[vec(),vec()]}
 const glass=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{...sky,lamps}})
 const far=new T.MeshStandardMaterial({roughness:.16,metalness:.62,color:0x352155,side:T.DoubleSide})
 const catalog={},key=['Foot','Fork','Scope','Glass']
 const parent=flagship.terminal??flagship.root
 const tags=[0,1].map(i=>stencil(parent,i))
 function group(low){
   const root=new T.Group()
   const meshes={}
   root.name=low?'TANGENT · transit':'TANGENT · service'
   for(const k of key){
     const optic=k==='Glass',name='Tangent'+k+(low?'Low':'')
     const geo=low&&optic?miniGlass():packPart(src.getObjectByName(name))
     if(!optic)geo.setAttribute('status',new T.InstancedBufferAttribute(new Float32Array([35,1,35,1]),2))
     const batch=new T.InstancedMesh(geo,optic?(low?far:glass):metal,2)
     batch.name=name;batch.frustumCulled=false;batch.userData={system:'network',slots:[0,1]}
     batch.castShadow=batch.receiveShadow=!optic
     catalog[name]={batch};meshes[k]=batch;root.add(batch)
   }
   parent.add(root)
   return {root,meshes}
 }
 const near=group(false),low=group(true)
 prepareSelection(catalog)
 flagship.aft.visible=false
 const matrix=new T.Matrix4(),at=vec()
 let last=null,a,b,c,e
 function update(d,t,cam){
   const heads=[standbyHead(d,t,0),standbyHead(d,t,1)]
   const pair=d.handoff
   for(const i of [0,1]){
     const active=d.cross?d.cross.active===i:pair?i===pair.active:true
     const live=d.cross?heads[i].ready&&active&&(d.cross.studio||d.cross.flow):pair?active:d.transmitting||d.focus==='network'
     const transfer=d.view==='film'?ramp(6.9,7.6,d.film)*(1-ramp(7.62,8.11,d.film)):0
     const power=live?.821+.329*Math.cos(t*7+i)**6:active?.268:heads[i].ready?.31:.025
     const light=lamps.value[i]
     if(active)light.set(.118,1.08,1.932)
     else light.set(1.16,.394,.052)
     light.multiplyScalar(power+transfer*4.1)
   }
   // Hysteresis prevents repeatedly rebuilding shadow maps at a LOD boundary.
   const range=cam.position.distanceTo(at.set(0,bearingHeight,bedZ))
   const close=range<(last===near?25.6:22.5)
   const level=close?near:low
   if(last===level&&a===heads[0].yaw&&b===heads[0].pitch&&c===heads[1].yaw&&e===heads[1].pitch)return false
   last=level;a=heads[0].yaw;b=heads[0].pitch;c=heads[1].yaw;e=heads[1].pitch
   near.root.visible=close;low.root.visible=!close
   placeCross(heads,(k,i,pos,rot)=>{
       const m=matrix.compose(pos,rot,unit)
       level.meshes[k].setMatrixAt(i,m)
       if(k==='Fork'){
          tags[i].visible=close
          tags[i].matrix.copy(m);tags[i].matrixWorldNeedsUpdate=true
       }
   })
   for(const obj of Object.values(level.meshes)){
      obj.instanceMatrix.needsUpdate=true;obj.computeBoundingSphere()
   }
   return true
 }
 return {near,low,update}
}
