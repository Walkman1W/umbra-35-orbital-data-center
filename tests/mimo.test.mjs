import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {Vector3} from 'three'
import {mote,commandMote,flyMote,actionTime,targets,approachGuide,portTurns,pilots,serviceTimes} from '../src/mote.js'
import {guide,advancePilot} from '../src/mote-assist.js'
import {decodeFlight,recordControl,flightAt} from '../src/recorder.js'
import {mimoState,mimoPose,mimoSignal,mimoNames,mimoSpec,toolSeat,railCenter,point} from '../src/mimo-pose.js'
import {moteShot} from '../src/mote-rig.js'
import {inspect as bend} from '../tools/mimo/bend.mjs'
import {testRig} from '../tools/test-rig.mjs'

const near=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,[a,b].join(' vs '))
const at=(i=0,remaining=60)=>{
 const a=mote()
 Object.assign(a,{s:targets[i].s,h:targets[i].h,count:i,elapsed:pilots[0].seconds-remaining})
 commandMote(a,'launch')
 assert.equal(commandMote(a,'grip'),'capture')
 return a
}
const latch=serviceTimes.lock
const checkPort=(a,count)=>{assert.equal(a.count,count);assert.equal(a.stars,0)}
test('MIMO asset carries four independent limbs, a curved expression screen, switchable tools and deterministic parts',()=>{
 const bytes=readFileSync('public/models/mimo.glb')
 assert.equal(bytes.toString('ascii',0,4),'glTF')
 const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)))
 assert.deepEqual(json.nodes.map(n=>n.name).sort(),Object.keys(mimoNames).concat('Socket','MimoRotor','Charger').sort())
 for(const n of json.nodes)assert.ok(json.meshes[n.mesh].primitives.every(p=>Number.isInteger(p.attributes.NORMAL)&&Number.isInteger(p.attributes.COLOR_0)))
 for(const s of ['lunar porcelain','ceramic ink','scanner','obsidian','tool signal'])assert.ok(json.materials.some(m=>m.name.endsWith(s)))
 assert.ok(bytes.length<3.6e6)
})
test('first valid contact is not an inspection, proof depends on loaded rotation and return for every indexed port',()=>{
 for(let i=0;i<3;i++){
   const a=at(i)
   flyMote(a,latch-1e-5)
   assert.equal(a.proof,0)
   assert.equal(flyMote(a,1.1e-5),'lock')
   assert.equal(a.proof,1);checkPort(a,i)
   assert.equal(mimoState(a).locked,true)
   assert.equal(mimoState(a).status,'operate')
   const k=mimoState(a)
   const view=moteShot(a,1.79)
   commandMote(a,'eye')
   assert.ok(view.pos.distanceTo(moteShot(a,1.79).pos)>.12)
   assert.deepEqual(mimoState(a),k)
   assert.equal(commandMote(a,'grip'),false)
   commandMote(a,'play')
   const freeze=structuredClone(a)
   flyMote(a,30)
   assert.deepEqual(a,freeze)
   commandMote(a,'play')
   flyMote(a,.14-1e-6)
   near(a.rotation,portTurns[i]*.5)
   const pose=mimoPose(mimoState(a))
   for(const p of pose.paths){
      const site=p.upper?toolSeat(p.side,a.rotation):railCenter(p.side)
      near(p.end.distanceTo(site),0)
      near(p.wrist.distanceTo(site),p.upper?mimoSpec.tool:mimoSpec.clamp)
      if(p.upper){
        const tool=pose.m[p.side===1?'ClawR':'ClawL'][0]
        near(point(tool).distanceTo(site),0)
        for(const sign of [-1,1]){
           const tip=pose.m.Tip[(p.side===1?2:0)+(sign>0?1:0)]
           near(point(tip,0,-.018,.065).distanceTo(site),.023)
        }
      }else{
        const d=p.side===1?2:0
        for(const hook of pose.m.Hook.slice(d,d+2))near(point(hook,0,-.034,.052).distanceTo(site),0)
      }
   }
   flyMote(a,.19);near(a.rotation,portTurns[i])
   assert.equal(a.proof,2);checkPort(a,i)
   flyMote(a,.444);assert.equal(a.proof,3);checkPort(a,i)
   flyMote(a,actionTime-a.action-.005)
   checkPort(a,i)
   assert.equal(flyMote(a,.01),i===2?'success':'repaired')
   assert.equal(a.count,i+1)
   near(a.completedAt,30+actionTime)
   flyMote(a,1)
   assert.equal(a.count,i+1)
 }
})
test('timeout through all service phases freezes a partial result without credit or a green eye',()=>{
 for(const time of [.01,1.48,3,3.32,3.64,3.788,3.939,4.17,5.5,6.6499]){
    const a=at(2,time)
    assert.equal(flyMote(a,30),'timeout')
    checkPort(a,2);near(a.action,time)
    assert.equal(mimoState(a).status,'timeout')
    assert.equal(mimoSignal(mimoState(a)).hue,0xff3218)
    const ended=structuredClone(a)
    assert.equal(flyMote(a,1),'')
    assert.deepEqual(a,ended)
 }
 const atZero=at(2,actionTime)
 assert.equal(flyMote(atZero,actionTime),'success')
 for(const t of [latch+.01,3.999,5.948]){
    const a=at()
    flyMote(a,t);a.rotation+=.007
    assert.equal(flyMote(a,9),'incomplete')
    checkPort(a,0)
 }
})
test('verifiable G assist burns, braking and reverse replay over variable refresh and speed changes',()=>{
 for(const frame of [15,24,60,144,0]){
    const a=mote()
    commandMote(a,'launch')
    if(frame===24)commandMote(a,'fine')
    const dt=i=>frame?1/frame:[.006,.171,.021,.004,.078,.049][i%6]
    for(let n=0;n<3;n++){
       assert.equal(guide(a),'guide')
       for(let i=0;i<7200&&a.go;i++){
          if(i===6||i===63)commandMote(a,'slow')
          advancePilot(a,dt(i))
          if(!a.guide&&!a.vh&&!a.vs)break
       }
       assert.equal(a.stage,'flight')
       assert.ok(approachGuide(a).ready)
       near(a.s,targets[n].s);near(a.h,targets[n].h)
       assert.equal(a.count,n)
       assert.equal(commandMote(a,'grip'),'capture')
       recordControl(a,'grip')
       for(let i=0;i<3200&&a.count===n&&a.go;i++)advancePilot(a,dt(i))
       assert.equal(a.count,n+1)
    }
    const log=decodeFlight(0,a.tape)
    assert.equal(log.finish.stage,'success')
    near(log.finish.elapsed,a.elapsed);near(log.finish.spent,a.spent)
    for(let i=2;i>=0;i--){
       const c=log.captures[i]
       const r=flightAt(log,c.contact+.06,2)
       assert.equal(r.count,i);assert.equal(r.proof,1)
       const p=flightAt(log,c.clear-.003)
       assert.equal(p.count,i);assert.equal(p.proof,3)
       assert.equal(flightAt(log,c.clear+.004).count,i+1)
    }
 }
})
test('guided braking from moving positions and manual takeover never request capture or invent credit',()=>{
 for(let i=0;i<250;i++){
   const a=mote();commandMote(a,'launch')
   for(let j=0;j<i%8+1;j++)commandMote(a,i%3?'right':'left')
   for(let j=0;j<i%5+1;j++)commandMote(a,i%2?'up':'down')
   flyMote(a,(i*31%177)*.08)
   if(approachGuide(a).ready)continue
   guide(a);advancePilot(a,41)
   assert.ok(approachGuide(a).ready,[i,a.s,a.h,a.vs,a.vh].join(' '))
   assert.equal(a.count,0)
 }
 const e=mote(1);commandMote(e,'launch');assert.equal(guide(e),false)
})
test('real controller, no captured credit by camera, pause, timeout after lock, retry and protected untimed game saves',()=>{
 for(const lang of ['zh','en']){
   const u=testRig({start:'#mote',save:{lang}}),a=()=>u.inspect().mote
   assert.match(u.text(),/MIMO/)
   u.key('Space')
   u.key('KeyR');u.key('KeyV')
   assert.equal(a().stage,'flight');assert.equal(a().count,0)
   u.key('KeyG');u.advance(.3)
   u.key('ArrowLeft');assert.ok(!a().guide)
   u.key('KeyG');u.advance(9)
   assert.ok(approachGuide(a()).ready)
   u.advance(90-a().elapsed-3.825)
   u.key('KeyR');u.advance(3.755);u.key('KeyP')
   assert.match(u.text(),lang==='zh'?/已锁定/:/Locked/)
   assert.match(u.text(),lang==='zh'?/未计数/:/Pending credit/)
   u.advance(4);assert.equal(a().count,0)
   u.key('KeyV');u.key('KeyP');u.advance(.12)
   assert.match(u.text(),lang==='zh'?/超时 · 未完成/:/Time up · Incomplete/)
   assert.equal(a().stage,'timeout')
   assert.equal(a().proof,1)
   assert.equal(u.read().patrols[0],0)
   u.key('KeyJ');u.key('Digit1')
   assert.ok(a().rec&&a().count===0)
   u.key('Escape')
   u.key('Space');assert.equal(a().stage,'flight')
   assert.equal(a().action,0);assert.equal(a().proof,0);near(a().rotation,0)
   u.key('KeyG');u.advance(4.3);u.key('KeyR');u.advance(7.15)
   assert.equal(a().count,1);u.advance(.5);assert.equal(a().count,1)
   assert.deepEqual(u.errors,[])
 }
})
test('collar envelopes, fold, shaft and bends survive an independent 307-step dense check at all three stops',()=>{
 const w=bend(mimoPose,307,false,true)
 assert.ok(w.errorMm[0]<.35)
 assert.ok(w.intrusionMm[0]<-2)
 assert.ok(w.bearing[0]<18)
 const k=mimoState(mote()),fold=mimoPose(k)
 for(const [name,qty] of Object.entries(mimoNames))assert.equal(fold.m[name].length,qty)
 for(const m of Object.values(fold.m).flat())assert.ok(m.determinant()>0)
 const tip=point(fold.cam,0,0,.14)
 assert.ok(tip.distanceTo(new Vector3(0,0,.508))<.00001)
})

test('jump-to-contact observes the exact lock, including a third mark within one floating-point ulp',()=>{
  for(let j=0;j<22;j++){
    const a=mote()
    commandMote(a,'launch')
    for(let i=0;i<3;i++){
       guide(a)
       advancePilot(a,[2.08,8.41,8.49][i]+.0773*((j*7+i*3)%13))
       assert.ok(approachGuide(a).ready)
       commandMote(a,'grip');recordControl(a,'grip')
       a.guide=null;flyMote(a,8.26)
    }
    const rec=decodeFlight(0,a.tape)
    for(const [i,cut] of rec.captures.entries()){
       const hit=flightAt(rec,cut.contact)
       assert.equal(mimoState(hit).status,'operate','mark '+i+', t='+hit.action)
       assert.equal(hit.proof,1)
       assert.equal(hit.count,i)
       assert.equal(flightAt(rec,cut.contact-1e-6).proof,0)
    }
  }
})
