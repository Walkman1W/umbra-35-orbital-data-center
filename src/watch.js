import {contracts,balance,safeDesign,nCool,day,night,efficiency} from './berth.js'

// Four independent shift logs. Each command addresses the active compute
// bays, in hull order. Everything that follows is derived, including records.
export const watchCount=6
export const nightPriority=1.5
export const starsAt=[65,76,86]
const tol=1e-7
export const watches=()=>contracts.map(()=>null)
export const sameHull=(a,b)=>a?.length===7&&a.every((v,i)=>v===b?.[i])
export const ids=m=>m.eq.flatMap((e,i)=>e.compute?[i]:[])
export const uniform=(m,n=4)=>Array(m.cpus).fill(n)
const validOrder=(m,a)=>Array.isArray(a)&&a.length===m.cpus&&a.every(v=>Number.isInteger(v)&&v>=0&&v<=4)
export const shiftRate=(m,service)=>100*service/(m.it*3*(day+night*nightPriority)/60)
export const shiftMedals=value=>starsAt.filter(k=>value+tol>=k).length

// Fault locations are determined once by the installed layout, never by
// the current order. A bypass is a separate conductor and remains healthy.
export function timetable(m,step){
 const sunny=step%2===0
 const duration=sunny?day:night
 const weight=sunny?1:nightPriority
 const production=sunny?m.solar*(step===2?.62:1):0
 const outage=step===3?m.eq.findIndex(e=>e.rad&&e.compute):-1
 const isolated=step===3&&outage<0?m.eq.findIndex(e=>e.rad):outage
 const stressed=step===4?m.links.reduce((i,e,j)=>Math.abs(e.daylight)/e.power>Math.abs(m.links[i].daylight)/m.links[i].power?j:i,0):-1
 const transmit=step===5?8:0
 return {step,sunny,duration,weight,production,isolated,stressed,transmit}
}
export function dispatchWatch(m,step,start,orders){
 if(!m.valid||!Number.isInteger(step)||step<0||step>=watchCount||!Number.isFinite(start)||
    start<m.reserve-tol||start>m.cap+tol||!validOrder(m,orders))return null
 const event=timetable(m,step)
 const {sunny,duration,weight,production,isolated,stressed,transmit}=event
 const hours=duration/60
 const it=m.c.kw*orders.reduce((s,v)=>s+v,0)/4
 const demand=it+14+transmit,heat=demand+4
 const radiators=m.radiators-Number(isolated!==-1),cooling=radiators*nCool
 const dcMax=sunny?Math.max(0,Math.min(production-demand,(m.cap-start)/hours/efficiency)):0
 let lower=0,upper=dcMax,pv=0,cells=0,fins=0,watts=0,at=0
 const links=[]
 // Left-to-right DC flow at each joint is affine in charging power.
 // Intersect six closed feasible intervals, then maximize usable charge.
 for(let i=0;i<6;i++){
   const e=m.eq[i],link=m.links[i]
   const power=link.power-(i===stressed?m.c.bus*.48:0)
   const thermal=link.thermal
   pv+=+e.pv;cells+=+e.battery;fins+=Number(e.rad&&i!==isolated)
   watts+=2+(i===0?transmit:0)+(e.compute?orders[at++]*m.c.kw/4:0)
   const b=cells/m.cells,p=pv/m.panels
   const offset=demand*(sunny?p:b)-watts
   const coefficient=sunny?p-b:0
   if(Math.abs(coefficient)>1e-10){
     const a=(-power-offset)/coefficient,b=(power-offset)/coefficient
     lower=Math.max(lower,Math.min(a,b));upper=Math.min(upper,Math.max(a,b))
   }
   const loop=watts+(i+1)*4/7-heat*fins/radiators
   links.push({offset,coefficient,power,thermal,loop,boost:link.boost})
 }
 const charge=lower<=upper+tol?Math.max(0,upper):Math.min(dcMax,Math.max(0,lower))
 let worst=-1,limitAt=-1
 for(const [i,e] of links.entries()){
   const dc=e.offset+e.coefficient*charge
   const dr=Math.abs(dc)/e.power,hr=Math.abs(e.loop)/e.thermal
   e.daylight=sunny?dc:0;e.umbra=sunny?0:dc
   e.dc=dc;e.ratio=Math.max(dr,hr)
   e.kind=hr>dr?'heat':sunny?'day':'night'
   e.over=e.ratio>1+tol
   if(e.ratio>worst){worst=e.ratio;limitAt=i}
 }
 const end=start+hours*(sunny?charge*efficiency:-demand/efficiency)
 const work=it*hours,service=weight*work
 const shortfall=m.reserve-end
 const issue=sunny&&demand>production+tol?'solar':heat>cooling+tol?'thermal':worst>1+tol?'link':shortfall>tol?'reserve':null
 return {...event,start,end,charge,dcMax,lower,upper,links,worst,limitAt,it,demand,heat,cooling,shortfall,work,service,valid:!issue,issue,orders:orders.slice()}
}

