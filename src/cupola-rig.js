import * as T from 'three'
import {packPart} from './firstlight.js'
import {seat} from './cupola-seat.js'
import {cockpitState,seatMatrix} from './cupola-shot.js'
import {glass} from './cupola-glass.js'
import {vec} from './rig.js'
import {bound} from './flight.js'

// Interior lighting in the skiff basis. The external shadow map covers
// the station, not the independently moving eye and controls at 20 cm.
const classify=m=>/telltale/.test(m.name)?2:/woven|fabric/.test(m.name)?1:
   /handrail|brushed|blasted/.test(m.name)?3:/interlayer/.test(m.name)?4:/scale/.test(m.name)?5:0
const grain=/* glsl */`
 float hash(vec3 a){
   vec3 p=fract(a*vec3(.1031,.1030,.0973));
   p+=dot(p,p.yxz+33.33);
   return fract((p.x+p.y)*p.z);
 }
 float weave(vec2 P,float scale){
   vec2 t=P*scale;
   vec2 u=fwidth(t);
   float a=(1.-smoothstep(.16,.56,max(u.x,u.y)));
   return a*(sin(t.x*6.28)*cos(t.y*6.28)+.33*cos(6.28*(t.x-t.y)));
 }
`
const vertexShader=/* glsl */`
 attribute vec4 alloy,coating;
 varying vec4 ink,coat;
 varying vec3 norm,p,local;
 uniform mat4 cabin;
 void main(){
    ink=vec4(coating.rgb*coating.rgb,coating.a);
    coat=vec4(alloy.xy,alloy.z*255.,alloy.w);
    vec4 q=cabin*modelMatrix*vec4(position,1.);
    p=q.xyz;local=position;
    norm=mat3(cabin)*mat3(modelMatrix)*normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }
`
const fragmentShader=/* glsl */`
 varying vec4 ink,coat;
 varying vec3 norm,p,local;
 uniform vec3 eye,solar;
 uniform float skiffSun;
 ${grain}
 vec3 sky(vec3 r,float rough){
    // Reflected cabin rails and diffuse return from Earth. Widths
    // increase with roughness instead of introducing extra light sources.
    float zen=r.y*.5+.5;
    float b=.018+.38*rough*rough;
    vec3 color=mix(vec3(.047,.056,.074),vec3(.136,.159,.171),zen);
    float win=1.-smoothstep(.21,.49,r.z+length(r.xy*vec2(.54,.91)));
    color+=mix(vec3(.075,.135,.21),vec3(.448,.206,.092),skiffSun)*win;
    float strip=(1.-smoothstep(.018,.026+b,abs(r.y-.49)))*smoothstep(-.04,.41,r.z);
    float side=(1.-smoothstep(.06,.052+max(.025,b),abs(abs(r.x)-.83)));
    color+=vec3(1.,.819,.634)*strip*(.81-.54*rough);
    color+=mix(vec3(.33,.53,.86),vec3(1.,.491,.221),step(.0,r.x))*side*(.22+.43*skiffSun);
    color+=vec3(.29,.5,.83)*(1.-smoothstep(.045,.057+b,abs(r.y+.76)))*.54;
    return color;
 }
 void main(){
   vec3 V=normalize(eye-p);
   vec3 N=normalize(norm);
   float kind=floor(coat.z+.5),gloss=coat.x,rough=coat.y;
   float ao=clamp(ink.a,.09,1.);
   float span=max(length(dFdx(p)),length(dFdy(p)));
   float grit=hash(floor(local*1449.))-.5;
   float resolve=1.-smoothstep(.00038,.00184,span);
   vec3 base=ink.rgb;
   vec3 dp=vec3(hash(floor(local*521.)),grit+.5,hash(floor(local*764.)))-.5;
   vec2 chart=abs(N.z)>.62?local.xy:abs(N.x)>.62?local.zy:local.xz;
   float brushed=hash(vec3(floor(chart*vec2(37.,2225.)),1.))-.5;
   float thread=kind==1.?weave(vec2(local.x+local.z,local.y+.41*local.x+local.z*.441),326.):0.;
   float satin=kind==3.?brushed:0.;
   rough=clamp(rough+resolve*(grit*.149+satin*.17),.13,.90);
   base*=1.+resolve*(grit*.168+satin*.16)+thread*.318;
   N=normalize(N+dp*(.011+.079*resolve)*rough+vec3(.053*thread,.045*thread,0.));
   vec3 R=reflect(-V,N);
   vec3 f0=mix(vec3(.045),base,gloss);
   float Fc=pow(1.-max(.0,dot(N,V)),5.);
   vec3 fres=f0+(.91-f0)*Fc;
   vec3 K=normalize(vec3(-.27,.633,.82));
   float facing=max(0.,dot(N,K));
   float cosine=max(.0,dot(N,solar));
   float sunIn=smoothstep(.12,.43,-solar.z)*skiffSun;
   vec2 hit=p.xy+solar.xy*max(.0,(p.z+.014)/max(-solar.z,.05));
   vec2 h=abs(hit-vec2(0.,.114));
   float through=1.-smoothstep(.0,.008,max(max(h.x-.789,h.y-.327),(h.x+h.y-.954)*.707));
   vec3 warm=vec3(1.,.561,.212);
   vec3 cold=vec3(.33,.627,.96);
   float highlight=pow(max(0.,dot(R,solar)),1.78/(rough*rough*rough+.0012));
   float card=pow(max(0.,dot(R,K)),4./(rough+.035));
   float glow=smoothstep(-.24,.38,dot(N,vec3(.12,.74,-.74)));
   vec3 diffuse=vec3(.190,.226,.278)+vec3(.485,.474,.474)*facing;
   diffuse+=.086*cold*glow;
   diffuse+=warm*(cosine*through*2.05+.113+.11*max(0.,N.x))*sunIn;
   vec3 rgb=base*diffuse*(1.-gloss*.762);
   rgb+=fres*(sky(R,rough)*.83+card*vec3(.407,.382,.365));
   rgb+=fres*warm*(highlight*13.+(kind==4.?1.15:.135))*sunIn*through;
   if(kind==4.)rgb+=base*(.217+.344*skiffSun);
   rgb*=mix(.58,1.,ao)*ao;
   if(kind==2.)rgb+=base*1.85;
   if(kind==5.)rgb+=base*.13;
   gl_FragColor=vec4(rgb,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }
`
const glassFragment=/* glsl */`
 varying vec3 local;
 uniform float skiffSun,filterDepth,glassOn;
 uniform vec3 eye,solar;
 ${grain}
 void main(){
   vec3 V=normalize(eye-local);
   float r=length(local.xy*vec2(1.16,1.4));
   float k=.004+.047*pow(r,3.);
   float d=max(0.,dot(-V,solar));
   float glint=pow(d,81.)*skiffSun;
   k+=(.011+.021*(hash(floor(local*847.))-.5))*glint;
   float bar=${seat.centres.CupolaBeam[1]}-${seat.travel}*filterDepth;
   float shade=smoothstep(bar-.002,bar+.002,local.y);
   vec3 base=mix(vec3(.092,.135,.202),vec3(.702,.337,.17),glint);
   base=mix(base,vec3(.010,.018,.026),shade);
   gl_FragColor=vec4(base,min(.961,(k+.830*shade)*glassOn));
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }
`
export function cupolaRig(scene,src,make){
 if(!src)return null
 const root=new T.Group()
 root.name='Cupola'
 root.matrixAutoUpdate=false;root.visible=false
 scene.add(root)
 const parts=new Map()
 src.traverse(node=>{if(node.name.startsWith('Cupola'))parts.set(node.name,node)})
 const find=name=>{
   const p=parts.get(name)
   if(!p)throw new Error('Missing Cupola part '+name)
   return p
 }
 const uniforms={eye:{value:vec()},solar:{value:vec()},cabin:{value:new T.Matrix4()},
        skiffSun:{value:1},filterDepth:{value:0},glassOn:{value:1}}
 const metal=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms})
 const staticGroup=new T.Group()
 for(const name of ['Body','Sills','Hood','Console'])staticGroup.add(find('Cupola'+name))
 const mesh=(geo,at,mat=metal)=>{
   const m=new T.Mesh(geo,mat)
   m.position.fromArray(at)
   m.frustumCulled=false;m.name='Cupola / bay'
   root.add(m)
   return m
 }
 const body=mesh(packPart(staticGroup,null,classify),[0,0,0])
 const partsFor=(name,at)=>mesh(packPart(find(name),null,classify),at)
 const roller=partsFor('CupolaRoller',seat.centres.CupolaRoller)
 const beam=partsFor('CupolaBeam',seat.centres.CupolaBeam)
 const filter=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
   vertexShader:/* glsl */`varying vec3 local;void main(){
     local=position+vec3(0.,.103,${seat.glass});
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,fragmentShader:glassFragment})
 const pane=mesh(new T.PlaneGeometry(2.251,.984),[0,.103,seat.glass],filter)
 pane.renderOrder=811
 const panelRotation=new T.Quaternion().setFromAxisAngle(vec(1,0,0),seat.pitch)
 const locate=(x,y,z)=>vec(x,y,z).applyQuaternion(panelRotation).add(vec(...seat.panel)).toArray()
 const knobs=[]
 for(const [name,[x,y,z]] of Object.entries(seat.knobs)){
   const geo=packPart(find(name),null,classify)
   for(const s of [-1,1])knobs.push(mesh(geo,locate(x*s,y,z)))
 }
 const lights=[]
 const displays=['Energy','Orbit','Flight'].map((name,i)=>{
    const part=find('Cupola'+name)
    let geo
    part.traverse(o=>{if(o.isMesh)geo=o.geometry})
    const [x,y]=seat.screens[i],screen=glass(i,make)
    const m=mesh(geo,locate(x,y,seat.face),screen.material)
    m.quaternion.copy(panelRotation)
    m.userData.display=i
    lights.push(m)
    return screen
 })
 const rig=new T.Matrix4(),inverse=new T.Matrix4()
 const axis=vec(0,0,1),knobQ=new T.Quaternion()
 let previous=''
 function update(c,cam,sun,light){
    root.visible=!!c
    if(!c)return
    root.matrix.multiplyMatrices(cam.matrixWorld,seatMatrix(c,cam.aspect,rig))
    root.matrixWorldNeedsUpdate=true
    inverse.copy(root.matrix).invert()
    uniforms.eye.value.copy(cam.position).applyMatrix4(inverse)
    uniforms.cabin.value.copy(inverse)
    uniforms.solar.value.copy(sun).transformDirection(inverse)
    uniforms.skiffSun.value=light
    const s=cockpitState(c,light)
    const filter=bound(c.shade)
    const e=uniforms.eye.value,v=uniforms.solar.value
    const sunY=e.y+(e.z-seat.glass)*v.y/Math.max(.001,-v.z)
    const covered=v.z<0?bound((sunY-(seat.centres.CupolaBeam[1]-filter*seat.travel))/.012+.5):0
    uniforms.skiffSun.value=light*(1-.917*covered)
    roller.rotation.x=filter*seat.travel/.029
    beam.position.y=seat.centres.CupolaBeam[1]-filter*seat.travel
    beam.visible=filter>.002
    uniforms.filterDepth.value=filter
    const amount=[s.energy/s.capacity,s.progress,s.power/36,light]
    knobs.forEach((k,i)=>k.quaternion.copy(panelRotation).multiply(knobQ.setFromAxisAngle(axis,2.15-4.3*amount[i])))
    const id=[(s.time*10).toFixed(0),s.line,s.work,s.energy.toFixed(1),Math.floor(s.progress*100),
       Math.round(s.heat),s.mode,s.unit,s.sector,s.ready,s.tx.toFixed(1),Math.round(light*100)].join('/')
    if(previous!==id){
       previous=id
       for(const d of displays)d.update(s)
    }
    return 1-.949*covered
 }
 function pick(ray){
    if(!root.visible)return -1
    const top=ray.intersectObjects([body,...lights],false)[0]
    return top?.object.userData.display??-1
 }
 return {root,update,pick}
}
