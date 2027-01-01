import {layers,sampleDeck,coastLight,radiance,grazingLight,limb} from './strata.js'
import * as T from 'three'
import {asset,vec} from './rig.js'
import {rad,ramp,mix} from './flight.js'

// Radii and elapsed orbital seconds, with an illustrative circular LEO.
// Local north points forward. Roll, pitch, cloud parallax and the stellar
// background follow world directions. Rotating the camera never drags the Sun.
export const orbitRadius=1.067
export const dip=Math.acos(1/orbitRadius)
export const sunRadius=.266*rad
export const dawnSeconds=d=>(d-.56)*30
export const elevation=d=>dawnSeconds(d)*Math.PI*2/5400
// Drive angles during the commissioning sweep. The two banks leave
// opposite holding angles before the bus is aligned in Mission 03.
export function dawnActuators(phase){
  return {tilt:7.18+4.08*phase,portTrim:-9.37-2.34*phase,shade:79-6.42*phase}
}
export function solarDisc(d){
  const y=Math.max(-1,Math.min(1,elevation(d)/sunRadius))
  return (Math.acos(-y)+y*Math.sqrt(1-y*y))/Math.PI
}
export function reference(eye,target,tilt,limb){
  const forward=target.clone().sub(eye).normalize()
  const east=forward.clone().cross(vec(0,1,0)).normalize().applyAxisAngle(forward,tilt)
  const top=east.clone().cross(forward).normalize()
  const pitch=dip-limb
  const up=top.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(forward,-Math.sin(pitch))
  const north=forward.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(top,Math.sin(pitch))
  return {up,north,east}
}
export function sunlight(frame,angle,d,target=vec()){
  const pitch=elevation(d)-dip
  return target.copy(frame.north).multiplyScalar(Math.cos(angle)*Math.cos(pitch))
    .addScaledVector(frame.east,Math.sin(angle)*Math.cos(pitch)).addScaledVector(frame.up,Math.sin(pitch)).normalize()
}
export const globalMaps=(levels=null,cinema=false)=>{
  const map=name=>{
    const slot={value:null}
    const install=t=>{t.wrapS=T.RepeatWrapping;t.anisotropy=4;slot.value=t}
    if(levels&&name!=='strata')levels.add(name,install)
    else slot.value=new T.TextureLoader().load(asset(name,'earth/'+name+'.jpg'),install)
    return slot
  }
  const strata={value:null}
  if(levels&&cinema)levels.add('strata',t=>{t.wrapS=T.RepeatWrapping;t.anisotropy=4;strata.value=t})
  return {world:map('world'),lights:map('lights'),clouds:map('clouds'),strata,
    requestStrata(){if(!strata.value)strata.value=map('strata').value}}
}
const vertex=/* glsl */`
  varying vec3 look;
  uniform mat4 unproject;
  uniform mat3 eye;
  void main(){
    look=eye*(unproject*vec4(position.xy,1.,1.)).xyz;
    gl_Position=vec4(position.xy,1.,1.);
  }
`
const compileSky=regional=>/* glsl */`
  varying vec3 look;
  uniform vec3 upLoc,eastLoc,northLoc,sunLoc;
  uniform mat3 toInertial;
  uniform vec2 subpoint;
  uniform float phase,visible,exposure,clock,grain,detail;
  uniform sampler2D surfaceMap,cityMap,weatherMap,world,lights,clouds;
  const float scale=1.067;
  float random2(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float dust(vec2 p){
    vec2 i=floor(p),t=fract(p); t=t*t*(3.-2.*t);
    return mix(mix(random2(i),random2(i+vec2(1,0)),t.x),mix(random2(i+vec2(0,1)),random2(i+1.),t.x),t.y);
  }
  float sq(float x){return x*x;}
  // Stable points in three orthogonal charts, including near the poles.
  vec3 stars(vec2 p,float s){
    vec2 g=p*s;
    vec2 id=floor(g);
    float n=random2(id);
    if(n>.13)return vec3(0.);
    vec2 pos=.14+.72*vec2(random2(id+17.77),random2(id-11.32));
    vec2 q=(fract(g)-pos)/max(.012,grain*s);
    float rr=dot(q,q);
    float mag=pow(n/.13,9.);
    float shine=(.017+.81*mag)*exp(-rr/(.32+.36*mag))+.014*mag*exp(-rr*.093);
    return mix(vec3(.39,.58,1.),vec3(1.,.933,.73),pos.x)*shine;
  }
  vec2 geo(vec3 n){
    float lat=radians(subpoint.y);
    float nu=dot(n,northLoc),z=dot(n,upLoc);
    return vec2(subpoint.x+degrees(atan(dot(n,eastLoc),z*cos(lat)-nu*sin(lat))),
      degrees(asin(clamp(nu*cos(lat)+z*sin(lat),-1.,1.))))+vec2(.058,.034)*clock;
  }
  // A jump of one full turn at a longitude seam is a *short* texel
  // distance. Explicit wrapped derivatives avoid a blurred mip line.
  vec2 angularStep(vec2 d){
    return vec2(d.x-floor(.5+d.x),d.y);
  }
  float cloudField(vec2 p,vec2 regional,vec2 delta,vec2 dx,vec2 dy,float lod,float coverage){
    float local=texture2D(weatherMap,regional+delta,lod).g;
    float result=local;
    if(coverage<.999){
    float factor=exp2(lod);
    float globalCloud=textureGrad(clouds,p+delta*vec2(.161,.187),dx*factor,dy*factor).r;
    globalCloud=clamp(.13+globalCloud*.89,0.,1.);
      result=mix(globalCloud,local,coverage);
    }
    return result;
  }
  // Keep the extra frequencies in Earth-fixed charts. Distinct planes
  // prevent the stretched texels of a single latitude/longitude chart at
  // the poles. The source remains the large-scale cover, never a forecast.
  vec3 globeN(vec2 ll){
    vec2 a=radians(ll);
    return vec3(cos(a.x)*cos(a.y),sin(a.y),sin(a.x)*cos(a.y));
  }
  vec3 puff(vec2 uv,vec2 dx,vec2 dy,vec2 light){
    float h=textureGrad(clouds,uv,dx,dy).r;
    float mean=textureGrad(clouds,uv,dx*22.,dy*22.).r;
    float brim=textureGrad(clouds,uv+light,dx,dy).r;
    return vec3(h-mean,h-brim,h);
  }
  vec3 veil(vec2 uv,vec2 dx,vec2 dy,vec2 off){
    // Overlap successive non-polar swaths instead of reversing them.
    // Scale the two axes by the actual image aspect ratio.
    const vec2 stretch=vec2(1.,1.9);
    uv*=stretch;dx*=stretch;dy*=stretch;off*=stretch;
    float chart=floor(uv.y/.534);
    vec2 q=uv-vec2(.381966,.534)*chart;
    float edge=smoothstep(0.,.183,q.y);
    q.y+=.123;
    vec3 band=puff(q,dx,dy,off);
    if(edge<.9999)band=mix(puff(q+vec2(.381966,.534),dx,dy,off),band,edge);
    return band;
  }
  vec3 topography(vec3 n,vec3 light,vec3 dx,vec3 dy){
    vec3 w=n*n;w=normalize(w*w);
    vec3 t1=veil(n.yz*3.891+.108,dx.yz*3.891,dy.yz*3.891,light.yz*1.728);
    vec3 t2=veil(n.zx*3.569+.139,dx.zx*3.569,dy.zx*3.569,light.zx*1.67);
    vec3 t3=veil(n.xy*4.456+.86,dx.xy*4.456,dy.xy*4.456,light.xy*2.114);
    // A finer, independent octave breaks up the flat cores. Lightly skew
    // each chart so the two cloud decks do not reproduce the same shape.
    const mat2 spin=mat2(.8,.6,-.6,.8);
    vec3 top=vec3(0.);
    if(w.x>.019)top+=w.x*veil(12.1*(spin*n.yz),12.1*(spin*dx.yz),12.1*(spin*dy.yz),spin*light.yz*2.2);
    if(w.y>.019)top+=w.y*veil(10.3*(spin*n.zx),10.3*(spin*dx.zx),10.3*(spin*dy.zx),spin*light.zx*2.1);
    if(w.z>.019)top+=w.z*veil(11.4*(spin*n.xy),11.4*(spin*dx.xy),11.4*(spin*dy.xy),spin*light.xy*1.9);
    return .563*(w.x*t1+w.y*t2+w.z*t3)+.343*top;
  }
  ${regional?layers:''}
  void main(){
    vec3 ray=normalize(look);
    float front=-dot(ray,upLoc)*scale;
    float r2=scale*scale-front*front;
    float height=(sqrt(max(r2,0.))-1.)*6371.;
    float aa=max(.44,fwidth(height)*.61);
    if(front<0.)height=1.e4;
    float arc=sqrt(max(0.,2.-2.*dot(sunLoc,ray)));
    float solar=1.-smoothstep(.004642-grain,.004642+grain,arc);
    float band=exp(-10.3*arc);
    float warm=mix(.24,1.,smoothstep(.11,.57,phase))*band;
    float twilight=smoothstep(.04,.972,phase);
    vec3 color=vec3(.00057,.00093,.00212);
    if(height> -aa){
      // Rotate stars out of the local-vertical frame. Earth's subpoint
      // advances below, while distant light remains inertially fixed.
      vec3 skyRay=toInertial*ray;
      vec3 ar=abs(skyRay);
      vec2 field=ar.z>=max(ar.x,ar.y)?skyRay.xy/(ar.z+.3):ar.x>=ar.y?skyRay.yz/(ar.x+.3):skyRay.xz/(ar.y+.3);
      color+=stars(field,88.)+stars(1.77*field+29.,78.)*.34;
      float sky=max(height,0.);
      color+=vec3(.001,.008,.027)*(.39+twilight*.91)*exp(-sky/43.);
      color+=vec3(.005,.23,.765)*(.4+.46*twilight+warm*.61)*exp(-sky/11.7);
      color+=vec3(.197,.625,.813)*(.24+.4*twilight+warm*.52)*exp(-sky/6.24);
      color+=vec3(.002,.023,.021)*(1.-.91*twilight)*exp(-sq((sky-83.)/14.));
      color+=vec3(1.28,.29,.016)*warm*exp(-sky/16.2);
      color+=vec3(2.31,.74,.12)*warm*exp(-sky/7.38);
      ${regional?limb:''}
      color+=vec3(49.,33.,14.)*solar;
      color+=vec3(1.27,.284,.012)*exp(-46.6*arc)*(.08+.92*visible);
      color+=vec3(2.29,1.15,.28)*exp(-139.*arc)*visible;
    }
    if(height<aa){
      float mu=sqrt(max(.0,1.-r2));
      vec3 g=upLoc*scale+ray*(front-mu);
      vec3 c=(upLoc*scale+ray*(front-sqrt(max(.0,1.00221-r2))))*.998896;
      vec2 coords=geo(g);
      vec2 cloudLL=geo(c);
      // Map longitude into the interval around the local high-res plate.
      coords.x=mod(coords.x+53.,360.)-53.;
      cloudLL.x=mod(cloudLL.x+53.,360.)-53.;
      vec2 uv=(coords-vec2(99.,12.))/vec2(56.,35.);
      vec2 w=(cloudLL-vec2(99.,12.))/vec2(56.,35.);
      vec2 local=1.-smoothstep(vec2(.42),vec2(.498),abs(uv-.5));
      float edge=local.x*local.y;
      vec2 ll=coords/vec2(360.,180.)+.5;
      vec2 worldUV=cloudLL/vec2(360.,180.)+.5;
      vec2 dcx=angularStep(dFdx(worldUV)),dcy=angularStep(dFdy(worldUV));
      vec2 dsx=angularStep(dFdx(ll)),dsy=angularStep(dFdy(ll));
      vec3 map=texture2D(surfaceMap,uv).rgb;
      float city=texture2D(cityMap,uv,-.32).r;
      float bloom=texture2D(cityMap,uv,1.94).r;
      if(edge<.999){
        map=mix(textureGrad(world,ll,dsx,dsy).rgb,map,edge);
        float globe=textureGrad(lights,ll,dsx,dsy).r;
        city=mix(globe,city,edge);bloom=mix(globe,bloom,edge);
        w=mix(c.xz+vec2(.223*c.y,.843*c.y),w,edge);
      }
      float land=smoothstep(.046,.16,map.g-.54*map.b);
      // Estimate raised edges from the true-colour cloud field. Sample the
      // thinner deck at a different altitude to reveal depth at the limb.
      vec2 sunUV=vec2(.0012,.00201);
      vec2 localCloud=(cloudLL-vec2(99.,12.))/vec2(56.,35.);
      vec2 noiseUV=w*vec2(207.,144.);
      float bank=detail==0.?.5:dust(noiseUV);
      float wave=detail==0.?.5:dust(noiseUV*2.7+43.);
      vec2 fracture=(vec2(bank,wave)-.5)*.00093;
      vec2 fractured=localCloud+fracture;
      worldUV+=fracture*vec2(.161,.187);
      float grey=cloudField(worldUV,fractured,vec2(0.),dcx,dcy,-.37,edge);
      float tower=cloudField(worldUV,fractured,sunUV,dcx,dcy,.18,edge);
      float self=cloudField(worldUV,fractured,-sunUV,dcx,dcy,-.13,edge);
      float glint=cloudField(worldUV,fractured,vec2(.00032,.00053),dcx,dcy,-.29,edge);
      float altitudeBand=detail==0.?tower:cloudField(worldUV,localCloud,sunUV*3.39,dcx,dcy,1.14,edge);
      float penumbra=detail==0.?self:cloudField(worldUV,localCloud,-sunUV*2.27,dcx,dcy,1.32,edge);
      float fine=grey-glint;
      // Add detail only when the orbital camera resolves the cloud deck.
      vec3 cr=globeN(cloudLL);
      vec3 cdx=dFdx(cr),cdy=dFdy(cr);
      float footprint=6371.*max(length(cdx),length(cdy));
      float closeUp=detail>1.5?smoothstep(.128,.36,mu)*(1.-smoothstep(1.81,5.7,footprint)):0.;
      vec3 vapour=vec3(0.);
      float shadow=0.;
      float altitude=dot(g,sunLoc);
      if(closeUp>0.){
        // Solve |g + sun*t|² = 1.00221, taking the near positive
        // crossing of the 7 km cloud shell from the solid surface.
        float t=sqrt(altitude*altitude+.00221)-altitude;
        vec2 occluder=geo(normalize(g+sunLoc*t));
        occluder.x=mod(occluder.x+53.,360.)-53.;
        vec2 loc=(occluder-vec2(99.,12.))/vec2(56.,35.);
        vec2 shadowZone=1.-smoothstep(vec2(.42),vec2(.498),abs(loc-.5));
        float shadowHi=textureGrad(weatherMap,loc,dsx*vec2(7.4,6.2),dsy*vec2(7.4,6.2)).g;
        float shadowLo=.13+.89*textureGrad(clouds,occluder/vec2(360.,180.)+.5,dsx*1.55,dsy*1.55).r;
        shadow=mix(shadowLo,shadowHi,shadowZone.x*shadowZone.y);
        shadow=closeUp*smoothstep(-.03,.11,altitude)*smoothstep(.29,.76,shadow);

        vec3 light=globeN(geo(normalize(c+.00048*sunLoc)))-cr;
        vapour=topography(cr,light,cdx,cdy);
        closeUp*=smoothstep(.065,.29,grey)*(1.-.37*edge);
        grey=clamp(grey+.926*closeUp*vapour.x,0.,1.);
      }
      float cloud=smoothstep(.222,.891,grey);
      float relief=clamp((self-tower)*.46+fine*1.08+(penumbra-altitudeBand)*.14+closeUp*(vapour.y*.77+vapour.x*.26),-.54,.71);
      ${regional?sampleDeck:''}
      float daylight=smoothstep(-.153,.019,altitude);
      float dark=1.-smoothstep(-.132,-.014,altitude);
      float ember=exp(-sq(altitude/.082));
      float noon=smoothstep(-.31,.068,altitude);
      float grazing=exp(-mu*5.1);
      vec3 water=vec3(.001,.013,.039)*(.14+.78*noon)+vec3(.008,.027,.046)*map.b;
      vec3 soil=vec3(.001,.007,.022)+map*vec3(.027,.054,.086)*(.43+.52*daylight);
      vec3 ground=mix(water,soil,land);
      float foam=detail==0.?0.:dust(w*vec2(1600.,1110.))-.49;
      float rough=detail==0.?0.:(dust(w*vec2(6200.,5500.))-.5)*(1.-smoothstep(.54,2.13,length(fwidth(w*vec2(6200.,5500.)))));
      float breeze=.49+.34*foam+.4*rough;
      float lights0=smoothstep(.147,.965,city)*(.23+.63*breeze);
      float lights1=smoothstep(.095,.71,bloom);
      vec2 cells=w*vec2(11900.,8170.);
      float sparse=1.-smoothstep(.44,2.14,length(fwidth(cells)));
      float street=detail==0.?.5:mix(.52,random2(floor(cells)),.43+.57*sparse);
      vec3 glow=vec3(1.73,.586,.063)*(lights0*(.085+2.94*street*street)+.09*lights1);
      glow+=vec3(.73,.62,.343)*lights0*lights0*street*street*street;
      ${regional?coastLight:''}
      float castle=smoothstep(.49,.99,altitudeBand)*.56;
      ground*=(1.-castle)*(1.-.51*shadow);
      ground+=glow*dark*(1.-.66*cloud);
      vec3 cloudDark=mix(vec3(.004,.012,.028),vec3(.029,.067,.116),twilight);
      vec3 cloudDay=mix(vec3(.118,.22,.36),vec3(.69,.796,.982),cloud);
      float deck=clamp(.53+1.48*relief+.19*foam+.067*rough+.27*bank+.12*wave,.13,1.77);
      vec3 cloudColor=mix(cloudDark,cloudDay,(.032+.72*daylight)*(.43+.61*twilight))*deck;
      float tops=(.27+1.28*smoothstep(.014,.42,relief))*(.38+.62*bank);
      cloudColor+=vec3(.54,.23,.066)*ember*deck*(.005+.64*warm)*tops;
      ${regional?radiance:''}
      vec3 surface=mix(ground,cloudColor,cloud*.96);
      // Forward scattering concentrates a narrow golden path at the
      // tangent. At low incidence only the up-sun cloud rims pick it up.
      float beam=exp(-19.7*abs(dot(cross(sunLoc,upLoc),ray)))*exp(-arc*5.89);
      float waterSpec=(1.-smoothstep(.018,.75,cloud))*(1.-land*.86);
      float silver=.716*waterSpec*(.39+.46*breeze+.28*foam+.369*bank);
      float fire=4.26*cloud*tops*(.088+clamp(.12+relief*2.26+.13*wave,.048,1.47));
      ${regional?grazingLight:''}
      float warmLift=visible*.77+.23*smoothstep(.28,.64,phase);
      surface+=vec3(.42,.128,.008)*warm*ember*(.15+.97*cloud);
      surface+=vec3(1.28,.531,.072)*beam*(.031+warmLift)*(silver+fire);
      ${regional?'float rim=1.-rich*(.938-.55*smoothstep(-.2,-.06,altitude));':''}
      surface+=vec3(.55,.381,.29)*smoothstep(.147,.637,relief)*cloud*twilight${regional?'*rim':''};
      surface+=vec3(.637,.182,.027)*smoothstep(.092,.56,relief)*cloud*ember;
      ${regional?`if(meridian>.5){
        float arcLight=(.227+.915*visible)*exp(-sq((altitude+.042)/.072));
        float scatter=.52+.38*abs(relief)+.41*bank;
        surface+=vec3(.43,.149,.024)*arcLight*scatter*(.082+.59*cloud)*(.22+.78*exp(-4.33*arc));
        surface+=vec3(.242,.173,.141)*exp(-sq((altitude+.045)/.085))*cloud*max(0.,relief)*twilight;
      }`:''}
      surface+=vec3(.014,.039,.087)*grazing*(.64+twilight*.65);
      surface+=vec3(.101,.375,.716)*exp(-mu*33.)*(twilight+.32);
      surface+=vec3(.334,.544,.693)*exp(-mu*78.)*(.43+twilight*.48);
      surface+=vec3(.66,.24,.05)*exp(-mu*23.)*warm;
      color=mix(color,surface,1.-smoothstep(-aa,aa,height));
    }
    gl_FragColor=vec4(color*exposure,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export const horizonFragment=compileSky(false)
export const regionalFragment=compileSky(true)
export function skyDome(scene,cam,renderer,plates,global){
  const {requestStrata,...textures}=global
  const uniforms={...plates,...textures,strata:global.strata||plates.weatherMap,meridian:{value:0},subpoint:{value:new T.Vector2(117.72,15.25)}}
  for(const k of ['phase','visible','exposure','grain','detail','clock'])uniforms[k]={value:0}
  for(const k of ['upLoc','northLoc','eastLoc','sunLoc'])uniforms[k]={value:vec()}
  uniforms.toInertial={value:new T.Matrix3()}
  const inertial=new T.Matrix4()
  uniforms.eye={value:new T.Matrix3()};uniforms.unproject={value:new T.Matrix4()}
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const program=fragmentShader=>new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader,depthTest:false,depthWrite:false,fog:false})
  const fallback=program(horizonFragment),regional=program(regionalFragment)
  const m=new T.Mesh(geometry,fallback)
  m.frustumCulled=false;m.renderOrder=-99998;m.visible=false
  m.raycast=()=>{}
  scene.add(m)
  const solar=vec()
  function set(frame,azimuth,d,quality,lens,pass=false){
    const u=uniforms
    if(frame.stellarPitch)inertial.makeRotationX(-frame.stellarPitch)
    else if(frame.stellarYaw)inertial.makeRotationY(-frame.stellarYaw)
    else inertial.makeRotationZ(-(frame.stellarRoll||0))
    u.toInertial.value.setFromMatrix4(inertial)
    u.eye.value.setFromMatrix4(cam.matrixWorld)
    u.unproject.value.copy(cam.projectionMatrixInverse)
    u.upLoc.value.copy(frame.up)
    u.northLoc.value.copy(frame.north)
    u.eastLoc.value.copy(frame.east)
    if(pass){
      solar.copy(frame.sun)
      u.subpoint.value.set(frame.longitude,frame.latitude)
      u.visible.value=d;u.clock.value=0
    }else{
      sunlight(frame,azimuth,d,solar)
      u.subpoint.value.set(117.72,15.25)
      u.visible.value=solarDisc(d);u.clock.value=dawnSeconds(d)
    }
    const fine=!pass&&quality>1
    if(fine)requestStrata?.()
    u.meridian.value=fine&&global.strata?.value?.image?.width?1:0
    m.material=u.meridian.value?regional:fallback
    u.sunLoc.value.copy(solar)
    u.phase.value=d;u.detail.value=quality
    u.exposure.value=1.08
    u.grain.value=Math.tan(cam.fov*rad*.5)*1.34/renderer.domElement.height
    return solar
  }
  return {mesh:m,set,uniforms,regional,fallback,dispose(){
     fallback.dispose();regional.dispose()
  }}
}
