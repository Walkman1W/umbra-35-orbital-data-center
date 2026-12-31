// Wet volcanic headland, ECHO. The optical plate, atmosphere and puddles
// all receive the same moving light. Specular colours are evaluated in HDR.
import * as T from 'three'
import {vec} from './rig.js'
import {packPart} from './firstlight.js'

const coast=/*glsl*/`
 uniform sampler2D pacific;
 uniform vec3 dawnAxis;
 uniform float dawnLevel;
 uniform float acquisition;
 uniform float airAngle;
 float code(vec2 p){
   vec3 t=fract(p.xyx*vec3(.103,.11369,.1391));
   t+=dot(t,t.yzx+19.19);
   return fract((t.x+t.y)*t.z);
 }
 float ruffle(vec2 p){
   vec2 d=fract(p),a=floor(p);
   d=d*d*(3.-2.*d);
   return mix(mix(code(a),code(a+vec2(1.,0.)),d.x),
     mix(code(a+vec2(0.,1.)),code(a+1.),d.x),d.y);
 }
 float granite(vec2 p){
   mat2 turn=mat2(1.723,1.284,-1.284,1.723);
   float n=ruffle(p);
   p=turn*p+2.86;n+=ruffle(p)*.54;
   p=turn*p+2.777;n+=ruffle(p)*.307;
   return (n-.923)*.541;
 }
 vec3 atmosphere(vec3 ray,float mip){
    float a=airAngle-atan(ray.x,ray.z);
    a+=.834*sin(a);
    float u=.592+a*.159154943;
    float el=asin(clamp(ray.y,-1.,1.));
    float h=.434+el*1.156;
    // Mirror a small strip near the two ends of the horizon exposure.
    // Wrap S and force the correct derivatives at the longitude seam.
    vec2 uv=vec2(u,clamp(h,.002,.998));
    vec2 f=vec2(atan(ray.z*dFdx(ray.x)-ray.x*dFdx(ray.z)),atan(ray.z*dFdy(ray.x)-ray.x*dFdy(ray.z)))*.248;
    vec2 sx=vec2(-f.x,dFdx(h)),sy=vec2(-f.y,dFdy(h));
    vec3 tex=textureGrad(pacific,uv,sx*exp2(mip),sy*exp2(mip)).rgb;
    float seam=1.-smoothstep(0.,.026,abs(fract(u+.5)-.5));
    if(seam>0.)tex=mix(tex,textureGrad(pacific,vec2(-u,uv.y),sx,sy).rgb,seam*.5);
    vec3 cloud=pow(max(vec3(0.),tex),vec3(2.2));
    float night=dawnLevel;
    float L=clamp(dot(ray,dawnAxis),0.,1.);
    float bright=pow(max(tex.r,0.),5.);
    cloud*=mix(vec3(.362,.484,.607),vec3(1.126,1.141,1.173),night);
    cloud*=1.-.44*smoothstep(.058,.238,el);
    cloud*=mix(.83,.814,smoothstep(.02,.4,abs(ray.y)));
    cloud=mix(cloud,vec3(.002,.006,.021),smoothstep(.893,1.24,h));
    cloud=mix(cloud,vec3(.011,.016,.033),1.-smoothstep(-.217,.083,h));
    cloud+=vec3(.73,.248,.044)*bright*pow(L,51.)*(.126+night*.811);
    return cloud;
 }
 vec3 skyColour(vec3 ray,float mip){
    vec3 clouds=atmosphere(ray,mip);
    float a=length(ray-dawnAxis);
    float lit=smoothstep(.156,.537,dawnLevel);
    float disc=1.-smoothstep(.00385,.00592,a);
    float glow=.027/(.009+73.*a*a);
    vec3 halo=vec3(1.,.392,.071)*(glow+disc*3.1)*lit;
    return clouds+halo;
 }
`

