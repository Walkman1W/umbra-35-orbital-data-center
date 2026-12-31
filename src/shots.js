import {vec} from './rig.js'
import {tideShot} from './tide-rig.js'
import {rad,mix,ramp,bound} from './flight.js'
import {nose} from './firstlight.js'
import {reference,sunlight} from './horizon.js'
export const meridianTracks=[
  {lon:121.067,lat:22.375,name:['海岸灯火','Coast lights']},
  {lon:117.72,lat:15.25,name:['风暴云墙','Storm wall']},
  {lon:123.51,lat:19.63,name:['西太平洋','Open ocean']}
]
export const dawnCameras=['vista','collar','compute','solar','thermal','wide','network','imager','meridian']
const angles={
  vista:[[21.77,10.502,20.456],[4.968,-2.536,-11.76],35.176],
  collar:[[4.84,1.18,8.46],[1.04,-.29,-1.52],51],
  compute:[[10.93,3.75,-2.85],[2.89,.017,-13.69],41],
  solar:[[26.8,5.34,-2.4],[11.66,-.18,-17.79],43],
  thermal:[[10.2,-7.34,2.52],[2.774,-4.601,-10.989],43],
  network:[[5.826,2.36,-70.96],[.69,.065,-60.87],36.91],
  relay:[[1.41,1.67,-74.46],[0,-.162,-60.54],33.4],
  wide:[[51.6,31.3,58.64],[.04,-2.18,-25.64],38],
  home:[[-46,22.6,45.51],[0,-1.46,-24.75],38]
}
export function dawnShot(key,aspect,play=null,rolled=false,registered=false){
  if(key==='meridian')return meridianShot(aspect)
  if(key==='imager')return tideShot(aspect,'imager',{},play??.805)
  const [cam,look,fov]=angles[key]||angles.vista
  const c=vec(...look),p=vec(...cam)
  const portrait=aspect<1
  let ratio=key==='home'?Math.max(1.31,1.34/aspect):key==='wide'?Math.max(.96,1.21/aspect):
    key==='vista'?Math.max(1,1.782/aspect):key==='relay'?Math.max(1.21,1.603/aspect):key==='network'?Math.max(1,1.73/aspect):Math.max(.98,1.065/aspect)
  if(aspect<1.14&&key==='vista'){
    const q=ramp(.486,1.14,aspect)
    p.lerpVectors(vec(15.86,28.3,22.82),p,q)
    c.lerpVectors(vec(3.65,-1.78,-14.3),c,q)
    ratio=mix(1.23,1.782,ramp(.405,1.06,aspect))/aspect
  }
  if(key==='home'&&portrait){
    p.set(-46.21,30.71,60.89);c.set(0,-2.7,-26.2)
  }
  if(play!=null&&key==='vista'){
    // Continuous rail move, easing to the reference composition at sunrise.
    const d=1-ramp(-.11,.94,play)
    p.x+=1.49*d;p.y+=.78*d;p.z+=3.82*d
    c.x+=.74*d;c.z-=1.94*d;c.y+=.43*d
  }
  // The new flight hardware projects 1.2 m beyond the original art
  // rig. Re-aim the camera only. Keep the solar frame independent of it.
  const shift=rolled&&key==='vista'?ramp(.91,1.67,aspect):0
  p.x+=.47*shift;c.x+=1.52*shift
  p.sub(c).multiplyScalar(ratio).add(c)
  p.z+=nose;c.z+=nose
  const blend=registered&&rolled&&key==='vista'?ramp(1.49,1.775,aspect):0
  if(blend){
    // Plate 14. Dolly and tighten the pinhole on broad formats. The
    // foreground and the Sun never move with the photographer.
    const d=play==null?0:1-ramp(-.11,.94,play)
    p.lerp(vec(23.8309125+1.49*d,12.6141068+.78*d,58.9599596+3.82*d),blend)
    c.lerp(vec(5.69408755+.74*d,-2.00274685+.43*d,18.9815685-1.94*d),blend)
  }
  return {pos:p,look:c,fov:mix(fov+.974*shift,29.672005,blend)}
}
export function dawnFrame(home,aspect,tilt=0){
  const {pos,look,fov}=dawnShot(home?'home':'vista',aspect)
  const tall=aspect<1
  const pitch=home?(tall?.008:.051):mix(.115,.081,ramp(.46,.994,aspect))
  return {frame:reference(pos,look,tilt+(home?.157:-.044),pitch),azimuth:
    (home?-.128:.216)*Math.min(1.878,aspect)}
}

// Plate 35. Solve the pitch and heading of a rectilinear lens so the
// fixed solar vector lands in the chosen film gate. The view stays fixed
// during the pass. Only the Earth and Sun evolve.
export function meridianShot(aspect,angle=null){
  const {frame,azimuth}=dawnFrame(false,aspect)
  const sun=sunlight(frame,azimuth,.738)
  const {atan2,cos,sin,hypot,asin,sqrt,tan}=Math
  const t=ramp(.54,1.48,aspect)
  const fov=angle??mix(57.5,34.16,t)
  const x=tan(fov*rad/2)*aspect*mix(.406,.586,t)
  const y=tan(fov*rad/2)*mix(.344,.63,t)
  const pitch=asin(bound(sun.y*sqrt(1+x*x+y*y)/hypot(1,y),-1,1))-Math.atan(y)
  const heading=atan2(sun.x,sun.z)+atan2(x,cos(pitch)-y*sin(pitch))
  const dir=vec(cos(pitch)*sin(heading),sin(pitch),cos(pitch)*cos(heading))
  const pos=vec(-38.7,-45.6,-79.11)
  return {pos,look:pos.clone().addScaledVector(dir,21.37),fov}
}