export function replay(m,series){
 if(!m.valid)return null
 let energy=m.dawn,work=0,service=0
 const log=[]
 if(Array.isArray(series))for(const orders of series.slice(0,watchCount)){
   const r=dispatchWatch(m,log.length,energy,orders)
   if(!r?.valid)break
   log.push(r)
   energy=r.end;work+=r.work;service+=r.service
 }
 const done=log.length===watchCount
 const rate=shiftRate(m,service)
 const stars=done?shiftMedals(rate):0
 return {energy,work,service,log,rate,done,stars,step:log.length}
}
function record(mode,saved){
 const design=safeDesign(saved?.design),m=balance(mode,design)
 if(!m.valid)return null
 const flight=replay(m,saved.orders)
 return flight.done?{design,orders:flight.log.map(e=>e.orders),rate:flight.rate,stars:flight.stars}:null
}
export function restoreWatches(saved){
 return contracts.map((_,i)=>{
   const o=saved?.[i]
   if(!o?.design)return null
   const design=safeDesign(o.design),m=balance(i,design)
   if(!m.valid)return null
   const last=replay(m,o.orders),best=record(i,o.best)
   const draft=validOrder(m,o.draft)?o.draft.slice():uniform(m)
   const book={design,orders:last.log.map(e=>e.orders),draft,best}
   if(last.done)saveRecord(book,last)
   return book
 })
}
export function openWatch(m,old,resume=true){
 if(!m.valid)return null
 if(resume&&sameHull(old?.design,m.design))return old
 return {design:m.design.slice(),orders:[],draft:uniform(m),best:old?.best??null}
}
function saveRecord(book,flight){
 if(!book.best||book.best.rate+tol<flight.rate)
   book.best={design:book.design.slice(),orders:book.orders.map(a=>a.slice()),rate:flight.rate,stars:flight.stars}
}
export function review(m,book){
 if(!sameHull(book?.design,m.design)||!m.valid)return null
 const history=replay(m,book.orders)
 const ahead=history.done?null:dispatchWatch(m,history.step,history.energy,book.draft)
 // Preview the most that could be spent after sunset, even before routing
 // and radiator limits. Do not count the reserve as dispatchable energy.
 const margin=ahead?.sunny?(ahead.end-m.reserve)*efficiency*60/night-14-(history.step===4?8:0):null
 return {...history,ahead,margin}
}
export function acceptOrder(m,book){
 const state=review(m,book)
 if(!state?.ahead?.valid||state.step!==book.orders.length)return null
 const next=state.ahead
 book.orders.push(next.orders.slice())
 const history=replay(m,book.orders)
 if(history.done)saveRecord(book,history)
 return next
}
export function undoWatch(book){
 if(!book?.orders.length)return false
 book.draft=book.orders.pop()
 return true
}
