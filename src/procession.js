// Procession · plate 29. Metres in the local free-flight frame.
// The orbit map owns actual link distances. These separated copies are a
// compressed ceremonial flyby, with one place per station actually built.
import * as T from 'three'
import {vec} from './rig.js'
import {bound,mix,ramp,rad} from './flight.js'
import {reference,solarDisc} from './horizon.js'
import {dawnShot} from './shots.js'
const UP=vec(0,1,0),ONE=vec(1,1,1)
const basis=(eye,target,up=UP)=>new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(eye,target,up))
const close=vec(13.508354,10.386353,40.851617)
const relative=basis(close,vec(-7.648914,-9.628921,12.510126),vec(-.357761,.867514,-.345581)).invert()
const wide=[
 [.804,.304,211],[.869,.35,394],[.91,.387,661],[.942,.412,948],[.962,.429,1544],
 [.54,.094,502],[.487,.118,817],[.454,.134,1226],[.435,.147,1680]
]
const tall=[
 [.241,.406,206],[.357,.423,340],[.435,.436,488],[.498,.445,712],[.551,.45,934],
 [.595,.453,1216],[.653,.458,1468],[.723,.459,1733],[.805,.461,1916]
]
let cached
export function procession(aspect){
 if(cached?.aspect===aspect)return cached
 const narrow=ramp(16/9,.67,aspect)
 const squeeze=ramp(.82,.38,aspect)
 const height=Math.tan(.5*40.259885*rad)
 const span=height*Math.min(1.85,Math.max(1,1.775/aspect))
 const fov=2*Math.atan(span)/rad
 const normal=vec(32.455519,13.229852,57.037505).sub(vec(.25309,-2.164527,.444782)).normalize()
 const right=UP.clone().cross(normal).normalize()
 const up=normal.clone().cross(right).normalize()
 const dist=66.908292*Math.max(1,1.775/aspect/1.85)*(1+.115*narrow)
 const look=vec(.25309,-2.164527,.444782).addScaledVector(up,(.141*narrow+.066*squeeze)*dist*2*span)
 const pos=look.clone().addScaledVector(normal,dist)
 const attitude=basis(pos,look).multiply(relative)
 const lead=close.clone().applyQuaternion(attitude).negate()
 const aim=(u,v,d)=>pos.clone().addScaledVector(normal,-d)
   .addScaledVector(right,(u-.5)*2*span*d*aspect).addScaledVector(up,(.5-v)*2*span*d)
 const z=40.638422*Math.max(1,1.78/aspect/1.85)*(1-.248*narrow)
 const h=bound((aspect-1.778)/1.2)
 const leader=aim(.773-.239*narrow,.166+.093*narrow,z)
 // At the reference gate the physical pinhole transform determines
 // the exact offset. Blend the same ray continuously through split views.
 leader.lerp(pos.clone().add(lead),ramp(1.26,16/9,aspect))
 // On narrow gates rotate the relay train about the local viewing axis.
 // Keep the cells, optics and their mounting geometry as one rigid unit.
 const turn=rad*(-53*ramp(.92,.45,aspect))
 if(turn)attitude.premultiply(new T.Quaternion().setFromAxisAngle(normal,turn))
 const places=[{position:leader,attitude}]
 for(const [i,[x,y,d]] of wide.entries()){
   const [a,b,e]=tall[i]
   const u=mix(x,a,narrow),v=mix(y,b,narrow)
   const depth=mix(d,e,narrow)*Math.min(1.23,Math.max(.84,1.18/aspect/1.72))
   const position=aim(.5+(u-.5)*(1-h*.287),v,depth)
   const q=attitude.clone().multiply(new T.Quaternion().setFromEuler(
      new T.Euler(-.061-.049*i,.17+.033*i,-.092-.23*Math.sin(.78*i),'YXZ')))
   places.push({position,attitude:q})
 }
 const frame=reference(pos,look,mix(-.121,-.174,narrow),mix(.152,.092,narrow))
 const azimuth=mix(.528,Math.min(.433,.465*aspect),narrow)
 cached={aspect,pos,look,fov,places,frame,azimuth,normal,right,up,narrow}
 return cached
}
export function stationAngles(phase){
 const k=bound(phase)
 return {tilt:1.95+2.312*k,portTrim:-12.38-4.51*k,shade:79.01-6.34*k}
}
export function matrixAt(p,out=new T.Matrix4()){
 return out.compose(p.position,p.attitude,ONE)
}
export function processionShot(t,aspect){
 const layout=procession(aspect)
 const {pos,look,fov,frame,azimuth,normal,right,up,narrow}=layout
 const k=1-ramp(16.52,28.37,t)
 const phase=bound((t-15.11)/15.64)
 const origin=pos.clone().addScaledVector(normal,-16.51*k).addScaledVector(right,-8.2*k).addScaledVector(up,.7*k)
 const aim=look.clone().addScaledVector(right,-9.54*k).addScaledVector(up,-k*(4.07+narrow*3.13))
 return {pos:origin,look:aim,fov:fov-k*(2.43-.89*narrow),phase,day:solarDisc(phase),
   layout,celestial:{frame,azimuth},gears:stationAngles(phase)}
}
export function preludeShot(t,aspect){
 const {frame,azimuth}=procession(aspect)
 const phase=.042+.14*ramp(5.55,17.3,t)
 const optics=t<11.23,k=optics?ramp(4.75,11.95,t):ramp(10.41,18.62,t)
 const {pos,look,fov}=dawnShot(optics?'relay':'compute',aspect)
 if(optics){
   pos.x+=2.968*(1-k);pos.y-=1.13*(1-k)
   pos.z+=5.12*(1-k)
   look.x+=.47*(1-k)
 }else{
   pos.z-=10.2*k;look.z-=10.2*k
   pos.y-=1.487*k
 }
 return {pos,look,fov,phase,day:solarDisc(phase),celestial:{frame,azimuth},gears:stationAngles(phase)}
}

