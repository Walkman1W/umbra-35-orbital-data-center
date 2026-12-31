import * as T from 'three'
import {vec,asset,flare} from './rig.js'
import {padWeather} from './exhaust.js'
import {rangeSurfaces} from './range.js'
import {mix,ramp} from './flight.js'

function celestial(scene,coast){
  const tex=coast??new T.TextureLoader().load(asset('coast','earth/coast.png'))
  const uniforms={a:{value:1},small:{value:0},h:{value:0},coast:{value:tex}}
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:true,depthWrite:false,toneMapped:false,
    vertexShader:`varying vec2 st;
    void main(){ st=uv;gl_Position=vec4(position.xy,1.,1.); }`,
    fragmentShader:`varying vec2 st;
    uniform sampler2D coast;
    uniform float h,a,small;
    float wave(vec2 p){
      vec3 r=fract(p.xyx*vec3(.11326,.1164,.1079));
      r+=dot(r,r.zxy+22.59);return fract((r.x+r.y)*r.z);
    }
    float strata(vec2 p){
      vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);
      return mix(mix(wave(i),wave(i+vec2(1.,0.)),q.x),mix(wave(i+vec2(0.,1.)),wave(i+1.),q.x),q.y);
    }
    void main(){
      vec2 uv=(st-.5)*vec2(min(1.,a*.5625),min(1.,1.77778/a))+.5;
      if(small>1.5){
        float span=min(1.,a*.5625);
        uv=vec2(.5+.423*(1.-span)+(st.x-.5)*span,st.y*.966+.021);
      }else if(small>0.){
        float span=min(.99,a*.5625*1.78);
        uv=vec2(.5+.32*(1.-span)+(st.x-.5)*span,(st.y-.662)*1.78+.271);
      }else{
        uv.x=uv.x*.924+.076;
        uv.y-=.041;
      }
      uv.y+=smoothstep(0.,7.,h)*.77;
      vec3 grad=mix(vec3(.68,.76,.87),vec3(.1,.21,.38),smoothstep(-.22,1.17,st.y));
      vec3 c=texture2D(coast,clamp(uv,0.,1.)).rgb;
      // A mobile HUD may look below the lowland plate during liftoff.
      // Let that strip recede into coastal haze without clamped streaks.
      if(uv.y<.067){
        vec2 cloud=vec2(st.x*a,st.y+.045*h);
        float fog=.59*strata(cloud*9.)+.28*strata(cloud*23.);
        c=mix(c,vec3(.131,.153,.146)*(.57+.731*fog),1.-smoothstep(-.016,.067,uv.y));
      }
      c=mix(c,grad,max(smoothstep(.77,.997,uv.y),smoothstep(3.,7.2,h)));
      c+=vec3(.076,.043,.021)*(1.-smoothstep(.04,.28,uv.y));
      float deck=smoothstep(3.74,5.7,h)*(1.-smoothstep(8.24,11.78,h));
      if(deck>.0){
        vec2 w=vec2((st.x-.5)*a,st.y+.51*h);
        w.x+=.18*h+.12*st.y;w*=vec2(2.81,4.92);
        float curl=strata(w*.81);
        float flake=strata(w+vec2(curl,-.4*curl))*.67;
        flake+=.198*strata(w*2.47+4.123)+.09*strata(w*6.583)+.042*strata(w*15.145);
        float walls=smoothstep(.561,.804,flake)*(.5+.5*st.x);
        c+=vec3(.314,.261,.198)*walls*deck*.51;
        c+=vec3(.262,.143,.052)*pow(st.x,3.2)*exp(-2.8*st.y)*deck;
      }
      c*=1.-.68*smoothstep(5.,13.,h);
      vec4 outp=sRGBTransferEOTF(vec4(c,1.-smoothstep(8.,15.,h)));
      gl_FragColor=outp;
      #include <colorspace_fragment>
    }`
  }))
  // Blend a low-altitude coastal horizon into the orbital limb.
  sky.frustumCulled=false
  sky.renderOrder=-50000
  scene.add(sky)
  return {sky,uniforms}
}

