import * as T from 'three'
import {flare} from './rig.js'
import {headAngles} from './handoff.js'
import {ramp} from './flight.js'

// A convex, coated objective. Sample the same cloud mosaic used by the
// orbital plate. Parallax follows each eye's local view direction.
export function objective(earth){
  const {weatherMap,cityMap,drift,day}=earth
  return new T.ShaderMaterial({
    uniforms:{weatherMap,cityMap,drift,day,emitter:{value:new T.Color(0,0,0)}},
    vertexShader:`varying vec2 v;
      varying vec3 eye;
      void main(){
        v=position.xy/.679;
        eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 v;
      varying vec3 eye;
      uniform sampler2D weatherMap,cityMap;
      uniform vec2 drift;
      uniform float day;
      uniform vec3 emitter;
      void main(){
        vec3 E=normalize(eye);
        float r=length(v);
        vec2 p=v+.46*E.xy;
        float sky=p.y+.351+.17*p.x+.24*p.x*p.x;
        vec2 uv=clamp(.5+vec2(p.x*.193,p.y*.48)+drift*.025,.01,.99);
        float cloud=texture2D(weatherMap,uv).r;
        float city=texture2D(cityMap,uv).r;
        float edge=exp(-abs(sky)*33.);
        float glow=exp(-28.*length(vec2(p.x-.51,sky)));
        vec3 c=vec3(.021,.014,.048)+vec3(.045,.015,.072)*smoothstep(.4,1.12,r);
        if(sky<0.){
          c+=vec3(.009,.019,.063)+vec3(.166,.214,.246)*cloud*(.24+.71*day);
          c+=vec3(.7,.421,.14)*city*(1.-day);
        }
        c+=vec3(.253,.593,.927)*edge+vec3(.053,.141,.31)*exp(-abs(sky)*10.);
        c+=vec3(.91,.45,.23)*glow*(.43+day);
        c+=vec3(.45,.245,.077)*edge*exp(-abs(p.x-.51)*5.);
        vec3 hue=.5+.5*cos(18.*atan(p.y,p.x)+vec3(.94,2.3,4.15)+r*222.);
        c+=.34*hue*exp(-abs(r-.89)*105.)+.094*hue*smoothstep(.9,1.,r);
        float bevel=smoothstep(.56,.992,r);
        float ar=pow(max(.0,dot(normalize(v+vec2(.00001)),vec2(.819,.574))),12.);
        c+=vec3(.077,.024,.207)*bevel+vec3(.56,.34,.79)*ar*exp(-45.*abs(r-.845+.084*E.x));
        c+=vec3(.039,.085,.23)*exp(-abs(sky)*4.4)*(.49+.51*cloud);
        c+=vec3(.136,.068,.258)*exp(-52.*abs(length(v+E.xy*.33)-.914));
        c+=vec3(.139,.046,.16)*exp(-137.*abs(r-.978));
        vec2 sparkle=v-vec2(.575,.61)+E.xy*.55;
        c+=vec3(.66,.497,.739)*exp(-63.*length(sparkle*vec2(1.61,.39)));
        // Draw the pilot on the actual glass. A screen-aligned billboard
        // behind the curved objective would cut through it during slews.
        vec2 pilot=v-.23*E.xy;
        float beam=length(pilot);
        float halo=exp(-beam*3.6)+.24*exp(-abs(r-.786)*40.);
        c+=emitter*(halo+.82*exp(-beam*29.)+.23*exp(-abs(pilot.y)*93.-abs(pilot.x)*3.));
        gl_FragColor=sRGBTransferEOTF(vec4(c,1.));
        #include <colorspace_fragment>
      }`,
    toneMapped:false
  })
}
export function opticalHeads(parent,src,map,earth,relay=false){
  const tube=src.getObjectByName('OpticBody'),fork=src.getObjectByName('OpticFork')
  tube.removeFromParent();fork.removeFromParent()
  const heads=[]
  for(const side of [-1,1]){
    const base=new T.Group(),boresight=new T.Group()
    if(relay)base.position.set(side*4.41,.283,30.04)
    else base.position.set(side*3.65,.508,28.89)
    base.add(fork.clone(),boresight)
    const index=side>0?1:0
    base.name='Azimuth '+(index?'B':'A')
    boresight.name='Elevation '+(index?'B':'A')
    boresight.position.z=-.063
    const lens=tube.clone()
    const glass=objective(earth)
    lens.traverse(o=>{
      if(o.material?.name.startsWith('Objective')){
        o.material=glass
        o.castShadow=o.receiveShadow=false
      }
    })
    lens.position.z=.063
    boresight.add(lens)
    parent.add(base)
    base.traverse(o=>{o.userData.system='network';o.userData.head=index})
    const signal=flare(lens,map,0x8cfbff,1.01,.925*side,-.19,.78)
    const pulse=glass.uniforms.emitter.value
    heads.push({index,base,boresight,side,signal,pulse})
  }
  return (d,t)=>{
    const movie=d.view==='film'
    const pair=d.handoff
    // On a still frame all real shadow casters remain still. Status
    // lights can continue to blink independently of the moving mechanics.
    const time=d.view==='sunrise'?(d.phase??.805)*30:d.view==='home'?.82:
      movie?d.film:d.view==='live'?d.orbitTime??0:['deploy','yard','outpost'].includes(d.view)?5.7:t
    for(const {index,base,boresight,side,signal,pulse} of heads){
      const aim=pair&&headAngles(pair,index)
      base.rotation.y=aim?aim.yaw:side*(d.view==='rendezvous'?.141:movie?.021:.057+.051*Math.sin(.238*time+side))
      boresight.rotation.x=aim?aim.pitch:movie?.076*Math.cos(d.film-7.5):.151*Math.sin(.37*time+side)
      const tx=d.transmitting||d.focus==='network'&&d.view==='tour'
      signal.material.opacity=.43+.43*Math.cos(t*3.163+side)**8
      signal.material.color.setHex(!pair?0x8cfbff:index===pair.active?0x60ffcc:0xffa140)
      const strength=pair?(index===pair.active?.62+.23*Math.cos(pair.elapsed*5)**6:pair.tracking*.52):
        movie?1.66*ramp(6.9,7.6,d.film)*(1-ramp(7.62,8.11,d.film)):tx?.55+.45*Math.cos(t*7+side)**6:0
      pulse.setHex(!pair?0x6cceff:index===pair.active?0x6bdcff:0xffad63).multiplyScalar(strength)
    }
  }
}

