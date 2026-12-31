// Reproducible U35 link rehearsal. No rendering or real contact data.
// Compare the fixed-clock follower to a conservative velocity cap and
// a higher-rate integrator. Record event tapes so all claims are replayable.
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {chassis,Hz,dense,standard,pulse,advance,rating,tick,command,finished,
        flightRates,frameSeconds,modes,linkRecord,resumeLink,error} from '../src/downlink.js'
import {passes,shortest,contact,mask,limit} from '../src/passes.js'
import {rad} from '../src/flight.js'
export const tapes=[
 [
    [[60,1]],
    [[0,dense],[60,1]],
    [[0,dense],[56,standard],[62,1],[70,dense],[89,pulse],[139,standard],[157,dense]]
 ],
 [
    [[60,1],[131,2]],
    [[0,dense],[60,1],[131,2]],
    [[0,dense],[23,pulse],[60,1],[108,standard],[119,dense],[137,2],[160,pulse]]
 ],
 [
    [[48,1],[118,2],[185,3]],
    [[0,dense],[48,1],[118,2],[185,3]],
    [[0,dense],[42,1],[113,2],[131,pulse],[178,3],[215,pulse],[253,pulse]]
 ]
]
export function run(mode,events,opts={}){
 const {hz=Hz,kit='',rate=flightRates,tape=false,verify=false,start=0}=opts
 const s=chassis(mode,kit,hz)
 s.az=start
 const rows=[],locks=[],lostAt=[],denied=[],win=passes[mode]
 let n=0,acquired=0,top=0,vel=0,accel=0,startFrame=0,maxSettled=0
 let lo=Infinity,hi=0
 const stamp=v=>Math.round(v*hz)
 while(!finished(s)){
   while(n<events.length&&stamp(events[n][0])<=s.tick){
     const [t,k]=events[n++]
     if(!command(s,k))denied.push([t,k])
   }
   const {tick:prev,vx,vy,id,total,rx,lock}=s
   if(tape)rows.push([s.az,s.alt,s.tick,s.id,Number(lock)])
   if(!rx)startFrame=prev
   tick(s,rate)
   const deg=s.residual/rad
   if(verify){
      const peakW=Math.max(Math.abs(s.vx)/rate.az,Math.abs(s.vy)/rate.alt)
      const peakA=Math.max(Math.abs(s.vx-vx)*hz/rate.ax,Math.abs(s.vy-vy)*hz/rate.ay)
      vel=Math.max(vel,peakW)
      accel=Math.max(accel,peakA)
      assert.ok(peakW<=1+1e-8&&peakA<=1+1e-8)
      if(s.total>total){
         assert.ok(startFrame>=win[id].open*hz&&s.tick<=win[id].close*hz)
         assert.equal(s.tick-startFrame,hz*frameSeconds)
         assert.ok(lock&&s.lock)
         assert.ok(s.total-total<=2&&s.tiles[id]<=modes[s.mode].packets[id])
      }
      assert.equal(s.tiles.reduce((v,i)=>v+i,0),s.total)
      assert.ok(s.alt>=0&&s.alt<=85*rad+1e-8)
      lo=Math.min(lo,s.alt/rad);hi=Math.max(hi,s.alt/rad)
      if(s.lock&&!lock){locks.push([s.tick/hz,id]);acquired=s.tick}
      if(lock&&!s.lock)lostAt.push([s.tick/hz,id])
      if(s.lock)top=Math.max(top,deg)
      if(s.lock&&s.tick>acquired+hz)maxSettled=Math.max(maxSettled,deg)
   }
 }
 const {tiles,total,lost,tick:at}=s
 if(hz===Hz&&verify&&rate===flightRates&&start===0){
    const replay=resumeLink(mode,linkRecord(s))
    assert.deepEqual(replay,s)
 }
 const summary={total,tiles,lost,at,denied,stars:rating(s).stars}
 return {summary,servo:{locks,lostAt,top,maxSettled,lo,hi,vel,accel},rows}
}
export function compare(mode,events,options={}){
 const factor=5
 const a=run(mode,events,{...options,verify:true,tape:true})
 const b=run(mode,events,{...options,hz:Hz*factor,verify:true,tape:true})
 let peak=0,settled=0,mean=0,count=0
 for(const [az,alt,t,i,lock] of a.rows){
   const entry=b.rows[t*factor]
   if(!entry||i!==entry[3])continue
   const residual=error(az,alt,{az:entry[0],alt:entry[1]})/rad
   peak=Math.max(peak,residual)
   mean+=residual;count++
   if(lock&&entry[4])settled=Math.max(settled,residual)
 }
 return {mode,events,options,comparison:{peak,settled,mean:mean/count,count},
   standard:a.summary,axes:a.servo,fine:b.summary,reference:b.servo}
}
export function study(){
 const slow={...flightRates,az:3.6*rad,alt:3.2*rad}
 const rows=[]
 for(const [mode,plans] of tapes.entries()){
    rows.push(plans.map(events=>run(mode,events,{verify:true}).summary))
 }
 const cases=[]
 for(const [m,plans] of tapes.entries()){
   const e=plans.at(-1)
   const switches=e.map(([s,k],i)=>[s?s+.032*(i%3+.2):s,k])
   const head=m===0?-178*rad:179*rad
   cases.push(compare(m,e,{rate:slow}),compare(m,e),compare(m,switches),compare(m,switches,{start:head}))
 }
 return {settings:{rate:flightRates,Hz,referenceHz:Hz*5,slow},tapes,rows,cases}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const r=study()
 console.table(r.cases.map(({mode,axes,standard,fine,comparison})=>[mode,standard.total,fine.total,axes.lostAt.length,
   +axes.maxSettled.toFixed(5),+comparison.peak.toFixed(5),+comparison.settled.toFixed(5)]))
 writeFileSync(process.argv[2]??'work/experiments/linkTrial.json',JSON.stringify(r,null,2))
}
