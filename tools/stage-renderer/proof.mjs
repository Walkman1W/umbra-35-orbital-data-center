// Compose repeatable game states using the same saved-state model as a player.
import {stageGame} from './game.mjs'
import {testRig} from '../test-rig.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {dawnActuators} from '../../src/horizon.js'
import {dispatchWatch} from '../../src/watch.js'
import {balance} from '../../src/berth.js'
import {blackStart,advanceBus,command} from '../../src/blackstart.js'
const [dir='work/proof',size='1024x576',...targets]=process.argv.slice(2)
await mkdir(dir,{recursive:true})
const [width,height]=size.split('x').map(Number)
const u=testRig({start:''})
const base=u.inspect()
const p=u.read()
const plan={...p.map,built:[0,1,3,2,5,6,8],linked:true}
let data={...base,phase:.899,tilt:5.7,shade:69}
const read=()=>data
const game=await stageGame({width,height,read})
const observations={}
async function expose(name,view,focus='overview',extra={},warm=.75){
  if(targets.length&&!targets.includes(name))return
  data={...base,view,focus,quality:2,phase:undefined,shade:undefined,tilt:undefined,...extra}
  game.render(.1,true)
  const metrics=game.render(warm,false)
  await game.capture(dir+'/'+name+'.jpg')
  observations[name]=metrics
  console.log(name,metrics.calls,metrics.triangles,metrics.hdr)
}
try{
  await expose('home','home','overview',{phase:.899,tilt:5.7,shade:69})
  await expose('homeNight','home','overview',{phase:.039,tilt:5.7,day:0,shade:69})
  await expose('vista','sunrise','vista',{phase:.805,...dawnActuators(.805)})
  const s=blackStart()
  for(const id of ['pump','port','starboard','clock'])command(s,id)
  advanceBus(s,18)
  await expose('relay','sunrise','network',{phase:.805,...dawnActuators(.805)})
  await expose('restart','sunrise','vista',{phase:.6,day:.58,restart:s,...dawnActuators(.6)})
  for(const [name,time,stage] of [['pad',-2.9,0],['ignition',.34,0],['lift',2.8,0],['mach',3.35,0],['boost',7,0],['sep',12.58,1],['core',19.5,2],['open',24,3],['release',27.6,4]]){
    await expose(name,'launch','overview',{launch:{...p.launch,go:true,time,stage,throttle:time===7?70:100}})
  }
  for(const [n,time,stage] of [['ground',-3,0],['fire',.24,0],['thrust',1.23,0],['sides',12.1,1],['second',18.59,2],['coast',24.4,3]]){
    for(const v of [1,2])await expose(n+v,'launch','overview',{launch:{...p.launch,go:true,time,stage},launchView:v})
  }
  for(const [n,gap,tracking] of [['approach',11.2,true],['contact',.36,true],['profiles',5,false]])
    await expose(n,'rendezvous',tracking?'tracking':'free',{rendezvous:{...p.rendezvous,gap,x:.04,y:.15},tracking,extension:0,extensionFin:0,racks:[]})
  const projection={racks:[],tilt:0,bus:0,shade:90}
  await expose('folded','deploy','overview',{...projection,extension:0,extensionFin:0})
  await expose('livePanel','deploy','solar',{...projection,extension:.68,extensionFin:0})
  await expose('fins','deploy','thermal',{...projection,extension:1,extensionFin:.85})
  await expose('extended','deploy','overview',{...projection,extension:1,extensionFin:1})
  await expose('arm','arm','slot',{racks:[],arm:p.arm})
  await expose('latch','arm','slot',{racks:[],arm:{...p.arm,x:0,z:0,yaw:0,action:.65,locked:true}})
  const live={bus:0,tilt:0,shade:90,racks:['ai','cool',''],failed:true,load:92}
  for(const [name,focus,day] of [['homeOrbit','overview',1],['racks','compute',1],['radiator','thermal',.15],['laser','network',0],['faults','solar',0]]){
    await expose(name,'live',focus,{...live,day,transmitting:focus==='network'})
  }
  for(const minute of [0,1,9,17,27.5,35,45,54,55,62,72,81,89,90]){
    for(const ground of [true,false])
      await expose('orbit'+(ground?'G':'S')+minute,'live','overview',
        {...live,orbitTime:minute,ground,day:minute<55||minute>=90?1:0},2)
  }
  await expose('map','map','overview',{map:plan})
  for(const t of [3,6.1,10.9,11.8,16.66,17.9,22.12,28]){
    await expose('film'+String(Math.round(t*100)).padStart(4,'0'),'film','overview',{map:plan,film:t})
  }
  for(const [v,f] of [['tour','overview'],['yard','overview'],['yard','kit'],['lab','thermal']])await expose(v+f,v,f,{wings:5,fins:2,racks:['ai','cool','laser']})
  const build=(plan,extra={},mode=2)=>({plan,selected:2,model:balance(mode,plan),move:null,showLines:false,cargo:-1,...extra})
  if(targets.some(id=>id.startsWith('watch'))){
    const sample=build([13,14,0,0,13,6,0],{selected:0,showLines:true},0)
    const item=dispatchWatch(sample.model,3,63.9,[1,4])
    for(const [focus,ground,minute] of [['bay',false,55],['bay',true,55],['overview',true,55],['overview',true,0],['rail',false,0]]){
      const berth={...sample,duty:item,trial:{minute,trip:-1,done:false,orbit:1},ground,
        model:{...sample.model,links:item.links,outage:item.isolated}}
      await expose('watch'+focus+Number(ground)+'m'+minute,'berth',focus,{berth,bus:0,tilt:0,shade:90,day:minute===0?1:0})
    }
  }
  const mid=[13,14,13,0,0,14,13],full=[30,13,6,13,14,29,6]
  for(const [k,focus,berth] of [
    ['empty','overview',build([0,0,0,0,0,0,0])],['frame','overview',build(mid)],['socket','bay',build(mid,{selected:3})],
    ['tug','tug',build(mid,{cargo:2,carry:.349})],['chase','tug',build(mid,{cargo:2})],
    ['lift','bay',build(mid,{cargo:2})],['insert','overview',build(mid,{cargo:2})],
    ['work','bay',build(mid)],['data','rail',build(full,{showLines:true})],
    ['dispatch','overview',build(full,{showLines:true})],['complete','vista',build(full,{film:true})],
    ['night','vista',build(full,{film:true})],['start','overview',build([13,6,0,0,13,2,0],{},0)]
  ]){
    const phase=k==='night'?.18:.805
    await expose('bay'+k,'berth',focus,{berth,phase,day:k==='night'?0:1,...(berth.film?dawnActuators(phase):{bus:0,tilt:0,shade:90})})
  }
  for(const minute of [0,6,17,27.5,41,54,55,63,70,77,84,89]){
    const berth=build(full,{trial:{minute,trip:-1}})
    await expose('baypass'+minute,'berth','overview',{berth,day:minute<55?1:0,bus:0,tilt:0,shade:90},2.12)
  }
  for(const code of ['0000','0255','0565','0875','1235','1475','1840','2200','2980']){
    const phase=+code/3000
    await expose('bayroll'+code,'berth','vista',{berth:build(full,{film:true}),phase,reel:true,day:1,...dawnActuators(phase)})
  }
  await writeFile(dir+'/counts.json',JSON.stringify(observations,null,2))
}finally{
 game.release()
}
