// TIDE · short, local, spherical imaging exercise. All geographic and
// mission coordinates are fictional. Advance with atomic scene orders,
// then animate the exact same pointing tape on the presentation clock.
import {rad,bound,mix} from './flight.js'
export const radius=6371,orbiter=radius*1.067,period=5400,Hz=20
const rate=Math.PI*2/period
export const cross=111,width=64,height=36
export const span=12*Hz,shutter=[36,72],batch=[4*Hz,8*Hz],settle=9
export const gimbal={az:10.6*rad/Hz,tilt:5.6*rad/Hz}
export const marks=[
 // matching points in the original overhead photograph
 [.201,.186,'水坝','Dam'],[.203,.48,'河桥','Bridge'],[.48,.354,'北滩','Marsh'],
 [.41,.647,'南堤','Levee'],[.819,.198,'货港','Harbor'],[.73,.776,'南岬','Cape'],[.638,.469,'分汊','Fork']
]
export const jobs=[
 {id:'DELTA',name:['河口初测','Estuary'],seconds:37,burst:3,goals:[3,5,6],
  rows:[[0,1,13],[1,8,23],[4,17,30]]},
 {id:'BOROUGH',name:['两岸复拍','Crossings'],seconds:38,burst:5,goals:[5,7,9],
  rows:[[0,3,16],[1,9,22],[2,1,12],[4,22,32],[3,14,27]]},
 {id:'INLET',name:['潮前拼图','Spring tide'],seconds:44,burst:6,goals:[7,9,11],
  rows:[[0,1,12],[1,5,18],[2,3,15],[3,16,27],[4,28,39],[5,17,31],[6,12,25]]}
]
export const passEnd=(mode,kit='')=>Hz*(jobs[mode].seconds+(kit==='laser'?2:0))
export const reserve=(mode,kit='')=>Hz*(jobs[mode].burst+(kit==='cell'?4:kit==='cool'?3:0))
const validKit=id=>['cell','cool','laser'].includes(id)?id:''
export function pass(mode=0,kit=''){
 const m=Number.isInteger(mode)&&jobs[mode]?mode:0
 return {mode:m,kit:validKit(kit),clock:0,burst:reserve(m,kit),buffer:0,az:2.55,tilt:.378,records:[],ended:false}
}
// Longitude increases to the right. Positive cross-track points to the
// bottom of the chart. The spacecraft flies left to right along -Z. Y up.
export function sight(u,v,time,mode){
 const lat=(cross+(v-.5)*height)/radius
 const delta=(u-.5)*width/radius-(time-jobs[mode].seconds*.5)*rate
 const x=radius*Math.sin(lat),z=-radius*Math.cos(lat)*Math.sin(delta)
 const y=radius*Math.cos(lat)*Math.cos(delta)-orbiter
 return {
    az:Math.atan2(x,z),tilt:Math.atan2(Math.hypot(x,z),-y),
    range:Math.hypot(x,y,z),visible:orbiter*(orbiter+y)>=radius*radius
 }
}
export function aim(id,tick,mode){
 const [u,v]=marks[id]
 return sight(u,v,tick/Hz,mode)
}
export function footprint(az,tilt,time,mode){
 const c=Math.cos(tilt),s=Math.sin(tilt)
 const disc=radius*radius-orbiter*orbiter*s*s
 if(disc<0||c<=0)return null
 const range=orbiter*c-Math.sqrt(disc)
 const east=-range*s*Math.cos(az),right=range*s*Math.sin(az)
 const ahead=Math.atan2(east,orbiter-range*c)+rate*(time-jobs[mode].seconds*.5)
 const along=Math.atan2(Math.sin(ahead),Math.cos(ahead))
 const across=Math.asin(bound(right/radius,-1,1))
 return {u:.5+radius*along/width,v:.5+(radius*across-cross)/height,range}
}
export const used=(s,id)=>s.records.some(row=>row.id===id)
export const remaining=(s)=>jobs[s.mode].rows.filter(([id])=>!used(s,id)).length
export const targetWindow=(s,id)=>jobs[s.mode].rows.find(row=>row[0]===id)
export const packAction=(id,detail,quick)=>id*4+Number(!!detail)*2+Number(!!quick)
export const unpackAction=code=>({id:Math.floor(code/4),detail:code>>1&1,quick:!!(code&1)})
export const finishId=7
// One unit is 1/20 GB. Exact FIFO accounting. A half-filled final tick
// uses nominal throughput if a boost would bring no benefit.
export function drain(buffer,burst,time,quick){
 const extra=quick?Math.min(Math.floor(buffer/2),burst,time):0
 return {buffer:Math.max(0,buffer-time-extra),burst:burst-extra}
}
const step=(x,target,cap)=>x+bound(target-x,-cap,cap)
export function trace(s,id){
 const region=targetWindow(s,id)
 if(!region||used(s,id)||s.ended)return null
 const [_,from,to]=region
 const az=[s.az],tilt=[s.tilt]
 let a=s.az,b=s.tilt,stable=0,acquired=Infinity
 for(let t=s.clock+1;t<=to*Hz;t++){
   const q=aim(id,t,s.mode)
   a=step(a,q.az,gimbal.az);b=step(b,q.tilt,gimbal.tilt)
   az.push(a);tilt.push(b)
   if(q.visible&&Math.abs(a-q.az)<1e-8&&Math.abs(b-q.tilt)<1e-8)stable++
   else stable=0
   if(stable>=settle&&acquired===Infinity)acquired=t
 }
 return {id,az,tilt,start:s.clock,acquired,open:from*Hz,close:to*Hz}
}
export function preview(s,code,tape=null){
 if(!Number.isInteger(code)||code<0||code>finishId*4+1||s.ended)return null
 const {id,detail,quick}=unpackAction(code)
 const end=passEnd(s.mode,s.kit)
 if(id===finishId)return {code,id,detail,quick,finish:true,start:s.clock,open:s.clock,expose:s.clock,complete:end,
    close:end,acquired:s.clock,ok:true,...drain(s.buffer,s.burst,end-s.clock,quick)}
 if(tape&&tape.id!==id)return null
 const track=tape||trace(s,id)
 if(!track||track.start!==s.clock)return null
 const {open,close,acquired,start}=track
 const raw=batch[detail],time=shutter[detail]
 const lock=Math.max(open,acquired)
 let complete=lock+time
 let buffer=0,burst=s.burst
 const early=complete
 // An optical integration streams into a temporarily reserved capture
 // register. Transfer into the FIFO is atomic at the shutter's trailing edge.
 while(complete<=close){
    ;({buffer,burst}=drain(s.buffer,s.burst,complete-s.clock,quick))
    if(buffer+raw<=span)break
    complete++
 }
 const ok=complete<=close
 return {id,code,detail,quick,start,open,close,acquired,complete,expose:complete-time,
    buffer:buffer+raw,burst,raw,reason:ok?'':early>close?'cloud':'cache',ok,track}
}
export function playOrder(s,plan){
 if(!plan?.ok||s.ended||plan.start!==s.clock)return null
 const {complete,expose,buffer,raw,burst,id,detail,code}=plan
 if(!plan.finish&&used(s,id))return null
 const a={...s,clock:complete,buffer,burst,ended:!!plan.finish,records:s.records.slice()}
 if(plan.finish){a.finishCode=code;return a}
 a.az=plan.track.az[complete-s.clock]
 a.tilt=plan.track.tilt[complete-s.clock]
 a.records.push({code,id,expose,time:complete,detail,raw})
 return a
}
export function frameAt(s,plan=null,at=s.clock){
 const clock=plan?bound(at,s.clock,plan.complete):s.clock
 let az=s.az,tilt=s.tilt,buffer=s.buffer,burst=s.burst,integrating=false,fraction=0,quick=false
 if(plan){
    const lead=clock-s.clock
    const state=drain(s.buffer,s.burst,Math.floor(lead+1e-8),plan.quick)
    quick=plan.quick&&state.burst>0&&state.buffer>=2
    buffer=state.buffer;burst=state.burst
    if(!plan.finish){
      const blend=list=>mix(list[Math.floor(lead)],list[Math.ceil(lead)],lead-Math.floor(lead))
      az=blend(plan.track.az);tilt=blend(plan.track.tilt)
      integrating=clock>=plan.expose&&clock<plan.complete
      fraction=bound((clock-plan.expose)/(plan.complete-plan.expose))
      if(clock>=plan.complete)buffer+=plan.raw
    }
 }
 return {az,tilt,clock,burst,buffer,integrating,fraction,quick,point:footprint(az,tilt,clock/Hz,s.mode)}
}
export function delivery(s,buffer=s.buffer){
 let debt=buffer,score=0
 const done=new Set()
 for(let k=s.records.length-1;k>=0;k--){
    const q=s.records[k]
    if(debt>0)debt-=q.raw
    else{done.add(q.id);score+=1+q.detail}
 }
 const job=jobs[s.mode]
 const stars=job.goals.filter((goal,i)=>goal<=score&&(i!==2||done.size===job.rows.length)).length
 return {score,done,stars,possible:job.rows.length*2}
}
export const commands=s=>[...s.records.map(r=>r.code),...(s.ended?[s.finishCode]:[])]
export function replay(mode,kit,codes){
 if(!Number.isInteger(mode)||mode<0||mode>=jobs.length||kit!==validKit(kit)||!Array.isArray(codes)||codes.length>jobs[mode].rows.length+1)return null
 let s=pass(mode,kit)
 for(const code of codes){
   s=playOrder(s,preview(s,code))
   if(!s)return null
 }
 return s
}
export function record(s){
 const {stars,score,done}=delivery(s)
 return {kit:s.kit,play:commands(s),stars:s.ended?stars:0,score,count:done.size}
}
export function restoreSurvey(saved=[]){
 return jobs.map((_,i)=>{
    const a=saved?.[i]||{}
    function load(row,final){
      if(!row||row.kit!==validKit(row.kit))return null
      const check=replay(i,row.kit,row.play)
      return check&&check.ended===final?record(check):null
    }
    return {draft:load(a.draft,false),best:load(a.best,true)}
 })
}
