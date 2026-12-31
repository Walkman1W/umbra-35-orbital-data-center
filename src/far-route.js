import {sites,visibleEdge,separation,bound} from './flight.js'
import {readTape as fly,logbook} from './trim.js'
import {readTape as pump,book} from './prime.js'
import {snapshotCrane,playCrane} from './gantry.js'
import {seedBench,readSeed,seedLimit,seedTick} from './seed-ops.js'
import {pilotTape,pilotReader,wristMedal,launchMedal} from './far-pilot.js'
import {schedule,voyages,targets,settled,transit,validLayout,validLevels,simulate,grid} from './far-power.js'

// The receipt, the in-progress draft and the original six chapters are
// separate. Summaries are recalculated from the input logs on import.
export const sequence=['manifest','burn','trim','bay','crane','wrist','rig','prime','orbit','seed','link','arrival']
export const waypoints=[
 ['装载清单','Manifest'],['入轨','Ascent'],['靠泊','Berthing'],['选舱位','Location'],
 ['门架转运','Gantry'],['机械臂装配','Service drawer'],['翼面与跨接','Rigging'],['冷却复压','Reprime'],
 ['首圈运行','First orbit'],['释放星种','Deployment'],['星间路由','Optical links'],['首次回传','First return']
]
export const routable=i=>Number.isInteger(i)&&i>=0&&i<3
export const initial=m=>({version:1,m,stage:'manifest',pack:[0,1,2][m],bay:voyages[m].bay,
    plan:settled(m,voyages[m].bay),levels:[3,3,3,3,3],minute:0,path:[0],used:[],log:{}})
export const flown=(r,key)=>sequence.indexOf(r.stage)>sequence.indexOf(key)
export const receiptKeys=['burn','trim','crane','wrist','rig','prime','orbit','seed','link']
const maxHops=[3,3,5],optimum=[2,2,4]
export const direct=[[0,1,3],[0,2,5],[0,1,4,7,8]]
export function relayPath(m,path){
 const last=path.at(-1),goal=voyages[m].port,win=goal===last
 const left=maxHops[m]+1-path.length
 const next=left>0&&!win?sites.map((_,i)=>i).filter(i=>!path.includes(i)&&visibleEdge(i,last,'laser')):[]
 const hops=path.slice(1).map((k,i)=>separation(path[i],k))
 const sweep=hops.reduce((n,x)=>n+x,0)
 return {next,last,goal,win,left,sweep,hops,ideal:optimum[m]}
}
export function validPath(m,path){
 if(!Array.isArray(path)||path.length<1||path.length>maxHops[m]+1||path[0]!==0)return false
 const p=[0]
 for(const v of path.slice(1)){
   if(!relayPath(m,p).next.includes(v))return false
   p.push(v)
 }
 return true
}
export function relayMap(r,pick,peers){
 const built=r.path.slice()
 for(const path of peers||[])for(const q of path||[])if(!built.includes(q))built.push(q)
 return {mod:'laser',built,pick,linked:false,time:0,course:r.path,goal:voyages[r.m].port}
}
export const seedProgress=s=>({mode:s.mode,stage:s.stage,auto:s.auto,miss:s.miss,settings:s.settings.slice(),time:s.time,
    elapsed:s.elapsed,pick:s.pick})
export function readArray(raw,m){
 if(raw?.mode!==m||!Array.isArray(raw.settings)||raw.settings.length!==3||typeof raw.auto!=='boolean'||
    !Number.isInteger(raw.miss)||raw.miss<0||raw.miss>100000||
    !Number.isFinite(raw.time)||raw.time<0||raw.time>10||!Number.isFinite(raw.elapsed)||raw.elapsed<0||
    raw.elapsed>120||!routable(raw.pick)||!seedLimit.every((k,i)=>Number.isInteger(raw.settings[i])&&Math.abs(raw.settings[i])<=k))return null
 const s=seedBench(m)
 const {auto,miss,pick,settings,time,elapsed,stage}=raw
 Object.assign(s,{miss,auto,pick})
 if(stage==='stowed'||stage==='deploy'){
    if(time>=10-1e-8||stage==='stowed'&&time||elapsed||miss||settings.some((k,i)=>k!==s.settings[i]))return null
    Object.assign(s,{stage,time,frame:1+42*time})
    return s
 }
 s.time=10;s.frame=421;s.settings=settings.slice()
 if(time!==10)return null
 if(stage==='ready'&&!elapsed){s.stage=stage;return s}
 if(stage==='pass'){
    if(!readSeed(raw,m)||elapsed!==120)return null
    s.mark=auto?1:miss?2:3;s.stage='pass';s.elapsed=120;s.cursor=121
    return s
 }
 if(stage!=='test'&&stage!=='fault'||stage==='fault'&&!miss)return null
 s.stage='test';s.go=true
 if(stage==='fault')s.miss--
 seedTick(s,stage==='fault'&&elapsed===0?1e-8:elapsed/20)
 s.go=false
 if(s.stage!==stage||Math.abs(s.elapsed-elapsed)>1e-7)return null
 return s
}