export function meridianZoom(fov,range){
 return bound(2/rad*Math.atan(Math.tan(fov*rad/2)*range/21.37),8.5,86)
}
// Flight station only. The deck, the service cameras and even the
// outline lamps are contained inside a 84 x 60 x 120 m envelope.
// The maximum z in front of the camera comes from the support corner.
export function behindStation(cam){
 const t=cam.matrixWorldInverse.elements
 return t[14]-42*Math.abs(t[2])-30*Math.abs(t[6])-60*Math.abs(t[10])>.125
}
// Three physical camera moves. Evaluating an absolute time (also on scrub)
// keeps the in-game rail and the exported short on exactly the same path.
export const dawnCuts=[5.75,12.25]
export function dawnReel(phase,aspect=16/9,rolled=false){
  const sec=bound(phase)*30
  let pos,look,fov,key
  const glide=u=>.58*u+.42*ramp(0,1,u)
  if(sec<dawnCuts[0]){
    key='collar'
    const t=glide(sec/dawnCuts[0])
    pos=vec(mix(.63,5.37,t),mix(-.27,1.24,t),mix(2.63,9.76,t))
    look=vec(mix(-.031,.682,t),mix(-.145,-.39,t),mix(-5.73,-1.78,t))
    fov=mix(44.6,49.4,t)
    pos.sub(look).multiplyScalar(Math.max(1,.687/aspect)).add(look)
  }else if(sec<dawnCuts[1]){
    key='compute'
    const t=glide((sec-dawnCuts[0])/(dawnCuts[1]-dawnCuts[0]))
    pos=vec(mix(9.72,12.89,t),mix(3.43,4.98,t),mix(-2.63,-14.18,t))
    look=vec(mix(2.43,3.28,t),mix(.27,.17,t),mix(-10.98,-24.96,t))
    fov=mix(43.4,39.5,t)
    pos.sub(look).multiplyScalar(Math.max(1,.808/aspect)).add(look)
  }else{
    key='vista'
    const t=glide((sec-dawnCuts[1])/(30-dawnCuts[1]))
    const end=dawnShot('vista',aspect,null,rolled)
    const q=Math.min(1,aspect/1.34)
    const p=vec(5.52*q,1.16,7.09).multiplyScalar(1.04-t)
    const c=vec(1.44*q,.89,-2.43).multiplyScalar(1.04-t)
    return {pos:end.pos.add(p),look:end.look.add(c),fov:mix(34.22,35.37,t)+end.fov-35.176,key}
  }
  pos.z+=nose;look.z+=nose
  return {pos,look,fov,key}
}

// A straight push from the berthing port to the rear deck crosses the bus.
// Sweep a camera corridor around a conservative hull, both solar blankets,
// the tips of the heat pipes and the two moving telescopes. Work in metres.
export function clearOfStation(p){
  const x=Math.abs(p.x),y=p.y,z=p.z
  if(x<2.74&&z>21.72&&z<26.81&&y< -3&&y> -10.97)return false
  if(z>32.45||z< -31.54)return true
  if(x<6.23){
    if(z>26.5)return Math.hypot(x,y)>5.35
    if(z< -26.5)return y>3.91||y< -3.75
    if(y<7.07&&y> -8.87)return false
  }
  if(z< -23.85||z>27.9)return true
  if(x<9.83&&y< -1.79&&y> -9.97)return false
  if(x<24.32&&y> -2.15&&y<1.05+.218*Math.max(0,x-4.97))return false
  return true
}
export function frameAlong(flight,t,eye,target){
  eye.lerpVectors(flight.from,flight.to,t)
  target.lerpVectors(flight.start,flight.c,t)
  if(flight.bow)eye.addScaledVector(flight.bow,4*t*(1-t))
}
export function planTransfer(flight){
  const a=flight.from,b=flight.to,dist=a.distanceTo(b)
  if(!clearOfStation(a)||!clearOfStation(b))return false
  const below=a.y< -2||b.y< -2
  const left=a.x+b.x<0?-1:1
  const eye=vec(),target=vec()
  const samples=Math.ceil(dist*2)+60
  const choices=[[0,0,0],[0,4,0],[0,9,0],[5,10,0],[8,13,0],[8,17,0],
    [14,20,0],[9,25,0],[22,18,0],[28,0,0],[13,18,10],[14,19,-10],[23,30,10],[23,30,-10],[9,21,18],[12,25,24],[9,33,28],[23,34,36]]
  const through=(x,y,z)=>{
    flight.bow=vec(left*x,y,z)
    for(let i=0;i<=samples;i++){
      const t=i/samples
      frameAlong(flight,t,eye,target)
      if(!clearOfStation(eye)||eye.distanceToSquared(target)<3.6||
        Math.hypot(eye.x-target.x,eye.z-target.z)<1.38)return false
    }
    return true
  }
  for(const [x,y,z] of choices){
    if(through(x,below?-y:y,z)||y>0&&through(x,below?y:-y,z)){
      flight.duration=bound(1.02+(dist+flight.bow.length()*.88)/87,1.02,2.32)
      return true
    }
  }
  flight.bow=null
  return false
}
