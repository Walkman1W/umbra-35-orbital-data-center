import {armState,launchState,ramp,bound,mix,networkState} from './flight.js'
import {rendezvousState} from './rendezvous.js'
import {dawnActuators} from './horizon.js'
import {dawnReel} from './shots.js'
import {balance,moveModule} from './berth.js'
import {nextMotion,tugTarget} from './mover.js'
import {vec} from './rig.js'

// The rehearsal is evaluated from its own clock. No save, current
// operation or level transition is needed, even when scrubbing backwards.
// Use whole 24 Hz frame boundaries, shared with the film recorder.
export const sequence=[
 [0,'lock'],[69,'rain'],[152,'ignite'],[240,'exhaust'],[292,'mach'],
 [372,'stage'],[436,'boost'],[496,'shell'],[570,'release'],
 [636,'approach'],[720,'dock'],[792,'unroll'],[894,'reject'],
 [984,'install'],[1086,'tender'],[1158,'exchange'],[1248,'sunlit'],
 [1320,'umbra'],[1392,'relay'],[1458,'globe'],[1536,'convoy'],[1650,'dawn']
]
export const duration=75
export const chaptersAt=[0,69,636,792,984,1086,1248,1458,1650].map(n=>n/24)
export function sequenceIndex(seconds,list=chaptersAt){
 let i=0
 while(i+1<list.length&&seconds>=list[i+1])i++
 return i
}
const times=sequence.map(row=>row[0]/24)
const moved=[30,13,6,13,14,29,6]
const samplePlan=moveModule(moved,2,5)
const tender=balance(2,samplePlan),exchange=balance(2,moved)
const transfer=nextMotion(samplePlan,2,5,1,moved)
const map={...networkState(),built:[0,1,3,2,5,6,8],linked:true}
export function previewFrame(seconds,options={}){
  seconds=bound(seconds,0,duration)
  const index=sequenceIndex(seconds,times)
  const key=sequence[index][1],dt=seconds-times[index],p=dt/((times[index+1]??duration)-times[index])
  const r=ramp(0,1,p)
  const atDawn=key==='lock'||key==='dawn'
  const flight=launchState(),dock=rendezvousState()
  const info={key,index,seconds,p,elapsed:0}
  const d={view:'launch',launchView:0,focus:'overview',launch:flight,rendezvous:dock,map,arm:armState(),
    film:0,stats:!!options.stats,quality:options.quality??2,reduce:!!options.reduce,freeze:!!options.freeze,
    day:1,load:92,failed:false,panels:12,racks:['ai','cell',''],preview:info}
  if(atDawn){
    d.view='sunrise';d.focus='vista'
    d.phase=key==='lock'?.018+p*.142:.419+.532*p
    d.reel=true
    return Object.assign(d,dawnActuators(d.phase))
  }
  if(index<9){
    const [time,stage,cam]={
      rain:[-3,0,1],ignite:[-2.75+dt,0,0],exhaust:[.88+dt,0,2],
      mach:[3.04+dt,0,0],stage:[10.26+dt,Number(dt>=.74),0],
      boost:[16.72+dt,dt>=.78?2:1,1],shell:[21.73+dt,dt>=.27?3:2,0],
      release:[27.6,4,1]
    }[key]
    Object.assign(flight,{time,stage,go:key!=='rain',throttle:key==='mach'?mix(100,73,p):100})
    if(key==='release')info.elapsed=dt*1.2
    d.launchView=cam
    return d
  }
  d.bus=0;d.tilt=0;d.shade=90
  if(index<11){
    d.view='rendezvous';d.extension=d.extensionFin=0;d.racks=[];d.tracking=true;d.focus='tracking'
    const near=key==='dock'
    const drift=near?0:1-p
    Object.assign(dock,{gap:near?mix(2.14,.19,ramp(0,.61,p)):mix(14.8,2.14,p),x:drift*.58,y:drift*-.29,
      go:!near||p<.6,brake:p>.56,v:near?.12:.5,action:near?ramp(.61,.95,p):0,jet:'left',spark:!near&&p>.29&&p<.47?.4:0})
  }else if(index<13){
    d.view='deploy';d.racks=[]
    d.extension=key==='unroll'?ramp(.047,.93,p):1
    d.extensionFin=key==='reject'?ramp(.026,.91,p):0
    d.shade=key==='unroll'?71:71+19*ramp(.716,.962,p)
    d.tilt=key==='unroll'?14+7*r:21*(1-ramp(.386,.928,p))
  }else if(key==='install'){
    const drift=1-ramp(0,.366,p)
    d.view='arm';d.focus='slot';d.racks=[]
    Object.assign(d.arm,{item:'ai',x:-1.43*drift,z:1.1*drift,yaw:-30*drift,locked:p>.366,action:ramp(.366,.97,p)})
  }else if(index<16){
    d.view='berth';d.photo=true
    const exchanging=key==='exchange'
    d.focus=exchanging?'overview':'tug'
    d.berth={plan:exchanging?moved:samplePlan,selected:exchanging?5:2,model:exchanging?exchange:tender,showLines:false,
      cargo:exchanging?-1:2,carry:.349+.651*ramp(.36,.994,p),
      move:exchanging?{...transfer,clock:transfer.span*p}:null}
  }else if(index<19){
    d.view='live';d.failed=true;d.ground=true
    d.orbitTime=key==='sunlit'?mix(5.12,21.63,p):key==='umbra'?mix(50.2,60.34,p):73.1+3*p
    d.day=Number(d.orbitTime<55)
    if(key==='relay'){d.transmitting=true;d.focus='network'}
  }else{
    d.view='film';d.film=key==='globe'?.12+5.28*p:17.65+10.67*p
    delete d.bus;delete d.tilt;delete d.shade
  }
  return d
}
// The replay camera is a real perspective lens. Cut to authored gameplay
// rigs for flight, hard capture, geodesic display and formation shots.
export function previewPose(d,aspect,authored){
 const {key,p}=d.preview
 const q=p*.49+ramp(0,1,p)*.51
 const fit=Math.max(1,1.562/aspect)
 const tall=aspect<.95
 if(d.view==='sunrise'||d.berth?.film)return dawnReel(d.phase,aspect,true)
 const shot=(xyz,point,fov=38,adjust=1)=>{
   const look=vec(...point)
   const pos=vec(...xyz).multiplyScalar(Math.max(1,Math.pow(fit,adjust))).add(look)
   return {pos,look,fov}
 }
 if(key==='rain'){
   const a=mix(23.26,14.09,q),b=mix(4.35,2.36,q)
   const rig=shot([a,-9.35,62.9-7.26*q],[b,5.72+.95*q,1.06],33,.51)
   // Widen the horizontal backing distance while keeping the lens
   // above the reflected road. Scaling the whole boom would bury it.
   rig.pos.y=mix(-3.63,-2.68,q)
   return rig
 }
 if(key==='release'){
   const a=-1.38
   const target=vec(0,51.7+9*(1-Math.exp(-.92*d.preview.elapsed)),0).applyAxisAngle(vec(0,0,1),a)
   return shot([14.2-9.49*q,9.19+6.19*q,29.8+6*q],target.toArray(),34,.67)
 }
 if(authored){
   const pos=authored.pos.clone(),look=authored.look.clone()
   if(d.view==='launch'&&key==='ignite'&&tall){
     look.x=-6.73
     pos.y=9.73+1.68*q
   }
   if(d.view==='launch'&&!tall&&aspect<1.52)pos.sub(look).multiplyScalar(1.52/aspect).add(look)
   return {pos,look,fov:authored.fov??38}
 }
 switch(key){
  case 'unroll':return shot([-51.26+16.1*q,46.12+7.15*q,61.1-11.6*q],[0,0,-.13],39.4,.86)
  case 'reject':return shot([26.6-5.6*q,-11.72+3.9*q,17.55-4.4*q],[.24,-3.71,15.32-7.32*q],34,.48)
  case 'install':return shot([-9.63+6.32*q,5.9+1.3*q,11.8+.41*q],[-.62+.6*q,7.61-.56*q,8.28],36,.5)
  case 'tender':return shot([-4.12-1.87*q,3.24+.518*q,3.31-1.32*q],tugTarget(d.berth),34,.47)
  case 'exchange':return shot([-24.6-6.76*q,13.84+5.63*q,-6.87+12.16*q],[0,10.73,.36],38,.59)
  case 'sunlit':return shot([-50.7+18*q,24.6+1.65*q,51-7.64*q],[0,0,1.3],39,.82)
  case 'umbra':return shot([-47.1-12*q,36.15-4*q,48.6+7.2*q],[0,-.45,.75],39.6,.86)
  case 'relay':return shot([4.12-1.88*q,1.84+.5*q,-6.38-4.21*q],[4.18-4.08*q,.36,-28.7],37,.73)
  default:throw Error('Missing shot '+key)
 }
}
