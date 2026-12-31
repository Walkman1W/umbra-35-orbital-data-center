import * as T from 'three'
import {route} from './dispatch.js'
import {nodePos,visibleEdge,topology} from './flight.js'
import {shots} from './fleet.js'
import {asset,vec,flare} from './rig.js'
const radius=22.6,alt=radius*1.067
const pos=nodePos.map(p=>vec(...p).multiplyScalar(alt))
const worldVertex=`
 varying vec3 n,look;
 varying vec2 st;
 void main(){
   vec4 p=modelMatrix*vec4(position,1.);
   look=cameraPosition-p.xyz;
   n=mat3(modelMatrix)*normal;
   st=uv;
   gl_Position=projectionMatrix*viewMatrix*p;
 }`
const worldFragment=`
 varying vec3 n,look;
 varying vec2 st;
 uniform sampler2D atlas,lights;
 uniform float u;
 void main(){
   vec3 N=normalize(n);
   vec3 V=normalize(look);
   vec3 sun=normalize(vec3(-.84*cos(u)+.04*sin(u),.43,.84*sin(u)+.04*cos(u)));
   float angle=dot(N,sun);
   float mu=max(.0,dot(V,N));
   float rim=pow(1.-mu,4.);
   float day=smoothstep(-.115,.18,angle);
   vec3 map=texture2D(atlas,st).rgb;
   vec3 night=texture2D(lights,st).rgb;
   float land=smoothstep(.025,.1,map.g-map.b*.52);
   float glint=pow(max(0.,dot(reflect(-sun,N),V)),32.);
   vec3 sea=vec3(.023,.121,.231)+map*.34+.18*glint;
   vec3 landColor=vec3(.076,.124,.158)+map*vec3(.57,.61,.67);
   vec3 ground=mix(sea,landColor,land);
   vec3 city=vec3(1.,.72,.32)*smoothstep(.03,.93,night.r);
   vec3 c=mix(vec3(.014,.041,.093)+city*.94+map*.038,ground*(.71+angle*.62),day);
   c+=exp(-abs(angle)*14.)*vec3(.104,.051,.026);
   vec2 grid=st*vec2(24.,12.);
   vec2 lines=abs(fract(grid+.5)-.5)/max(fwidth(grid),vec2(.0001));
   c+=vec3(.04,.093,.127)*(1.-smoothstep(.22,1.,min(lines.x,lines.y)))*smoothstep(.12,.5,mu);
   c+=vec3(.115,.39,.72)*rim*(.55+day*.75);
   c+=vec3(.3,.51,.71)*pow(1.-mu,28.);
   gl_FragColor=sRGBTransferEOTF(vec4(c,1.));
   #include <colorspace_fragment>
 }`
