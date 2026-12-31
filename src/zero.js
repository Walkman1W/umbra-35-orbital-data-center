// ZERO · normalized shaft servo. One input division is one physical line.
// The dedicated inspection clock is compressed. No command sets position.
import {bound,rad} from './flight.js'
import {counts,outer} from './vernier-drive.js'

export const hz=60,range=52,div=360/counts,pitch=outer*rad*div
export const offset=.217/outer/rad
export const angleFor=x=>x*div-offset
export const plans=[
 {name:['捕捉零位','Find zero'],indices:[0],start:-13.65,speed:4.8,acc:2.4,load:.38,cool:.032,seconds:22,par:9,hold:42,band:.81,fine:.34},
 {name:['反向复核','Reverse check'],indices:[0,-32,0],start:17.85,speed:5.6,acc:2.8,load:.56,cool:.023,seconds:48,par:33,hold:48,band:.51,fine:.26},
 {name:['热态标定','Hot bearings'],indices:[32,0,-32,0],start:-7.25,speed:6.4,acc:3.2,load:.68,cool:.021,seconds:61,par:46,hold:54,band:.36,fine:.19}
]
export const coolGear=.525
export function fresh(mode){
 if(!Number.isInteger(mode)||!plans[mode])throw Error('No such calibration')
 return {mode,i:0,ticks:0,x:plans[mode].start,v:0,go:0,eco:false,duty:0,peak:0,hold:0,locks:[],tape:[],jog:null,end:'',stars:0}
}
export const target=s=>plans[s.mode].indices[Math.min(s.i,plans[s.mode].indices.length-1)]
export const error=s=>target(s)-s.x
export const canJog=s=>!s.end&&!s.jog&&!s.go&&!s.v
export const canLock=s=>canJog(s)&&Math.abs(error(s))<=plans[s.mode].band
export const forecast=s=>s.jog?s.jog.origin+s.jog.sign*.25:s.x+s.v*Math.abs(s.v)/(2*plans[s.mode].acc)
export const residual=s=>target(s)-forecast(s)
export const worst=s=>Math.max(0,...s.locks.map(l=>Math.abs(l.offset)))
export const quality=s=>s.end==='ok'?1+Number(s.ticks<=plans[s.mode].par*hz)+Number(worst(s)<=plans[s.mode].fine&&s.peak<=.94):0

// Input alphabet -1, 0, 1 drive / brake / drive, ±2 quarter-line jog,
// 3 toggle speed cap. All events are tagged with the elapsed fixed ticks.
export function order(s,k){
 if(!Number.isInteger(k)||k< -2||k>3||s.end||s.jog||s.tape.length>=512)return false
 if(k===3)s.eco=!s.eco
 else if(Math.abs(k)===2){
    if(!canJog(s))return false
    s.jog={sign:Math.sign(k),origin:s.x,step:0}
 }else{
    if(s.go===k)return false
    s.go=k
 }
 if(k!==3)s.hold=0
 s.tape.push([s.ticks,k])
 return true
}
function finish(s,key){
 s.end=key
 s.stars=quality(s)
}
export function step(s){
 if(s.end)return false
 const p=plans[s.mode],dt=1/hz,old=s.v
 if(s.jog){
    // Symmetric 500 ms triangular move. Peak speed 1 division per second.
    const j=s.jog,t=++j.step*dt
    const r=t<=.25?t:.5-t
    s.x=j.origin+j.sign*(t<=.25?2*r*r:.25-2*r*r)
    s.v=j.sign*4*r
    if(j.step===30){s.jog=null;s.v=0}
 }else{
    const wanted=s.go*p.speed*(s.eco?coolGear:1)
    const accel=Math.sign(wanted-old)*p.acc
    const active=Math.min(dt,Math.abs(wanted-old)/p.acc)
    // Exact quadrature through speed saturation or a stop inside this tick.
    s.x+=old*active+.5*accel*active**2+wanted*(dt-active)
    s.v=active===dt&&Math.abs(wanted-old)>p.acc*dt+1e-11?old+accel*dt:wanted
 }
 // Count only energy removed by braking. A reversal crosses zero,
 // even if the two sub-tick endpoint speeds have the same magnitude.
 const braked=Math.max(0,old*old-(old*s.v<0?0:s.v*s.v))
 s.duty=Math.max(0,s.duty+p.load*braked/(p.speed*p.speed)-p.cool*dt)
 s.peak=Math.max(s.peak,s.duty)
 s.ticks++
 if(Math.abs(s.x)>=range){finish(s,'limit');return true}
 if(s.duty>=1){finish(s,'hot');return true}
 s.hold=canLock(s)?s.hold+1:0
 if(s.hold>=p.hold){
    s.locks.push({line:target(s),offset:error(s),tick:s.ticks})
    s.i++;s.hold=0
    if(s.i===p.indices.length){finish(s,'ok');return true}
 }
 if(s.ticks>=p.seconds*hz)finish(s,'late')
 return true
}
export function snapshot(s){
 return {ticks:s.ticks,tape:s.tape.map(r=>r.slice())}
}
export function playTo(mode,run,limit=run?.ticks){
 if(!plans[mode]||!Number.isInteger(mode)||!Number.isInteger(run?.ticks)||run.ticks<0||
    run.ticks>plans[mode].seconds*hz||!Array.isArray(run.tape)||run.tape.length>512)return null
 const s=fresh(mode),end=Math.min(run.ticks,limit)
 if(!Number.isInteger(end)||end<0)return null
 for(const pair of run.tape){
    if(!Array.isArray(pair)||pair.length!==2||!Number.isInteger(pair[0])||pair[0]<s.ticks||pair[0]>run.ticks)return null
    if(pair[0]>end)break
    while(s.ticks<pair[0])if(!step(s))return null
    if(!order(s,pair[1]))return null
 }
 while(s.ticks<end)if(!step(s))return null
 return s
}
export const summary=s=>({...snapshot(s),stars:s.stars,peak:s.peak,worst:worst(s),time:s.ticks/hz})
export function better(a,b){
 return !b||a.stars>b.stars||a.stars===b.stars&&
    (a.ticks<b.ticks||a.ticks===b.ticks&&(a.worst<b.worst||a.worst===b.worst&&a.peak<b.peak))
}
export function restoreZero(raw){
 return plans.map((p,i)=>{
    const latest=playTo(i,raw?.[i]?.draft),best=playTo(i,raw?.[i]?.best)
    return {best:best?.end==='ok'?summary(best):null,
      draft:latest&&!latest.end&&latest.ticks>0?{
        ...snapshot(latest),camera:[0,1,2,3].includes(raw[i].draft.camera)?raw[i].draft.camera:0,
        assist:raw[i].draft.assist!==false
      }:null}
 })
}
