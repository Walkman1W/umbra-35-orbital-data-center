import {bound} from './flight.js'
// Short-range docking game. In a co-moving frame x,y are lateral metres,
// gap is positive separation and v is the positive closing rate (m/s).
// Each pulse spends a fraction of the remaining delta-v, including autopilot.
export const dockLimits={offset:.245,drift:.064,closing:.23,capture:.32,cruise:.82,crawl:.18}
export const pulseSize=.095
export const axes={left:[-1,0],right:[1,0],up:[0,1],down:[0,-1]}
export function rendezvousState(){
  return {x:-1.52,y:.76,vx:.19,vy:-.095,gap:11.2,v:.82,budget:2.25,time:0,brake:false,steady:false,
    go:false,assist:false,used:false,aborts:0,locked:false,miss:'',action:0,jet:'',spark:0}
}
const hypot=Math.hypot
export function dockRead(s){
  const offset=hypot(s.x,s.y)
  const drift=hypot(s.vx,s.vy)
  const aim=offset<=dockLimits.offset
  const still=drift<=dockLimits.drift
  const slow=s.v<=dockLimits.closing
  const ready=aim&&still&&slow
  const minimum=Math.max(0,(s.v*s.v-dockLimits.closing**2)/.5)+dockLimits.capture
  const window=s.gap<=3.15&&s.gap>=minimum
  return {offset,drift,aim,still,slow,ready,minimum,window}
}
export function pulse(s,k){
  if(s.locked||s.miss||s.assist||!axes[k])return
  const [x,y]=axes[k]
  const vx=bound(s.vx+x*pulseSize,-.57,.57),vy=bound(s.vy+y*pulseSize,-.57,.57)
  const cost=hypot(s.vx-vx,s.vy-vy)
  if(s.budget<cost)return
  Object.assign(s,{budget:s.budget-cost,vx,vy,jet:k,spark:.34,steady:false})
}
export function retryDock(s){
  const {assist,aborts}=s
  Object.assign(s,rendezvousState(),{assist,aborts:aborts+1})
}
export function approach(s,dt){
  if(!s.go||s.locked||s.miss)return
  const {cruise,crawl,capture}=dockLimits
  for(let time=dt;time>1e-9;time-=1/120){
    const h=Math.min(time,1/120)
    let ax=0,ay=0
    if(s.assist){
      s.used=true
      if(s.gap<=2.43)s.brake=true
      // Velocity servo on two axes with a shared thrust and propellant cap.
      ax=bound(-s.x*.68,-.33,.33)-s.vx
      ay=bound(-s.y*.68,-.33,.33)-s.vy
    }else if(s.steady){ax=-s.vx;ay=-s.vy}
    const k=Math.min(1,h*.58/Math.max(.0001,hypot(ax,ay)))
    ax*=k;ay*=k
    const az=bound((s.brake?crawl:cruise)-s.v,-.25*h,.25*h)
    const cost=hypot(ax,ay)+Math.abs(az)
    const scale=cost>0?Math.min(1,s.budget/cost):1
    s.budget=Math.max(0,s.budget-cost*scale)
    s.spark=Math.max(0,s.spark-h)
    s.x+=(s.vx+.5*ax*scale)*h
    s.y+=(s.vy+.5*ay*scale)*h
    s.gap-=(s.v+.5*az*scale)*h
    s.vx+=ax*scale;s.vy+=ay*scale;s.v+=az*scale
    if(hypot(ax,ay)>.14*h&&s.spark<=.07){
      s.jet=Math.abs(ax)>Math.abs(ay)?ax>0?'right':'left':ay>0?'up':'down'
      s.spark=.126
    }
    s.time+=h
    const a=dockRead(s)
    if(s.budget<.000001&&!a.ready)s.miss='fuel'
    if(a.offset>3.1)s.miss='drift'
    if(s.gap<=capture){
      s.gap=capture
      if(a.ready)s.locked=true
      else s.miss=!a.slow?'speed':!a.aim?'offset':'drift'
    }
    if(s.locked||s.miss){s.go=false;return}
  }
}
