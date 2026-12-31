import {predict} from './physics.js'

// Seven bays. A module occupies one transverse carriage. The roll blanket,
// lower heat exchanger and adjacent bypass sit on independent hard points.
// Keeping a design as seven small integers also makes local undo lossless.
export const CPU=1,CELL=2,PV=4,RAD=8,BRIDGE=16
export const bayCount=7, pitch=7,firstBay=10.09
export const empty=()=>Array(bayCount).fill(0)
export const bayZ=i=>31.26-firstBay-i*pitch
export const moduleAt=v=>v&3
export const flags={cpu:CPU,battery:CELL,pv:PV,fin:RAD,bridge:BRIDGE}
export const bays=[0,1,2,3,4,5,6]
const all=31
export const safeDesign=design=>bays.map(i=>{
  const n=design?.[i]
  if(!Number.isInteger(n)||n<0||n>all)return 0
  return (n&3)===3?0:i===6?n&7:n
})
export const contracts=[
  // IT power per module, required number, launch mass, best mass,
  // unreinforced inter-bay DC and heat capacity in kW, isolated equipment.
  {kw:24,need:2,max:33,par:28,bus:36,heat:24,pv:-1,fin:-1},
  {kw:30,need:3,max:51,par:45,bus:31,heat:20,pv:-1,fin:-1},
  {kw:34,need:3,max:54,par:50,bus:26,heat:21,pv:-1,fin:-1},
  {kw:31,need:3,max:52,par:47,bus:24,heat:19,pv:3,fin:1}
]
export const referenceStart=[
  [4+8+1,2+4,0,0,4+8+1,2,0],
  [0,1+4,2,1,0,4+2,0],
  [2+4,0,0,0,0,0,2+4],
  [0,0,0,0,0,0,0]
]
export function drydock(){
  return {mode:0,selected:2,drafts:referenceStart.map(d=>d.slice()),best:contracts.map(()=>null)}
}
export const price=v=>[0,4,3,0][v&3]+(v&PV?2:0)+(v&RAD?2:0)+(v&BRIDGE?1:0)
export const sumMass=design=>design.reduce((w,z)=>w+price(z),0)
export const nSolar=32.76
export const nCool=predict().rejected/6
export const efficiency=.95,cellSize=40,guard=18,day=55,night=35
const tol=1e-7
// A common controller shares power equally among active solar sources
// and equally among matched batteries. Wet radiator pairs share heat.
// Each cut of the line must carry the signed sum left of that cut.
export function balance(mode,plan){
  const c=contracts[mode]
  const mass=sumMass(plan),design=plan
  let cpus=0,cells=0,panels=0,radiators=0
  const eq=plan.map((v,i)=>{
    const compute=(v&3)===CPU,battery=(v&3)===CELL
    const pv=!!(v&PV)&&i!==c.pv,rad=!!(v&RAD)&&i!==c.fin
    cpus+=+compute;cells+=+battery;panels+=+pv;radiators+=+rad
    const load=2+c.kw*Number(compute)
    return {compute,battery,pv,rad,load,waste:load+4/7}
  })
  const it=cpus*c.kw,work=it*1.5,demand=it+14,heat=demand+4
  const solar=panels*nSolar,cooling=radiators*nCool
  const cap=cells*cellSize,reserve=guard*cells
  const excess=solar-demand,charge=Math.min(Math.max(0,excess),(cap-reserve)*60/(day*efficiency))
  const peak=Math.max(0,reserve+day/60*(excess>=0?charge*efficiency:excess/efficiency))
  const raw=peak-night/60*demand/efficiency
  const dawn=Math.max(0,raw)
  const solarNeed=demand*(1+night/day/efficiency**2)
  const batteryNeed=demand*night/60/efficiency
  const need={pv:Math.ceil((solarNeed-tol)/nSolar),battery:Math.ceil((batteryNeed-tol)/(cellSize-guard)),fin:Math.ceil((heat-tol)/nCool)}
  const deficit=solar<demand?demand-solar:0
  const shares={solar:panels?Math.min(solar,demand+charge)/panels:0,charge:cells?(charge-deficit)/cells:0,
    discharge:cells?demand/cells:0,heat:radiators?heat/radiators:0}
  let daylight=0,umbra=0,loop=0
  let worst=0,limitAt=-1,firstDay=-1,firstNight=-1,firstHeat=-1
  const links=[]
  for(let i=0;i<bayCount;i++){
    const e=eq[i],boost=!!(plan[i]&BRIDGE)
    e.light=(e.pv?shares.solar:0)-(e.battery?shares.charge:0)-e.load
    e.shadow=(e.battery?shares.discharge:0)-e.load
    e.heat=e.waste-(e.rad?shares.heat:0)
    daylight+=e.light;umbra+=e.shadow;loop+=e.heat
    if(i===6)continue
    const power=c.bus+Number(boost)*40,thermal=c.heat+Number(boost)*32
    const dr=Math.abs(daylight)/power,nr=Math.abs(umbra)/power,hr=Math.abs(loop)/thermal
    const ratio=Math.max(dr,nr,hr)
    if(dr>1+tol&&firstDay<0)firstDay=i
    if(nr>1+tol&&firstNight<0)firstNight=i
    if(hr>1+tol&&firstHeat<0)firstHeat=i
    if(ratio>worst){worst=ratio;limitAt=i}
    links.push({daylight,umbra,loop,power,thermal,ratio,boost,over:ratio>1+tol,kind:ratio===hr?'heat':ratio===nr?'night':'day'})
  }
  const reasons=[]
  const check=(pass,code)=>{if(!pass)reasons.push(code)}
  check(cpus>=c.need,'cpu')
  check(cells>=need.battery,'battery')
  check(panels>=need.pv,'pv')
  check(radiators>=need.fin,'fin')
  check(worst<=1+tol,'link')
  check(mass<=c.max,'mass')
  const valid=!reasons.length
  const stars=valid?1+Number(mass<=c.par+2)+Number(mass<=c.par):0
  return {mode,design,c,mass,eq,cpus,cells,panels,radiators,it,work,demand,heat,solar,cooling,cap,reserve,excess,charge,peak,dawn,raw,solarNeed,batteryNeed,need,shares,links,worst,limitAt,firstDay,firstNight,firstHeat,reasons,valid,stars}
}
export function restoreBerth(v){
  const b=drydock()
  if(!v)return b
  if(Number.isInteger(v.mode)&&contracts[v.mode])b.mode=v.mode
  if(bays.includes(v.selected))b.selected=v.selected
  for(let i=0;i<contracts.length;i++){
    if(Array.isArray(v.drafts?.[i]))b.drafts[i]=safeDesign(v.drafts[i])
    if(Array.isArray(v.best?.[i])){
      const a=safeDesign(v.best[i])
      if(balance(i,a).valid)b.best[i]=a
    }
  }
  return b
}
export function revise(plan,slot,part){
  if(!bays.includes(slot)||!Object.hasOwn(flags,part))return null
  const mask=flags[part]
  if(slot===6&&(mask===RAD||mask===BRIDGE))return null
  const next=plan.slice(),v=plan[slot]
  if(mask<=2)next[slot]=(v&~3)|((v&3)===mask?0:mask)
  else next[slot]=v^mask
  return next
}
export function moveModule(plan,first,last){
  if(first===last||!bays.includes(first)||!bays.includes(last))return null
  const a=plan[first],b=plan[last]
  if((a&3)===(b&3))return null
  const next=plan.slice()
  next[first]=(a&~3)|(b&3);next[last]=(b&~3)|(a&3)
  return next
}
export function certify(berth,trial){
  if(!trial?.done||!trial?.model.valid||trial.minute<90)return false
  const {mode,design}=trial.model
  if(berth.mode!==mode||!design.every((v,i)=>v===berth.drafts[mode][i]))return false
  const validated=balance(mode,design)
  if(!validated.valid)return false
  const prior=berth.best[mode]
  if(!prior||sumMass(prior)>validated.mass)berth.best[mode]=design.slice()
  return true
}
export function meters(model,t){
  const {demand,excess,charge,reserve,cap,solar,it}=model
  const m=Math.min(90,Math.max(0,t)),light=Math.min(day,m),dark=m-light
  const full=reserve+light/60*(excess>=0?charge*efficiency:excess/efficiency)
  const energy=Math.max(0,Math.min(cap,full)-dark*demand/60/efficiency)
  return {energy,solar:m<day||m>=90?solar:0,day:m<day||m>=90,done:it*m/60}
}
// A protective relay opens on the first overloaded segment. A no-load
// commissioning cannot start without the declared minimum equipment.
export function dryRun(mode,plan){
  const model=balance(mode,plan.slice())
  const reason=model.reasons.find(k=>k!=='link')
  if(reason)return null
  const dayTrip=model.firstDay!==-1||model.firstHeat!==-1
  const nightTrip=model.firstNight!==-1
  return {model,minute:0,play:true,done:false,rate:6,stage:0,
    tripKind:model.firstHeat>=0?'heat':model.firstDay>=0?'day':nightTrip?'night':null,
    stop:dayTrip?0:nightTrip?55:90,trip:dayTrip?(model.firstHeat>=0?model.firstHeat:model.firstDay):model.firstNight}
}
export function stepTrial(trial,delta){
  if(!trial?.play||trial.done||!(delta>0))return false
  const before=trial.stage
  trial.minute=Math.min(trial.stop,trial.minute+delta*trial.rate)
  trial.stage=trial.minute>=90?2:trial.minute>=55?1:0
  if(trial.minute>=trial.stop-1e-7){
    trial.minute=trial.stop;trial.done=true;trial.play=false
  }
  return before!==trial.stage||trial.done
}
