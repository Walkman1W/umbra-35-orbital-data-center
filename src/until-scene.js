// Story cameras use the same deck, optics, twilight and deployment as
// free flight. No pre-rendered background is substituted for a game view.
import {deploymentTimes,machinery,windowSec} from './until.js'
import {bound,mix,ramp,telemetry,integrate} from './flight.js'
import {mote} from './mote.js'
import {moteShot} from './mote-rig.js'
import {dawnShot} from './shots.js'
import {gauge} from './mimo-driver.js'
import {boltStart} from './bolt-ops.js'
import {evaRack} from './eva-drive.js'
import {toolShot} from './eva-shots.js'
import {commissioningShot,consoleSpace} from './until-guides.js'

export const cue=t=>t<4?0:t<8.3?1:2
const asleep=mote(0)
const atTool=gauge(boltStart(0),true)
const idleKey={camera:8,command:atTool.motion,rail:false,live:false,clean:true,steady:true,
  mimo:atTool,rack:evaRack(atTool.motion)}
export function storyFrame(r,d){
  const s=r.live,t=r.time,stage=r.stage,open=stage==='opening',intro=open?cue(t):-1
  const partial=deploymentTimes[stage]?bound(t/deploymentTimes[stage]):0
  const assembly=machinery(r.book.switched,partial)
  const station=stage==='orbit'
  const phase=open?.732+t*.012:stage==='light'?.56+t/30:stage==='return'?
    Math.max(.042,.56+(s.time-90)*2):stage==='inspect'||stage==='lock'?.072:.871
  let lens=stage==='payload'?'compute':stage==='fin'?'thermal':stage==='lock'?'collar':
    station?(s.step===3?'network':s.step===1?'thermal':s.step===2?'wide':'vista'):'vista'
  if(open)lens=['vista','mimo','collar'][intro]
  if(stage==='inspect'||stage==='light'&&t>=4.5)lens='mimo'
  const pilot=lens==='mimo'?{...asleep,elapsed:d.reduce?0:t,reserve:s?s.battery/130:undefined,
    wake:open&&!d.reduce?ramp(4.1,5.7,t):1}:null
  const k=s?telemetry(s):null
  const frame={...d,view:station?'live':'sunrise',story:{stage,lens,t,cinema:open||stage==='light',
    step:station?s.step:null,panels:s?.panels,mark:station&&!r.pending&&!r.confirm&&s.step<2},
    focus:lens,phase,mote:pilot,day:k?Number(k.day):1,ground:false,orbitTime:s?.time,
    extension:assembly.pv,extensionFin:assembly.fin,tilt:assembly.roll,shade:assembly.shade,bus:0,
    failed:!!s,load:s?.load||0,panels:s?.panels??12,transmitting:!!k?.link,racks:['ai',s?.mod||'','']}
  if(stage==='lock')frame.eva={...idleKey,phase}
  return frame
}
// Time in the two field games is simulation time. The same electrical
// and thermal integration that plays through the final leg drives these
// readouts. Replaying an old tape or retrying cannot spend it twice.
export function serviceSample(r,seconds){
  const base=r.live
  return integrate({...base,trace:base.trace},bound(seconds,0,windowSec)/60,false)
}
export function applyWatch(r,d,ticks=0){
  const elapsed=d.mote?.elapsed??ticks
  const q=serviceSample(r,elapsed)
  const phase=Math.max(.032,.56+2*(q.time-90))
  if(d.mote)d.mote={...d.mote,reserve:q.battery/130}
  return Object.assign(d,{phase,day:0,failed:true,load:q.load,panels:q.panels,tilt:0,shade:90,portTrim:0})
}
export function storyShot(d,aspect,w=aspect*720,h=720){
  const {stage,lens,t}=d.story
  const isMovie=stage==='opening'||stage==='light'
  const {scale,portrait}=consoleSpace(w,h)
  if(stage==='orbit')return commissioningShot(d.story.step,scale)
  if(stage==='lock'){
    const size=h/scale
    return toolShot(8,{a:size*1.58,b:size},h)
  }
  const pos=d.mote?moteShot(d.mote,aspect,d.reduce,isMovie):dawnShot(lens,aspect,d.phase,true,true)
  const narrow=portrait
  // Keep a safe area for the command desk. It occupies the bottom in
  // portrait, or the right third of the view on wider displays.
  if(!isMovie&&!d.mote){
    const amount=aspect<1?1.09:aspect<1.35?1.57:1.35
    pos.pos.sub(pos.look).multiplyScalar(lens==='wide'?amount*.675:amount).add(pos.look)
  }
  if(d.reduce)return pos
  if(stage==='light'){
    if(lens==='mimo'){
      const drift=ramp(4.5,9,t)
      pos.pos.x+=mix(.243,-.09,drift)
      pos.pos.y+=mix(.118,-.034,drift)
      pos.fov*=mix(1.2,1,drift)
    }else{
      const drift=ramp(0,4.5,t)
      pos.pos.y+=2.54*drift
      pos.pos.x-=3.81*drift
      pos.fov*=mix(1.076,1,drift)
    }
  }
  if(stage==='opening'){
    if(lens==='mimo'){
      const a=ramp(4,8.3,t)
      pos.pos.x+=mix(-.424,.161,a)
      pos.pos.y+=mix(.234,.079,a)
      pos.fov*=mix(.98,1.179,a)
    }else if(lens==='vista'){
      pos.pos.y-=2.54*(1-t/4);pos.pos.x+=4.13*(1-t/4)
      pos.fov*=narrow?1.04:1.18
    }else{
      pos.pos.z+=2.15*(t-8.3)
      pos.pos.y+=.451*(t-8.3)
    }
  }
  return pos
}
