import test from 'node:test'
import assert from 'node:assert/strict'
import {bridgePose,bridge} from '../src/gantry-drive.js'
import {craneLoad,craneCommand as cmd,carriage,advanceCrane as fly,jobs,offsets,guideError,
  railStop,hoistBrake,advice,canLower,playCrane,craneLedger,snapshotCrane,craneBest,slew,brakeAt} from '../src/gantry.js'
import {hoistFilm,craneStills,craneCut} from '../src/gantry-shot.js'
import {fitGantry} from '../tools/gantry-fit.mjs'
import {bayZ,moduleAt} from '../src/berth.js'
import {deck,socket} from '../src/mover.js'

const near=(a,b=0,tol=1e-8)=>assert.ok(Math.abs(a-b)<=tol,`${a} ≠ ${b}`)
test('FAR SHORE · 37 field and safe pixel gate',()=>{
 const {camera,initial,draft}=fitGantry()
 for(const k of ['held','fit']){
   assert.ok(camera[k].mean<initial[k].mean)
   assert.ok(camera[k].mean<draft[k].mean)
 }
 assert.ok(camera.margin>20)
 assert.ok(camera.fresh.reduce((s,r)=>s+r.dist,0)<initial.fresh.reduce((s,r)=>s+r.dist,0))
 assert.equal(craneStills.every((f,i)=>craneCut(f)===i),true)
})
test('FAR SHORE · nine cuts, full loaded lift, quill overlap, counter-rotation and eccentricity',()=>{
 let old
 for(let f=1;f<=960;f++){
    const g=hoistFilm(f),r=bridgePose(g),a=r.placements
    near(a.FarWheel[0][1]-bridge.upper,bridge.track)
    near(a.FarReturn[2][1]+bridge.lower,bridge.track-bridge.head)
    near(a.FarWheel[0][3]*bridge.upper,-g.along)
    near(a.FarReturn[0][3]*bridge.lower,g.along)
    assert.equal(a.FarFace.length,4)
    assert.ok(r.step>bridge.lip&&bridge.length-r.step>.43)
    near(a.FarRam4[0][1]-r.pin.y,bridge.knuckle)
    near(r.pin.x,r.cargo.x+Math.sin(r.cargo.angle)*socket)
    near(r.pin.z,r.cargo.z+Math.cos(r.cargo.angle)*socket)
    near(r.pin.y,r.cargo.y+deck)
    if(g.attached&&g.along>7&&g.along<42)near(g.lift,bridge.lane)
    if(old){
       assert.ok(Math.abs(old.along-g.along)<=1.5*35/(614-296)+1e-8)
       assert.ok(Math.abs(old.lift-g.lift)<.121)
    }
    old=g
 }
})
test('FAR SHORE · braking integral in both directions including setpoint crossing',()=>{
 for(const {brake} of jobs)for(const v0 of [-4,-.01,.032,1.241,3.68]){
    const target=brakeAt(9,v0,brake)
    for(const dt of [.72,1/89,.03125,.04]){
       let x=9,v=v0
       for(let i=0;i<1800&&v!==0;i++){
          const [q,d]=slew(v,0,brake,dt)
          x+=d;v=q
       }
       assert.equal(v,0);near(x,target)
    }
 }
})
const help=(s,auto=false)=>{
 let strategy=s.source>s.bay?'left':'right'
 cmd(s,auto?'auto':strategy)
 for(let i=0;i<4800&&!s.mark;i++){
    const next=advice(s)
    if(!auto){
       if(next==='brake'&&Math.abs(railStop(s)-s.bay*7)<.592)cmd(s,'brake')
       if(next==='trim')cmd(s,'index')
       if(next==='yawL'||next==='yawR')cmd(s,next)
       if(next==='seat')cmd(s,'lower')
       if(next==='ease'&&hoistBrake(s)<.351)cmd(s,'creep')
    }
    fly(s,1/60)
    if(s.drop&&s.lift<.176)assert.ok(guideError(s)<1e-7)
 }
 return s
}
test('FAR SHORE · manual gold, guided bronze, pause and saved replay',()=>{
 for(const j of [0,1,2])for(const assisted of [false,true]){
    const s=help(carriage(j),assisted)
    assert.equal(s.mark,assisted?1:3)
    assert.equal(s.errors,0)
    assert.ok(s.peak<.15)
    const actual=craneLoad(s)
    assert.equal(moduleAt(actual.plan[s.source]),0)
    assert.equal(moduleAt(actual.plan[s.bay]),s.piece)
    const tape=snapshotCrane(s),clone=playCrane(tape)
    near(clone.elapsed,s.elapsed)
    assert.equal(clone.mark,s.mark)
    assert.deepEqual(clone.events,s.events)
    const short=playCrane(tape,{tick:262})
    fly(short,20);assert.equal(short.tick,262)
    assert.equal(short.go,false)
    const book=craneLedger()
    assert.ok(craneBest(book,s));assert.equal(craneBest(book,s),false)
    assert.deepEqual(craneLedger(JSON.parse(JSON.stringify(book))),book)
 }
})
test('FAR SHORE · brake trip, first-order guide error and anti-overrun',()=>{
 const s=carriage(0);cmd(s,'left');fly(s,28)
 assert.ok(s.errors>0&&s.along>=0&&s.along<=.065&&s.speed===0)
 assert.equal(cmd(s,'lower'),false)
 cmd(s,'index');fly(s,9)
 assert.ok(guideError(s)>.04)
 assert.equal(canLower(s),false)
 for(let k=0;k<5;k++)cmd(s,'yawL')
 fly(s,1);assert.equal(canLower(s),true)
 cmd(s,'lower')
 let min=10
 for(let n=0;n<621&&s.stage!=='retry';n++){fly(s,1/60);min=Math.min(min,s.lift)}
 assert.ok(min>.241)
 assert.equal(s.stage,'retry')
 cmd(s,'auto');fly(s,25)
 assert.equal(s.mark,1)
})
test('FAR SHORE · all 126 origin, destination and load combinations settle with the servo',()=>{
 for(let i=0;i<7;i++)for(let k=0;k<7;k++)if(i!==k)for(const m of [0,1,2]){
    const plan=Array(7).fill(13);plan[k]=12
    const s=carriage(m,{plan,bay:k,source:i})
    cmd(s,'auto')
    let min=42,max=0
    for(let j=0;j<480&&!s.mark;j++){
       fly(s,.1);max=Math.max(max,s.along);min=Math.min(min,s.along)
       if(s.stage==='ride')near(s.lift,bridge.lane)
    }
    assert.ok(min>=0&&max<=42)
    assert.ok(s.mark,JSON.stringify([m,i,k,s.stage,s.along,s.speed,s.errors]))
    near(s.along,k*7)
 }
})
test('FAR SHORE · fixed-step partition and malformed save',()=>{
 const [a,b]=[carriage(2),carriage(2)]
 cmd(a,'go');cmd(b,'go');fly(a,5.88)
 for(let i=0;i<280;i++)fly(b,.021)
 cmd(a,'left');cmd(b,'left');fly(a,2.7)
 for(let i=0;i<27;i++)fly(b,.1)
 assert.equal(a.tick,b.tick)
 near(a.along,b.along);near(a.speed,b.speed)
 assert.equal(playCrane({...snapshotCrane(a),events:[[0,'go'],[1,'fly']]}),null)
 assert.equal(playCrane({tick:1e7,events:[]}),null)
 assert.equal(playCrane({tick:49,events:[],mode:0}),null)
 assert.throws(()=>carriage(2,{plan:[],source:1,bay:2}))
})

test('FAR SHORE · inactive operator gets exactly one intervention, preserved by the replay',()=>{
 const s=carriage(1)
 cmd(s,'go')
 fly(s,300)
 assert.equal(s.events.length,2)
 assert.equal(s.auto,true)
 assert.equal(cmd(s,'right'),false)
 fly(s,80)
 const tape=snapshotCrane(s),again=playCrane(tape)
 assert.equal(again.mark,1)
 assert.deepEqual(snapshotCrane(again),tape)
 assert.equal(s.go,false)
})
