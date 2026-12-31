import {strict as assert} from 'node:assert'
import test from 'node:test'
import {testRig} from '../tools/test-rig.mjs'
import {calibrate,controls} from '../tools/payout-study.mjs'
import {rollState,span,payout,pay,advice,brake,stepHz,gauge,playRoll,recorded,restorePayouts} from '../src/blanket.js'
import {arraySession,runRoll} from '../src/array-actions.js'
import {logFile,readLog} from '../src/saves.js'
import {defaults} from '../src/profile.js'

const near=(x,y,tol=1e-8)=>assert.ok(Math.abs(x-y)<tol,x+' expected '+y)

test('travel and tension agree with sectional integration and an independent fine solver',()=>{
 for(const exp of [calibrate(731,28),calibrate(237,12)]){
   assert.ok(exp.points>=180000)
   assert.ok(exp.position<.025&&exp.speed<.01&&exp.energy<1e-6&&exp.material<.0001)
   for(const caseLog of exp.summary){
     if(caseLog.gear==='control'){
       assert.equal(caseLog.status,'pass');assert.equal(caseLog.stars,3)
       assert.equal(caseLog.travel,span)
     }else assert.equal(caseLog.stars,0)
   }
 }
 for(const x of [NaN,Infinity,-Infinity,-.89,null])assert.equal(rollState(x).s,0)
 assert.equal(rollState(19).s,span)
 let a=rollState(0)
 for(let i=1;i<=8192;i++){
   const b=rollState(i*span/8192)
   assert.ok(b.radius<a.radius&&b.x>a.x&&b.angle>a.angle)
   near((b.angle-a.angle)*(a.radius+b.radius)*.5,b.s-a.s)
   near(b.y+b.radius,0)
   a=b
 }
 near(rollState(span).radius,.188)
})