function engine(holder,map,r,x,y){
  const group=new T.Group()
  holder.add(group)
  group.position.set(x,y,0)
  // Axis-aligned billboard. Rotate about the nozzle, never around the camera.
  // The shader integrates the visible column of an approximately Gaussian jet.
  const mat=new T.ShaderMaterial({
    uniforms:{t:{value:0},vacuum:{value:0},power:{value:0},radius:{value:r}},
    side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
    vertexShader:`varying vec2 st;
      uniform float radius,power,vacuum;
      void main(){
        vec3 eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
        vec3 side=normalize(vec3(eye.z,0.,-eye.x));
        st=vec2((uv.x*2.-1.)*(3.35+vacuum*8.8),1.-uv.y);
        vec3 p=(side*st.x-vec3(0.,st.y*(11.+19.*power+vacuum*5.),0.))*radius;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec2 st;
    uniform float t,vacuum,power;
    float hash(vec2 v){
      vec3 a=fract(vec3(v.xyx)*vec3(.107,.113,.197));
      a+=dot(a,a.yzx+31.1);
      return fract((a.x+a.y)*a.z);
    }
    float flow(vec2 p){
      vec2 e=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(e),hash(e+vec2(1.,0.)),f.x),
                 mix(hash(e+vec2(0.,1.)),hash(e+1.),f.x),f.y);
    }
    void main(){
      float h=st.y;
      float w=.83+h*(1.34+8.52*vacuum);
      float u=st.x/w;
      if(abs(u)>2.8)discard;
      vec2 f=vec2(u*5.3,h*15.7-t*14.);
      float eddy=flow(f)*.65+flow(f*2.29+t*.33)*.23+flow(f*5.1)*.12;
      float shock=sin(44.*log(1.+h*2.3)-.35)*exp(-h*4.5);
      float falloff=1.-smoothstep(.1,.985,h);
      u+=h*(eddy-.5)*.58;
      float rr=u*u;
      float b=.89+.14*shock-.55*h+.34*eddy;
      float env=exp(-1.75*rr)*(.23+.91*eddy)*pow(falloff,1.9);
      float hot=exp(-rr*4.8/(b*b))*(.62+.49*shock+.29*eddy);
      float core=exp(-rr*3.9)*(1.-smoothstep(.08,.67,h));
      float flux=env*(1.17+.26*shock)+hot*falloff*falloff*1.7+core*2.3;
      vec3 tint=mix(vec3(1.,.32,.064),vec3(.38,.57,1.),vacuum);
      tint=mix(tint,vec3(1.,.84,.65),core*.82);
      tint+=vec3(.18,.26,.52)*exp(-9.*h);
      float extinction=mix(1.,.75/(1.+h*2.),vacuum);
      gl_FragColor=vec4(tint*flux*extinction,power);
    }`
  })
  const cone=new T.Mesh(new T.PlaneGeometry(),mat)
  cone.frustumCulled=false
  group.add(cone)
  const bright=flare(group,map,0xffbe74,15*r,0,-r*.56,0)
  const halo=flare(group,map,0xff7020,29*r,0,-r*3,0)
  const cold=new T.Color(0x86b4ff),sodium=new T.Color(0xffba63),rust=new T.Color(0xff650e)
  return (t,intensity,vacuum)=>{
    group.visible=intensity>.001
    if(!group.visible)return
    mat.uniforms.t.value=t
    mat.uniforms.vacuum.value=vacuum
    mat.uniforms.power.value=intensity*(.97+.03*Math.cos(t*51))
    bright.material.opacity=1.35*intensity
    bright.material.color.lerpColors(sodium,cold,vacuum)
    halo.material.opacity=intensity*.68
    halo.material.color.lerpColors(rust,cold,vacuum)
  }
}