function line(parent,points,color,opacity,dashes=false){
  const opts={color,transparent:true,opacity,depthWrite:false,toneMapped:false}
  const m=dashes?new T.LineDashedMaterial({...opts,dashSize:.32,gapSize:.23}):new T.LineBasicMaterial(opts)
  const obj=new T.Line(new T.BufferGeometry().setFromPoints(points),m)
  if(dashes)obj.computeLineDistances()
  parent.add(obj)
  return obj
}
export function createGlobe(scene,map,world=null,label=id=>document.getElementById(id)){
  const root=new T.Group()
  scene.add(root)
  const tex=name=>world?.[name]?.value??new T.TextureLoader().load(asset(name,'earth/'+name+'.jpg'),m=>{m.wrapS=T.RepeatWrapping;m.anisotropy=4})
  const planet=new T.Mesh(new T.SphereGeometry(radius,128,72),new T.ShaderMaterial({
    uniforms:{atlas:{value:tex('world')},lights:{value:tex('lights')},u:{value:0}},
    vertexShader:worldVertex,fragmentShader:worldFragment,toneMapped:false
  }))
  planet.rotation.y=-Math.PI*1.09
  root.add(planet)
  const air=new T.Mesh(new T.SphereGeometry(radius*1.056,128,64),new T.ShaderMaterial({
    transparent:true,side:T.BackSide,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:worldVertex,fragmentShader:`varying vec3 look,n;
    void main(){
      float mu=abs(dot(normalize(n),normalize(look)));
      gl_FragColor=vec4(.073,.439,.91,.7*pow(smoothstep(.02,.325,mu),4.));
    }`
  }))
  root.add(air)
  const dots=pos.map((p,i)=>{
    const dot=new T.Mesh(new T.SphereGeometry(.21,12,8),new T.MeshBasicMaterial({color:0xffae5c,toneMapped:false}))
    dot.position.copy(p)
    root.add(dot)
    line(root,[p,p.clone().setLength(radius)],0xaddaff,.74)
    const f=flare(root,map,0xffb36e,4.1,...p.toArray())
    return {dot,f}
  })
  const links=new T.Group()
  root.add(links)
  let last='',network=null
  const particles=[]
  const arcs=[]
  for(let j=0;j<4;j++){
    const ring=new T.Group()
    ring.rotation.z=(j-1.5)*.78
    ring.rotation.x=.28+Math.sin(j*2.26)*.81
    const points=[]
    for(let i=0;i<=256;i++){
      const q=i/128*Math.PI
      points.push(vec(alt*Math.sin(q),0,alt*Math.cos(q)))
    }
    line(ring,points,0x7acfff,.28)
    const f=flare(ring,map,0xc9eeff,1.82,0,0,0)
    root.add(ring)
    arcs.push(f)
  }
  const particleGeo=new T.SphereGeometry(.086,6,6)
  const particleMat=new T.MeshBasicMaterial({color:0xdbffff,toneMapped:false})
  const tmp=vec(),sight=vec(),closest=vec()
  return function(d,t,camera,w,h){
    root.visible=d.view==='map'||d.view==='film'&&d.film<shots[0]
    if(!root.visible)return
    const s=d.map
    const op=d.dispatch
    const phase=op?op.turn*.29+(d.pulse||0)*(Math.PI*2+.29):0
    planet.material.uniforms.u.value=phase
    const stamp=[s.built.join(','),s.course?.join('.'),s.pick,s.mod,s.linked,op?.mode,op?.turn,op?.optical,op?.orders?.join('.')].join('-')
    if(last!==stamp){
      last=stamp
      network=topology(s)
      links.traverse(o=>{if(o.isLine||o.name==='Optical path'){o.geometry.dispose();o.material.dispose()}})
      links.clear();particles.length=0
      const flows=s.course?s.course.slice(1).map((to,i)=>({from:s.course[i],to,n:5,cap:7})):op?route(op).flows:network.edges.map(([from,to])=>({from,to,n:4,cap:7}))
      for(const {from:i,to:j,n,cap} of flows){
        if(!cap){
          line(links,[pos[i],pos[j]],0xff633f,.96,true);continue
        }
        if(!n){line(links,[pos[i],pos[j]],0x87b9e0,.57);continue}
        const path=new T.LineCurve3(pos[i],pos[j])
        const beam=new T.Mesh(new T.TubeGeometry(path,1,op?.044+.094*n/cap:s.linked?.094:.064,6,false),
          new T.MeshBasicMaterial({color:n===cap?0xffb576:0x71ffed,toneMapped:false}))
        beam.name='Optical path'
        links.add(beam)
        const count=op?Math.ceil(n/3):1
        for(let k=0;k<count;k++){
          const dot=new T.Mesh(particleGeo,particleMat)
          links.add(dot)
          particles.push({dot,i,j,k:k/count})
        }
      }
      if(s.course){
         const from=s.course.at(-1)
         if(from!==s.goal&&!s.course.includes(s.pick)&&visibleEdge(from,s.pick,'laser'))
            line(links,[pos[from],pos[s.pick]],0xffc18c,.85,true)
      }else if(!s.linked&&!network.win&&!s.built.includes(s.pick))for(const i of s.built){
        if(network.access(s.pick)&&network.available[s.pick]&&
          visibleEdge(i,s.pick,s.mod)){
          line(links,[pos[i],pos[s.pick]],0xffc18c,.85,true)
        }
      }
    }
    arcs.forEach((o,i)=>{
      const q=t*.14+i*1.7
      o.position.set(alt*Math.sin(q),0,alt*Math.cos(q))
    })
    particles.forEach(({dot,i,j,k},idx)=>{
      dot.position.lerpVectors(pos[i],pos[j],(t*.36+(op?i*.254+k:idx*.243)+(d.pulse||0)*3)%1)
      dot.scale.setScalar(op?1.6+1.8*Math.sin(Math.PI*(d.pulse||0)):1)
    })
    for(const [i,{dot,f}] of dots.entries()){
      const active=s.built.includes(i)
      const tint=s.course?i===s.goal?0xffac65:s.course.includes(i)?0x70efdf:i===s.pick?0xffcb7e:active?0x7ba7ee:0x738eac:active?0x52f8db:(op||network.available[i])?0xffb675:0x8cabc3
      dot.material.color.setHex(tint);f.material.color.setHex(tint)
      f.material.opacity=active||i===s.pick?.92:.37
      const el=label('site'+i)
      if(!el)continue
      tmp.copy(pos[i]).project(camera)
      sight.subVectors(camera.position,pos[i])
      const t0=Math.max(0,Math.min(1,-pos[i].dot(sight)/sight.lengthSq()))
      closest.copy(pos[i]).addScaledVector(sight,t0)
      el.hidden=closest.lengthSq()<radius*radius||tmp.z>1||Math.abs(tmp.x)>1||Math.abs(tmp.y)>1
      el.style.left=(tmp.x+1)*50+'%'
      el.style.top=(1-tmp.y)*50+'%'
    }
  }
}
