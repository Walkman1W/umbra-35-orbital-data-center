import {mkdir,writeFile} from 'node:fs/promises'
import {carPose,railCommand,sensorError,targetAt,bayS,carAt,way,stow} from '../src/rail-drive.js'
import {rad} from '../src/flight.js'
const work=process.argv[2]||'work/rail'
await mkdir(work,{recursive:true})
const plan=[],fixtures={},table=[],poses=new Set()
function test(s,i,x=0,daz=0,del=0){
 const key=[s,i,x,daz,del].join('/')
 if(poses.has(key))return
 poses.add(key)
 const a=railCommand(s,i,x,daz*rad,del*rad),pose=carPose(a)
 const tx={}
 for(const [name,ms] of Object.entries(pose.joints)){
    const arr=ms.map(v=>v.toArray().map(d=>Number(d.toFixed(9))))
    if(['RailSection','RailThermal','RailReader','RailBuffer'].includes(name))fixtures[name]=arr
    else tx[name]=arr
 }
 plan.push({s,i,x,daz,del,sensor:pose.sensor.toArray(),dirs:pose.dirs.toArray(),target:targetAt(i).toArray(),tx})
}
const check=(phase,s,i)=>{
 const target=targetAt(i)
 const stowed=carPose({...stow,s})
 const fixed=carPose({...railCommand(bayS(i),i,1),s})
 const pose=carPose(railCommand(s,i,1))
 const measure=p=>{
    const e=sensorError(p,target)
    return [e.angle/rad,Math.hypot(e.x,e.y),e.range]
 }
 table.push({phase,s,i,stowed:measure(stowed),fixed:measure(fixed),aim:measure(pose)})
}
for(let i=0;i<7;i++){
 const x=bayS(i)
 for(let k=-12;k<=12;k++)check('nominal',x+k*.025,i)
 for(let k=0;k<25;k++)check('held',x+Math.sin(91.791*(k+34*i)+.17)*.52,i)
 for(const d of [-.52,0,.52])test(x+d,i,1)
 test(x,i)
}
for(const v of [way.low,way.high,6.95,14.52,44.44,54.7]){
 const s=Math.max(way.low,Math.min(way.high,v))
 for(const k of [-.771,0,.771])test(Math.max(way.low,Math.min(way.high,s+k)),Math.round((s-way.first)/way.bay))
}
for(let n=0;n<=28;n++){
 for(const [i,x] of [[1,0],[3,-.52],[5,.52]])test(bayS(i)+x,i,n/28)
}
for(let n=0;n<=7;n++){
 for(const i of [-1,1])for(const j of [-1,1])test(bayS(1),1,n/7,i*10,j*7)
}
for(let k=0;k<38;k++){
 const i=(k*3)%7
 const ds=.52*Math.sin(17.4142*k+.153)
 test(bayS(i)+ds,i,(k+.44)/38,10*Math.cos(7.914*k),7*Math.sin(13.721*k))
}
function stats(m){
 const mean=m.reduce((s,v)=>s+v,0)/m.length
 return {mean,max:Math.max(...m),n:m.length}
}
const metrics={}
for(const p of ['nominal','held']){
 const rec=table.filter(t=>t.phase===p)
 metrics[p]=Object.fromEntries(['stowed','fixed','aim'].map(k=>[k,{angleDegrees:stats(rec.map(d=>d[k][0])),missM:stats(rec.map(d=>d[k][1]))}]))
}
console.log('Rig samples',plan.length,JSON.stringify(metrics.held))
await writeFile(work+'/clearance.json',JSON.stringify({fixtures,plan,table,metrics}))
