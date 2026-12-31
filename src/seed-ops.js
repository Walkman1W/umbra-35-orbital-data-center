// SEED · independent bus commissioning. The bench exercises an entire
// 120 s observation, accelerated to six seconds on the flight console.
import {bound,rad,mix,ramp} from './flight.js'
import {seedOrbit,seedEnergy,seedMotion,coldAxis} from './seed-drive.js'

export const arrayChecks=[
 {aim:[-20,-19,-6],require:[1150,578,584],start:[-29,10,-12]},
 {aim:[17,0,0],require:[1153,564,585],start:[18,-6,-13]},
 {aim:[-7,6,-13],require:[1128,586,595],start:[-16,-9,8]}
]
export const seedLimit=[70,16,16]
const arc=[43*rad,43*rad]
const orbits=[]
function trialOrbit(i,t){
 const [p,y,r]=arrayChecks[i].aim
 const row=orbits[i]??=([])
 return row[t]??=seedOrbit(1+t/30,0,r*rad,p*rad,y*rad)
}
export function seedRead(i,d,t){
 const info=seedEnergy(trialOrbit(i,t),[d[0]*rad,d[0]*rad],arc,undefined,undefined,[d[1]*rad,d[2]*rad])
 return [info.watts,info.units[0].cooling,info.units[1].cooling]
}
export function seedMargin(i,d){
 const limits=arrayChecks[i].require
 const minima=[Infinity,Infinity,Infinity]
 const times=[0,0,0]
 for(let elapsed=0;elapsed<=120;elapsed++){
    const q=seedRead(i,d,elapsed)
    for(let j=0;j<3;j++)if(q[j]<minima[j]){
       minima[j]=q[j];times[j]=elapsed
    }
 }
 const margins=minima.map((v,j)=>v-limits[j])
 return {minima,margins,times,safe:margins.every(n=>n>=-1e-8)}
}
// A coarse, deterministic commissioning oracle. Each circuit has its own
// load. Search its admitted integer settings independently of other dials.
const data=[]
export function seedGuide(i){
 if(data[i])return data[i]
 const solution=[]
 for(const [j,n] of seedLimit.entries()){
    const v=[0,0,0];let best=-Infinity,aim=0
    const ok=[]
    for(let x=-n;x<=n;x++){
       v[j]=x
       const m=seedMargin(i,v).margins[j]
       if(m>=0)ok.push(x)
       if(m>best){best=m;aim=x}
    }
    if(!ok.length)throw new Error('Unattainable SEED load')
    solution.push({aim,lo:ok[0],hi:ok.at(-1)})
 }
 data[i]=solution
 return solution
}
export const seedBench=(mode=0)=>({
  mode,stage:'stowed',go:false,time:0,frame:1,pick:0,settings:arrayChecks[mode].start.slice(),
  miss:0,auto:false,trip:-1,elapsed:0,mark:0,lookahead:null,stamp:'',cursor:0
})
export function nodePreview(s){
 const k=s.settings.join('/')
 if(s.stamp!==k){
    s.stamp=k;s.lookahead=seedMargin(s.mode,s.settings)
 }
 return s.lookahead
}
export function seedSet(s,j,value){
 if(!['ready','fault'].includes(s.stage)||!Number.isInteger(j)||!seedLimit[j]||!Number.isFinite(value))return false
 s.pick=j
 s.settings[j]=bound(Math.round(value),-seedLimit[j],seedLimit[j])
 s.trip=-1;s.elapsed=0;s.stage='ready'
 return true
}
export function seedCommand(s,key){
 if(!s||s.mark)return false
 if(key==='play'){
    if(s.stage==='stowed'){s.go=true;s.stage='deploy'}
    else if(s.stage==='ready'||s.stage==='fault'){
        s.elapsed=s.cursor=0;s.go=true;s.stage='test';s.trip=-1
    }else s.go=!s.go
    return true
 }
 if(key==='assist'){
    s.auto=true
    if(s.stage==='deploy'||s.stage==='stowed'){
       s.go=true;s.stage='deploy'
    }else if(s.stage!=='test'){
       s.settings=seedGuide(s.mode).map(g=>g.aim)
       seedCommand(s,'play')
    }else s.go=true
    return true
 }
 if(!['ready','fault'].includes(s.stage))return false
 if(key==='next'||key==='prev'){s.pick=(s.pick+(key==='next'?1:2))%3;return true}
 if(key==='plus'||key==='minus')return seedSet(s,s.pick,s.settings[s.pick]+(key==='plus'?1:-1))
 return false
}
export function seedTick(s,dt){
 if(!s.go||s.mark||!(dt>0)||!Number.isFinite(dt))return
 if(s.stage==='deploy'){
    s.time=Math.min(10,s.time+dt)
    s.frame=Math.min(421,1+s.time*42)
    if(s.time>=10-1e-8){
       s.stage='ready';s.go=false;s.time=10;s.frame=421
       if(s.auto)seedCommand(s,'assist')
    }
    return
 }
 if(s.stage!=='test')return
 const spec=arrayChecks[s.mode]
 s.elapsed=Math.min(120,s.elapsed+20*dt)
 // Check all intervening whole seconds, even across an irregular frame.
 while(s.cursor<=s.elapsed+1e-8){
    const data=seedRead(s.mode,s.settings,s.cursor)
    const failure=data.findIndex((w,j)=>w+1e-8<spec.require[j])
    if(failure>=0){
       s.pick=s.trip=failure;s.stage='fault';s.go=false;s.miss++
       s.elapsed=s.cursor;return
    }
    s.cursor++
 }
 if(s.cursor===121){
    s.stage='pass';s.go=false;s.elapsed=120
    s.mark=s.auto?1:s.miss>0?2:3
 }
}
const initialTurn=[-1,1].map(side=>coldAxis(seedOrbit(1),side,43*rad))
export function seedConfig(s){
 const f=s.frame
 const {aim:[p,y,r]}=arrayChecks[s.mode]
 const a=ramp(345,421,f),b=s.settings
 const pose=seedMotion(f)
 const phase=1+s.elapsed/30
 const moving=s.stage==='deploy'||s.stage==='stowed'
 if(moving&&a===0)return {...pose,phase:mix(.18,1,ramp(1,345,f))}
 const raw=seedMotion(345)
 const blend=(v,k)=>mix(v,k*rad,a)
 const solar=blend(0,b[0])
 return {...pose,phase,pitch:blend(raw.pitch,p),yaw:blend(raw.yaw,y),roll:blend(raw.roll,r),
   solar:[solar,solar],turn:[0,1].map((_,j)=>blend(initialTurn[j],b[j+1])),
   nod:0,pan:0}
}
export function seedTicket(s){
 return s.mark?{mode:s.mode,settings:s.settings.slice(),miss:s.miss,auto:s.auto}:null
}
export function readSeed(row,mode){
 if(!arrayChecks[mode]||row?.mode!==mode||!Array.isArray(row.settings)||row.settings.length!==3||
     !seedLimit.every((n,j)=>Number.isInteger(row.settings[j])&&Math.abs(row.settings[j])<=n)||
     !Number.isInteger(row.miss)||row.miss<0||row.miss>100000||typeof row.auto!=='boolean')return null
 if(!seedMargin(mode,row.settings).safe)return null
 return {mode,settings:row.settings.slice(),miss:row.miss,auto:row.auto,mark:row.auto?1:row.miss?2:3}
}
export const seedRecords=a=>arrayChecks.map((_,i)=>readSeed(a?.[i],i))
