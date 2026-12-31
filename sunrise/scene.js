import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {environment} from './sky.js'
import {createEarth} from './earth.js'
import {geometry,ramp,mix} from '../src/flight.js'
const $=id=>document.getElementById(id),v=(...a)=>new T.Vector3(...a),rad=Math.PI/180
const game=window.inGame||location.search.includes('game')
if(!game)$('game').hidden=true
async function start(){
 const r=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
 document.body.prepend(r.domElement)
 r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=.89
 r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
 r.shadowMap.autoUpdate=false
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(38,1,.14,1600)
 const bg=createEarth(scene,cam,r)
 scene.environment=environment(r)
 const sun=new T.DirectionalLight(0xffb46e,5)
 sun.position.set(70,33,-45)
 sun.target.position.set(0,0,-24)
 sun.castShadow=true
 sun.shadow.mapSize.set(3072,3072)
 Object.assign(sun.shadow.camera,{left:-38,right:38,top:38,bottom:-38,near:6,far:155})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.normalBias=.023;sun.shadow.bias=-.000115
 const bounce=new T.DirectionalLight(0x89bfff,1.05)
 bounce.position.set(-4,-2,3)
 const face=new T.DirectionalLight(0xdceaff,.76)
 face.position.set(1,3,4)
 scene.add(sun,sun.target,bounce,face,new T.HemisphereLight(0xb4ccff,0x5181cb,.11))
 const ctr=new OrbitControls(cam,r.domElement)
 ctr.enableDamping=true;ctr.minDistance=5;ctr.maxDistance=360;ctr.dampingFactor=.08;ctr.rotateSpeed=.52;ctr.zoomSpeed=.77
 const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:2})
 const fx=new EffectComposer(r,target)
 const bloom=new UnrealBloomPass(new T.Vector2(1,1),.34,.49,1.08)
 fx.addPass(new RenderPass(scene,cam));fx.addPass(bloom);fx.addPass(new OutputPass())
 let high=innerWidth>=650,wide=true,chosen=0,trans=null
 const shots=[
 [[24,10,25],[1,-4.6,-14],39],
 [[5.3,1.53,10.53],[0,0,-1.2],54],
 [[14,5.1,-3.7],[2.48,.21,-11.36],39],
 [[32,19,-12],[6,-1,-23],44],
 [[51,32,54],[0,-1,-25],40]]
 function pose(n,snap=false){
   chosen=n
   document.querySelectorAll('nav button').forEach((b,i)=>b.classList.toggle('on',i===n))
   const [eye,focus,fov]=shots[n],look=v(...focus),pos=v(...eye)
   const scale=wide?Math.max(.97,1.78/cam.aspect):Math.max(1,1.08/cam.aspect)
   pos.sub(look).multiplyScalar(scale).add(look)
   if(snap||matchMedia('(prefers-reduced-motion: reduce)').matches){
     trans=null;cam.position.copy(pos);ctr.target.copy(look);cam.fov=fov
     cam.updateProjectionMatrix();ctr.update();return
   }
   trans={age:0,pos,look,fov,start:cam.position.clone(),at:ctr.target.clone(),from:cam.fov}
 }
 ctr.addEventListener('start',()=>{trans=null})
 function resize(){
   const w=innerWidth,h=innerHeight
   wide=w/h>1;cam.aspect=w/h
   const px=Math.min(Math.sqrt((high?3650000:1450000)/(w*h)),high?Math.max(devicePixelRatio,1.19):1.5)
   r.setPixelRatio(px);r.setSize(w,h,false)
   fx.setPixelRatio(high?px:1);fx.setSize(high?w:1,high?h:1)
   $('quality').textContent=high?'电影':'流畅'
   pose(chosen,true)
 }
 window.addEventListener('resize',resize)
 $('quality').onclick=()=>{high=!high;resize()}
 resize()
 const file=window.orbitAssets?.station||'./umbra-dawn.glb'
 const gltf=await new GLTFLoader().loadAsync(file)
 const station=gltf.scene
 scene.add(station)
 const wings=[],fins=[],mats=new Set()
 station.traverse(o=>{
   if(/^Array\d+$/.test(o.name))wings.push(o)
   if(/^Radiator\d+$/.test(o.name))fins.push(o)
   if(!o.isMesh)return
   o.castShadow=o.receiveShadow=true
   mats.add(o.material)
 })
 for(const m of mats){
   if(m.name.includes('silicon')){
     m.roughness=.32;m.metalness=.48
     m.onBeforeCompile=s=>{
       s.vertexShader='varying vec3 panelPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n panelPos=position;')
       s.fragmentShader='varying vec3 panelPos;\n'+s.fragmentShader.replace('#include <color_fragment>',`
         #include <color_fragment>
         vec2 pv=panelPos.xz*vec2(2.63,3.);
         vec2 cell=abs(fract(pv+.5)-.5);
         vec2 spread=max(fwidth(pv),vec2(.0001));
         float grid=1.-smoothstep(.0,.78,min(cell.x/spread.x,cell.y/spread.y));
         float small=1.-smoothstep(.0,.47,abs(fract(pv.x*4.+.5)-.5)/(spread.x*4.));
         diffuseColor.rgb=vec3(.008,.025,.085)*(1.+.21*sin(floor(pv.x)*14.7+floor(pv.y)*2.29));
         diffuseColor.rgb+=(grid*vec3(.075,.106,.137)+small*vec3(.019,.026,.041))*(1.-smoothstep(.08,.64,max(spread.x,spread.y)));
       `)
     }
   }
   if(/Ceramic|Thermal enamel|Frost/.test(m.name)){
     m.onBeforeCompile=s=>{
       s.vertexShader='varying vec3 plating;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n plating=position;')
       s.fragmentShader='varying vec3 plating;\n'+s.fragmentShader.replace('#include <color_fragment>',`
       #include <color_fragment>
       vec3 q=fract(floor(plating*13.7)*vec3(.131,.173,.157));
       float patina=fract(dot(q,q.yzx+37.2));
       float grime=.036*patina+.065*sin(plating.x*4.+plating.z*18.)*sin(plating.y*3.+plating.x*2.);
       diffuseColor.rgb*=.81-grime;
       `)
     }
     m.customProgramCacheKey=()=> 'coated'
   }
   if(m.name.includes('amber'))m.emissiveIntensity=5.5
   if(m.name.includes('Kapton')){m.roughness=.28;m.metalness=.74}
 }
 if(wings.length!==14||fins.length!==12)throw Error('未找到全部转轴')
 for(const o of wings)o.userData.neutral=o.quaternion.clone()
 const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=128
 const c=glowCanvas.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64)
 for(const [x,a] of [[0,1],[.06,.65],[.2,.16],[.56,.034],[1,0]])g.addColorStop(x,'rgba(255,255,255,'+a+')')
 c.fillStyle=g;c.fillRect(0,0,128,128)
 const tex=new T.CanvasTexture(glowCanvas)
 function flare(parent,x,y,z,color,size){
   const l=new T.Sprite(new T.SpriteMaterial({color,map:tex,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
   l.position.set(x,y,z);l.scale.setScalar(size);parent.add(l)
   return l
 }
 const beacons=wings.map(o=>flare(o,18.38,.09,2.82,0x61cbff,2.23))
 for(let j=0;j<8;j++){
   const a=j*Math.PI*.25-.027
   flare(station,3.02*Math.cos(a),3.02*Math.sin(a),-.41,0xff841e,1.32)
 }
 for(let j of [6.95,22,44,55])flare(station,0,6.23,-j,0x80dcff,.95)
 let roll=0,shade=54,tuning=false,clock=0,last=performance.now(),running=false,settle=0
 function adjust(){
   const a=geometry({pv:1,fin:1,yaw:25,roll:+$('roll').value,shade:+$('shade').value})
   $('rt').textContent=$('roll').value+'°';$('st').textContent=$('shade').value+'°'
   $('metrics').innerHTML='发电　'+a.p.toFixed(1)+' / 227 kW<br>排热　'+a.cooling.toFixed(1)+' / 140 kW'
   $('metrics').style.color=a.ready?'#82ffda':'#ffbc7b'
   $('lock').disabled=!a.ready
 }
 for(const id of ['roll','shade'])$(id).oninput=adjust
 function toggle(){
   tuning=!tuning;$('day').disabled=tuning;document.body.classList.toggle('tuning',tuning)
   $('challenge').hidden=!tuning;$('mission').textContent=tuning?'退出校准':'校准翼面'
   if(tuning){running=false;$('day').value=1000;pose(4);adjust()}
   else pose(0)
 }
 $('mission').onclick=toggle
 $('lock').onclick=()=>{
   const params=new URLSearchParams({roll:$('roll').value,shade:$('shade').value})
   if(game){location.href='./game.html?'+params+'#calibrated';return}
   settle=1;toggle();$('toast').textContent='母线已接通　·　姿态锁定'
   setTimeout(()=>$('toast').textContent='',3800)
 }
 $('day').oninput=()=>{running=false}
 $('play').onclick=()=>{
   running=!running;accum=0
   if(running){if(tuning)toggle();$('day').value=0;pose(0)}
 }
 document.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>pose(i))
 function clean(){const yes=document.body.classList.toggle('clean');$('hide').hidden=!yes}
 $('hide').onclick=$('photo').onclick=clean
 $('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()
 document.addEventListener('keydown',e=>{
   if(e.key==='h'||e.key==='H'||e.key==='Escape'&&!$('hide').hidden)clean()
   if(+e.key>=1&&+e.key<=5)pose(+e.key-1)
   if(e.code==='Space'&&e.target===document.body){e.preventDefault();$('play').click()}
 })
 let tick=0,accum=0
 function loop(now){
   const dt=Math.min(.12,(now-last)/1000);last=now
   clock+=dt
   if(running){accum+=dt*1000/18;$('day').value=Math.min(1000,accum);if(+$('day').value>=1000)running=false}
   const d=+$('day').value/1000
   const lit=ramp(.4,.89,d)
   const desired=tuning||settle?+$('roll').value:mix(-8,4,lit)
   const reject=tuning||settle?+$('shade').value:62
   if(Math.abs(roll-desired)+Math.abs(shade-reject)>.008||!tick){
     const k=1-Math.exp(-dt*6)
     roll=mix(roll,desired,k);shade=mix(shade,reject,k)
     for(const o of wings)o.quaternion.setFromAxisAngle(v(0,0,1),roll*rad).multiply(o.userData.neutral)
     for(const o of fins)o.rotation.z=Math.sign(o.position.x)*(shade-90)*rad
     r.shadowMap.needsUpdate=true
   }
   if(trans){
     trans.age+=dt
     const u=ramp(0,1.33,trans.age)
     ctr.target.lerpVectors(trans.at,trans.look,u)
     cam.position.lerpVectors(trans.start,trans.pos,u)
     cam.fov=mix(trans.from,trans.fov,u);cam.updateProjectionMatrix()
     if(u===1)trans=null
   }
   ctr.update()
   beacons.forEach((b,i)=>b.material.opacity=.3+.7*Math.cos(clock*2.4+i*.4)**10)
   scene.environmentIntensity=.115+.31*lit
   sun.intensity=lit*6.1;face.intensity=.13+.36*lit;bounce.intensity=.34+.41*lit
   bg(clock,d,{roll:-.113,level:wide?-.34:-.125,x:cam.aspect*.7,sun:1.54*lit})
   if(high)fx.render();else r.render(scene,cam)
   if(tick++%3===0){
     $('time').textContent='T '+(d<.56?'−':'+')+' '+Math.abs(18*(d-.56)).toFixed(1)+' s'
     $('phase').textContent=d<.39?'地影':d<.62?'晨曦':d<.97?'日出':'日照'
     $('play').textContent=running?'定格日出':'重播日出'
   }
   if(tick===2)$('loader').remove()
   requestAnimationFrame(loop)
 }
 requestAnimationFrame(loop)
}
start().catch(e=>{console.error(e);$('loader').textContent='载入失败 · 请使用支持 WebGL 2 的浏览器打开'})