export function flightRig(scene,root,glow,surface=null){
  const {sky,uniforms}=celestial(scene,surface?.plates?.coast)
  scene.add(root)
  const get=n=>root.getObjectByName(n)
  const lightSite=rangeSurfaces(root)
  const body=get('Aurora'),pad=get('Pad')
  const sides=['L','R'].map(n=>get('Side'+n)),caps=['L','R'].map(n=>get('Shroud'+n))
  const core=get('Core'),cargo=get('Cargo')
  const arms=[0,1,2].map(n=>get('Service'+n))
  const jets=sides.map(s=>engine(s,glow,1.76,0,.07))
  const engine0=engine(core,glow,3.04,0,.18),engine1=engine(body,glow,2.49,0,35.12)
  for(let i=0;i<8;i++){
    for(let x of [-5,0,5])flare(pad,glow,0xff9d40,6.5,x-26,-5.48+i*9.4,4.6)
  }
  for(let i=-2;i<=2;i++)flare(pad,glow,0xffad52,5.11,i*4,-2.72,16.24)
  for(let j=0;j<6;j++)for(const sign of [-1,1])flare(pad,glow,0xffa951,5.8,sign*(24.65+j*4.354),-2.62,16.99)
  for(const [px,h,z] of [[-53,17.53,-17.2],[15.23,9.48,-7.2],[47.92,12.18,6.79],[88,11.8,-12.2],[-93,13.4,8.8]])flare(pad,glow,0xffb671,9.12,px,h,z)
  const flame=new T.PointLight(0xff8433,0,78,1.46)
  body.add(flame)
  flame.position.set(0,-3.35,3)
  const plumes=padWeather(pad,body)
  const pos=vec(),look=vec()
  function update(d,elapsed,clock,aspect,mobile){
    root.visible=sky.visible=d.view==='launch'
    if(!root.visible)return null
    const s=d.launch,t=s.time
    const u=Math.max(0,t)
    const v=ramp(4,15,t)
    const cut=+!!(s.miss||s.stage===4)
    const power=ramp(-.7,-.04,t)*(1-cut)*s.throttle/100
    lightSite(t,power)
    // At the pad only the rocket moves. Rebase the ascending vehicle while
    // displacing the pad to keep shadow precision over the whole ascent.
    body.position.y=0
    body.rotation.z=-1.38*ramp(4,27,t)
    pad.position.y=-Math.min(500,Math.pow(u,2.34)*4.4)
    pad.visible=t<5.4
    for(let i=0;i<arms.length;i++)arms[i].rotation.y=(1.38+i*.106)*ramp(-2.95+i*.23,-.49,t)
    const sep=1-Math.exp(-.92*elapsed)
    const b=s.stage>0?Math.max(0,t-11):0
    const j=s.stage>1?Math.max(0,t-17.5):0
    const f=s.stage>2?Math.max(0,t-22):0
    const out=s.stage===4?sep:0
    for(let i=0;i<2;i++){
      const sign=i*2-1
      sides[i].position.set(sign*(6.82+b*5.81),-b*(4+b*4),0)
      sides[i].rotation.z=-sign*b*.137
      sides[i].visible=b<5.45
      jets[i](clock,power*(1-ramp(10.3,11,t)),v)
      caps[i].position.set(sign*f*5.82,46.1-f*f*2.27,0)
      caps[i].rotation.z=-sign*f*.307
      caps[i].visible=f<5.33
    }
    core.position.set(0,-j*(5.5+3.65*j),0)
    core.visible=j<4
    core.rotation.z=.074*j
    cargo.position.y=out*9
    engine0(clock,power*(1-ramp(17,17.5,t)),v)
    engine1(clock,power*ramp(17.8,18.43,t),1)
    flame.intensity=power*(u<11?885:220)
    flame.position.y=j>.34?32:-3
    sky.visible=t<15
    uniforms.a.value=aspect
    uniforms.small.value=mobile?(d.preview?2:1):0
    uniforms.h.value=t
    const first=ramp(.3,5,t),far=ramp(10,14,t),detail=ramp(17,22,t)
    const center=mix(31,19,first)+far*8+detail*25
    look.set(-7*(1-first),center,0).applyQuaternion(body.quaternion)
    pos.set(27+11*Math.sin(clock*.12),mix(26,13,first)+42*far+27*detail,128+48*first-80*detail)
    if(t>11){
      pos.x+=68*ramp(11,17,t)
      pos.z-=28*detail
    }
    if(d.launchView===1){
      if(t<3){
        const rise=ramp(-.48,3,t)
        pos.set(16.13+Math.sin(clock*.207)*1.71,mix(-4.63,5.08,rise),65.23+rise*17.3)
        look.set(3.59,mix(6.11,16,rise),.96)
      }else{
        const away=ramp(10.9,19.6,t),final=ramp(17.55,22.18,t)
        look.set(0,10+38*final,0).applyQuaternion(body.quaternion)
        pos.set(44-17*away,-20+62*away,51-19*final).add(look)
      }
    }else if(d.launchView===2){
      const tail=ramp(17.47,18.96,t)
      const side=-1
      // Chase rig looking along the flight axis. Its motion is in
      // vehicle coordinates even after the core has been released.
      pos.set(side*(13.49-5.82*tail),56.34+6.42*tail,14.63-3.53*tail).applyQuaternion(body.quaternion)
      look.set(side*(4.67-2.19*tail),5.07+31.2*tail,1.24).applyQuaternion(body.quaternion)
    }
    if(mobile){
      if(d.preview&&d.launchView===0&&t<9){
        // With no control console, follow the long axis up the frame.
        pos.sub(look).multiplyScalar(Math.max(1.02,.508/aspect)).add(look)
      }else{
        pos.sub(look).multiplyScalar(Math.max(2.36,1.084/aspect)).add(look)
        pos.y+=14*(1-first)
      }
    }
    if(!d.reduce){
      const shake=(1-ramp(1,6,t))*power
      pos.x+=Math.sin(clock*79)*shake*.33
      pos.y+=Math.sin(clock*65)*shake*.17
    }
    plumes(t,clock,power,pos,d.quality)
    return {pos,look,light:1,v,near:d.launchView===1&&t<3,wet:lightSite.reflect,sky}
  }
  return update
}
