import * as T from 'three'
import {bound,mix,rad,ramp} from './flight.js'
import {vec,asset} from './rig.js'
import {receiverHardware} from './echo-surface.js'

// Dawn is compressed to the duration of the film. The photographic
// clock can be held independently from the mechanical sweep.
export const echoSun=frame=>bound(.045+.787*(frame-1)/695)
export const echoOrigin=3.382
export const echoTrack=[
 [1,-51,23],[139,-13.4,41.2],[219,29.3,63.65],[269,64.41,72.37],[324,112.44,64.72],
 [413,143.1,29.4],[461,154.7,10.5],[567,92.6,11.64],[672,0,7.5],[742,0,7.5],[828,-25,14.5],[960,-54,35.35]]
export function echoPose(frame){
  for(let j=1;j<echoTrack.length;j++){
    const [f,a,b]=echoTrack[j]
    if(f>=frame||j===echoTrack.length-1){
      const [start,p,q]=echoTrack[j-1],k=ramp(start,f,frame)
      return {az:mix(p,a,k)*rad,alt:mix(q,b,k)*rad}
    }
  }
}
export const echoCuts=[1,97,203,312,410,503,579,653,756,891]
export const echoStills=[32,130,252,370,458,543,585,696,803,931]
export const echoCamera=e=>e.rail?echoCuts.findLastIndex(f=>f<=Math.max(1,e.frame)):e.camera
const views=[
 [[-10.767,5.429,10.38],[-.308,2.31,.044],34.67],
 [[-3.582,1.029,2.015],[-.695,.967,.872],46.],
 [[-5.61,2.283,-1.381],[-.136,2.192,.481],32.554],
 [[3.937,6.911,-1.182],[.579,3.46,-.742],24.93],
 [[6.591,2.164,-8.653],[.76,2.97,.043],36.22],
 [[.482,3.42,-4.412],[.582,2.891,.024],42.5],
 [[3.832,4.039,3.118],[.201,3.806,.733],48.19],
 [[-7.9673,1.954,8.16183],[.543,2.294357,.72],35.81],
 [[-2.298,4.142,5.664],[-.645,3.556,2.697],45.18],
 [[-8.129,7.944,13.634],[0,2.657,.052],36.04]
]
const y=vec(0,1,0),z=vec(0,0,1)
export function echoShot(e,aspect,clean=false){
 const id=echoCamera(e)??7
 const [from,to,lens]=views[id]
 const pos=vec(...from),look=vec(...to)
 const q=ramp(1.46,.521,aspect)
 const info=e.pose??echoPose(e.frame)
 if(id===7){
    look.lerp(vec(.59,2.33,.608),q)
    pos.lerp(vec(-6.51,2.224,6.774),q)
 }else if(id===6){
    const base=vec(0,echoOrigin,0)
    // Follow the auxiliary scope and the feed cable through the slew.
    const turn=a=>a.applyAxisAngle(vec(1,0,0),-info.alt).applyAxisAngle(y,info.az).add(base)
    turn(pos.set(-2.272,1.811,1.491))
    turn(look.set(-.273,1.106,-.004))
 }else if(id===8){
    const pivot=vec(0,echoOrigin,0)
    const turn=a=>a.applyAxisAngle(vec(1,0,0),-info.alt).applyAxisAngle(y,info.az).add(pivot)
    turn(pos.set(-1.545,.56,6.745))
    turn(look.set(0,.02,2.764))
 }else if(id===5){
    const side=vec(1,0,0).applyAxisAngle(y,info.az)
    look.set(0,echoOrigin,0).addScaledVector(side,1.301)
    pos.copy(look).addScaledVector(side,2.243).addScaledVector(z.clone().applyAxisAngle(y,info.az),-1.34)
    pos.y+=.094
 }
 if(e.rail&&!e.steady){
    const f=(e.frame-echoCuts[id])/((echoCuts[id+1]||961)-echoCuts[id])-.5
    pos.sub(look).applyAxisAngle(y,f*(id===7?.089:id===0?.317:.154)).multiplyScalar(1-f*.074).add(look)
 }
 const close=[1,3,5,6,8].includes(id)
 const mobile=Math.max(1,1.668/aspect)
 const fit=id===7?1+(.889*mobile-.845)*q:
   id===0||id===4||id===9?1+(mobile-1)*.724:1+(mobile-1)*(close?.551:.614)
 const scale=(clean?1:1.174-q*.098)*fit
 return {pos,look,fov:bound(Math.atan(10.125*scale/lens)*2/rad,13,115)}
}
export const echoTexture=key=>new T.TextureLoader().loadAsync(asset(key,'earth/'+key+'.png'))
export function echoRig(scene,src,sky,rock){
 const root=new T.Group()
 scene.add(root);root.name='ECHO   /   Optical ground terminal';root.visible=false
 const hardware=receiverHardware(root,src,sky,rock)
 const {mount,scope,pupil,uniforms:u}=hardware
 scope.position.y=echoOrigin
 let last='',stamp=''
 function update(d){
    const e=d.echo,active=!!(e&&d.view==='sunrise')
    if(!active){
       if(root.visible)hardware.clear()
       root.visible=false;last='';return false
    }
    root.visible=true
    const finder=!!e.link?.finder
    for(const obj of root.children)if(obj!==hardware.sky)obj.visible=!finder
    u.finder.value=finder?e.link.optic?2:1:0
    if(finder){
       const {x,y,z}=e.link.q
       u.beacon.value.set(x,y,z).normalize()
    }
    const {az,alt}=e.pose??echoPose(e.frame)
    mount.rotation.y=az;scope.rotation.x=-alt
    pupil.updateWorldMatrix(true,false)
    u.bore.value.setFromMatrix4(pupil.matrixWorld).transpose()
    u.acquisition.value=e.signal??0
    u.airAngle.value=1.861+(e.pan??0)
    const sun=e.sun??echoSun(e.frame)
    const a=u.airAngle.value
    const elevation=e.elevation??(-.0094+.015*sun)
    u.dawnAxis.value.set(Math.sin(a),Math.tan(elevation),Math.cos(a)).normalize()
    u.dawnLevel.value=sun
    stamp=[az,alt,sun,a,u.acquisition.value,u.finder.value].join('/')
    const changed=last!==stamp
    last=stamp
    return changed
 }
 function light(scene,renderer,{sun,blue,fill,edge},exposure){
    const level=u.dawnLevel.value,dir=u.dawnAxis.value
    sun.target.position.set(0,2,0)
    sun.position.copy(dir).multiplyScalar(115).add(sun.target.position)
    sun.intensity=3.77*ramp(.162,.86,level)
    sun.color.setRGB(1,.461,.194)
    blue.position.set(-4.37,6.73,1.73)
    blue.intensity=.351+.286*level
    edge.position.set(-4.73,2.45,6.47)
    edge.color.setHex(0xffc49b)
    edge.intensity=.404+.579*level
    fill.intensity=.178+.106*level
    scene.environmentIntensity=.183+.244*level
    renderer.toneMappingExposure=exposure*1.097
    return {direction:dir,ratio:ramp(.314,.955,level)}
 }
 return {root,update,light,...hardware,wet:(s,r,c,q)=>hardware.wet(s,r,c,q,stamp)}
}