export const tapeFor=(stage,s)=>stage==='burn'||stage==='wrist'?pilotTape(s):
 stage==='trim'?logbook(s):stage==='prime'?book(s):stage==='crane'?snapshotCrane(s):seedProgress(s)
export const tapeStages=['burn','trim','crane','wrist','prime','seed']
export function runTape(r,stage){
 const {m,pack,bay}=r,raw=r.log[stage]
 if(!raw)return null
 if(stage==='burn'||stage==='wrist')return pilotReader(raw,m,pack,stage==='wrist')
 if(stage==='trim')return fly(m,raw)
 if(stage==='prime')return pump(m,raw)
 if(stage==='crane')return raw.mode===m?playCrane(raw,{load:transit(m,bay)}):null
 if(stage==='seed')return readArray(raw,m)
 return null
}
export function medal(key,s){
 if(!s)return 0
 if(key==='burn')return launchMedal(s)
 if(key==='wrist')return wristMedal(s)
 if(key==='trim'||key==='prime')return s.end==='ok'?s.stars:0
 return s.mark||0
}
export function grade(r,marks={}){
 const v=voyages[r.m],ship=grid(r.m,r.plan),res=simulate(ship,r.levels),hop=relayPath(r.m,r.path)
 if(!res.ok||!hop.win||r.minute!==90)return null
 for(const key of tapeStages){
    marks[key]??=medal(key,runTape(r,key))
    if(!marks[key])return null
 }
 marks.rig=1+Number(res.peak<.985)+Number(res.peak<.95)
 marks.orbit=1+Number(res.work>=v.order+2-1e-6)+Number(res.work>=v.goal-1e-6)
 marks.link=hop.hops.length===hop.ideal?3:2
 for(const k of r.used)if(marks[k])marks[k]=1
 const score=receiptKeys.reduce((n,k)=>n+marks[k],0)
 const mark=score===27?3:score>=18?2:1
 return {marks,score,mark,work:res.work,buffer:res.slack,peak:res.peak,storage:res.tank,angle:hop.sweep}
}
export function restoreVoyage(row,m,complete=false){
 if(!row||!routable(m)||row.version!==1||row.m!==m||!sequence.includes(row.stage)||
   complete&&row.stage!=='arrival'||!routable(row.pack)||!targets(m).includes(row.bay)||
   !Array.isArray(row.used)||row.used.length>receiptKeys.length||!row.used.every(x=>receiptKeys.includes(x))||
   !validLayout(m,row.pack,row.bay,row.plan)||!validLevels(row.levels)||
   !validPath(m,row.path)||!Number.isFinite(row.minute)||row.minute<0||row.minute>90)return null
 const {stage,pack,bay,minute}=row
 const r={...initial(m),stage,pack,bay,minute,used:[...new Set(row.used)],
   plan:row.plan.slice(),levels:row.levels.slice(),path:row.path.slice()}
 const marks={}
 for(const key of tapeStages){
    if(!flown(r,key)&&stage!==key)continue
    if(!row.log?.[key]&&stage===key)continue
    r.log[key]=row.log?.[key]
    const s=runTape(r,key)
    if(!s)return null
    marks[key]=medal(key,s)
    if(!marks[key]&&flown(r,key))return null
    r.log[key]=tapeFor(key,s)
    if((key==='prime'||key==='trim')&&row.log[key].guide===true){r.log[key].guide=true;if(!r.used.includes(key))r.used.push(key)}
 }
 if(!flown(r,'wrist')&&r.plan.some((v,i)=>v!==settled(m,bay)[i]))return null
 if((!flown(r,'prime')&&r.minute)||(!flown(r,'seed')&&r.path.length>1))return null
 if(flown(r,'rig')){
    const g=grid(m,r.plan)
    if(!schedule(g).ok)return null
    if((flown(r,'orbit')||r.minute>0)&&!simulate(g,r.levels).ok)return null
 }
 if(flown(r,'orbit')&&minute!==90)return null
 if(stage==='arrival'){
    const result=grade(r,marks)
    if(!result)return null
    r.summary=result
 }
 return r
}
export function restoreFleet(raw){
 return {selected:routable(raw?.selected)?raw.selected:0,
    drafts:voyages.map((_,i)=>restoreVoyage(raw?.drafts?.[i],i)),
    best:voyages.map((_,i)=>restoreVoyage(raw?.best?.[i],i,true))}
}
export function deliver(fleet,r){
 const result=grade(r)
 if(!result)return false
 r.stage='arrival';r.summary=result
 const last=fleet.best[r.m]?.summary
 const improved=!last||result.score>last.score||result.score===last.score&&(
    result.work>last.work+1e-6||Math.abs(result.work-last.work)<1e-6&&result.peak<last.peak)
 if(improved)fleet.best[r.m]=JSON.parse(JSON.stringify(r))
 fleet.drafts[r.m]=null
 return true
}