const skyV=/*glsl*/`
 centroid varying vec3 gaze;
 void main(){
   gaze=mat3(modelMatrix)*position;
   gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*gaze,1.)).xyww;
 }
`
const skyF=coast+/*glsl*/`
 centroid varying vec3 gaze;
 uniform vec3 beacon;
 uniform float finder;
 void main(){
   vec3 dir=normalize(gaze);
   float fine=granite(dir.xz*412.+dir.yz*227.);
   float altitude=asin(clamp(dir.y,-1.,1.));
   vec3 col=skyColour(dir,0.);
   float gust=granite(dir.xz*136.+dir.zy*76.25);
   col*=1.+(.139*fine+.487*gust)*smoothstep(.012,.121,-altitude);
   col+=fine*.00091;
   if(finder>.5&&finder<1.5){
     float a=length(dir-beacon);
     float w=max(.00075,fwidth(a));
     float halo=.00117/(.00035+73.*a*a);
     float bead=1.-smoothstep(.0012,.0024+w,a);
     col+=vec3(.31,.805,1.)*(bead*3.1+halo*.43);
   }else if(finder>1.5){
     col=mix(vec3(.0031,.0093,.0186),col,.26);
   }
   gl_FragColor=vec4(max(vec3(0.),col),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }
`

const eyeV=/*glsl*/`
 centroid varying vec3 P,W,N;
 void main(){
    P=position;N=normalize(mat3(modelMatrix)*normal);
    W=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
 }
`
const eyeF=coast+/*glsl*/`
 uniform mat3 bore;
 centroid varying vec3 P,W,N;
 void main(){
    vec3 V=normalize(cameraPosition-W),normal=normalize(N);
    vec3 D=reflect(-V,normal),cone=bore*D,off=bore*V;
    float face=max(0.,dot(V,normal));
    float f=.198+.685*pow(1.-face,4.);
    float r=length(P.xy);
    float mask=(1.-smoothstep(.776,.796,length(P.xy+cone.xy*(2.841-P.z)/max(.0001,cone.z))))*smoothstep(.01,.094,cone.z);
    float ghost=exp(-119.*abs(length(P.xy+.181*off.xy)-.687));
    float rim=exp(-135.*abs(length(P.xy-.105*off.xy)-.734));
    float edge=smoothstep(.55,.819,r);
    float p=length(P.xy+.084*off.xy);
    float star=pow(max(dot(D,dawnAxis),0.),480.);
    float fringe=(.65+.35*sin(p*288.))*(1.-smoothstep(.003,.026,fwidth(p)));
    vec3 tint=mix(vec3(.151,.551,.714),vec3(.751,.922,.983),f);
    vec3 inner=vec3(.00074,.00173,.00381)+vec3(.001,.008,.013)*edge
      +vec3(.003,.014,.018)*(rim+ghost*.73+fringe*edge*.23);
    // A secondary, flatter ghost is reflected from the back face of the
    // corrector. Estimate its surface slope in the barrel's own basis.
    vec3 gN=normalize(vec3(.112*P.xy,1.));
    vec3 ghostDir=transpose(bore)*reflect(-off,gN);
    vec3 backSky=skyColour(ghostDir,.8);
    float fringeLoss=1.-smoothstep(.687,.811,length(P.xy-.066*off.xy));
    float veil=pow(max(0.,dot(D,dawnAxis)),2.)*.7+.3;
    vec3 coat=vec3(.009,.067,.095)*(.36+.64*max(0.,D.y))*(.73+.27*sin(18.*face+.43*P.y));
    vec3 col=inner+mask*(coat+f*(skyColour(D,.1)*tint+vec3(1.15,.612,.216)*star));
    col+=fringeLoss*(backSky*vec3(.158,.224,.218)+veil*.35*coat);
    col+=vec3(.006,.076,.11)*acquisition*exp(-36.*abs(r-.724));
    gl_FragColor=vec4(max(vec3(0.),col),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
 }
`
const bridge=/*glsl*/`
 centroid varying vec4 paint,alloy;
 centroid varying vec3 worldP,localP;
`
const defs=bridge+coast+/*glsl*/`
 uniform sampler2D stoneMap;
 uniform mat4 mirrorMatrix;
 uniform sampler2D mirrorMap;
 uniform float mirrorLive;
 vec3 basalt(vec3 p,vec3 N){
   vec3 f=pow(abs(N),vec3(3.13));
   f/=max(.001,f.x+f.y+f.z);
   vec3 stone=texture2D(stoneMap,p.zy).rgb*f.x+texture2D(stoneMap,p.xz).rgb*f.y+texture2D(stoneMap,p.xy).rgb*f.z;
   return pow(max(stone,vec3(.001)),vec3(2.2));
 }
 float pits(vec2 p,float w){
   vec2 d=abs(fract(p+.5)-.5),f=fwidth(p);
   vec2 s=smoothstep(vec2(w),vec2(w)+max(.0001*vec2(1.),f),d);
   return (1.-min(s.x,s.y))*(1.-smoothstep(.23,1.11,max(f.x,f.y)));
 }
 float discolor(vec3 p){
   float f=sin(p.x*7.35+p.z*13.21+p.y*5.54)*sin(p.x*20.5-p.y*11.731);
   return f;
 }
`
const solids=/*glsl*/`
 vec3 P=localP;
 float part=floor(alloy.b*255.+.5);
 float ao=mix(.067,1.,pow(clamp(paint.a,0.,1.),1.44));
 vec3 base=paint.rgb*paint.rgb;
 float metal=alloy.r;
 float rm=alloy.g;
 float dCam=length(cameraPosition-worldP);
 float nearView=1.-smoothstep(4.,18.,dCam);
 vec2 seed=vec2(.931*P.x+P.z*.176-P.y*.743,.031*P.x+P.z-.646*P.y);
 float rumple=granite(seed*7.73);
 float n=ruffle(seed*126.73+rumple*11.);
 float wash=granite(vec2(P.x+.572*P.z+.0015*n,P.y-.18*P.z)*vec2(19.3,1.82));
 vec3 lamp=vec3(0.);
 float coat=0.;
 if(part==2.){
    float leak=smoothstep(.026,.293,wash)*(.135+.113*n);
    base*=vec3(.943,.866,.792)*(.867+.164*rumple+.064*nearView*discolor(P)+.116*(n-.5));
    base*=1.-vec3(.712,.943,1.)*leak;
    rm+=.351*rumple+.098*(n-.5);
    float fleck=smoothstep(.924,.993,ruffle(seed*299.81+vec2(1.713,12.439)));
    base*=1.-.473*fleck*nearView;
    coat=.169;
 }else if(part==3.||part==4.){
    float turn=sin(P.z*1961.+P.y*931.+.242*n);
    float mark=smoothstep(.154,.26,wash);
    base*=.908+rumple*.32+nearView*.109*(n-.5)-mark*.122;
    rm+=.103*wash+.104*rumple+.038*turn*nearView;
    coat=part==4.?.814:.516;
 }else if(part==5.)lamp=vec3(8.94,1.82,.093);
 else if(part==7.)lamp=mix(vec3(.033,.828,1.737),vec3(.187,3.27,1.92),acquisition);
 else if(part==8.){
    float lattice=pits(P.xz*vec2(39.98,42.21),.109);
    base*=.406+lattice*.738;
    rm=.31+.124*n;
    coat=.195;
 }else if(part==9.){
    vec3 G=normalize(cross(dFdx(P),dFdy(P)));
    vec3 lava=basalt(P*.214,G);
    float cleft=granite((P.xz+P.yx*.513)*2.301)+.603*rumple+.256*(n-.5);
    float lichen=smoothstep(.07,.286,cleft+.42*wash);
    base=mix(.194*base,.595*lava,.963)*(1.+rumple*.823+.42*(lichen-.5));
    base*=mix(.713,1.072,smoothstep(-1.7,3.81,P.y));
    rm=.706+.217*cleft;
 }else if(part==10.){
    rm=.118;coat=.371;
 }else{
    rm=rm+.138*rumple;
    base*=.913+.117*n+.038*wash;
 }
 vec4 diffuseColor=vec4(base*ao,1.);
`
const lacquer=/*glsl*/`
 vec3 V=normalize(cameraPosition-worldP);
 vec3 N=inverseTransformDirection(normal,viewMatrix);
 vec3 co=reflect(-V,N);
 float facing=1.-max(0.,dot(N,V));
 if(coat>.01){
    float fres=.119+.745*pow(facing,4.);
    vec3 landscape=atmosphere(co,1.52+rm*3.7);
    vec3 hotspot=vec3(1.,.377,.104)*pow(max(dot(co,dawnAxis),0.),73.)*dawnLevel;
    float line=exp(-15.6*abs(co.y-.068));
    vec3 glimmer=vec3(1.24,.512,.147)*line*(.37+.11*wash)*metal;
    outgoingLight+=ao*coat*(landscape+hotspot+glimmer)*(fres+.413*metal);
 }
 if(part==2.||part==3.||part==4.){
    float sunset=pow(max(dot(N,dawnAxis),0.),.701);
    vec3 edge=mix(vec3(.086,.213,.476),vec3(1.19,.596,.174),sunset);
    outgoingLight+=edge*(.026+.061*coat)*pow(facing,2.5)*ao;
    if(part==2.)outgoingLight*=vec3(1.02,.937,.878);
    // Narrow gap contact below the bolt circle and between the stacked races.
    if(worldP.y<1.636){
      float ring=length(worldP.xz);
      float toe=1.-smoothstep(.013,.297,abs(worldP.y-.112));
      float cut=1.-smoothstep(.018,.089,abs(worldP.y-.681));
      outgoingLight*=1.-.477*max(toe,cut)*smoothstep(.71,1.281,ring)*(1.-smoothstep(1.72,2.813,ring));
    }
 }
 if(part==9.){
    float mask=smoothstep(13.,54.,dCam);
    outgoingLight=mix(outgoingLight,vec3(.144,.146,.184),.237*mask);
 }
 #include <opaque_fragment>
`
const floorPanel=/*glsl*/`
 vec3 P=worldP;
 vec3 V=normalize(cameraPosition-worldP);
 float d=length(worldP.xz);
 float wave=granite(P.xz*1.556);
 float grain=granite(P.xz*21.76);
 float spark=ruffle(P.xz*141.212);
 float stone=granite(P.xz*4.3)+.314*wave+.073*grain;
 float wet=1.-smoothstep(-.114,.052,stone+.023*grain);
 float tile=pits(P.xz*.472,.00131);
 float paintStrip=(1.-smoothstep(.005,.017,abs(d-3.324)))*step(.311,fract(atan(P.x,P.z)*2.865+.12));
 vec3 base=mix(vec3(.066,.075,.104),vec3(.039,.044,.058),wet);
 base*=1.+.811*wave+.419*grain+.362*(spark-.49);
 base*=1.-tile*.565;
 base=mix(base,vec3(.384,.212,.043),paintStrip*.662);
 float ao=.173+.827*smoothstep(2.3,3.411,d);
 ao*=1.-smoothstep(8.14,8.67,d)*.697;
 vec3 lamp=vec3(0.);
 float rm=mix(.585,.263,wet)+.079*grain;
 float metal=.184+.091*wet;
 vec4 diffuseColor=vec4(base*ao,1.);
`
const wetFinish=/*glsl*/`
 vec3 N=inverseTransformDirection(normal,viewMatrix);
 float visibility=max(0.,dot(N,V));
 float shimmer=.118+.939*pow(1.-visibility,3.7);
 vec3 ray=reflect(-V,N);
 vec2 rip=vec2(grain+wave*.166,granite(P.zx*37.11))+.095*(spark-.5);
 vec3 col=atmosphere(ray,1.699);
 if(mirrorLive>.5){
    vec4 h=mirrorMatrix*vec4(P,1.);
    vec2 st=h.xy/max(.001,h.w)*.5+.5;
    float a=.024-.016*wet;
    vec2 c=st+vec2(.46,1.)*a*rip;
    vec2 drift=vec2(.0006,.00142)*(1.+(1.-wet)*2.69);
    vec3 light=texture2D(mirrorMap,c).rgb*.4;
    light+=texture2D(mirrorMap,c+drift).rgb*.22;
    light+=texture2D(mirrorMap,c-drift).rgb*.22;
    light+=texture2D(mirrorMap,c+vec2(-drift.y,drift.y)*1.914).rgb*.08;
    light+=texture2D(mirrorMap,c-vec2(-drift.y,drift.y)*1.914).rgb*.08;
    vec2 mask=smoothstep(vec2(0.),vec2(.023),min(st,1.-st));
    col=mix(col,light,mask.x*mask.y);
 }
 float fres=ao*shimmer*(.363+.625*wet)*(1.-tile*.639)*smoothstep(.46,.971,N.y);
 outgoingLight=mix(outgoingLight,col,fres);
 // Sixteen lamps alternate with the other sixteen rail bays.
 float sector=atan(P.x,P.z);
 float nearest=floor(sector*2.546479+.5)*.392699;
 vec3 beacon=vec3(sin(nearest)*8.285,.165,cos(nearest)*8.285);
 vec3 toward=beacon-P;
 float illumination=.026/(.025+dot(toward,toward));
 float flash=max(dot(normalize(toward),normalize(ray+vec3(rip.x,rip.y,0.)*.029)),0.);
 outgoingLight+=vec3(.974,.276,.023)*(illumination+fres*pow(flash,967.)*2.112);
 #include <opaque_fragment>
`
function finish(shared,floor=false){
 const mat=new T.MeshStandardMaterial({roughness:.41,metalness:.48})
 mat.name=floor?'Pacific | rain film':'ECHO | weathered alloys'
 mat.customProgramCacheKey=()=>floor?'echo-wet':'echo-alloy'
 mat.onBeforeCompile=sh=>{
   Object.assign(sh.uniforms,shared)
   for(const kind of ['vertex','fragment']){
      const chunk='normal_pars_'+kind
      sh[kind+'Shader']=sh[kind+'Shader'].replace('varying vec3 vViewPosition;','centroid varying vec3 vViewPosition;')
        .replace('#include <'+chunk+'>',T.ShaderChunk[chunk].replaceAll('varying vec3','centroid varying vec3'))
   }
   sh.vertexShader=bridge+`
     attribute vec4 coating,alloyData;
   `+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      paint=coating;alloy=alloyData;localP=position;
      worldP=(modelMatrix*vec4(position,1.)).xyz;
   `)
   sh.fragmentShader=defs+sh.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );',floor?floorPanel:solids)
     .replace('#include <metalnessmap_fragment>','float metalnessFactor=metal;')
     .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(rm,.08,.99);')
     .replace('#include <emissivemap_fragment>','totalEmissiveRadiance=lamp;')
     .replace('#include <opaque_fragment>',floor?wetFinish:lacquer)
 }
 return mat
}
const kind=m=>/^Ceramic/.test(m.name)?2:/^Weather|^Steel|^Silver/.test(m.name)?3:
  /^Electrum|bronze/.test(m.name)?4:/^Dock amber/.test(m.name)?5:/^Marker/.test(m.name)?7:
  /^Pad \| mesh/.test(m.name)?8:/^Cliff/.test(m.name)?9:/^Filter/.test(m.name)?10:0

export function receiverHardware(root,src,texture,stone){
   const spec=new T.PerspectiveCamera()
   texture.wrapS=T.RepeatWrapping
   stone.wrapS=stone.wrapT=T.RepeatWrapping
   stone.anisotropy=4
   const uniforms={
     stoneMap:{value:stone},
     pacific:{value:texture},dawnAxis:{value:vec(1,.019,-.257).normalize()},dawnLevel:{value:.683},
     beacon:{value:vec()},finder:{value:0},acquisition:{value:0},airAngle:{value:1.867},bore:{value:new T.Matrix3()},
     mirrorMatrix:{value:new T.Matrix4()},mirrorMap:{value:null},mirrorLive:{value:0}
   }
   const sky=new T.Mesh(new T.SphereGeometry(1,48,28),new T.ShaderMaterial({
     uniforms,vertexShader:skyV,fragmentShader:skyF,depthWrite:false,depthTest:true,side:T.BackSide
   }))
   sky.name='Above the inversion';sky.renderOrder=-11000;sky.frustumCulled=false
   root.add(sky)
   const metal=finish(uniforms),floor=finish(uniforms,true)
   const surface=new T.ShaderMaterial({vertexShader:eyeV,fragmentShader:eyeF,uniforms})
   const part=(name,mat=metal,parent=root,accept=null)=>{
      const g=packPart(src.getObjectByName(name),accept,kind)
      g.setAttribute('alloyData',g.attributes.alloy);g.deleteAttribute('alloy')
      const obj=new T.Mesh(g,mat)
      obj.name=name;obj.castShadow=mat!==floor&&name!=='EchoRidge'
      obj.receiveShadow=true
      parent.add(obj)
      return obj
   }
   const base=part('EchoFoundation')
   const mount=part('EchoYoke')
   const scope=part('EchoTube',metal,mount)
   const pupil=part('EchoPupil',surface,scope)
   const ridge=part('EchoRidge')
   const deck=part('EchoPad',metal,root,m=>!/^Pad \| Granite/.test(m.name))
   const road=part('EchoPad',floor,root,m=>/^Pad \| Granite/.test(m.name))
   road.name='Salt and rain'
   // Mirror the actual scene including lens reflections. Store HDR linear
   // samples so the main pass applies exposure and film mapping only once.
   const mirror=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:true})
   const point=vec(),clip=[new T.Plane(vec(0,1,0),-.002)]
   let last=''
   function wet(scene,renderer,cam,quality,stamp){
     uniforms.mirrorLive.value=0
     if(!quality||cam.position.y<.075||!renderer.extensions.has('EXT_color_buffer_float'))return
     const key=[quality,cam.aspect,stamp,...cam.matrixWorld.elements,...cam.projectionMatrix.elements].join('/')
     if(last===key){uniforms.mirrorLive.value=1;return}
     const w=quality===2?1024:612
     const h=Math.round(Math.min(w*1.14,w/cam.aspect))
     mirror.setSize(w,h)
     spec.position.copy(cam.position)
     spec.position.y=-cam.position.y
     spec.up.set(0,1,0).applyQuaternion(cam.quaternion);spec.up.y*=-1
     cam.getWorldDirection(point);point.y*=-1
     spec.lookAt(point.add(spec.position))
     spec.near=cam.near;spec.far=cam.far
     spec.projectionMatrix.copy(cam.projectionMatrix)
     spec.projectionMatrixInverse.copy(cam.projectionMatrixInverse)
     spec.updateMatrixWorld(true)
     uniforms.mirrorMatrix.value.multiplyMatrices(spec.projectionMatrix,spec.matrixWorldInverse)
     const target=renderer.getRenderTarget(),planes=renderer.clippingPlanes
     road.visible=false;uniforms.mirrorMap.value=null
     try{
       renderer.clippingPlanes=clip
       renderer.setRenderTarget(mirror)
       renderer.render(scene,spec)
       uniforms.mirrorMap.value=mirror.texture
       uniforms.mirrorLive.value=1;last=key
       return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}
     }finally{
       renderer.clippingPlanes=planes
       renderer.setRenderTarget(target)
       road.visible=true
     }
   }
   const clear=()=>{last='';mirror.dispose();uniforms.mirrorMap.value=null;uniforms.mirrorLive.value=0}
   return {sky,base,mount,scope,pupil,deck,road,ridge,uniforms,wet,clear}
}
