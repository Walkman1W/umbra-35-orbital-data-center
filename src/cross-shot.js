// The transfer take, inspection frame and the scheduling game use one rig.
// Flight coverage and time-of-day photography have separate clocks.
import {bearingPose,bearingSky,zeroSpace} from './vernier-shots.js'
import {vec} from './rig.js'
import {reference,dawnActuators} from './horizon.js'
import {crossTake,crossFrame,bedX,bedZ,bearingHeight} from './cross-track.js'
import {bound,rad} from './flight.js'

export const tangentCuts=[1,82,163,241,327,432,511,627]
export const tangentStill=[35,128,204,291,386,477,588,683]
export const tangentEye=k=>k.rail?tangentCuts.findLastIndex(v=>v<=Math.max(1,k.frame)):k.camera
export function tangentFrame(k,reduce=false,photo=false,d=0,tilt=0){
 const camera=tangentEye(k)
 const phase=photo?d:(k.frame-1)/720
 return {phase,...dawnActuators(phase),cross:{studio:true,camera,frame:k.frame,tilt:photo?tilt:0,rail:k.rail&&!photo,
    heads:crossTake((k.frame-1)/24),active:k.frame<337?1:0,steady:reduce,clean:k.clean}}
}
const y=vec(0,1,0)
const toWorld=p=>vec(-p.x,p.y+bearingHeight,bedZ-p.z)
const loc=(a,dx=0)=>vec(a[0]+dx,a[1],a[2])
function angled(p,az){return p.applyAxisAngle(y,az).add(vec(-bedX,0,0))}
const p0=[-3.347366,.228478,6.019632],c0=[-.068415,-.617859,.032029]
const tracks=[
 [0,[-12.62,4.61,15.77],[-11.72,3.85,15.64],[-.38,-.63,0],31],
 [-1,[-2.851,-.27,2.341],[-2.266,-.419,2.078],[-.893,-.638,.057],45],
 [1,[5.273,1.16,3.13],[4.834,1.633,4.976],[0,-.214,0],46],
 [1,[2.638,-1.257,2.511],[2.734,-.621,1.696],[.753,-1.415,.46],59],
 [-1,[-3.356,3.345,-2.74],[-4.18,2.036,-2.54],[0,-.241,0],43],
 [0,[3.726,1.233,11.726],[2.218,1.719,12.535],[.691,-.396,-1.344],35],
 null,[-1,[2.89,.248,4.889],[1.614,.292,4.031],[.491,-.038,.517],45]]
function glassShot(cross,t=.6695652){
 const az=(cross.spin??43.6)*rad
 let look=vec(...c0)
 let p=vec(...p0).addScaledVector(vec(-.734,.265,.352),1-t*115/77)
 p.sub(look).multiplyScalar(cross.scale??1.096).add(look)
 return {pos:toWorld(angled(p,az)),look:toWorld(angled(look,az)),fov:cross.fov??26.54}
}
export function crossSky(c){
 if(c.bearing)return bearingSky(c)
 if(c.studio){
   const {pos,look}=glassShot(c)
   const frame=reference(pos,look,(c.roll??.181)+c.tilt,(c.limb??.103))
   return {frame,azimuth:c.sun??-.371}
 }
 const frame=crossFrame(c.mode,c.time)
 for(const k of ['up','north','east','sun'])frame[k]=vec(...frame[k])
 return frame
}
export function crossSpace(c,w,h,clean){
 if(c.zero&&!clean)return zeroSpace(w,h)
 if(c.studio)return {dx:0,dy:clean?0:-h*(w/h<1?.048:.036),scale:clean?1:(w<962?1.174:1.112)}
 if(clean)return {dx:0,dy:0,scale:1}
 // Keep both gimbal centres clear of the deck. The rows grow with the
 // number of spacecraft. A narrow device gets a separate framing for
 // the optics so that the glass stays above the telemetry line.
 if(w>h&&(h<=550||w>=780)){
   const slim=h<=550
   const deck=slim?bound(.44*w,256,352):h<=734||w<=1000?337:bound(.298*w,350,412)
   const left=Math.max(164,w-deck-w*(slim?.021:.034))
   const band=slim?h*.665:h*.72
   return {dx:(left-w)*.5,dy:slim?-6:-.036*h,space:left,band}
 }
 const rows=c.mode+2
 const [fixed,row]=h<=611?[210,33]:h<=713?[240,41]:h<=790||w<=366?[259,44]:[312,51]
 const deck=Math.min(fixed+rows*row,h-(h<=713?149:191))
 const top=h<=611?82:h<=713?89:97
 const bottom=h-deck-(h<=713?26:41)
 const band=Math.max(73,bottom-top)
 return {dx:0,dy:.5*(top+bottom-h)+3,space:w,band,stack:true}
}
export function crossShot(c,w,h,clean=false){
 if(c.bearing)return bearingPose(c,w,h,clean)
 const id=c.camera
 const u=c.steady?.5:bound((c.frame-tangentCuts[id])/((tangentCuts[id+1]||721)-tangentCuts[id]-1))
 const framing=crossSpace(c,w,h,clean)
 const aspect=w/h,scale=framing.scale
 if(c.studio){
    let pos,look,fov
    if(id===6){
       ({pos,look,fov}=glassShot(c,u))
    }else{
       const [side,a,b,target,lens]=tracks[id],dx=side*bedX
       pos=toWorld(loc(a,dx).lerp(loc(b,dx),u));look=toWorld(loc(target,dx))
       fov=2*Math.atan(10.125/lens)/rad
    }
    if(id===6&&aspect<1.56){
       // A slight pan keeps the real solar image left of the foot in
       // portrait, without moving the planet or changing the hardware.
       const shift=.086*bound((1.56-aspect)/.636)
       const d=look.clone().sub(pos)
       look.addScaledVector(d.clone().cross(y).normalize(),-d.length()*shift)
    }
    const fit=scale*Math.max(1,(id===0||id===5?1.62:id===6?1.415:1.087)/aspect)
    return {pos,look,fov:Math.min(89,2*Math.atan(Math.tan(rad*fov*.5)*fit)/rad)}
 }
 const cam=c.camera,wide=cam===0,side=cam===2?1:-1
 const pos=toWorld(wide?vec(-2.958,3.155,14.461):vec(side*(bedX+2.666),.716,5.916))
 const look=toWorld(wide?vec(0,-.408,-.04):vec(side*bedX,-.391,.231))
 const {band=h,space=w}=framing
 const half=wide?Math.max(.338*h/band*(framing.stack?.743:1),.529*h/space):
    Math.max(.288*h/band*(framing.stack?.849:1),.313*h/space)
 return {pos,look,fov:Math.atan(Math.min(2.1,half))*2/rad}
}
