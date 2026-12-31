import {vec} from './rig.js'
import {bridge} from './gantry-drive.js'
import {bayZ,balance,CPU} from './berth.js'
import {socket,deck} from './mover.js'
import {bound,mix,ramp,rad} from './flight.js'
import {dawnActuators} from './horizon.js'

export const craneCuts=[1,105,221,309,441,563,659,761,849,961]
export const craneStills=[55,144,269,391,505,620,707,792,906]
export const craneCut=f=>Math.max(0,Math.min(8,craneCuts.findIndex(x=>x>f)-1))
export const gateHeight=4.43734178136574
export const gantryDefaults=()=>({camera:6,frame:707,rail:false,clock:false,clean:false})
const stock=[4,12,4,9,14,9,4]
export function hoistFilm(f){
 const frame=bound(f,1,960)
 const reach=ramp(19,128,frame)
 const leave=ramp(160,294,frame)
 const traverse=ramp(296,614,frame)
 const loose=ramp(836,863,frame)
 const span=(frame<615?bridge.lane:
    mix(mix(bridge.lane,gateHeight,ramp(614,707,frame)),.613,ramp(707,786,frame)))
 const lift=frame<615?bridge.lane*(1-reach+leave):
   frame<786?span:.613*(1-ramp(786,829,frame))+bridge.lane*ramp(864,955,frame)
 const attached=frame>=156&&frame<=835
 const along=42-35*traverse
 const angle=(ramp(296,349,frame)-ramp(523,605,frame))*rad*2
 const unlock=1-ramp(129,155,frame)+loose
 const plan=stock.slice()
 if(!attached)plan[frame<=155?6:1]|=CPU
 return {plan,along,angle,lift,unlock,attached,frame,piece:CPU,bay:1}
}
export function craneScene(k,reduce=false){
 const f=hoistFilm(k.frame)
 const phase=bound(.805+(k.frame-707)/894)
 return craneFrame({...f,rail:k.rail&&!reduce,camera:k.rail?craneCut(k.frame):k.camera,clean:k.clean,film:true},phase)
}
export function craneFrame(g,phase=.805,model=balance(0,g.plan)){
 return {view:'berth',focus:'overview',gantry:g,
    phase,day:phase>.56?1:0,load:40,...dawnActuators(phase),
    berth:{plan:g.plan,selected:g.bay,cargo:-1,film:true,model,showLines:!!g.wire}}
}
// Centre the live service area in the space left by the instrument console.
export function craneGate(w,h){
 const side=w>=874&&w>=h*.983||h<=532&&w>=h*1.24
 if(side){
    const panel=h<=440?Math.min(315,w*.505):Math.min(382,Math.max(342,w*.284))
    return {x:-(panel+12)/2,y:h<=490?12:16,a:(w-panel-35)/w,b:(h-58)/h}
 }
 const panel=h<=647?241:h<781?266:305
 return {x:0,y:-(panel-41)/2,a:.958,b:Math.max(.356,(h-panel-68)/h)}
}
export function cranePose(g,aspect=16/9,clean=false,w=1280,h=720){
 const camera=g.camera??6
 const z=bayZ(0)-g.along+socket
 const t=g.rail?ramp(craneCuts[camera],craneCuts[camera+1],g.frame):.5
 let m=g.train?0:t-.5
 const grip=g.lift+deck
 const b=bayZ(g.target??g.bay??3),delta=g.shift??0
 let v
 switch(camera){
   case 10:v=[[41.87+delta*2,44.32,36.64-delta*4],[0,1.92,.2],48.5];break
   case 11:v=[[9.72+delta,18.6,b+8.74-delta*1.61],[0,2.23,b],39];break
   case 12:v=[[13.36+delta,2.18,b-7.27+delta*1.91],[4.89,.23,b],38];break
   case 13:v=[[-13.77+delta,-8.74,b+8.6-delta*2],[-1.6,-4.56,b],42];break
   case 14:v=[[21.22+delta*4,10.624+delta*1.59,52.275-delta*4],[.11,2.701,-3.771],41];break
   case 9:v=[[39.285,16.327,z+14.747],[0,6.846,z+.364],27];break
   case 0:v=[[37+m*6,21-m*4,53],[0,4,-1],43];break
   case 1:v=[[3.027+m*.822,grip+.957,z+2.42-m*1.21],[0,grip+.356,z],32];break
   case 2:v=[[10.86,11.3+m, z-11.43+m*2],[0,4.7+g.lift*.6,z],39];break
   case 3:v=[[8.137,2.039+.649*m,z+2.95-1.987*m],[5.718,1.589,z+.3],38];break
   case 4:v=[[-36-m*11,8.95+m*1.73,z+16.829],[0,5.846,z],29];break
   case 5:v=[[7.48+m*.68,15.091,z+5.36-m*2],[5.263,13.149,z],36];break
   case 7:v=[[3.849,.518+m*.244,z+5.031],[2.971,-.619+g.lift*.411,z+2.919-socket],43];break
   case 8:v=[[28+m*12,21.619+m*4,49+m*14],[0,3.651,.101],38];break
   default:{
     m=g.rail&&!g.train?(g.frame-707)/100:0
     v=[[13.29891823-m*1.941,10.34056239+.324*m,z+33.76127078+1.678*m],[-.222893721,7.24246014,z-.565848675],25];break
   }
 }
 const pos=vec(...v[0]),look=vec(...v[1])
 const margin=camera===6?1.421:1.56
 const gate=g.train&&!clean?craneGate(w,h):{a:1,b:1}
 const factor=Math.max(1/gate.b,margin/(aspect*gate.a))
 let fov=2*Math.atan(Math.tan(v[2]*rad/2)*factor)/rad
 if(fov>86){pos.sub(look).multiplyScalar(Math.tan(fov*.5*rad)/Math.tan(43*rad)).add(look);fov=86}
 return {pos,look,fov}
}
