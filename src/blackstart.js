import {bound,rad} from './flight.js'
import {solarDisc,dawnSeconds,dawnActuators,sunlight} from './horizon.js'
import {dawnFrame} from './shots.js'

// Emergency dark-start circuit on the flight spare, electrically isolated
// from the 130 kWh rack. kW × seconds -> kJ, divided by 3.6 -> Wh.
// The controller uses a reference attitude independent of the viewing lens.
const ref=dawnFrame(false,16/9)
export const startModes=[
  {reserve:46,target:200,limit:72,starTime:28.6,rate:1},
  {reserve:36,target:248,limit:55,starTime:28.3,rate:1}
]
export const actions=['pump','port','starboard']
const lead=[3,1.85,1.85],motor=[1.2,2.7,2.7]
export const finishTime=30
export const transmitTime=3
export const bootRates=[0,12,24,36]
export function blackStart(mode=0){
  const {reserve,rate}=startModes[mode]
  return {mode,seconds:0,rate,energy:reserve,low:reserve,peak:0,buffer:0,
    power:0,motors:[-1,-1,-1],work:0,tx:0,queued:false,sending:false,go:false,
    result:'',stars:0,events:[],signal:''}
}
function windings(p){
  const {tilt,portTrim}=dawnActuators(p)
  const d=sunlight(ref.frame,ref.azimuth,p)
  // A two-sided blanket at grazing incidence. For the emergency branch
  // only its rear cells feed the two 18 kW converters.
  return [portTrim,tilt].map(x=>{
    const mu=Math.max(0,d.x*Math.sin(x*rad)-d.y*Math.cos(x*rad))
    return Math.min(18,7*16.38*.69*mu)*solarDisc(p)
  })
}
export function bus(s){
  const p=s.seconds/finishTime
  const spec=startModes[s.mode]
  const moving=s.motors.map(m=>m>=0&&m<1)
  const pv=windings(p).map((n,i)=>s.motors[i+1]===1?n:0)
  const available=pv[0]+pv[1]
  const load=3+(s.motors[0]>=0?4:0)+s.power+(s.sending?10:0)+moving.reduce((n,m,i)=>n+(m?motor[i]:0),0)
  const ready=s.motors.every(m=>m===1)
  const cooling=s.motors[0]===1?26:0
  const complete=s.work>=spec.target
  const dt=finishTime-s.seconds
  return {pv,available,load,net:available-load,ready,cooling,complete,dt,
    fraction:solarDisc(p),clock:dawnSeconds(p),margin:cooling-s.power,
    earliest:Math.max(0,(spec.target-s.work)/36)+(transmitTime-s.tx),...spec}
}
const log=(s,id)=>{
  s.events.push({time:Math.round(s.seconds*100)/100,id})
  if(s.events.length>48)s.events.shift()
}
export function command(s,id){
  if(!s||s.result)return false
  const i=actions.indexOf(id)
  if(i!==-1){
    if(s.motors[i]!==-1)return false
    s.motors[i]=0
    log(s,id)
    return true
  }
  if(id==='tx'){
    if(s.sending||s.queued||s.work<.7*startModes[s.mode].target)return false
    if(bus(s).complete)s.sending=true
    else s.queued=true
    log(s,id)
    return true
  }
  if(id==='clock'){s.go=!s.go;return true}
  if(id==='slow'){s.rate=s.rate===1?.5:1;return true}
  const load=Number(id)
  const b=bus(s)
  if(!bootRates.includes(load)||!b.ready||b.complete||s.power===load)return false
  s.power=load
  log(s,'it'+load)
  return true
}
function end(s,result){
  s.go=false;s.result=result
  s.sending=false;s.queued=false
  const spec=startModes[s.mode]
  if(result==='ok'){
    s.stars=1+Number(s.energy>=.52*spec.reserve)+
       Number(s.seconds<=spec.starTime+1e-6&&s.peak<=.75*spec.limit)
  }
  log(s,result)
}
// Piecewise midpoint integration. Stop at actuator, compute and transmit
// boundaries so a slow frame cannot create extra energy or skip a trip.
export function advanceBus(s,delta){
  if(!s.go||s.result||!(delta>0))return false
  const targetTime=Math.min(finishTime,s.seconds+delta)
  const spec=startModes[s.mode]
  const before=s.signal
  while(s.seconds<targetTime-1e-9&&!s.result){
    let dt=Math.min(1/60,targetTime-s.seconds)
    for(let i=0;i<lead.length;i++){
      const v=s.motors[i]
      if(v>=0&&v<1)dt=Math.min(dt,lead[i]*(1-v))
    }
    if(s.power)dt=Math.min(dt,(spec.target-s.work)/s.power)
    if(s.sending)dt=Math.min(dt,transmitTime-s.tx)
    const {net,margin}=bus({...s,seconds:s.seconds+dt*.5})
    s.energy=bound(s.energy+dt*net*(net>0?.94:1/.94)/3.6,0,spec.reserve)
    s.low=Math.min(s.low,s.energy)
    s.buffer=Math.max(0,s.buffer-dt*margin)
    s.peak=Math.max(s.peak,s.buffer)
    s.work+=s.power*dt
    if(s.sending)s.tx+=dt
    s.seconds+=dt
    for(let i=0;i<lead.length;i++)if(s.motors[i]>=0&&s.motors[i]<1){
      s.motors[i]+=dt/lead[i]
      if(s.motors[i]>1-1e-7){
        s.motors[i]=1
        s.signal=s.motors.every(x=>x===1)?'ready':actions[i]
      }
    }
    if(s.work>spec.target-1e-7&&s.power){
      s.work=spec.target;s.power=0;s.signal='computed'
      log(s,s.signal)
      if(s.queued){s.sending=true;s.queued=false}
    }
    if(s.energy<=1e-9)end(s,'empty')
    else if(s.buffer>spec.limit+1e-7)end(s,'hot')
    else if(s.tx>=transmitTime-1e-7){s.tx=transmitTime;end(s,'ok')}
    else if(s.seconds>=finishTime-1e-7){s.seconds=finishTime;end(s,'timeout')}
  }
  return before!==s.signal||!!s.result
}
export function skipToLight(s){
  if(s.result||!bus(s).ready||s.seconds>=12.8||s.power)return false
  const running=s.go
  s.go=true
  advanceBus(s,12.8-s.seconds)
  if(!s.result)s.go=running
  return true
}
