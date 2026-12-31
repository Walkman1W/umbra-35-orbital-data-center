import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createStation } from './station.js'
import { createEarth } from './earth.js'

const v=(x,y,z)=>new T.Vector3(x,y,z)
const ease=(a,b,k)=>a+(b-a)*k
export function mountScene(host, read, select) {
 const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'})
 const canvas=renderer.domElement
 canvas.setAttribute('aria-label','3D · UMBRA 35')
 host.appendChild(canvas)
 renderer.setClearColor(0x030712)
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=1.05
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.2,30000)
 const earth=createEarth(scene,camera,renderer)
 const effect=new T.PMREMGenerator(renderer), env=new RoomEnvironment()
 scene.environment=effect.fromScene(env,.035).texture
 effect.dispose();env.dispose()
 const sun=new T.DirectionalLight(0xffedd4,3.6)
 sun.position.set(34,93.5,-20.4)
 sun.castShadow=true
 const extent=45
 Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,near:8,far:180})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.mapSize.set(innerWidth<720?1024:2048,innerWidth<720?1024:2048)
 sun.shadow.bias=-.00012;sun.shadow.normalBias=.028
 const rim=new T.DirectionalLight(0x95ccff,1.4)
 rim.position.set(-7,-3,4)
 const glint=new T.DirectionalLight(0xffb877,.75)
 glint.position.set(-8,2,-7)
 const fill=new T.HemisphereLight(0xb8d4ff,0x789bd3,.42)
 scene.add(sun,rim,glint,fill)
 const sat=createStation()
 scene.add(sat.root)
 const controls=new OrbitControls(camera,canvas)
 controls.enablePan=false; controls.enableDamping=true;controls.dampingFactor=.09
 controls.rotateSpeed=.68;controls.minDistance=9;controls.maxDistance=360
 controls.zoomSpeed=.75
 let x=0,y=0,w=0,h=0,flight,prev=performance.now(),start=prev,light=1,auto=true
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
 let goalX=0,goalY=0
 const aim=(instant=false)=>{
    const {focus,view}=read()
    const mobile=(w<800||w/h<=1) && !(h<=550 && w>h)
    const home=view==='home', free=view==='tour', side=!home&&!free
    const panelW=side?(h<=550?w*.49:Math.min(385,w*.39)+Math.min(86,w*.043)):0
    goalX=mobile?0:home?w*.143:side?-panelW*.485:0
    goalY=mobile?(home?-.176:side?-.246:-.082)*h:home?-h*.022:free?-h*.04:-h*.045
    let width=mobile?w*.934:home?w*.636:side?(w-panelW)*.93:w*.85
    let height=mobile?(home?.418:side?.37:.55)*h:(side?.65:free?.67:.748)*h
    const specs={
      overview:[[-48,46,67],[0,-1,0],73,58],
      solar:[[-8,40,34],[0,0,-12],60,40],
      thermal:[[-19,10,17],[0,0,21],25,19],
      compute:[[-18,8,8],[0,.2,4],23,13]
    }
    const [dir,pivot,sizeX,sizeY]=specs[focus]||specs.overview
    const radius=Math.max(sizeX/width,sizeY/height)*h/(2*Math.tan(camera.fov*Math.PI/360))
    const c=v(...pivot),to=v(...dir).setLength(radius).add(c)
    flight={c,to,from:camera.position.clone(),look:controls.target.clone(),time:performance.now(),duration:instant||reduce?0:950}
    auto=home
    if(!flight.duration){camera.position.copy(to);controls.target.copy(c);x=goalX;y=goalY;flight=null}
 }
 const resize=()=>{
    w=host.clientWidth;h=host.clientHeight
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.75,Math.sqrt(3200000/(w*h))))
    renderer.setSize(w,h,false);camera.aspect=w/h
    aim(true);camera.updateProjectionMatrix()
 }
 resize();window.addEventListener('resize',resize)
 const ray=new T.Raycaster()
 let press=null
 controls.addEventListener('start',()=>{flight=null;auto=false})
 canvas.addEventListener('pointerdown',e=>press=[e.clientX,e.clientY])
 canvas.addEventListener('pointerup',e=>{
   if(!press||Math.hypot(e.clientX-press[0],e.clientY-press[1])>4||read().view==='run')return
   press=null
   ray.setFromCamera(new T.Vector2(e.clientX/w*2-1,-e.clientY/h*2+1),camera)
   const hit=ray.intersectObject(sat.root,true).find(i=>i.object.userData.system)
   if(hit)select(hit.object.userData.system)
 })
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();document.body.classList.add('flat')})
 canvas.addEventListener('webglcontextrestored',()=>document.body.classList.remove('flat'))
 let time=0
 function render(now){
    const data=read()
    const dt=Math.min(.1,(now-prev)/1000);prev=now
    if(!reduce||data.view==='run')time+=dt
    const k=reduce?1:1-Math.exp(-dt*6.2)
    x=ease(x,goalX,k);y=ease(y,goalY,k)
    camera.setViewOffset(w,h,-x,-y,w,h)
    if(flight){
      let u=T.MathUtils.clamp((now-flight.time)/flight.duration,0,1)
      u=u*u*(3-2*u)
      controls.target.lerpVectors(flight.look,flight.c,u)
      camera.position.lerpVectors(flight.from,flight.to,u)
      if(u>=1)flight=null
    }else if(auto&&!reduce){
      const phi=-.62+.115*Math.sin(time*.115)
      const r=Math.hypot(camera.position.x,camera.position.z)
      camera.position.x=Math.sin(phi)*r;camera.position.z=Math.cos(phi)*r
    }
    controls.update()
    light=ease(light,data.day,k*.67)
    sun.intensity=3.6*light; rim.intensity=.74+.76*light;glint.intensity=.04+.84*light
    fill.intensity=.26+.19*light; scene.environmentIntensity=.22+.31*light
    sat.update(time,{...data,sunlit:data.day,day:light,load:data.load/100})
    earth(time,light)
    renderer.render(scene,camera)
 }
 render(start)
 return {aim,render,zoom(factor){flight=null;auto=false;camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target);controls.update()}}
}
