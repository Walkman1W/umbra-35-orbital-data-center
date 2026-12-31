import {writeFileSync,mkdirSync} from 'node:fs'
import {Vector3} from 'three'
import {limenEye,limenShot,limenSky,limenPhase} from '../src/limen-shots.js'
import {sunlight,solarDisc} from '../src/horizon.js'
import {limenTrack,capture,solveLimen,collarLength,retracted,extended,anchors} from '../src/limen-drive.js'
import {nose} from '../src/firstlight.js'
import {approach,rendezvousState} from '../src/rendezvous.js'
import {pathToFileURL} from 'node:url'
const vec=(...v)=>new Vector3(...v)
const length=v=>Math.hypot(...v)
export const pack=(command,frame=0)=>{
  const {head,legs,pawls}=solveLimen(command)
  const pose={frame,command,head:head.elements,
    rams:legs.map(p=>p.ram.elements),bores:legs.map(p=>p.bore.elements),
    paws:pawls.map(p=>p.elements),
    cargo:[command.shipX,command.shipY,command.shipZ+collarLength]}
  if(frame){
    const k={frame,rail:true,camera:limenEye({rail:true,frame}),command}
    const {pos,look,fov}=limenShot(k)
    const {frame:s,azimuth}=limenSky(16/9)
    const phase=limenPhase(frame)
    return {...pose,camera:k.camera,phase,sun:sunlight(s,azimuth,phase).toArray(),disc:solarDisc(phase),
      sky:s.up.toArray(),pos:pos.sub(vec(0,0,nose)).toArray(),look:look.sub(vec(0,0,nose)).toArray(),fov}
  }
  return pose
}
function study(){
  const r={tests:0,legs:0,lengths:[Infinity,0],minEngaged:Infinity,
    endError:0,orthogonal:0,determinant:0,spread:0,closure:0,hold:0,failGap:Infinity,baseline:0,lateRoll:0}
  let previous
  function test(u,axial=false){
    const {head,legs,pawls}=solveLimen(u)
    const expected=vec(u.x,u.y,u.z)
    const goal=vec(u.shipX,u.shipY,u.shipZ)
    r.tests++
    if(u.gap<=.32+1e-10){
      r.closure=Math.max(r.closure,Math.abs(goal.distanceTo(expected)-u.gap))
      if(!u.lock)r.baseline=Math.max(r.baseline,Math.hypot(u.x,u.y))
    }
    if(u.lock===1&&u.z===retracted)r.hold=Math.max(r.hold,length([u.x,u.y,u.gap]))
    for(const m of [head,...pawls,...legs.flatMap(l=>[l.ram,l.bore])]){
      const a=m.elements
      r.determinant=Math.max(r.determinant,Math.abs(1-m.determinant()))
      for(const i of [0,4,8])for(const j of [0,4,8]){
        r.orthogonal=Math.max(r.orthogonal,Math.abs(a[i]*a[j]+a[i+1]*a[j+1]+a[i+2]*a[j+2]-(i===j?1:0)))
      }
    }
    for(let i=0;i<legs.length;i++){
      const {tip,base}=anchors[i],{length,engaged,ram,bore}=legs[i]
      const primary=tip.clone().applyMatrix4(head)
      const forward=vec(0,0,length).applyMatrix4(bore)
      const reverse=vec(0,0,-length).applyMatrix4(ram)
      r.endError=Math.max(r.endError,base.distanceTo(forward),primary.distanceTo(reverse))
      r.legs++
      r.lengths[0]=Math.min(r.lengths[0],length)
      r.lengths[1]=Math.max(r.lengths[1],length)
      r.minEngaged=Math.min(r.minEngaged,engaged)
      if(axial){
        r.spread=Math.max(r.spread,Math.abs(length-legs[0].length))
        if(previous&&length>previous[i].length+1e-12)r.lateRoll++
      }
    }
    if(axial)previous=legs
  }
  for(let i=0;i<=166;i++)test(capture({gap:.32,x:0,y:0,action:i/166}),true)
  for(let j=0;j<72;j++){
    const a=j*Math.PI/36
    for(const r0 of [.01,.064,.152,.245])for(let i=-20;i<=80;i++){
      test(capture({gap:.32-.105*Math.min(0,i),x:r0*Math.cos(a),y:r0*Math.sin(a),action:i/80}))
    }
  }
  for(let i=0;i<3400;i++){
    const span=.245*Math.sqrt(.5+.5*Math.sin(i*2.907))
    const a=i*1.829
    const u=capture({gap:.32,x:span*Math.cos(a),y:span*Math.sin(a),action:.5+.5*Math.cos(.132*i+.02)})
    test(u)
  }
  const plan=Array.from({length:720},(_,i)=>pack(limenTrack(i+1),i+1))
  for(const p of plan)test(p.command)
  const reversals=[...plan].reverse().filter(p=>JSON.stringify(pack(limenTrack(p.frame),p.frame))!==JSON.stringify(p)).length
  const extras=[]
  for(let i=0;i<12;i++){
    const x=.245*Math.cos(i*Math.PI/6),y=.245*Math.sin(i*Math.PI/6)
    for(const action of [0,.49,.78,.941])extras.push(pack(capture({x,y,gap:.32,action})))
  }
  let speeder={...rendezvousState(),go:true}
  while(speeder.go)approach(speeder,1/60)
  r.failGap=speeder.gap-.285
  return {plan,extras,metrics:{...r,reversals,abort:speeder.miss,travel:extended-retracted}}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const {plan,extras,metrics}=study()
  mkdirSync('work',{recursive:true})
  writeFileSync('work/limenTake.json',JSON.stringify({plan,extras}))
  console.log(JSON.stringify(metrics,null,2))
  if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(metrics,null,2)+'\n')
}
