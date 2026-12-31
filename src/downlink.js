// ECHO · recover ordered tiles from a set of overlapping satellite passes.
// Pure fixed-clock rules. The viewer, rehearsal and recoveries share these
// functions. The game uses coarse pointing with an abstract fine tracker.
import {rad,bound} from './flight.js'
import {Hz} from './survey.js'
import {done as transferred,resumeRelay,relayRecord,relayRating} from './crosslink.js'
import {recoverRecent} from './manifest-log.js'
import {modes,kitOK,validSurvey,payloadRank} from './payload.js'
export {modes,kitOK,validSurvey}
import {contact,shortest,mask,limit,passes,endTime,dawnCross} from './passes.js'
export {Hz}
export const frameSeconds=3,standard=4,dense=5,pulse=6
export const pulseGain=6.5
export const holdSeconds=10
export const maxOrders=768
export const flightRates={az:6.6*rad,alt:4.65*rad,ax:3.3*rad,ay:2.56*rad,band:.43}
export const marginNeed=s=>s.coding===dense?6:0
export const highGain=kit=>kit==='laser'?1.4:0
export const burstCount=(mode,kit)=>modes[mode].bursts+(kit==='cell'?1:0)
export const burstSeconds=kit=>kit==='cool'?24:18
export const left=s=>burstCount(s.mode,s.kit)-s.used
export const isActive=s=>s.tick<s.until
export const chassis=(mode=0,kit='',hz=Hz)=>({
 mode,kit,hz,tick:0,seconds:endTime(mode),end:hz*endTime(mode),noon:dawnCross(mode),
 az:0,alt:7.5*rad,vx:0,vy:0,residual:Math.PI,hold:0,lock:false,
 id:0,tiles:passes[mode].map(()=>0),lost:0,rx:0,channel:standard,coding:standard,
 until:0,cool:0,used:0,orders:[],total:0
})
export const ceiling=s=>s.relay?.tiles??modes[s.mode].packets
export const complete=s=>s.tiles.every((p,i)=>p===ceiling(s)[i])
export const finished=s=>s.tick>=s.end||complete(s)
export const full=s=>s.tiles[s.id]>=ceiling(s)[s.id]
export const free=s=>s.lock&&left(s)>0&&!full(s)&&s.tick>=s.cool&&!finished(s)
export const rising=(s,id=s.id)=>contact(passes[s.mode][id],s.tick/s.hz,s.noon)
export const gain=s=>highGain(s.kit)+(isActive(s)?pulseGain:0)
export function status(s,obs=rising(s)){
 const now=s.tick/s.hz
 const bird=passes[s.mode][s.id]
 const db=obs.margin+gain(s)
 return {...obs,db,now,type:finished(s)?'end':full(s)?'full':now>=bird.close?'past':!obs.sky?'mask':
   !s.lock?'slew':!obs.gate?'wait':db<marginNeed(s)?'fade':'rx'}
}
// Commands are a compact event tape. A coding change is latched on the
// next whole packet. A new spacecraft interrupts an unfinished packet.
function interrupt(s){
 if(s.rx>0)s.lost++
 s.rx=0;s.coding=s.channel
}
export function command(s,k){
 if(!Number.isInteger(k)||k<0||k>pulse||finished(s)||s.orders.length>=maxOrders)return false
 if(k<standard){
    if(k>=s.tiles.length||k===s.id)return false
    s.id=k;s.lock=false;s.hold=0;s.residual=Math.PI
    interrupt(s)
 }else if(k===pulse){
    if(!free(s)||!rising(s).gate)return false
    s.used++
    s.until=s.tick+burstSeconds(s.kit)*s.hz
    s.cool=s.until+holdSeconds*s.hz
 }else{
    if(k===s.channel)return false
    s.channel=k
    if(s.rx===0)s.coding=k
 }
 s.orders.push(s.tick*8+k)
 return true
}
// Velocity feed-forward plus a braking ramp. The relative speed request
// satisfies d = u^2 / (2a) + band*u before saturation.
function speed(v,e,feed,max,a,band,dt){
 const b=a*band
 const correction=Math.sign(e)*(Math.sqrt(b*b+2*a*Math.abs(e))-b)
 const goal=bound(feed+correction,-max,max)
 return v+bound(goal-v,-a*dt,a*dt)
}
export function steer(s,p,rate=flightRates){
 const dt=1/s.hz,z=bound(p.alt,mask,limit)
 const vx=speed(s.vx,shortest(p.az-s.az),p.azSpeed,rate.az,rate.ax,rate.band,dt)
 const vy=speed(s.vy,z-s.alt,z===p.alt?p.altSpeed:0,rate.alt,rate.ay,rate.band,dt)
 s.az=shortest(s.az+.5*dt*(s.vx+vx))
 s.alt=bound(s.alt+.5*dt*(s.vy+vy),0,85*rad)
 s.vx=vx;s.vy=vy
}
// Great-circle error. Half-angle form preserves small nonzero residuals.
export function error(az,alt,p){
 const x=Math.sin(.5*(az-p.az)),y=Math.sin(.5*(alt-p.alt))
 return 2*Math.asin(Math.sqrt(bound(y*y+Math.cos(alt)*Math.cos(p.alt)*x*x)))
}
export function tick(s,rate=flightRates){
 if(finished(s))return false
 const bird=passes[s.mode][s.id]
 const t=s.tick/s.hz,p=contact(bird,t,s.noon)
 const q=contact(bird,(s.tick+1)/s.hz,s.noon)
 steer(s,p,rate)
 s.residual=error(s.az,s.alt,q)
 const window=p.gate&&p.sky&&q.sky
 const ok=s.lock&&window&&Math.min(p.margin,q.margin)+gain(s)>=marginNeed(s)
 // Hysteresis. The small exit cone avoids chatter while the mount
 // crosses the meridian. An incoming slot may be acquired in advance.
 if(q.sky&&s.residual<=(s.lock?.32:.14)*rad){
    s.hold=Math.min(s.hz*.8,s.hold+1)
    s.lock=s.hold>=s.hz*.8
 }else{
    s.hold=0;s.lock=false
 }
 if(ok&&s.lock&&!full(s)){
    s.rx++
    if(s.rx>=frameSeconds*s.hz){
       const n=Math.min(s.coding===dense?2:1,ceiling(s)[s.id]-s.tiles[s.id])
       s.tiles[s.id]+=n
       s.total+=n;s.rx=0;s.coding=s.channel
    }
 }else interrupt(s)
 s.tick++
 if(s.tick===bird.close*s.hz||finished(s))interrupt(s)
 return true
}
export function advance(s,to,rate=flightRates){
 while(s.tick<to&&tick(s,rate)){}
 return s
}
export function rating(s){return payloadRank(s.mode,s.tiles)}
// Keep the source campaign survey and relay in the trace. All delivery
// limits are rebuilt from the event tapes on import.
export function loadRelay(s,row){
 if(s.tick||s.orders.length||row?.kit!==s.kit)return null
 const closed=resumeRelay(s.mode,row)
 if(!closed||!transferred(closed)||!relayRating(closed).stars)return null
 s.relay=relayRecord(closed)
 if(s.relay.survey)s.survey=s.relay.survey
 else delete s.survey
 return s
}
export function chainMedals(s){
 return s.relay?.survey&&finished(s)?Math.min(s.relay.survey.stars,s.relay.stars,rating(s).stars):0
}
export function linkRecord(s){
 const done=finished(s)
 const {stars}=rating(s)
 return {kit:s.kit,survey:s.survey??null,...(s.relay?{relay:s.relay}:{}),tick:s.tick,orders:s.orders.slice(),stars:done?stars:0,total:s.total,tiles:s.tiles.slice()}
}
export function resumeLink(mode,row){
 if(!Number.isInteger(mode)||!modes[mode]||!row||!kitOK(row.kit)||!Array.isArray(row.orders)||row.orders.length>maxOrders)return null
 const s=chassis(mode,row.kit)
 if(row.relay!=null){
   if(!loadRelay(s,row.relay))return null
   // The embedded survey is authoritative for relayed runs.
   if(row.survey&&(row.survey.kit!==s.survey?.kit||JSON.stringify(row.survey.play)!==JSON.stringify(s.survey?.play)))return null
 }else if(row.survey){s.survey=validSurvey(mode,row.survey);if(!s.survey)return null}
 if(!Number.isInteger(row.tick)||row.tick<0||row.tick>s.end)return null
 for(const packed of row.orders){
   if(!Number.isInteger(packed)||packed<0||packed>=s.end*8)return null
   const at=Math.floor(packed/8)
   if(at<s.tick||at>row.tick)return null
   if(advance(s,at).tick!==at||!command(s,packed%8))return null
 }
 return advance(s,row.tick).tick===row.tick?s:null
}
export function restoreLinks(rows){
 return modes.map((_,mode)=>{
   const entry=rows?.[mode]
   const get=(key,final)=>{
      const s=resumeLink(mode,typeof key==='object'?key:entry?.[key])
      return s&&finished(s)===final?linkRecord(s):null
   }
   const draft=get('draft',false),best=get('best',true)
   const chain=get('chain',true),recent=recoverRecent(entry,draft,e=>get(e,false))
   const verified=chain&&resumeLink(mode,chain)
   return {draft,best,recent,chain:verified&&chainMedals(verified)?chain:null}
 })
}