test('half-second visual cues cover both schedules with no mandatory rapid inputs',()=>{
 for(const mode of [0,1]){
   const a=payout(mode)
   a.go=true
   let x=0,g=0
   for(let j=0;j<105&&!a.notice;j++){
     brake(a,advice(a))
     const v=gauge(a)
     assert.ok(v.force>0&&v.power>=0)
     near(v.omega*a.v,v.radius*v.omega*v.omega)
     pay(a,.5)
     assert.ok(a.braking>=g&&a.v>0&&a.x>x&&a.x<=span)
     x=a.x;g=a.braking
   }
   assert.equal(a.notice,'pass');assert.equal(a.stars,3)
   near(a.released,a.drag+a.braking+.5*23*a.v*a.v)
   assert.ok(a.orders.length>=5&&a.orders.every(([t],i)=>t-(a.orders[i-1]?.[0]??0)>=stepHz))
   assert.deepEqual(playRoll(mode,a.orders),a)
   const failed=playRoll(mode,[[0,3]])
   assert.equal(failed.notice,'late')
   assert.equal(playRoll(mode,[]).notice,'fast')
   assert.equal(playRoll(mode,[[22*stepHz,4]]).notice,'strain')
 }
})
test('mixed display rates, long stalls, partial commands and replay have identical terminal state',()=>{
 for(const mode of [0,1]){
   const source=controls[mode]
   const ref=playRoll(mode,source)
   for(const hz of [15,24,60,144,246,1/60]){
     const session=arraySession(mode)
     session.preview=false;session.source=source;session.a.go=true
     for(let j=0;j<Math.max(1,56*hz)&&session.a.go;j++){
       runRoll(session,1/hz)
       if(j%131===1){
         const b=playRoll(mode,source,session.a.steps)
         assert.deepEqual(session.a.orders,b.orders)
         near(session.a.x,b.x);near(session.a.v,b.v)
       }
     }
     assert.deepEqual(session.a,ref)
   }
   const a=payout(mode)
   a.go=true
   for(const dt of [-1,0,NaN,Infinity])pay(a,dt)
   for(const g of [-1,.1,Infinity,NaN,'1',5])assert.equal(brake(a,g),false)
   assert.equal(a.steps,0);assert.equal(a.lever,0)
   for(const k of [2,4,1,0])brake(a,k)
   assert.deepEqual(a.orders,[])
   assert.deepEqual(playRoll(mode,source,0),payout(mode))
 }
})
test('save files restore only valid recorded wins and recompute medals and loss',()=>{
 assert.deepEqual(restorePayouts(),[null,null])
 for(const orders of [null,'',[],[[0,1],[0,2]],[[-1,2]],[[0,5]],[[3,.11]],[[1,2,3]],[[3,3],[1,1]],[[6000,4]],[...controls[0],[5600,4]],Array(6001).fill([0,1])]){
   assert.equal(restorePayouts([{play:orders,stars:3}])[0],null)
 }
 const p=defaults()
 p.sails=controls.map((play,i)=>({play,stars:0,time:-4,loss:100}))
 const raw=logFile(p)
 assert.deepEqual(readLog(raw).profile.sails,controls.map((play,i)=>recorded(playRoll(i,play))))
 assert.equal(readLog(raw.replace('"sails"','"sailz"')),null)
})
test('controller and physical HUD: slider, pause, display recovery, advice, results, retake and return',()=>{
 for(const mode of [0,1])for(const lang of ['zh','en']){
   const r=testRig({start:'#sunrise',save:{lang,reduce:lang==='en'}})
   const view=()=>r.inspect().sail
   r.key('Digit4')
   assert.equal(r.inspect().focus,'solar')
   assert.ok(r.actions().includes('sail:0'))
   const phase=r.inspect().phase
   r.key('KeyU')
   assert.equal(r.location.hash,'#array')
   if(mode)r.press('sailMode:1')
   for(const k of [0,100,934,1820]){
      r.input('sailLength',k)
      near(view().x,k/100)
      assert.equal(view().mode,mode)
   }
   r.key('ArrowRight');near(view().x,span)
   r.key('ArrowLeft');near(view().x,span-.25)
   r.key('Space');r.advance(1.1);r.key('Space')
   const time=view().time
   r.advance(3);near(view().time,time)
   r.key('Space');r.display('lost');r.advance(2)
   r.display('online');r.advance(2);near(view().time,time)
   r.response();r.advance(.5);assert.ok(view().time>time)
   r.key('KeyR')
   r.key('KeyX');r.key('KeyB')
   for(let i=0;i<102&&!view().result;i++){
     const cmd=r.text().match(/(?:建议 |Try )([0-4])/)
     assert.ok(cmd,r.text())
     if(view().level!==+cmd[1])r.press('sailGear:'+cmd[1])
     r.key('KeyX')
   }
   assert.equal(view().stars,3)
   const score=r.read().sails[mode]
   near(score.time,view().time)
   assert.equal(score.stars,3)
   r.key('KeyZ');near(view().time,Math.ceil(score.time*stepHz)/stepHz-4)
   assert.equal(view().playing,false)
   r.key('Space');r.advance(6)
   assert.equal(view().result,'fast') // This fork omitted the final brake command.
   assert.deepEqual(r.read().sails[mode],score)
   r.press('sailReplay');r.advance(42)
   assert.equal(view().result,'fast')
   r.key('KeyR');r.press('sailBest');r.advance(42);assert.equal(view().stars,3)
   r.press('sailReplay');r.advance(42);near(view().time,score.time)
   assert.equal(view().reviewing,true)
   r.key('KeyR');r.press('sailBest')
   r.key('KeyF');r.advance(4.1);assert.ok(view().time>=.98&&view().time<1.1)
   r.key('KeyF');r.advance(7)
   r.key('KeyZ')
   const before=view().time
   r.key('KeyA')
   assert.equal(view().reviewing,false);assert.equal(view().playing,false)
   r.key('Digit1');assert.equal(view().level,1)
   r.advance(.5);near(view().time,before)
   r.key('KeyX');near(view().time,before+.5)
   for(let i=1;i<=4;i++){r.key('KeyV');assert.equal(view().eye,i%4)}
   r.key('KeyH');assert.equal(view().clean,true)
   r.key('Escape');r.key('Escape')
   assert.equal(r.location.hash,'#sunrise');assert.equal(r.inspect().focus,'solar')
   near(r.inspect().phase,phase)
   assert.deepEqual(r.errors,[])
   assert.doesNotMatch(r.text(),/undefined|NaN/)
 }
})
