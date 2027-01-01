import {absolute} from './mimo-driver.js'
import {evaRack,evaToWorld,toolPose} from './eva-drive.js'
import {railGate} from './rail-shots.js'
import {vec} from './rig.js'
import {rad,ramp,bound} from './flight.js'
import {dawnActuators,reference,solarDisc} from './horizon.js'
export const evaInitial=[-3.267,.619,2.587,-.021,.035,.556,29.78]
export const evaMaster=[-4.616869988,.296976312,1.79752609,.6842453,-.156088925,.670739251,27.37712779]
const evaRef=[-2.915,.443,1.773,-.233,.037,.82,36.77]
const W=(x,y,z)=>evaToWorld(vec(x,y,z))
const point=(row,i)=>W(row[i],row[i+1],row[i+2])
export function evaSky(tilt=0){
 const f=reference(point(evaRef,0),point(evaRef,3),-.033+tilt,-.254)
 return {frame:f,azimuth:.519}
}
export const evaCuts=[1,79,139,203,274,345,414,485,552,653]
export const evaStills=[45,108,172,243,314,379,449,519,602,689]
export const evaNames=[
 ['舱外作业','Outside'],['足限位器','Boot lock'],['系索','Lifeline'],['第二插槽','Socket 02'],
 ['换位','Transfer'],['金色面罩','Gold visor'],['上排锁紧','First row'],['回位','Return'],
 ['第一道光','Daybreak'],['人和机器','Scale']
]
export const evaCut=f=>Math.max(0,evaCuts.findLastIndex(c=>c<=f))
export {toolPose}
export function evaMotion(frame){
 const r=(a,b)=>ramp(a,b,frame)
 const row=r(278,338)-r(479,529)
 const travel=.079*r(197,129)+.095*(r(253,278)-r(338,369)+r(451,478)-r(529,552))+.063*r(661,701)
 const spin=Math.PI*2*(2.5*r(211,247)+3.5*r(389,441)+r(561,588))
 const drift=Math.sin((frame-602)*.0431)
 const settle=r(321,368)-r(414,446)
 const look=-.43*row+.071*drift+.247*settle+.36*r(633,688)
 const nod=.318*row-.063+.063*drift+.063*r(543,602)-.216*r(636,704)
 const breath=Math.sin((frame-602)*.055)
 const command=toolPose(row,{breath,look,nod,travel,spin})
 return {command,phase:.832+(frame-602)/1016,frame}
}
export function evaMovie(f,opts={}){
 const frame=bound(f,1,720)
 const k=evaMotion(frame),camera=opts.camera??evaCut(frame),phase=opts.phase??k.phase
 const d=evaFrame(k.command,phase,opts.shot,opts.reflection)
 d.stats=!!opts.stats
 d.quality=opts.quality??2
 Object.assign(d.eva,{frame,camera,rail:opts.rail??true,clean:opts.clean??true,steady:!!opts.steady})
 return d
}
// Measured from the captive driver. Use one fixed horizon for the
// entire sequence, including cuts into the chuck and back to the robot.
export const toolNames=[
 ['检修舱','Service bay'],['固定爪','Rail hook'],['反力架','Reaction yoke'],['对中','Alignment'],
 ['退刀','Withdrawal'],['主镜头','Core Eye'],['主轴','Spindle'],['反向观察','Rear optics'],
 ['米墨','MIMO'],['空间站','Station']
]
const toolPositions=[
 [-4.78,1.828,-2.42,0,-.13,.884,34,1.49],
 [1.33,-.156,1.121,.65,-.478,.781,29,1.28],
 [.811,.47,1.126,.036,-.15,.99,29.86,1.24],
 [-.513,-.265,.986,.012,-.162,1.166,28.82,1.346],
 [.957,.567,1.062,.024,-.167,.928,29.15,1.342],
 [-1.632,-.067,1.032,-.104,.039,.264,24.17,1.374],
 [-.517,-.023,1.145,0,-.169,1.13,24.79,1.363],
 [.882,.498,-2.02,.111,.005,-.132,32.05,1.36],
 [-2.197,-.043,.718,-.024,-.084,.501,43.15,1.504],
 [-12.91,4.313,-7.816,1,.122,2.717,38.7,1.47]
]
const toolPoint=(a,i)=>absolute(vec(a[i],a[i+1],a[i+2]))
export function toolSky(tilt=0){
 const p=toolPositions[8]
 return {frame:reference(toolPoint(p,0),toolPoint(p,3),-.041+tilt,-.056),azimuth:.302}
}
export function toolShot(j,gate,h,custom){
 const a=custom||toolPositions[j]||toolPositions[8]
 const factor=Math.max(h/gate.b,a[7]*h/gate.a)
 return {pos:toolPoint(a,0),look:toolPoint(a,3),fov:2/rad*Math.atan(factor*Math.tan(a[6]*rad/2))}
}
export function evaShot(k,aspect,clean=true,w=1280,h=720){
 const j=k.camera??8,f=k.frame??602
 const gate=railGate(w,h,clean||!k.live)
 if(k.mimo)return toolShot(j,gate,h,k.shot)
 const aspectIn=k.live?gate.a/gate.b:aspect
 const u=ramp(1.48,.64,aspectIn)
 const q=k.rail&&!k.steady&&!k.live?ramp(evaCuts[j],evaCuts[j+1]||720,f)-.5:0
 const row=k.command?.row||0
 let a=k.shot||evaMaster,min=1.04
 if(!k.shot)switch(j){
   case 0:a=[-8.15+3.7*q,2.25-1.91*q,5.07-2*q,.571,.181,.52,27.2];break
   case 1:a=[-.87-.31*q,-.539+.056*q,1.747-.39*q,-.086,-.829,.888,38];min=1.32;break
   case 2:a=[-1.772+.087*q,-.411+.311*q,1.797+.245*q,-.514+.397*q,-.437+.349*q,.523,36.4];min=1.31;break
   case 3:a=[-.966+.092*q,.294+.067*q,.751-.124*q,-.387,.131,.35,29.79];min=1.44;break
   case 4:a=[-1.785-.453*q,.931+.137*q,1.641-.472*q,-.186,.31+.227*row,.575,39.7];min=1.237;break
   case 5:a=[-1.332+.279*q,.681-.131*q,.766+.469*q,-.11,.748,.771,32.1];min=1.241;break
   case 6:a=[-1.442-.143*q,.351+.132*q,.774-.33*q,-.303,.574,.389,26];min=1.324;break
   case 7:a=[2.515+.83*q,.86-.87*q,1.936+.594*q,.18,.051,.569,42];break
   case 8:a=evaMaster.map((x,i)=>x+q*[.241,-.151,-.189,0,0,0,1.28][i]);break
   case 9:{
     const l=bound((f-653)/67)
     a=[-4.74-24*l*l,1.01+10.93*l*l,2.41+14*l*l,.581+l*8,.12,.74-l*5,30+7*l]
     break
   }
 }
 const pos=point(a,0),look=point(a,3)
 if(!k.shot&&j===8){
    pos.z-=.213*u
    look.x+=.193*u
    look.z+=.072*u
 }
 if(!k.shot&&j===0)look.z+=.439*u
 const factor=k.live?Math.max(h/gate.b,min*h/gate.a):Math.min(2.81,Math.max(1,min/aspect))*(clean?1:1.236)
 return {pos,look,fov:2/rad*Math.atan(factor*Math.tan(a[6]*rad/2))}
}
export function evaFrame(command={},phase=.832,shot=null,reflection=1){
 return {view:'sunrise',focus:'wide',load:76,film:0,quality:2,stats:true,freeze:true,
    racks:['ai','cell',''],bus:0,panels:12,day:solarDisc(phase),phase,...dawnActuators(phase),
    eva:{command,rail:true,camera:8,steady:true,clean:true,phase,shot,reflection,rack:evaRack(command)}}
}
