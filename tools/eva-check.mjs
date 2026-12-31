import * as T from 'three'
import {writeFile,mkdir} from 'node:fs/promises'
import {vec} from '../src/rig.js'
import {nose} from '../src/firstlight.js'
import {rad} from '../src/flight.js'
import {evaRoot,evaPose,gripLeft,gripRight,suit,guardHand,boltAt} from '../src/eva-drive.js'
const dir=process.argv[2]||'work/eva'
await mkdir(dir,{recursive:true})
const Tm=(...v)=>new T.Matrix4().makeTranslation(...v)
const fixtures={Drawer:[],Interlock:[],Cupboard:[Tm(0,0,0).toArray()],Way:[],Port:[],Cassette01:[]}
const inv=evaRoot.clone().invert()
fixtures.Port.push(inv.clone().multiply(Tm(0,0,nose)).toArray())
for(let i=1;i<4;i++)fixtures.Cassette01.push(inv.clone().multiply(Tm(0,0,nose-7.04-i*7.48)).toArray())
for(const [j,y] of [.66,.22,-.22,-.66].entries()){
 let z=j===2?.682*.37:0
 fixtures.Drawer.push(Tm(0,y,z).toArray())
 fixtures.Way.push(Tm(0,y,z*.5).toArray())
 fixtures.Interlock.push(new T.Matrix4().makeRotationZ(j===2?-1.57:-.447).setPosition(.679,y+.026,.089+z).toArray())
}
const slide=k=>({row:k,travel:0,turn:k,breath:0,look:-.43*k,nod:-.063+.318*k})
const plan=[],basis=evaPose(),rms=a=>Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length)
function test(k,tag){
 const p=evaPose(k)
 const mast=Object.fromEntries(Object.entries(p.meshes).map(([key,m])=>[key,m.toArray()]))
 plan.push({k,tag,mast,tether:p.tether.map(v=>v.toArray())})
}
const errs=[[],[]],held=[[],[]],reach=[20,20],limits={L:[360,0],R:[360,0],ankle:0,cord:0,slack:99}
for(const row of [0,1]){
  for(const phase of [0,1])for(const g of [-1,1])for(const dx of [-.029,0,.029])for(const dy of [-.026,0,.026])for(const px of [-1,1])for(const py of [-1,1]){
     const pose={...slide(row),travel:phase?.087:.034,dx,dy,pitch:g*rad*3.25,yaw:px*rad*3,breath:py}
     const p=evaPose(pose)
     const check=phase?held:errs
     for(const side of ['L','R']){
       const wrist=(side==='L'?gripLeft:gripRight).clone().applyMatrix4(side==='L'?p.meshes.EvaTool:p.meshes.EvaHold)
       const unit=side==='L'?suit.fore:suit.fore
       const dot=vec(0,-unit,0)
       const fore=p.meshes['EvaFore'+side],fixed=basis.meshes['EvaFore'+side]
       const b=p.bones[side],angle=b.arm.angle/rad
       limits[side][0]=Math.min(limits[side][0],angle);limits[side][1]=Math.max(limits[side][1],angle)
       check[0].push(wrist.distanceTo(dot.clone().applyMatrix4(fixed)))
       check[1].push(wrist.distanceTo(dot.applyMatrix4(fore)))
       limits.ankle=Math.max(limits.ankle,b.ankle.distanceTo(vec(0,-suit.shin,0).applyMatrix4(p.meshes['EvaShin'+side])))
       reach[0]=Math.min(reach[0],b.leg.slack);reach[1]=Math.min(reach[1],b.arm.slack)
       const cable=p.tether.slice(1).reduce((s,v,i)=>s+v.distanceTo(p.tether[i]),0)
       limits.cord=Math.max(limits.cord,Math.abs(cable-suit.cord))
       limits.slack=Math.min(limits.slack,suit.cord-p.tether.at(-1).distanceTo(p.tether[0]))
     }
  }
  test(slide(row),'seat')
  for(const phase of [0,1])for(const g of [-1,1])for(const sign of [-1,1]){
     test({...slide(row),travel:phase?.087:.034,dx:g*.029,dy:sign*.026,pitch:sign*rad*3.25,yaw:g*rad*3,breath:g},phase?'extended':'tip')
  }
}
for(let i=0;i<=15;i++){
 const row=i/15
 test({...slide(row),travel:.095,breath:Math.cos(5*row)},'transfer')
}
for(let i=0;i<=7;i++)test({...slide(1-i/7),travel:.061,breath:Math.cos(4*i)},'reverse')
const metric=x=>x.map(a=>({n:a.length,rms:rms(a),max:Math.max(...a)}))
const stats={nominal:metric(errs),held:metric(held),reach,limits}
console.log(stats)
await writeFile(dir+'/eva-check.json',JSON.stringify({fixtures,plan,stats}))
