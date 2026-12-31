import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {testRig} from '../tools/test-rig.mjs'
import {tapes,fly} from '../tools/trim-study.mjs'
import {arm,mid,hz,holdTicks,plans,delta,travel,stopAxis,acc,pose,command,step,order,
        fresh,readTape,record,logbook,better,restoreTrim,envelope,jetPower,catchGap} from '../src/trim.js'
import {trimScene,trimSpace} from '../src/trim-shots.js'
import {radar} from '../src/trim-ui.js'
import {nozzles,engines} from '../src/tern-drive.js'
import {tipMatrix,solveLimen,retracted,extended} from '../src/limen-drive.js'
import {limenShot} from '../src/limen-shots.js'
import {defaults,restore} from '../src/profile.js'
import {readLog,logFile} from '../src/saves.js'
const near=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,'actual '+a+', expected '+b)
const vec=(...v)=>new T.Vector3(...v)
const keys={'-2':'KeyS','-1':'KeyA',0:'KeyX',1:'KeyD',2:'KeyW',8:'KeyB'}
test('TRIM · exact partial burn, one-axis stop under reversal, heat and remaining impulse',()=>{
 for(let i=-381;i<=381;i++){
    let v=.18*i/381,x=.7*Math.sin(i*.891)
    const mark=stopAxis(x,v)
    for(let j=0;j<61&&v;j++){
       const d=delta(v,0)
       assert.ok(d*v<=0&&Math.abs(d)<=acc/hz)
       x+=travel(v,d);v+=d
    }
    near(x,mark,1e-12)
    near(v,0,1e-13)
 }
 const s=fresh(2)
 s.belts[0].vx=.001
 assert.ok(order(s,0,-1))
 assert.ok(step(s))
 near(s.belts[0].vx,-.002)
 near(s.gas,plans[2].tank-.0015)
 near(s.peak,2.71*.003-.033/hz)
 s.gas=.0005
 step(s)
 assert.equal(s.end,'empty')
 near(s.belts[0].vx,-.003)
 near(s.gas,0)
 const hot=fresh(0)
 for(let j=0;j<5;j++)order(hot,0,-1)
 for(let j=0;j<5;j++)order(hot,0,2)
 while(!hot.end)step(hot)
 assert.equal(hot.end,'hot')
})
test('TRIM · individual and common pulses fire at the correct ends of a rigid body',()=>{
 const jets=nozzles()
 for(let j=0;j<2;j++)for(const n of [-2,-1,1,2]){
    const s=fresh(2),before=pose(s)
    assert.ok(order(s,j,n));step(s)
    const burns=jets.filter(k=>jetPower(s,k)>0)
    assert.equal(burns.length,1)
    assert.equal(burns[0].belt,j)
    assert.equal(burns[0].name,({'-2':'down','-1':'left',1:'right',2:'up'})[n])
    const after=pose(s)
    if(Math.abs(n)===2)assert.equal(Math.sign(after.rx-before.rx),Math.sign(n)*(j?-1:1))
    if(Math.abs(n)===1)assert.equal(Math.sign(after.ry-before.ry),Math.sign(n)*(j?1:-1))
    order(s,j,8);step(s)
    assert.equal(jets.filter(k=>k.name==='brake'&&jetPower(s,k)>0).length,8)
    order(s,j,8);step(s)
    assert.equal(jets.filter(k=>k.name==='thrust'&&jetPower(s,k)>0).length,8)
 }
 const s=fresh()
 assert.ok(order(s,0,0));step(s)
 near(pose(s).angle,0)
 assert.equal(jets.filter(k=>jetPower(s,k)>0).length,4)
 assert.equal(arm,engines[1]-engines[0])
 near(mid,8.261)
})
test('TRIM · truthful seal, rigid axes and fully seated rods from alignment through pull-in',()=>{
 for(const [i,t] of tapes.entries()){
    const s=fly(i,t,v=>{
       const p=pose(v),c=command(v,p)
       const m=tipMatrix({x:c.shipX,y:c.shipY,z:c.shipZ,rx:c.shipRX,ry:c.shipRY})
       near(m.determinant(),1)
       if(!v.contact){
          for(const [j,b] of v.belts.entries()){
             const q=vec(0,0,engines[j]+.171).applyMatrix4(m)
             near(q.x,b.x);near(q.y,b.y)
          }
          near(vec(0,0,mid).applyMatrix4(m).z,extended+v.gap+mid)
       }
       const a=solveLimen(c)
       for(const l of a.legs)assert.ok(l.engaged>.18)
       if(c.gap<.0000001){
           for(let j=0;j<16;j++)near(a.head.elements[j],m.elements[j])
       }
    })
    assert.equal(s.end,'ok')
    near(command(s).z,retracted)
    near(command(s).lock,1)
    assert.equal(s.ticks-s.contact,holdTicks)
 }
})
test('TRIM · coast, brakes, attainable three-star captures and failure before collision',()=>{
 for(const [i,t] of tapes.entries()){
    let valid=false
    const s=fly(i,t,v=>{
       if(v.brake&&!valid){valid=true;assert.ok(envelope(v).window)}
       if(v.ticks===1)assert.ok(!envelope(v).window)
    })
    assert.ok(valid)
    assert.equal(s.stars,3)
    for(const shift of [-7,7]){
       const r=fly(i,t.map(([tick,bank,n])=>[tick+(!n?shift:0),bank,n]))
       assert.equal(r.end,'ok');assert.equal(r.stars,3)
    }
    const late=fly(i,t.slice(0,-1))
    assert.equal(late.end,'speed')
    near(late.gap,catchGap)
    assert.equal(late.contact,0)
    assert.equal(step(s),false)
    assert.equal(order(s,0,8),false)
    const score=record(s)
    assert.ok(better(score,null)&&!better(score,score))
    assert.ok(!better({...score,stars:2,offset:0},score))
    assert.ok(better({...score,offset:0},score))
 }
 const stalled=fly(2,[])
 assert.equal(stalled.end,'cone')
 assert.ok(stalled.gap>1)
 const early=fly(0,[[0,0,8],[425,0,0]])
 assert.equal(early.end,'time')
})
test('TRIM · best, draft and imported logs are limited and recomputed from commands',()=>{
 const input=defaults(),best=record(fly(2))
 const draft={...logbook(readTape(2,best,293)),bank:1,camera:3,assist:false,fine:true}
 input.trim[2]={best:{...best,stars:0,offset:-234,ticks:best.ticks},draft}
 input.trimMode=2
 const decoded=readLog(logFile(input)).profile
 assert.deepEqual(decoded.trim[2],{best,draft})
 assert.deepEqual(restore(decoded).trim[2],decoded.trim[2])
 assert.deepEqual(readTape(2,best),fly(2))
 for(const row of [null,[],{ticks:-1,tape:[]},{ticks:1e12,tape:[]},{ticks:3,tape:Array(257).fill([0,0,8])},
    {ticks:1,tape:[[0,0,8],[0,2,8]]},{ticks:1,tape:[[0,1,55]]},{ticks:1,tape:[[0,0,0]]},
    {ticks:50,tape:[[23,0,1],[2,0,1]]},{ticks:50,tape:[[NaN,0,8]]},{ticks:50,tape:[[52,0,1]]},
    {ticks:50,tape:[[-1,0,8]]},{ticks:50,tape:[[2,0,8,3]]},{ticks:best.ticks+1,tape:best.tape}]){
    assert.equal(readTape(2,row),null)
    assert.deepEqual(restoreTrim([null,null,{draft:row,best:row}])[2],{draft:null,best:null})
 }
 assert.equal(readTape(0,{ticks:11,tape:[[0,1,1]]}),null)
 assert.equal(readTape(2,best,best.ticks+1),null)
})
test('TRIM · fixed radial cue stays legible, four camera tracks fit wide and narrow viewports',()=>{
 let last=-1
 for(let i=0;i<=255;i++){
    const d=i*.01
    const [x,y]=radar(d,0)
    near(y,80);assert.ok(x>last);last=x
    near(x,160-radar(-d,0)[0])
 }
 for(const [w,h] of [[320,568],[568,320],[390,844],[844,390],[768,1024],[1280,720],[2560,1080]]){
   const gate=trimSpace(w,h)
   assert.ok(gate.tall>.19&&gate.room>.31&&gate.dx<=0)
   const s=fresh(1)
   for(const camera of [0,1,2,3]){
      const d=trimScene({trim:{s,camera,free:false}})
      assert.ok(d.day>=0&&d.day<=1)
      const {pos,look,fov}=limenShot(d.limen,w/h,false,w,h)
      assert.ok(pos.distanceTo(look)>.9&&fov>9&&fov<116)
      if(camera===2)near(pos.distanceTo(look),d.limen.command.gap+1.07)
   }
 }
})

