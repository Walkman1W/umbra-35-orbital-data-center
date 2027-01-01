// MIMO / MOTE-07. Preserve the legacy flight and recording API. Render
// one animated set of instances and three matching physical stays.
import * as T from 'three'
import {display,palette,glyph,ledgerFace} from './mimo-face.js'
import {driverState,interfaces,origin,workerYaw} from './mimo-driver.js'
import {vec} from './rig.js'
import {nose,packPart} from './firstlight.js'
import {targets,serviceX} from './mote.js'
import {mimoNames,mimoSpec,mimoPose,mimoState,mimoSignal,wristSignal,driverFrame,interval} from './mimo-pose.js'

const materialClass=m=>/scanner/.test(m.name)?1:/tool signal/.test(m.name)?2:
 /dial/.test(m.name)?3:/ceramic ink/.test(m.name)?4:/lunar porcelain/.test(m.name)?5:
 /induction/.test(m.name)?6:/warm ceramic/.test(m.name)?8:/satin titanium|diamond cut|tungsten/.test(m.name)?7:
 /aramid cuff/.test(m.name)?9:/black titanium|hard anodise|cold forged|Cerakote/.test(m.name)?10:0
const plate=(sky,name,base)=>sky[name]||sky[base]
function skyUniforms(sky){
 return {upLoc:sky.upLoc,sunLoc:sky.sunLoc,eastLoc:sky.eastLoc,northLoc:sky.northLoc,
  subpoint:sky.subpoint,mimoClock:sky.clock,cloudAtlas:plate(sky,'clouds','weatherMap'),
  nightAtlas:plate(sky,'lights','cityMap'),earthAtlas:plate(sky,'world','surfaceMap')}
}
const skyBasis=`
 uniform vec3 upLoc,eastLoc,northLoc,sunLoc;
`
// Emitters follow the actual curved glass. A tiny integer texture changes
// only on a new expression, blink or glance. Preserve the Earth's real
// orientation and the cloud reflection without washing out the black mask.
function windowMaterial(sky){
 const pixels=new Uint8Array(display.w*display.h*4)
 const cells=new T.DataTexture(pixels,display.w,display.h)
 cells.magFilter=cells.minFilter=T.NearestFilter
 cells.generateMipmaps=false;cells.needsUpdate=true
 const tones=palette.map(n=>new T.Color(n))
 const arcs=Array.from({length:8},()=>0)
 let stamp=''
 const mat=new T.ShaderMaterial({
   uniforms:{...skyUniforms(sky),tiles:{value:cells},power:{value:1},level:{value:arcs},
      spacing:{value:display.pitch},line0:{value:display.y},address:{value:new T.Vector2(display.originX,display.originY)}},
   vertexShader:`
     varying vec3 ray,surface;
     varying vec2 plate;
     void main(){
       vec4 p=modelMatrix*vec4(position,1.);
       surface=mat3(modelMatrix)*normal;
       ray=p.xyz-cameraPosition;
       plate=position.xy;
       gl_Position=projectionMatrix*viewMatrix*p;
     }`,
   fragmentShader:skyBasis+`
     varying vec3 ray,surface;
     varying vec2 plate;
     uniform vec2 subpoint,address;
     uniform float mimoClock,power,spacing,line0,level[8];
     uniform sampler2D cloudAtlas,nightAtlas,earthAtlas,tiles;
     vec2 ll(vec3 n){
       float p=radians(subpoint.y),u=dot(n,northLoc),w=dot(n,upLoc);
       return vec2(subpoint.x+degrees(atan(dot(n,eastLoc),w*cos(p)-u*sin(p))),
          degrees(asin(clamp(u*cos(p)+w*sin(p),-1.,1.))))+vec2(.058,.034)*mimoClock;
     }
     void main(){
       vec3 V=normalize(ray),N=normalize(surface),R=reflect(V,N);
       float front=dot(-R,upLoc)*1.067;
       float d=1.-(1.067*1.067-front*front);
       vec3 n=normalize(upLoc*1.067+R*(front-sqrt(max(d,0.))));
       float daylight=smoothstep(-.15,.102,dot(n,sunLoc));
       float limb=front>.0?exp(-abs(d)*87.):0.;
       vec3 col=vec3(.001,.0025,.0042);
       if(front>0.&&d>0.){
         vec2 uv=ll(n)/vec2(360.,180.)+.5;
         float clouds=textureLod(cloudAtlas,uv,2.).r;
         float city=textureLod(nightAtlas,uv,2.).r;
         vec3 land=textureLod(earthAtlas,uv,2.).rgb;
         vec3 ocean=mix(land*.308+vec3(.013,.075,.14),vec3(.82,.88,.95),clouds*.84);
         col+=ocean*(.013+.038*daylight)+vec3(.116,.053,.015)*city*(1.-daylight);
       }
       float sun=max(0.,dot(R,sunLoc));
       col+=vec3(.014,.043,.104)*limb*(.31+.61*daylight);
       col+=vec3(1.,.748,.454)*(.135*pow(sun,122.)+1.268*pow(sun,2350.));
       float fres=pow(clamp(1.-dot(N,-V),0.,1.),3.);
       col+=vec3(.12,.156,.195)*fres;
       vec2 loc=(plate-vec2(0.,line0))/spacing;
       vec2 cell=floor(loc+.5),frac=loc-cell;
       vec2 span=max(fwidth(loc),vec2(.04));
       vec2 uv=(cell+address+.5)/vec2(textureSize(tiles,0));
       vec3 pigment=texture2D(tiles,uv).rgb;
       // Analytic pixel coverage, with a little bloom confined to glass.
       vec2 coverage=clamp((.417-abs(frac))/span+.5,0.,1.);
       float square=mix(coverage.x*coverage.y,.74,smoothstep(.4,1.12,max(span.x,span.y)));
       vec3 halo=vec3(0.);
       vec2 texel=1./vec2(textureSize(tiles,0));
       for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
         vec2 stride=vec2(float(i),float(j));
         vec2 v=frac-stride;
         halo+=texture2D(tiles,uv+stride*texel).rgb*exp(-dot(v,v)*1.73);
       }
       col+=power*(pigment*square*1.91+halo*.076);
       // The charge / driver readout only exists when real measurements
       // are supplied. It sits just inside the top of the black arch.
       float arcY=plate.y-.317+2.64*plate.x*plate.x;
       float x=(plate.x+.112)/.028;
       int band=clamp(int(floor(x)),0,7);
       float aperture=1.-smoothstep(.32,.48,abs(fract(x)-.5));
       if(x>=0.&&x<8.)col+=vec3(.116,1.27,1.16)*level[band]*aperture*
           (1.-smoothstep(.002,.0047+fwidth(arcY),abs(arcY)));
       gl_FragColor=vec4(col,1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`
 })
 const write=face=>{
   const key=[face.mood,face.blink,face.shift].join('/')
   if(stamp!==key){
     stamp=key
     pixels.fill(0)
     for(const [x,y,index] of glyph(face)){
       const offset=4*((y+display.originY)*display.w+x+display.originX)
       const c=tones[index]
       pixels.set([Math.round(255*c.r),Math.round(255*c.g),Math.round(255*c.b),255],offset)
     }
     cells.needsUpdate=true
   }
   for(let i=0;i<8;i++)arcs[i]=face.scale?.[i]||0
   mat.uniforms.power.value=face.power
   mat.userData.expression=face.mood
 }
 mat.addEventListener('dispose',()=>cells.dispose())
 return {mat,write}
}
function shield(sky){
 const mat=new T.MeshStandardMaterial({color:0xffffff})
 const induction=mat.userData.induction={value:0}
 mat.customProgramCacheKey=()=>'MIMO | pearl 07 v3'
 mat.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{induction,sunLoc:sky.sunLoc,upLoc:sky.upLoc,eastLoc:sky.eastLoc,northLoc:sky.northLoc})
   const vary=`centroid varying vec4 paint, finish;
       centroid varying vec3 lathe;
       varying vec3 lightCode;`
   s.vertexShader=vary+`
    attribute vec4 coating;
    attribute vec4 alloy;
    attribute vec3 activeColor;
   `+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     paint=coating;finish=alloy;lightCode=activeColor;
     lathe=position;
     #ifdef USE_INSTANCING
       lathe.z*=length(instanceMatrix[2].xyz);
     #endif
   `)
   s.fragmentShader=vary+skyBasis+'uniform float induction;\n'+s.fragmentShader
    .replace('#include <color_fragment>',`
      vec3 pigmentation=paint.rgb*paint.rgb;
      float coat=floor(255.*finish.z+.5);
      float ao=mix(.108,1.,paint.a);
      vec3 glow=vec3(.0);
      if(coat==1.||coat==3.){glow=lightCode;pigmentation*=.09;}
      if(coat==2.)glow=.69*lightCode;
      if(coat==8.)glow=vec3(4.79,2.397,.893);
      if(coat==4.)pigmentation*=vec3(1.091,1.177,.851);
       if(coat==5.)pigmentation*=vec3(1.,.942,.817);
       // Subtle wear stays in part coordinates. Resolve machining stripes
       // only while a pixel is narrower than the actual surface detail.
       float grain=0.;
       if(coat==7.||coat==9.||coat==10.){
         float a=dot(lathe,vec3(.174,-.269,1.));
         float b=dot(lathe,vec3(.841,1.,-.053));
         float w=max(fwidth(a),fwidth(b));
         float nearFade=1.-smoothstep(.00026,.00136,w);
         float mill=sin(2843.*a+.784*sin(1234.*a+73.*b));
         float brushed=sin(728.*b+1.7*sin(308.*b+30.*a));
         grain=nearFade*(.616*mill+.384*brushed);
         float ridge=smoothstep(.854,.984,mill)*smoothstep(.271,.873,brushed);
         float rub=.65+.35*cos(98.*a-64.*b);
         pigmentation*=1.+grain*.062;
         pigmentation+=vec3(.077,.069,.053)*ridge*nearFade*rub;
       }
       // The lower lip picks up the dock light only near full seating.
       if(coat==5.||coat==4.){
         float gap=abs(lathe.y+.293);
         float edge=1.-smoothstep(.003,.105,gap);
         float rim=1.-smoothstep(.012,.441,gap);
         glow+=induction*vec3(.015,.173,.094)*(edge*edge+.137*rim*rim);
       }
      diffuseColor.rgb=pigmentation;
    `)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(finish.g+grain*.053,.052,1.);')
    .replace('#include <metalnessmap_fragment>','float metalnessFactor=finish.r;')
    .replace('#include <opaque_fragment>',`
      vec3 view=normalize(vViewPosition);
      vec3 R=inverseTransformDirection(reflect(-view,normal),viewMatrix);
      float fres=pow(clamp(1.-dot(view,normal),0.,1.),3.);
      float toward=-dot(R,upLoc);
      float broad=smoothstep(.21,.53,toward);
      float edge=exp(-abs(toward-.349)*max(3.,28.-roughnessFactor*55.));
      float light=pow(clamp(dot(R,sunLoc),0.,1.),18.);
      vec3 reflected=vec3(.061,.124,.221)*broad+vec3(.092,.231,.446)*edge*.39+
                    vec3(.252,.143,.049)*light;
      outgoingLight+=reflected*(.067+.241*fres+metalnessFactor*.586)*(.31+pigmentation);
      if(coat==5.){
        outgoingLight+=vec3(.057,.086,.159)*fres+pigmentation*vec3(.027,.018,.013);
      }
      if(coat==7.){
         // Long reflected strips break up the curved, satin steel rings.
         float strip=1.-smoothstep(.02,.18,abs(dot(R,normalize(eastLoc*.37+northLoc))-.23));
         outgoingLight+=vec3(.216,.233,.264)*fres;
         outgoingLight+=strip*vec3(.48,.291,.173)*(.34+.59*pigmentation);
       }
      if(coat==6.)glow=lightCode;
      outgoingLight=outgoingLight*ao+glow;
      #include <opaque_fragment>
    `)
 }
 return mat
}

function coldGas(pod){
 const geo=new T.CylinderGeometry(.061,.012,.264,12,1,true)
 const material=new T.ShaderMaterial({
   transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
   uniforms:{amount:{value:0}},
   vertexShader:`varying vec2 v;
    void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 v;
    uniform float amount;
    void main(){
      vec3 c=mix(vec3(.724,.82,.92),vec3(.29,.51,.73),v.y);
      float stream=.72+.258*sin(v.x*132.+v.y*3.);
      gl_FragColor=vec4(c,amount*stream*(1.-v.y)*(1.-v.y));
      #include <colorspace_fragment>
    }`
 })
 const jets=[]
 for(const s of [-1,1])for(const side of [-1,1])for(const lateral of [true,false]){
    const o=new T.Mesh(geo,material)
    if(lateral){
       o.position.set(.504*s,.078*side,0);o.rotation.z=-s*Math.PI/2
    }else{
       const y=.414*s,r=Math.sqrt(1-(y/mimoSpec.ry)**2)*(1-.049*y/mimoSpec.ry)
       o.position.set(.105*side,y+s*.134,-mimoSpec.rz*r*Math.sqrt(1-(.105/(mimoSpec.rx*r))**2))
       o.rotation.z=s>0?0:Math.PI
    }
    pod.add(o);jets.push({lateral,s,o})
 }
 return a=>{
    for(const {lateral,s,o} of jets)o.visible=a.gas>0&&(lateral?a.jetS===s:a.jetH===-s)
    material.uniforms.amount.value=.281*Math.min(1,a.gas*6)
 }
}

export function mimoRig(flagship,src,sky,center,slate,keyAsset){
 const root=new T.Group(),pod=new T.Group()
 root.name='MIMO   /   MOTE-07';pod.name='MIMO   /   flight frame'
 root.visible=false;root.add(pod);flagship.root.add(root)
 const mat=shield(sky),window=windowMaterial(sky)
 const parts={},led={},commands=coldGas(pod)
 const amber=new T.Color(0xff8416).multiplyScalar(3.76)
 const clear=new T.Color(0x49ffad).multiplyScalar(2.75)
 const standby=new T.Color(0x6c8fb4).multiplyScalar(.751)
 const n=targets.length
 const mounts=keyAsset?Object.fromEntries(interfaces.map(name=>[name,1])):{}
 for(const [name,count] of Object.entries({...mimoNames,Socket:n,MimoRotor:n,Charger:1,...mounts})){
    const geo=packPart((mounts[name]?keyAsset:src).getObjectByName(name),null,materialClass)
    if(!geo)throw Error('Missing MIMO hardware '+name)
    if(name==='Visor'){
       const lens=new T.Mesh(geo,window.mat)
       lens.name='MIMO | curved OLED'
       lens.matrixAutoUpdate=false
       pod.add(lens);parts.Visor=lens;continue
    }
    const part=parts[name]=new T.InstancedMesh(geo,mat,count)
    const state=led[name]=new T.InstancedBufferAttribute(new Float32Array(count*3),3)
    geo.setAttribute('activeColor',state)
    part.name='MIMO | '+name
    part.frustumCulled=false;part.castShadow=part.receiveShadow=true
    part.instanceMatrix.setUsage(T.DynamicDrawUsage)
    const port=name==='Socket'||name==='MimoRotor'
    ;(port?root:pod).add(part)
 }
 // These parts sit entirely inside the shell once all four covers seat.
 // Keep their real transforms updated, even behind the closed covers.
 const internal=['Wrist','ClawL','ClawR','Tip','Hook','Keeper','Collar','Boot',
    'LaunchTube','Coupling'].map(name=>parts[name])
 const origins=targets.map(r=>new T.Matrix4().makeRotationY(-Math.PI/2).setPosition(serviceX,r.h,nose-r.s))
 origins.forEach((o,i)=>parts.Socket.setMatrixAt(i,o))
 const active=new T.Color(),goal=new T.Matrix4()
 const coreLight=new T.PointLight(0x96dcff,0,2.28,2)
 coreLight.position.set(0,.172,.477)
 const eyeAt=coreLight.position.clone()
 const tiltedAt=eyeAt.clone().applyAxisAngle(new T.Vector3(0,1,0),workerYaw)
 const workLight=new T.PointLight(0xffc888,.282,1.758,2)
 workLight.position.set(.04,.196,1.118)
 workLight.visible=false
 pod.add(coreLight,workLight)
 let stamp='',age=0,previous=null,time=0
 const band=new T.Color(),wave=new T.Color(0xff6a18),mint=new T.Color(0x36ffc2),white=new T.Color(0xc9f7ff)
 const seat=new T.Matrix4()
 // This is a visual-only clock in the two pre-flight portraits. In
 // flight and replay the original simulation time is the only clock.
 function idleClock(d,a){
    const waiting=a&&(a.stage==='brief'||a.stage==='success')&&!a.rec&&(!d.story||d.story.stage==='inspect')&&!d.preview
    const now=performance.now()/1000
    const identity=waiting?a.stage+(a.deck?1:0):null
    if(previous!==identity)age=0
    else if(waiting&&!d.reduce&&!d.freeze)age+=Math.min(.11,Math.max(0,now-time))
    previous=identity;time=now
    return waiting?a.portraitTick??age:a?.elapsed||0
 }
 function update(d){
    const job=d.eva?.mimo
    const a=d.mote,was=root.visible
    root.visible=!!(a||job)
    const portraitTick=idleClock(d,a)
    if(!root.visible)return was
    const pos=job?origin:center(a)
   // Settings and opposing control pulses can change visible parts while
   // simulation time is fixed (pause, a tape seek, or one input batch).
   const key=job?['03B',job.tick,job.status,job.steady,job.rolling,job.failed,job.approved,
     job.aligned,job.ready,job.over,job.torque,job.target,job.motion.dx,job.motion.dy,
     job.motion.roll,job.motion.travel,job.motion.spin].join('/'):
     [pos.x,pos.y,pos.z,portraitTick,d.reduce,a.elapsed,a.count,a.stage,a.action,a.eye,a.deck,a.rec,a.reserve,a.wake,a.proof,a.rotation,a.grip,a.vs,a.vh,a.gas,a.jetS,a.jetH].join('/')
    if(was&&stamp===key)return false
    const work=job?driverState(job):null
    const k=work?work.pose:mimoState({...a,portraitTick,steady:!!d.reduce})
    const sig=work?work.sig:mimoSignal(k)
    stamp=key
    const face=ledgerFace(k,sig)
    const lift=k.berth?.settle??0
    const height=k.berth ? .209*(1-lift) : 0
    const induction=mat.userData.induction.value=interval(lift,.934,1)
    parts.Charger.visible=!!k.berth
    const closed=k.berth?.shut===1
    for(const part of internal)part.visible=!closed
    if(k.berth){
       parts.Charger.setMatrixAt(0,seat.makeTranslation(0,-height,0))
       parts.Charger.instanceMatrix.needsUpdate=true
       const glow=mint.clone().multiplyScalar(.013+induction*(1.77+.283*Math.cos(2.67*k.tick)))
       led.Charger.setXYZ(0,glow.r,glow.g,glow.b);led.Charger.needsUpdate=true
    }
    pod.position.copy(pos);pod.position.y+=height
    pod.rotation.y=!job&&slate(a)?.146:-Math.PI/2
    coreLight.position.copy(job?tiltedAt:eyeAt)
    workLight.visible=!!job
    parts.Socket.visible=parts.MimoRotor.visible=!job
    for(const name of Object.keys(mounts)){
       const part=parts[name]
       part.visible=!!job
       if(job){
          part.setMatrixAt(0,work.m[name])
          part.instanceMatrix.needsUpdate=true
       }
    }
    const pose=mimoPose(k)
    for(const [name,instances] of Object.entries(pose.m)){
       const part=parts[name]
       if(name==='Visor'){
          part.matrix.copy(instances[0]);part.matrixWorldNeedsUpdate=true
       }else{
          for(let i=0;i<instances.length;i++)part.setMatrixAt(i,instances[i])
          part.instanceMatrix.needsUpdate=true
       }
    }
    commands(job?{gas:0}:a)
    active.setHex(sig.hue)
    window.write(face)
    coreLight.color.copy(active).lerp(white,.836)
    coreLight.intensity=k.berth?.014:job?.034:k.service?.082:k.ready?.068:.027
    const pixels=(part,brightness,color=active)=>{
       const arr=led[part]
       for(let i=0;i<arr.count;i++)arr.setXYZ(i,color.r*brightness,color.g*brightness,color.b*brightness)
       arr.needsUpdate=true
    }
    pixels('Scanner',2.74*face.probe,wave)
    const cuffs=wristSignal(k,sig)
    for(let i=0;i<4;i++){
       const [rgb,strength]=cuffs[i>>1]
       band.setHex(rgb).multiplyScalar(strength)
       led.Wrist.setXYZ(i,band.r,band.g,band.b)
    }
    led.Wrist.needsUpdate=true
    if(job){
       if(keyAsset){
          pixels('MimoWrench',1.78)
          pixels('MimoBase',1.416)
       }
       return true
    }
    for(let j=0;j<n;j++){
       const completed=j<a.count
       const serviced=completed?driverFrame(mimoSpec.turn[j]):j===k.i?pose.key:null
       goal.copy(origins[j])
       if(serviced)goal.multiply(serviced)
       parts.MimoRotor.setMatrixAt(j,goal)
       const light=completed?clear:j===a.count?amber:standby
       for(const face of ['Socket','MimoRotor']){
          led[face].setXYZ(j,light.r,light.g,light.b)
          led[face].needsUpdate=true
       }
    }
    parts.MimoRotor.instanceMatrix.needsUpdate=true
    return true
 }
 return {root,pod,parts,update}
}

// Camera positions in vehicle axes. Gameplay and the replay share a
// single clock. A port-relative cut never resets the control state.
export function serviceShot(a,aspect,origin,reduced,clean){
 const time=a.action||0
 const side=aspect<1
 const relative=(xyz,offset=0)=>vec(-xyz[2]+offset,xyz[1],xyz[0]).add(origin)
 const zoom=(fov,ar)=>360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*Math.max(1,ar/aspect))
 const shot=(pos,to,fov,minAspect=1.48,port=false,axis=null)=>{
    const offset=port?serviceX-a.x:0
    return {pos:relative(pos,offset),look:relative(to,offset),fov:zoom(fov,minAspect),...(axis?{up:axis}:{})}
 }
 if(a.eye===0||reduced){
   return shot([-2.817,.125,.861],[0,clean?-.037:-.109,.448],clean?34.25:40.55,1.418)
 }
 if(a.eye===2){
   return shot([.001,.806,.884],[0,-.176,1.021],46,1.24,true,vec(1,0,0))
 }
 // Wrist cameras. See the C-shaped hooks close around real rails,
 // both independent drive keys turn and the nose withdraw before credit.
 if(time>=2.573&&time<3.272){
    return shot([1.207,-1.152,.866],[.665,-.532,.713+.112*interval(time,2.578,3.16)],21.69,1.222,true)
 }
 if(time>=3.272&&time<4.487){
    const t=interval(time,3.272,4.487)
    return shot([-.153+.306*t,1.016,.706],[0,-.173,1.024],side?27:25.4,1.543,true,vec(1,0,0))
 }
 if(time>=1.33&&time<5.434){
    const t=interval(time,1.33,5.434)
    return shot([-2.831,.105-.081*t,.873],[0,clean?-.034:-.105,.482],clean?34.1:40.8,1.408)
 }
 return time>=5.434
  ?shot([-2.727,1.088,-2.39],[-.036,-.073,.23],30.5,1.568)
  :shot([-2.729,.755,-2.58],[0,-.041,.17],28.5,1.508)
}
