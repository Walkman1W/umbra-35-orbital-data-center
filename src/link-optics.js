// A wide finder is bolted to the two-axis head. After capture, the fine
// tracker centres a long-field view on the selected spacecraft. This uses
// the actual KITE meshes. Render in a nearby coordinate frame rather than
// multiplying 600,000 m translations in a single-precision vertex shader.
import * as T from 'three'
import {vec} from './rig.js'
import {bound,rad,ramp} from './flight.js'
import {site,latitude,unit,sunrise,dawnAt} from './passes.js'
import {kiteMotion,kitePivots} from './kite-rig.js'
import {moving} from './link-actions.js'
import {status,finished} from './downlink.js'
const axis=vec(0,Math.sin(latitude),-Math.cos(latitude))
export const telescopeDistance=2100
export const guideAngle=46*rad
export const field=52e-6
// Measure the reserved HUD area only on a change of mode or viewport.
// An English tip can occupy two lines and each service has 2–4 targets.
// The same circular gate drives both the overlay and the 3D camera.
export function receiverGate(stage,w,h){
 if(!stage)return null
 const frame=stage.getBoundingClientRect()
 const read=sel=>stage.querySelector(sel).getBoundingClientRect()
 const deck=read('.rxDeck'),footer=read('footer'),head=read('header'),buttons=read('.rxView')
 const last=stage.querySelector('.rxView button:last-child').getBoundingClientRect()
 const phone=w<=h
 const width=phone?w:deck.left-frame.left
 const lower=footer.top-frame.top
 const upper=(last.right-frame.left>width*.245?buttons.bottom:Math.min(buttons.top,head.top))-frame.top
 return {width,lower,upper}
}
export function linkLayout(w,h,clean=false,gate=null){
 if(clean)return {dx:0,dy:0,room:1}
 const phone=w<=h
 if(gate&&gate.width>0){
   const gap=phone?4:h>540?14:5
   const space=gate.lower-gate.upper-2*gap
   const dx=phone?0:gate.width*.517-w*.5
   const dy=(gate.lower+gate.upper-h)*.5
   return {dx,dy,room:Math.max(64,Math.min(space,gate.width*(phone?.937:.869),h*.82))/h}
 }
 if(phone){
   const bottom=h<630?313:h<770?356:401
   return {dx:0,dy:(96-bottom)*.5,room:Math.min(.64,w/h*.93,Math.max(.205,1-(bottom+110)/h))}
 }
 const low=h<=520
 const panel=low?Math.min(w*.44,348):Math.min(398,Math.max(310,w*.297))
 return {dx:-(panel+16)*.5,dy:low?.013*h:-.01*h,room:Math.min(low?.665:.757,(w-panel-32)/h*.797)}
}
export function linkShot(e,w,h,clean=false,layout=null){
 const {q,optic,finder,still}=e.link
 const {room}=layout||linkLayout(w,h,clean)
 const alt=e.pose.alt,az=e.pose.az
 if(optic){
    // A 52 microradian reticle, at scale. Field width comes from the
    // simulated slant range. Stabilisation is a game abstraction.
    const width=q.range*1000*field
    const fov=2*Math.atan(.5*width/(room*telescopeDistance))/rad
    const pos=vec(q.x,q.y,q.z).normalize().multiplyScalar(-telescopeDistance)
    return {pos,look:vec(),fov}
 }
 if(finder){
    const normal=vec(...unit(az,alt))
    const pos=vec(0,3.382,0).addScaledVector(normal,3.12)
    return {pos,look:pos.clone().addScaledVector(normal,12),
       fov:Math.min(133,2*Math.atan(Math.tan(guideAngle*.5)/room)/rad)}
 }
 const profile=ramp(.19,1.28,alt)
 const angle=still?-.763:az-.862-.123*profile
 const dist=still?11.455:10.416+.713*profile
 const pos=vec(Math.sin(angle)*dist,1.775+profile*.544,Math.cos(angle)*dist)
 const look=vec(0,2.375+.693*profile,0)
 if(!still)look.addScaledVector(vec(Math.sin(az),0,Math.cos(az)),.427*(1-profile))
 const scale=(still?6.56:5.602+1.44*profile)/room
 return {pos,look,fov:Math.min(122,Math.atan(scale*.5/dist)*2/rad)}
}
// Entries are angles relative to the finder crosshair, in reticle radii.
// Project to the rim if a target is behind or just outside the field.
export function finderDelta(s,p){
 const d=p.az-s.az,c=Math.cos(p.alt),sa=Math.sin(s.alt),ca=Math.cos(s.alt)
 const u=-Math.sin(d)*c,v=ca*Math.sin(p.alt)-sa*c*Math.cos(d)
 const forward=sa*Math.sin(p.alt)+ca*c*Math.cos(d)
 const r=Math.hypot(u,v),k=Math.tan(guideAngle*.5)
 const edge=forward<=0||r>k*forward*.92
 const scale=edge?.92/Math.max(1e-10,r):1/(k*forward)
 return {u:u*scale,v:-v*scale,edge}
}
// Attitude law. Sun, target and station remain in one plane. Let the
// optical heads carry the last few degrees and the blanket rotate about
// its own trunnion. This is not a commanded body manoeuvre for a real bus.
export function targetRig(q,solar,seconds){
 const home=vec(-q.x,-q.y,-q.z).normalize()
 const east=solar.clone().cross(home).normalize()
 const above=home.clone().cross(east).normalize()
 const bend=(19.4+3.1*Math.sin(seconds*.0263))*rad
 const bodyY=above.clone().multiplyScalar(Math.cos(bend)).addScaledVector(home,Math.sin(bend))
 const bodyZ=home.clone().multiplyScalar(Math.cos(bend)).addScaledVector(above,-Math.sin(bend))
 const basis=new T.Matrix4().makeBasis(east,bodyY,bodyZ)
 const rotation=new T.Quaternion().setFromRotationMatrix(basis)
 const aim=bound(Math.atan2(bodyZ.dot(solar),bodyY.dot(solar)),-85*rad,85*rad)
 const back=rotation.clone().invert()
 const station=home.clone().multiplyScalar(q.range*1000).applyQuaternion(back)
 const pose=kiteMotion(588)
 for(const [i,v] of pose.entries()){
    const dir=station.clone().sub(kitePivots[i]).normalize()
    v.az=Math.atan2(dir.x,dir.z)
    v.tilt=Math.asin(dir.y)
    v.aim=aim
    // Give each two-sided thermal vane its own signed crank setting.
    // Bounded gradient step away from the solar incidence maximum.
    // The two bays on the same side stay clear of each other.
    const localY=bodyY.dot(solar),localZ=bodyZ.dot(solar)
    const c=Math.cos(v.cant)*(i===0?-1:1)
    const beta=-21*rad*Math.tanh(4*c*localY*localZ)
    v.sweep=[beta,beta]
 }
 return {frame:588,solo:true,clean:false,pose,rotation}
}
export function targetSky(e,sun){
 const q=e.link.q
 const up=vec(q.x,q.y+site,q.z).normalize()
 const east=axis.clone().cross(up).normalize()
 const north=up.clone().cross(east).normalize()
 return {up,east,north,sun,latitude:Math.asin(axis.dot(up))/rad,
   longitude:146.1+Math.atan2(up.x,up.y*Math.cos(latitude)+up.z*Math.sin(latitude))/rad}
}
export function linkFrame(c,reduce){
 const s=c.s,q=status(s),id=s.id
 const {sun,pan,elevation}=dawnAt(s.mode,q.now)
 const finder=c.finder&&!finished(s)
 const optic=finder&&s.lock
 const pose=moving(c)
 const link={q,id,finder,optic,still:reduce,mode:s.mode}
 const echo={frame:696,rail:false,camera:7,clean:false,steady:reduce,follow:finder||!c.free,
    pose,sun,pan,elevation,link,signal:q.type==='rx'?1:s.lock?.45:0}
 const data={phase:.63+.26*sun,echo,day:sun}
 if(optic)data.kite=targetRig(q,vec(...sunrise(q.now-s.noon)),q.now)
 return data
}