export function groupSky(aspect,tilt=0){
 const {frame,azimuth,pos,look,narrow}=procession(aspect)
 return {frame:tilt?reference(pos,look,mix(-.121,-.174,narrow)+tilt,mix(.152,.092,narrow)):frame,azimuth}
}
// One real camera in the station frame, including the long baseline
// views. Picking and depth therefore work the same way as on a lone ship.
const cover=[vec(0,2.397,-6.93)]
for(const [hx,y0,y1,z0,z1] of [[1.501,-1.36,1.382,-9.12,9.119],[2.58,1.03,1.991,6.806,7.97],[9.32,.112,.739,-.053,2.689],[4.587,-2.588,2.886,-9.38,-6.276]]){
 for(const side of [-1,1])for(const y of [y0,y1])for(const z of [z0,z1])cover.push(vec(side*hx,y,z))
}
const seats=[
 [9.913,6.08,19.89],[16.75,9.197,12.622],[-10.131,5.36,21.42],
 [13.93,4.95,-17.6],[4.68,9.01,20.41],[12.06,4.93,18.85],
 [-16.93,8.341,-14.835],[15.559,7.55,17.413],[-14.118,10.72,18.068],[8.315,3.917,-20.785]
]
function gateKite(p,q,aspect,w,h,clean){
 const pos=p.applyQuaternion(q),target=vec(),inv=q.clone().invert(),to=vec()
 const slim=h<=420&&w>h
 const left=clean?.919:w<480?.893:.827
 const high=clean?.824:slim?.522:w<1191&&w>h?.55:.62
 let slope=0
 // The centre of the image is the angular midpoint, not the centre of mass.
 for(let i=0;i<4;i++){
    const d=target.distanceTo(pos)
    const n=target.clone().sub(pos).normalize(),r=n.clone().cross(UP).normalize(),u=r.clone().cross(n)
    const a=r.clone().applyQuaternion(inv),b=u.clone().applyQuaternion(inv),c=n.clone().applyQuaternion(inv)
    const x=pos.dot(r),y=pos.dot(u),z=pos.dot(n)
    let west=100,north=-100,east=-100,south=100
    for(const v of cover){
       const depth=v.dot(c)-z
       const xx=(v.dot(a)-x)/depth,yy=(v.dot(b)-y)/depth
       west=Math.min(xx,west);east=Math.max(xx,east)
       north=Math.max(yy,north);south=Math.min(yy,south)
    }
    slope=Math.max(Math.max(-west,east)/(left*aspect),Math.max(-south,north)/high)
    if(i<3){
      if(slope>.684){
         pos.addScaledVector(n,-d*(slope/.678-1))
      }else{
         to.copy(r).multiplyScalar((east+west)*.5*d).addScaledVector(u,(north+south)*.5*d)
         target.add(to)
      }
    }
 }
 return {pos,look:target,fov:2*Math.atan(slope)/rad}
}
export function groupShot(k,aspect,clean=false,h=720,w=h*aspect){
 const {places,pos,look,fov}=procession(aspect)
 const time=(k.frame-1)/24
 const moving=k.rail&&!k.steady
 const gate=clean?1:h<=380&&w>h?1.44:w<1191&&w>h?1.341:1.225
 if(k.camera===0){
   const q=moving?processionShot(17.3+11.6*ramp(12.75,28.37,time),aspect):{pos,look,fov}
   return {pos:q.pos.clone(),look:q.look.clone(),fov:2*Math.atan(Math.tan(q.fov*rad*.5)*gate)/rad}
 }
 if(k.camera===1){
   const shot=dawnShot('vista',aspect,moving?time/9:null,true)
   if(!clean)shot.pos.sub(shot.look).multiplyScalar(1.18).add(shot.look)
   return shot
 }
 const i=k.camera-2,seat=places[i]??places[0]
 const yaw=moving?.29*(ramp(5.65,15.85,time)-.54):0
 const q=seat.attitude
 const p=vec(...seats[i%seats.length]).applyAxisAngle(UP,yaw)
 const local=gateKite(p,q,aspect,w,h,clean)
 local.pos.add(seat.position);local.look.add(seat.position)
 return local

}
