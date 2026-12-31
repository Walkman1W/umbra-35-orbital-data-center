// TANGENT. One high-rate terminal transmits while the spare slews to a
// future contact. Orders are atomic. Timing, drawing and replay use the
// same intervals. The game-band forecast is independent of ECHO weather.
import {recoverRecent} from './manifest-log.js'
import {modes,kitOK,validSurvey,supply,payloadRank} from './payload.js'
import {beam,point,slewSeconds,settle,periodTicks,steps,epochTime} from './cross-track.js'
import {Hz} from './survey.js'
import {bound} from './flight.js'

export const relayNames=[
 ['双镜交班','Change of watch'],['掠过地缘','On the limb'],['四星接力','Four-way relay']
]
export const service=[
 ['##<.##.','.>###>#'],
 ['##<.>##...','.#<#.>>#.#','#.<###..##'],
 ['###..#..>...','.#.#<#.##...','>..##.#..#<#','.#<..#.#.###']
]
export const charBand={'#':[0,12],'.':[0,0],'<':[0,8],'>':[4,12]}
export const opportunity=(m,i,id)=>charBand[service[m][id][i]]
export const rateFor=r=>.971*bound((3200/r)**.68,.803,1.192)
export const gainFor=(kit,pulse)=>(kit==='laser'?1.061:1)*(pulse?1.521:1)
export const boosters=(mode,kit)=>modes[mode].bursts+Number(kit==='cell')
export const reserve=s=>boosters(s.mode,s.kit)-s.used
export const canPulse=s=>!s.hot&&reserve(s)>0&&!done(s)
export const done=s=>s.slot>=steps[s.mode]||s.tiles.every((v,j)=>v>=s.cap[j])
export const relayRating=s=>payloadRank(s.mode,s.tiles)
export const orderCode=(head,id,standby,boost=false)=>head+2*id+8*standby+32*Number(boost)
export const extract=code=>({head:code&1,id:(code>>1)&3,standby:(code>>3)&3,boost:!!(code&32)})
export function transfer(mode=0,kit='',pack=null){
 if(!Number.isInteger(mode)||!modes[mode]||!kitOK(kit))return null
 const survey=validSurvey(mode,pack)
 if(pack!=null&&(!survey||survey.kit!==kit))return null
 const cap=supply(mode,survey)
 return {mode,kit,survey,cap,tiles:cap.map(()=>0),orders:[],slot:0,heads:[-1,-1],used:0,hot:false}
}
const cache=new Map()
// Each table stores an antiderivative. Fractional first and last samples
// are retained, even for a lock that lands mid-tick. A zero-length
// sliver in an obstructed slot must never create a packet.
export function buildBand(mode,i,h,id,interval=opportunity(mode,i,id)){
 const base=epochTime(mode,i)
 const [open,close]=interval
 const start=beam(mode,id,base,h),end=beam(mode,id,base+periodTicks,h)
 const crossing=start.sky!==end.sky
 let left=0,right=periodTicks
 if(crossing){
    for(let k=0;k<31;k++){
       const mid=(left+right)/2
       if(beam(mode,id,base+mid,h).sky===start.sky)left=mid
       else right=mid
    }
 }
 // For these finite arcs the line clears the planet at most once in
 // a slot. The independent test scans the pass for any additional cuts.
 const a=Math.max(open,start.sky?0:crossing?right:periodTicks)
 const b=Math.min(close,end.sky?periodTicks:crossing?left:0)
 const sum=new Float64Array(periodTicks*Hz+1)
 if(a<b){
    for(let j=0;j<sum.length-1;j++){
       const t=base+(j+.5)/Hz
       sum[j+1]=sum[j]+rateFor(beam(mode,id,t,h).range)/Hz
    }
 }
 return {a,b,sum,open,close,blocked:a>=b&&close>open,trimmed:a>open||b<close,
          start,end,centre:beam(mode,id,base+6,h)}
}
export function windowAt(mode,i,h,id){
 const index=128*mode+8*i+4*h+id
 if(!cache.has(index))cache.set(index,buildBand(mode,i,h,id))
 return cache.get(index)
}
const integral=(sum,t)=>{
 const u=bound(t,0,periodTicks)*Hz,k=Math.floor(u)
 return k===sum.length-1?sum[k]:sum[k]+(u-k)*(sum[k+1]-sum[k])
}
export function capacity(mode,i,h,from,id,band=windowAt(mode,i,h,id)){
 const slew=slewSeconds(mode,i,h,from,id)
 const lock=slew?slew+settle:0
 const start=Math.max(lock,band.a)
 const charge=band.b>start?integral(band.sum,band.b)-integral(band.sum,start):0
 return {band,lock,start,charge,air:Math.max(0,band.b-start)}
}
export const available=(lot,kit,boost)=>Math.floor(1e-10+lot.charge*gainFor(kit,boost))
export function previewOrder(s,code){
 if(done(s)||!Number.isInteger(code)||code<0||code>63)return null
 const {head,id,standby,boost}=extract(code)
 if(id>=s.cap.length||standby>=s.cap.length||id===standby||boost&&!canPulse(s))return null
 const lot=capacity(s.mode,s.slot,head,s.heads[head],id)
 const need=s.cap[id]-s.tiles[id]
 const n=available(lot,s.kit,boost)
 const target=head?[standby,id]:[id,standby]
 return {...lot,head,id,standby,boost,need,n,code,target,added:Math.min(need,n)}
}
export function commitOrder(s,code){
 const p=previewOrder(s,code)
 if(!p)return null
 const tiles=s.tiles.slice()
 tiles[p.id]+=p.added
 return {...s,slot:s.slot+1,heads:p.target,tiles,orders:[...s.orders,code],
     hot:p.boost&&s.kit!=='cool',used:s.used+Number(p.boost)}
}
export function relayFrame(s,plan=null,elapsed=0){
 const t=plan?bound(elapsed,0,periodTicks):0
 const time=epochTime(s.mode,s.slot)+t
 const heads=s.heads.map((a,h)=>point(s.mode,s.slot,h,a,plan?.target[h]??a,t))
 let added=0,flow=false
 if(plan){
   const {start,band,id,boost}=plan
   const stop=Math.min(t,band.b)
   if(stop>start){
      const delivered=(integral(band.sum,stop)-integral(band.sum,start))*gainFor(s.kit,boost)
      added=Math.min(plan.added,Math.floor(delivered+1e-10))
   }
   flow=t>=start&&t<band.b&&added<s.cap[id]-s.tiles[id]
 }
 return {time,heads,added,flow}
}
// The recommended terminal minimises time to acquire. The operator
// can instead pin A or B, or aim the idle head one slot in advance.
export function quicker(s,id){
 if(done(s))return 0
 const test=h=>capacity(s.mode,s.slot,h,s.heads[h],id)
 const a=test(0),b=test(1)
 return +(b.lock<a.lock)
}
export function relayRecord(s){
 const {stars,total}=relayRating(s)
 return {kit:s.kit,survey:s.survey,orders:[...s.orders],total,
    stars:done(s)?stars:0,tiles:[...s.tiles]}
}
export function resumeRelay(mode,row){
 if(!row||!Array.isArray(row.orders)||!steps[mode]||row.orders.length>steps[mode]||!kitOK(row.kit))return null
 let s=transfer(mode,row.kit,row.survey)
 if(!s)return null
 for(const code of row.orders){
    s=commitOrder(s,code)
    if(!s)return null
 }
 return s
}
export function restoreRelays(rows){
 return modes.map((_,mode)=>{
   const row=rows?.[mode]
   const get=(key,final)=>{
      const s=resumeRelay(mode,typeof key==='object'?key:row?.[key])
      return s&&done(s)===final&&(!final||relayRating(s).stars)?relayRecord(s):null
   }
   const draft=get('draft',false)
   return {draft,best:get('best',true),delivery:get('delivery',true),recent:recoverRecent(row,draft,e=>get(e,false))}
 })
}
