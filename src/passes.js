// Fictional U35 passes. World x points east, y up and z south. In
// particular azimuth on the dial is pi minus mechanical yaw, not yaw.
import {rad,bound} from './flight.js'
import {period,radius,orbiter} from './survey.js'

export const tau=Math.PI*2,nd=tau/period,spin=tau/86164
export const site=radius+3.05,latitude=25*rad
const cy=Math.sin(latitude),cz=-Math.cos(latitude)
export const shortest=a=>a-tau*Math.floor((a+Math.PI)/tau)
export const compass=az=>(540-az/rad)%360
export const unit=(az,alt)=>{
 const c=Math.cos(alt)
 return [Math.sin(az)*c,Math.sin(alt),Math.cos(az)*c]
}
export const mask=12*rad,limit=84*rad
// The index selects a distinct source in the estuary image. Slot bounds
// are in seconds. Each fade = middle, half duration and peak attenuation.
function bird(id,mark,time,azimuth,peak,direction,open,close,fades){
 const h=Math.acos(site/orbiter*Math.cos(peak*rad))-peak*rad
 const b=azimuth*rad
 const pole=[Math.sin(h)*Math.sin(b),Math.cos(h),Math.sin(h)*Math.cos(b)]
 const track=[Math.cos(b)*direction,0,-Math.sin(b)*direction]
 return {id,mark,time,azimuth,peak,direction,open,close,fades,pole,track}
}
export const passes=[
 [
  bird('K-02',1,37,11,58,1,0,99,[[68,18,13]]),
  bird('K-05',4,139,25,45,-1,53,166,[[100,12,8.8],[148,17,6.8]])
 ],
 [
  bird('K-03',0,17,8,49,1,0,106,[[35,13,6.5],[83,27,19]]),
  bird('K-11',2,98,52,74,-1,16,161,[[48,24,17],[115,14,8],[146,18,17]]),
  bird('K-08',3,178,9,46,1,100,216,[[124,24,15],[170,19,10]])
 ],
 [
  bird('K-03',0,27,12,61,1,0,103,[[53,18,12],[87,15,16]]),
  bird('K-07',6,87,75,79,-1,19,171,[[39,21,18],[92,10,6],[133,14,12.5]]),
  bird('K-12',5,159,-10,50,1,77,238,[[99,20,14],[139,12,11],[192,29,15]]),
  bird('K-09',4,245,18,38,-1,171,270,[[182,16,9],[230,15,14.5],[265,13,9]])
 ]
]
export const endTime=mode=>passes[mode].at(-1).close
// Rotate an inertial position into the local frame at the observation time.
export function horizon(x,y,z,t){
 const a=-t*spin,c=Math.cos(a),s=Math.sin(a),k=(cy*y+cz*z)*(1-c)
 return [x*c+(cy*z-cz*y)*s,y*c+cz*x*s+cy*k,z*c-cy*x*s+cz*k]
}
const sunTime=1.861
export const sunrise=t=>horizon(Math.sin(sunTime),0,Math.cos(sunTime),t)
export function path(o,now){
 const t=now-o.time,p=o.pole,f=o.track
 const c=Math.cos(nd*t)*orbiter,s=Math.sin(nd*t)*orbiter
 const [x,Y,z]=horizon(c*p[0]+s*f[0],c*p[1]+s*f[1],c*p[2]+s*f[2],t)
 const y=Y-site
 const [i,j,k]=horizon(c*f[0]-s*p[0],c*f[1]-s*p[1],c*f[2]-s*p[2],t)
 const vx=i*nd-spin*(cy*z-cz*Y),vy=j*nd-spin*cz*x,vz=k*nd+spin*cy*x
 const rho2=x*x+z*z,rho=Math.sqrt(rho2),range=Math.sqrt(rho2+y*y)
 const az=Math.atan2(x,z),alt=Math.atan2(y,rho)
 const azSpeed=(z*vx-x*vz)/rho2
 const altSpeed=(rho*vy-y*(x*vx+z*vz)/rho)/(range*range)
 const radial=(x*vx+y*vy+z*vz)/range
 return {az,alt,azSpeed,altSpeed,x,y,z,vx,vy,vz,range,radial}
}
// Approximate loss margin for gameplay only. Atmospheric fades are
// scheduled on each path so the same forecast can be rehearsed.
export function weather(o,now){
 let loss=0
 for(const [at,half,depth] of o.fades){
   const x=(now-at)/half
   if(Math.abs(x)<1)loss+=depth*(1-x*x)**2
 }
 return loss
}
export const clearSky=p=>8.6+20*Math.log10(750/p.range)-1.65*(1/Math.max(.01,Math.sin(p.alt))-1)
export const cutoff=Math.cos(18*rad)
export function contact(o,now,noon){
 const p=path(o,now)
 const sun=sunrise(now-noon)
 const close=(p.x*sun[0]+p.y*sun[1]+p.z*sun[2])>cutoff*p.range
 const sky=p.alt>=mask&&p.alt<=limit&&!close
 const gate=now>=o.open&&now<o.close
 const loss=weather(o,now)
 return {...p,loss,close,sky,gate,margin:sky?clearSky(p)-loss:-99}
}
export const dawnCross=mode=>endTime(mode)*.535
export function dawnAt(mode,t){
 const [x,y,z]=sunrise(t-dawnCross(mode))
 return {sun:bound((Math.asin(y)+.0094)/.015),pan:Math.atan2(x,z)-sunTime,elevation:Math.asin(y)}
}
