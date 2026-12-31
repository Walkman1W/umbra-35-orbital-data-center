import {bound,mix,rad} from './flight.js'

// A coarse pointing exercise in a local field of view. A successful
// acquisition hands off sub-pixel tracking to the instrument. The plotted
// offsets and time windows are game parameters, not a link budget.
export const crosslinks=['C','E','H','K']
export function handoff(mode=0){
  const hard=mode===1
  return {
    mode:+hard,total:hard?4:3,duration:hard?7.5:10,radius:hard?.143:.215,
    dwell:hard?.83:.65,green:hard?[.663,.834]:[.55,.85],speed:1,
    go:false,result:'',stars:0,round:0,seconds:0,elapsed:0,partial:0,
    tracking:0,latched:false,log:[],aim:{x:0,y:0},active:0,
    heads:[{x:-.6,y:-.34},{x:0,y:0}]
  }
}
export function beacon(s,round=s.round,u=s.seconds/s.duration){
  // Adjacent fields overlap. A newly acquired beacon continues moving
  // while the other instrument is collecting the next one.
  const sign=round%2===0?1:-1
  const side=round%3===1?1:-1
  const k=s.mode?1.72:1
  return {
    x:bound(sign*(.498-.65*Math.min(1.76,u)+.164*Math.cos(k*4.56*u+round)),-.83,.83),
    y:side*(.416+.237*Math.sin(k*3.83*u+.86*round)+.087*Math.cos(k*6.92*u+round))
  }
}
export const greenLight=s=>s.seconds>=s.green[0]*s.duration&&s.seconds<=s.green[1]*s.duration
export const newHead=s=>1-s.active
export function aimHead(s,x,y){
  if(s.result||s.latched||!Number.isFinite(x)||!Number.isFinite(y))return false
  s.aim.x=bound(x,-1,1);s.aim.y=bound(y,-1,1)
  return true
}
export function steer(s,key){
  if(!s||s.result)return false
  if(key==='play'){s.go=!s.go;return true}
  if(key==='slow'){s.speed=s.speed===1?.5:1;return true}
  if(key==='send'){
    if(!s.latched||!s.go)return false
    s.log.push({time:s.seconds,green:greenLight(s),id:crosslinks[s.round]})
    s.active=1-s.active
    if(s.log.length===s.total){
      s.go=false;s.result='ok'
      const n=s.log.filter(e=>e.green).length
      s.stars=1+Number(n>=s.total-1)+Number(n===s.total)
    }else{
      s.round++;s.seconds=0;s.tracking=0;s.latched=false
      s.aim={...s.heads[newHead(s)]}
    }
    return true
  }
  const nudge=s.mode?.084:.116
  const v={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]}[key]
  return v?aimHead(s,s.aim.x+v[0]*nudge,s.aim.y+v[1]*nudge):false
}
// Saturating slew rate, then fine acquisition. Dwell cannot accumulate
// through gaps. A fixed simulation clock keeps pointer paths repeatable.
const step=1/120
export function advanceOptics(s,dt){
  if(!s.go||s.result||!Number.isFinite(dt)||dt<=0)return ''
  let signal=''
  s.partial+=dt*s.speed
  while(s.partial>=step-1e-10){
    s.partial-=step
    s.elapsed+=step
    s.seconds=Math.min(s.duration,s.seconds+step)
    const target=beacon(s)
    const out=s.heads[s.active],eye=s.heads[newHead(s)]
    const u=s.seconds/s.duration
    const prev=s.round?beacon(s,s.round-1,u+s.log[s.round-1].time/s.duration):
      {x:-.6-.17*u,y:-.34+.6*u}
    out.x=prev.x;out.y=prev.y
    if(!s.latched){
      const dx=s.aim.x-eye.x,dy=s.aim.y-eye.y
      const f=Math.min(1,step*3.9/(Math.hypot(dx,dy)||1e-10))
      eye.x+=dx*f;eye.y+=dy*f
      const hit=Math.hypot(target.x-eye.x,target.y-eye.y)<=s.radius
      s.tracking=bound(s.tracking+(hit?1:-2.7)*step/s.dwell)
      if(s.tracking>=1-1e-9){s.latched=true;s.tracking=1;signal='lock'}
    }
    if(s.latched){
      s.aim=target
      eye.x=mix(eye.x,target.x,.27);eye.y=mix(eye.y,target.y,.27)
    }
    if(s.seconds>=s.duration-1e-9){
      s.seconds=s.duration;s.go=false;s.result=s.latched?'late':'miss';s.partial=0
      return 'end'
    }
  }
  return signal
}
export function headAngles(s,index){
  const {x,y}=s.heads[index]
  // Viewed from the rear, A is on screen left. The aperture looks down
  // local +Z. Use the actual orthogonal pivots of the imported telescope.
  return {yaw:(index?3:-3)*rad+11*rad*x,pitch:9*rad*y}
}
