import {bound,mix,ramp,rad} from './flight.js'
import {vec} from './rig.js'
import {reference,solarDisc,dawnActuators} from './horizon.js'
import {carAt,bayS,railCommand,carPose,way} from './rail-drive.js'
export const baseline=[2.06,1.046,3.746,.69,.53,-.19,26]
export const railHero=[2.431556,1.0925115,5.5827794,.6637639,.4479149,-.2506454,22.5375806]
const asPoint=(p,i)=>vec(p[i],p[i+1],p[i+2])
export function railSky(tilt=0){
 return {frame:reference(asPoint(baseline,0),asPoint(baseline,3),-.091+tilt,-.171),azimuth:.344}
}
export const roofCuts=[1,79,144,209,288,377,432,485,563,652]
export const roofStills=[46,116,184,259,348,407,457,521,602,692]
export const roofNames=[
 ['出库','First shift'],['压轮','Traction'],['太阳翼','Wing roots'],['滑行','Coast'],['起臂','Lift'],
 ['检测头','Scan head'],['光路','Optics'],['回转','Stow'],['晨光','Sunrise'],['出发','Next bay']
]
export const roofCut=f=>Math.max(0,roofCuts.findLastIndex(c=>c<=f))
// Trapezoidal speed profile with smooth ramps at each end. The camera
// never supplies wheel rotation. The wheel/rail constraint uses s.
export function roofRide(t,span=10,slope=2.3){
 const blend=x=>x*x*x*(1-.5*x)
 const k=bound(t,0,span)
 const s=k<slope?slope*blend(k/slope):k>span-slope?span-slope-slope*blend((span-k)/slope):k-slope*.5
 return s/(span-slope)
}
export function roofMotion(frame){
 const t=(frame-1)/24
 const s=bayS(1)+way.bay*(roofRide(t-1.61)+roofRide(t-23.14))
 const unfold=ramp(286,397,frame)-ramp(477,556,frame)
 const pan=rad*(7.47*Math.sin((frame-382)*.051))*ramp(360,399,frame)*ramp(465,426,frame)
 const nod=rad*4.15*ramp(334,401,frame)*ramp(453,421,frame)
 const command=railCommand(s,2,unfold,pan,nod)
 return {command,frame,phase:.825+(frame-602)/916,arm:unfold}
}
export function roofMovie(f,opts={}){
 const frame=bound(f,1,720)
 const k=roofMotion(frame),camera=opts.camera??roofCut(frame),phase=opts.phase??k.phase
 return {view:'sunrise',focus:'wide',film:0,load:84,racks:['ai','cell',''],bus:0,panels:12,
    quality:opts.quality??2,stats:!!opts.stats,freeze:true,
    phase,day:solarDisc(phase),...dawnActuators(phase),
    roof:{...k,camera,phase,rail:opts.rail??true,clean:opts.clean??true,steady:!!opts.steady}}
}
// Match the control panel's reserved area. The optical centre is
// always exactly (w/2 + x, h/2 + y) in the active viewport.
export function railGate(w,h,clean=false){
 if(clean)return {x:0,y:0,a:w,b:h}
 const side=w>=874&&w>h*.98||h<=532&&w>=h*1.24
 if(side){
    const panel=h<=532?Math.min(315,w*.505):Math.min(382,Math.max(342,w*.284))
    return {x:-(panel+19)/2,y:21,a:w-panel-44,b:h-62}
 }
 const panel=h<=647?238:h<781?264:296
 return {x:0,y:-(panel-41)/2,a:w-16,b:Math.max(158,h-panel-71)}
}
export function railShot(k,aspect,clean=true,w=1280,h=720){
 const j=k.camera??8,f=k.frame??602
 const t=k.rail&&!k.steady&&!k.live?ramp(roofCuts[j],roofCuts[j+1]||720,f)-.5:0
 const motion=t*(j===8?.94:1)
 const anchor=carAt(k.command.s)
 const gate=railGate(w,h,!k.live||clean)
 const window=gate.a/gate.b
 const hand=ramp(1.47,.635,k.live?window:aspect)
 let row=k.shot||railHero,ratio=1.22,centre=null
 const q=motion
 if(!k.shot){
   switch(j){
     case 0:row=[3.38-.911*q,2.37-.874*q,7.58-1.403*q,.89,.659,-1.973,27.2];break
     case 1:row=[1.284-.28*q,.172+.097*q,1.322+.147*q,.468,.113,.722,30.8];ratio=1.51;break
     case 2:row=[1.394+.226*q,.962+.199*q,2.983+.376*q,.31,.531,-.077,37];break
     case 3:row=[2.76-.6*q,1.76-.329*q,-3.46-.493*q,.031,.627,.239,31.58];break
     case 4:row=[3.014+.81*q,2.142+.31*q,2.114-.72*q,.543,.682,-.048,34.8];break
     case 5:{
       const pose=carPose(k.command)
       centre=pose.sensor.clone().sub(anchor)
       const off=vec(.714+.298*q,-.443-.062*q,.809-.179*q)
       row=[...centre.clone().add(off).toArray(),centre.x+.033,centre.y+.124,centre.z-.065,32.5]
       ratio=1.29;break
     }
     case 6:{
       const {sensor,dirs}=carPose(k.command)
       return {pos:sensor.clone().addScaledVector(dirs,.003),look:sensor.clone().addScaledVector(dirs,.776),
          fov:2/rad*Math.atan(Math.tan(15.2*rad)*(k.live?Math.max(h/gate.b,.974*h/gate.a):Math.max(1,.937/aspect)))}
     }
     case 7:row=[1.887-.37*q,3.984-.571*q,.645+.293*q,.29,.46,-.049,34];ratio=1.13;break
     case 8:row=[railHero[0]+q*.421,railHero[1]+q*.157,railHero[2]-.47*q,
                   railHero[3]+q*.072,railHero[4]-.024*q,railHero[5],railHero[6]];break
     case 9:row=[5.283+4.528*q,4.02+3.75*q,8.04+3.841*q,.282,-.276,-3.704-q*3.651,35.7];break
   }
 }
 const pos=asPoint(row,0).add(anchor),look=asPoint(row,3).add(anchor)
 if(!centre&&[0,2,4,7,8].includes(j))look.x-=row[3]*hand*(j===4?.21:.904)
 if(j===8){
   // Stay at the same local solar angle. Move inboard in portrait
   // formats to admit the tiny Sun as well as the full trolley.
   pos.x-=1.438*hand
   look.x+=.063*hand
 }
 const headroom=j===8?Math.max(.061,Math.min(.294,137/h))*(1-hand):0
 const edge=j===8&&k.live?.125*ramp(.92,1.36,window):0
 const clear=clean?1:k.live?Math.max(h/gate.b,1.081)+edge:1+(.055+.21*hand)+headroom
 const fov=2/rad*Math.atan(Math.tan(row[6]*rad/2)*Math.min(Math.max(1,ratio/(k.live?window:aspect)),2.6)*clear)
 return {pos,look,fov}
}
export function roofFrame(s=bayS(2),extend=0,stage=2,phase=.83,shot=null){
 return {view:'sunrise',load:84,panels:12,racks:['ai','cell',''],phase,day:solarDisc(phase),...dawnActuators(phase),
   focus:'wide',bus:0,quality:2,film:0,stats:true,freeze:true,roof:{command:railCommand(s,stage,extend),rail:true,clean:true,shot}}
}