function pilot(i,start='#trim',lang='en',pace=.07){
 const rig=testRig({start,save:{lang,trim:[]}})
 const {key,advance,inspect}=rig
 if(start!=='#trim')key('KeyL')
 if(i)key('Digit'+(i+1))
 key('KeyF')
 key('Space')
 let at=0,active=0
 for(const [tick,bank,n] of tapes[i]){
   advance((tick-at)/hz,pace);at=tick
   assert.equal(inspect().limen.trim.ticks,at)
   if(active!==bank){active=bank;key('KeyQ')}
   key(keys[n])
   assert.equal(inspect().limen.trim.bank,bank)
 }
 advance(15,pace)
 return rig
}
test('TRIM · same player’s input log across frame rates, controls, tabs and locales',()=>{
 for(const [i,r] of ['#trim','#limen','#tern'].entries()){
    const a=pilot(i,r,i===1?'zh':'en',[1/24,.1,1/50][i])
    const result=a.read().trim[i].best
    assert.ok(result)
    assert.deepEqual(result,record(fly(i)))
    assert.equal(a.location.hash,'#trim')
    assert.equal(a.read().trim[i].draft,null)
    assert.match(a.text(),i===1?/精密捕获/:/Precision capture/)
    a.press('trimBest')
    a.advance(1.273,.029)
    a.input('trimClock',334)
    assert.equal(a.inspect().limen.trim.ticks,334)
    a.input('trimClock',1);assert.equal(a.inspect().limen.trim.ticks,1)
    a.input('trimClock',result.ticks-4)
    a.key('Space');a.advance(.4)
    assert.ok(a.actions().includes('trimExit'))
    assert.deepEqual(a.read().trim[i].best,result)
    a.press('trimExit')
    assert.equal(a.inspect().limen.trim.ticks,result.ticks)
    a.press('trimRewind')
    assert.equal(a.inspect().limen.trim.ticks,result.ticks-holdTicks-300)
    assert.equal(a.read().trim[i].draft.ticks,result.ticks-holdTicks-300)
    a.key('KeyK');assert.equal(a.location.hash,i===1?'#limen':'#tern')
    a.key('KeyL');assert.equal(a.inspect().limen.trim.mode,i)
    assert.deepEqual(a.errors,[])
 }
})
test('TRIM · abort at the speed gate, undo five seconds and replay against a previously stored best',()=>{
 const a=testRig({start:'#trim',save:{lang:'en'}})
 const {key,advance,inspect,read}=a
 key('KeyF');key('Space')
 advance(425/hz);key('KeyX')
 advance(9.5)
 assert.match(a.text(),/Too fast/)
 const failed=inspect().limen.trim.ticks
 assert.equal(read().trim[0].best,null)
 key('KeyT')
 assert.equal(inspect().limen.trim.ticks,failed-5*hz)
 key('Space')
 advance((640-(failed-5*hz))/hz);key('KeyB')
 advance(14)
 assert.deepEqual(read().trim[0].best,record(fly(0)))
 assert.deepEqual(a.errors,[])
})
test('TRIM · saved paused pulses, clean takeover, rates, reset guard and frame-independent replay',()=>{
 const a=testRig({start:'#trim',save:{lang:'zh'}})
 const {key,advance,inspect,read,press}=a
 key('Digit3')
 press('trimPulse:1');press('trimPulse:1');press('trimPulse:-2')
 near(read().trim[2].draft.ticks,0)
 assert.equal(read().trim[2].draft.tape.length,3)
 key('KeyQ');key('KeyZ');key('KeyV')
 assert.ok(read().trim[2].draft.fine)
 assert.equal(read().trim[2].draft.camera,1)
 key('KeyV')
 const reload=testRig({start:'#trim',save:read()})
 assert.equal(reload.inspect().limen.trim.mode,2)
 assert.equal(reload.inspect().limen.trim.bank,1)
 assert.equal(reload.inspect().limen.trim.camera,2)
 reload.manual()
 assert.ok(reload.inspect().limen.trim.free)
 reload.key('KeyV')
 assert.ok(!reload.inspect().limen.trim.free)
 key('KeyH');assert.ok(inspect().limen.clean)
 key('Escape');assert.ok(!inspect().limen.clean)
 key('Space');advance(.2)
 const v=inspect().limen.trim
 assert.ok(v.burns.some(x=>x>.2))
 a.hidden(true);advance(2)
 assert.equal(inspect().limen.trim.ticks,v.ticks)
 a.hidden(false);a.press('close')
 key('KeyR')
 assert.equal(inspect().limen.trim.ticks,v.ticks)
 key('KeyR')
 assert.equal(inspect().limen.trim.ticks,0)
 assert.equal(read().trim[2].draft,null)
 assert.deepEqual(a.errors,[])
 assert.deepEqual(reload.errors,[])
})
