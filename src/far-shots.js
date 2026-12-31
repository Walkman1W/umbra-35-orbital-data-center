import {bound,ramp} from './flight.js'
import {seedFrame} from './seed-shot.js'
import {craneFrame} from './gantry-shot.js'
import {bridge} from './gantry-drive.js'
import {balance} from './berth.js'
import {dayKit,marks,voyages} from './far-power.js'
import {relayMap} from './far-route.js'

// Each latch has its own clock. Reversing an actuator mid-sweep starts
// at its current extension and preserves the speed cap at full travel.
export function deployment(previous,from,plan){
 const channels={},keys=[4,8,16]
 let span=0
 for(let i=0;i<7;i++)for(const [j,bit] of keys.entries()){
    const index=3*i+j,v=Number(!!(plan[i]&bit))
    const old=previous?.channels?.[index]
    const a=old?extension(previous,index):Number(!!(from[i]&bit))
    if(a===v)continue
    if(old&&old.to===v)channels[index]={...old,offset:old.offset+previous.clock}
    else channels[index]={from:a,to:v,offset:0,length:Math.max(.12,Math.abs(a-v)*[1.84,1.61,.96][j])}
    span=Math.max(span,channels[index].length-channels[index].offset)
 }
 return span>1e-8?{channels,from,clock:0,span,fromBay:-1,toBay:-1}:null
}
export function extension(move,index){
 const q=move.channels[index]
 return q.from+(q.to-q.from)*ramp(0,q.length,q.offset+move.clock)
}
export const workEyes=[10,11,12,13,8,14]
export const cargoEyes=[11,10,13,9,8]
export const sunEyes=[14,8,10,12,13,11]
export function eyes(stage){
 if(stage==='rig')return workEyes
 if(stage==='bay')return cargoEyes
 return sunEyes
}
export function eyeCount(stage){
 return stage==='burn'?3:stage==='wrist'?6:stage==='arrival'?4:stage==='link'?1:eyes(stage).length
}
export const pointTime=f=>f.run||f.r.minute>0?f.r.minute:[.22,39.5,57.5,73.5,84.5][f.cursor]
export const passIndex=t=>bound(marks.findLastIndex(k=>t+1e-9>=k),0,4)

// The same seven physical bays are used from selection to delivery.
// Extra solar wings extend from their own drums. Heat panels hinge under
// the keel. A parked travelling bridge never teleports with the camera.
export function yardShot(f,p){
 const r=f.r||f.preview,{m,stage}=r,job=voyages[m]
 const board=stage==='manifest'||!f.r,locate=stage==='bay',trial=stage==='orbit',end=stage==='arrival'
 const selected=stage==='rig'?f.cursor:r.bay
 const plan=board||locate?job.plan:r.plan
 const model=f.hull||balance(0,plan)
 const index=f.eye||0
 let camera=eyes(stage)[index]??10
 const now=f.elapsed
 if(board)camera=[14,10,11,8,12,13][index]
 if(end){
    const cut=index||p.reduce?index:now<6?0:now<11?1:now<16?2:3
    if(cut===2){
       const s=seedFrame({camera:7,rail:false,frame:588+(p.reduce?0:42*ramp(11,16,now))},p.reduce)
       s.view='sunrise';s.focus='wide';s.seed.rail=f.follow;s.seed.train=true;s.seed.clean=f.clean
       return s
    }
    camera=[14,12,7,10][cut]
 }
 const phase=end?.299+.71*ramp(0,15,now):board?.797+(p.reduce?0:.181*Math.sin(.061*now)):locate?.746:.892
 const g={plan,angle:0,along:(locate||board?job.source:r.bay)*7,lift:bridge.lane,unlock:1,
    attached:false,bay:selected,camera,rail:f.follow,train:true,clean:f.clean,film:false,
    frame:710,target:selected,shift:f.follow&&!p.reduce?end?(now%5)*.16-.4:Math.sin(.127*now)*.43:0}
 const d=craneFrame(g,phase,model)
 d.berth.scoped=!f.clean&&(locate||stage==='rig')
 d.berth.move=f.move||null
 if(f.move?.channels)d.berth.progress=Object.fromEntries(Object.keys(f.move.channels).map(i=>[i,extension(f.move,i)]))
 if(trial){
    const minute=pointTime(f),i=passIndex(minute),kit=dayKit(job,i)
    d.day=minute<55||minute>=90?1:0
    d.load=20*r.levels[i]
    Object.assign(d,{tilt:0,portTrim:0,shade:90})
    Object.assign(d.berth,{film:false,trial:{minute,orbit:m,trip:-1},ground:false,
       model:{...model,c:{...model.c,fin:kit.rad,pv:kit.pv}}})
 }else if(end)d.load=r.levels[0]*20
 return d
}
export function farFrame(f,p){
 if(f.borrow)return f.borrow.frame()
 const r=f.r
 if(r?.stage==='burn')return {view:'launch',launch:f.s,launchView:f.eye,focus:'overview'}
 if(r?.stage==='wrist')return {view:'arm',arm:f.s,armEye:f.eye,focus:'slot',racks:f.s.installed,day:1}
 if(r?.stage==='link')return {view:'map',focus:'map',map:relayMap(r,f.pick,p.far.best.map(q=>q?.path))}
 return yardShot(f,p)
}
