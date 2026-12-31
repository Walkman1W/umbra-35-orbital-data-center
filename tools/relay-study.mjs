// Assignment proof and holdouts for TANGENT. Both receivers can always
// reach a new target in under one slot. A counterfactual zero-slew schedule
// bounds the achievable payload. Reconstruct that plan on both real
// trunnions and keep only witnesses that actually achieve the bound.
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {writeFileSync} from 'node:fs'
import {transfer,orderCode,extract,capacity,previewOrder,commitOrder,done,
  gainFor,available,relayRating,relayRecord,quicker,boosters,relayFrame} from '../src/crosslink.js'
import {modes} from '../src/payload.js'
import {steps} from '../src/cross-track.js'
import {passes} from '../src/passes.js'

const total=v=>v.reduce((a,b)=>a+b,0)
export function table(m,k=''){
 return Array.from({length:steps[m]},(_,n)=>passes[m].map((_,id)=>{
   const a=capacity(m,n,0,n?id:-1,id),b=capacity(m,n,1,n?id:-1,id)
   return [false,true].map(boost=>Math.max(available(a,k,boost),available(b,k,boost)))
 }))
}
function plan(mode,kit,pairs){
 let s=transfer(mode,kit)
 for(const [slot,[id,b]] of pairs.entries()){
    if(done(s))break
    const next=pairs.slice(slot+1).find(([j])=>id!==j)?.[0]??(id+1)%s.cap.length
    const code=orderCode(quicker(s,id),id,next,!!b)
    s=commitOrder(s,code)
    assert.ok(s)
 }
 return relayRecord(s)
}
export function solve(mode,kit='',wantPulse=true){
 const max=table(mode,kit),n=max.length
 const cap=modes[mode].packets
 const ids=[...cap.keys()],goal=total(cap)
 const opportunities=Array.from({length:n+1},(_,i)=>ids.map(j=>total(max.slice(i).map(r=>r[j][+wantPulse]))))
 const seen=new Set()
 const visits={states:0,pruned:0,leaves:0,duplicates:0}
 let best={total:-1},upper=-1
 function visit(i,sent,holds,hot,path){
   if(upper===goal)return
   if(i===n||total(sent)===goal){
      visits.leaves++
      const size=total(sent)
      if(size>upper)upper=size
      if(size>best.total){
         const actual=plan(mode,kit,path)
         if(actual.total>best.total)best={...actual,pairs:path}
      }
      return
   }
   const left=cap.map((v,j)=>v-sent[j])
   const rem=max.slice(i).map(row=>row.map(([a,b],j)=>[Math.min(left[j],a),Math.min(left[j],b)]))
   const base=rem.map(a=>Math.max(...a.map(([c])=>c)))
   const potential=rem.map((row,j)=>Math.max(...row.map(([,b])=>b))-base[j]).sort((a,b)=>b-a)
   const a=total(left.map((v,j)=>Math.min(v,opportunities[i][j])))
   const b=total(base)+total(potential.slice(0,holds))
   if(total(sent)+Math.min(a,b)<=upper){visits.pruned++;return}
   const key=[i,...sent,holds,+hot].join('.')
   if(seen.has(key)){visits.duplicates++;return}
   seen.add(key)
   visits.states++
   const order=[]
   for(const j of ids)for(const boost of holds&&!hot?[0,1]:[0]){
       const moved=Math.min(max[i][j][boost],left[j])
       if(!moved||boost&&moved===Math.min(max[i][j][0],left[j]))continue
       const urgency=left[j]/Math.max(1,opportunities[i+1][j])
       order.push([j,boost,moved,Math.min(4,urgency)*8+moved-boost*(i<n-2?5:0)])
   }
   if(!order.length)order.push([0,0,0,0])
   order.sort((x,y)=>y[3]-x[3])
   for(const [j,b,amount] of order){
     const v=sent.slice();v[j]+=amount
     visit(i+1,v,holds-b,b&&kit!=='cool',[...path,[j,b]])
     if(upper===goal)return
   }
 }
 visit(0,cap.map(()=>0),wantPulse?boosters(mode,kit):0,false,[])
 // Naive: cycle in order with no prediction. Same tape but no lookahead.
 let simple=transfer(mode,kit),late=transfer(mode,kit)
 for(let n=0;n<steps[mode];n++){
   const id=n%ids.length
   if(!done(simple))simple=commitOrder(simple,orderCode(0,id,(id+1)%ids.length))
   if(!done(late)){
     const [j,pulse]=best.pairs[n]||[0,0]
     late=commitOrder(late,orderCode(0,j,(j+1)%ids.length,!!pulse))
   }
 }
 return {mode,kit,goal,visits,upper,best,late:relayRecord(late),simple:relayRecord(simple),max}
}
if(pathToFileURL(process.argv[1]).href===import.meta.url){
 const report=[]
 for(const mode of [0,1,2]){
   for(const kit of ['','cell','cool','laser']){
     const a=solve(mode,kit)
     report.push(a)
     if(!kit)console.log(a.max.map(q=>q.map(v=>v.join('/')).join('   ')).join('\n'))
     console.log(mode,kit||'base',a.upper,a.best.total,a.best.tiles,a.late.total,a.simple.total,a.visits.states,a.best.pairs.map(([i,p])=>i+(p?'+':'')).join(' '))
   }
 }
 writeFileSync(process.argv[2]??'work/experiments/relay-study.json',JSON.stringify(report,null,2))
 if(!report.every(q=>q.best.stars===3&&q.best.total===q.upper))process.exitCode=1
}
