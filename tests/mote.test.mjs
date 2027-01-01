import test from 'node:test'
import assert from 'node:assert/strict'
import {integration,mote,approachGuide,commandMote,flyMote,targets,serviceX,clearH,laneX,actionTime,
  pilots,limits,acceleration,motePhase,maxSpeed,distToStop} from '../src/mote.js'
import {moteShot} from '../src/mote-rig.js'
import {testRig} from '../tools/test-rig.mjs'

const near=(a,b,eps=.000001)=>assert.ok(Math.abs(a-b)<eps,[a,b,eps].join(' vs '))
const drive=a=>{assert.ok(commandMote(a,'launch'));return a}

// Tiny fixed time steps with trapezoidal distance and no analytic flight
// helper. Reference emergency stops may lead the boundary by up to one step.
function independent(p,v,dt,manual,axis){
 const [lo,hi]=limits[axis],a=acceleration[axis],q=.000104
 let loss=0,brake=manual
 for(let t=0;t<dt;t+=q){
   const step=Math.min(q,dt-t)
   if(Math.abs(v)<1e-12)break
   const edge=v>0?hi-p:p-lo
   if(!brake&&v*v/(2*a)+Math.abs(v)*step>edge)brake=true
   const old=v
   if(brake){
     const decel=Math.min(Math.abs(v),step*a)
     loss+=decel;v-=Math.sign(v)*decel
   }
   p+=(old+v)*.5*step
 }
 return {p,v,loss}
}
test('both directions of coast, brake and automatic boundary arrest match fine fixed steps',()=>{
 let seed=326515
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 for(const axis of ['s','h'])for(let i=0;i<320;i++){
   const [lo,hi]=limits[axis],p=lo+rnd()*(hi-lo)
   const direction=i%2?1:-1
   const vmax=Math.min(maxSpeed[axis],Math.sqrt(2*acceleration[axis]*(direction>0?hi-p:p-lo)))
   const v=direction*vmax*(i%5?rnd():1)
   const t=rnd()*9,manual=i%3===0
   const got=integration(p,v,t,manual,axis),want=independent(p,v,t,manual,axis)
   near(got.p,want.p,.00042);near(got.v,want.v,.00015);near(got.loss,want.loss,.00015)
   assert.ok(got.p>=lo&&got.p<=hi)
   assert.ok(got.p+distToStop(got.v,axis)<=hi+1e-6)
   assert.ok(got.p+distToStop(got.v,axis)>=lo-1e-6)
   if(manual)near(p+distToStop(v,axis),got.p+distToStop(got.v,axis))
 }
})

// Hand-timed commands with a minimum 150 ms between inputs. They use no
// automatic aiming and never correct state from the target coordinates.
const route=[
 [[0,'right'],[.2,'right'],[.4,'right'],[.56,'down'],[.76,'down'],[.96,'down'],[2.37,'grip']],
 [[0,'right'],[.2,'right'],[.4,'right'],[1.03,'down'],[8.77,'grip']],
 [[0,'right'],[.2,'right'],[.4,'right'],[2.18,'down'],[8.77,'grip']]
]
function flyCourse(a,fps,slow=false){
 drive(a)
 if(slow)commandMote(a,'slow')
 const events=[]
 function pass(seconds){
   const n=Math.ceil(seconds*fps)
   for(let i=0;i<n;i++){
     const event=flyMote(a,seconds/n/(slow?.4:1))
     if(event)events.push(event)
     if(a.grip>.000001){
       const goal=targets[a.count]
       near(a.x,serviceX);near(a.s,goal.s);near(a.h,goal.h)
       near(a.vs,0);near(a.vh,0)
     }
     assert.ok(a.x>=serviceX-.00001&&a.x<=laneX+.00001)
   }
 }
 for(const [i,sequence] of route.entries()){
   let elapsed=0
   for(const [at,command] of sequence){
     pass(at-elapsed);elapsed=at
     if(command==='grip')assert.ok(approachGuide(a).ready)
     assert.ok(commandMote(a,command))
   }
   assert.equal(a.count,i)
   pass(8.31)
   assert.equal(a.count,i+1);near(a.h,clearH);near(a.x,laneX)
 }
 return events
}
test('a three-port manually flown route earns three stars on both modes at 15, 24, 60 and 144 Hz',()=>{
 for(const slow of [true,false])for(const mode of [0,1]){
   let last
   for(const fps of [15,24,60,144]){
     const a=mote(mode)
     const events=flyCourse(a,fps,slow)
     assert.equal(events.filter(e=>e==='lock').length,3)
     assert.equal(a.stage,'success')
     assert.equal(a.stars,3)
     if(last){near(a.elapsed,last.elapsed);near(a.spent,last.spent);near(motePhase(a),motePhase(last))}
     last=a
   }
   console.log({mode,slow,seconds:+last.elapsed.toFixed(4),impulse:+last.spent.toFixed(4)})
 }
})
test('capture uses the stopping point, rejects speed and lateral error, and locks both controls through release',()=>{
 const a=drive(mote(1))
 assert.equal(commandMote(a,'grip'),false)
 for(let i=0;i<5;i++)commandMote(a,'right')
 a.s=targets[0].s-distToStop(a.vs,'s');a.h=targets[0].h
 assert.equal(approachGuide(a).fast,true)
 assert.equal(commandMote(a,'grip'),false)
 commandMote(a,'left');a.s=targets[0].s-distToStop(a.vs,'s')
 a.h+=pilots[1].vertical+.01
 assert.equal(commandMote(a,'grip'),false)
 a.h=targets[0].h
 assert.equal(commandMote(a,'grip'),'capture')
 const start=a.s
 assert.equal(commandMote(a,'left'),false)
 flyMote(a,1/144)
 assert.ok(a.s-start<.016)
 flyMote(a,2.44)
 assert.equal(a.stage,'service')
 assert.equal(commandMote(a,'left'),false)
 near(a.s,targets[0].s,.001)
 commandMote(a,'play')
 const state=JSON.stringify(a)
 flyMote(a,24)
 assert.equal(JSON.stringify(a),state)
 commandMote(a,'play')
 flyMote(a,actionTime)
 assert.equal(a.stage,'flight')
 assert.equal(a.count,1);near(a.h,clearH)
})
test('failed runs freeze, trim is one third, holding a safety brake cannot gain impulse',()=>{
 const a=drive(mote())
 assert.ok(commandMote(a,'fine'))
 commandMote(a,'left');near(a.vs,-.18)
 commandMote(a,'brake');flyMote(a,1)
 near(a.spent,.36);near(a.vs,0)
 assert.equal(commandMote(a,'brake'),false)
 commandMote(a,'play');flyMote(a,300)
 near(a.elapsed,1)
 commandMote(a,'play');flyMote(a,100)
 assert.equal(a.stage,'timeout');assert.equal(a.stars,0)
 assert.equal(a.elapsed,90);assert.equal(a.go,false)
 assert.equal(commandMote(a,'play'),false)
})
test('contact, gimbal and chase optics remain finite at every frame, portrait and landscape',()=>{
 for(const r of [16/9,1.21,.462,.42,2.22])for(const reduced of [true,false])for(const t of targets){
   const a=drive(mote())
   a.count=targets.indexOf(t);a.s=t.s;a.h=t.h
   commandMote(a,'grip')
   for(let i=0;i<159;i++){
     flyMote(a,1/24)
     for(let eye=0;eye<3;eye++){
       a.eye=eye
       const shot=moteShot(a,r,reduced)
       assert.ok(shot.pos.distanceTo(shot.look)>.8)
       assert.ok(shot.fov>21&&shot.fov<128)
       assert.ok(shot.pos.x>4.18)
     }
   }
 }
})
test('direct game entry, keyboard, buttons, actual score, return and camera restore',()=>{
 const u=testRig({start:'#mote',save:{lang:'en'}})
 const {press,advance,inspect,key,read}=u
 assert.equal(inspect().mote.stage,'brief')
 assert.ok(u.actions().includes('pilot:launch'))
 press('pilot:deck','patrol:1','pilot:launch')
 assert.equal(inspect().mote.mode,1)
 press('pilot:eye');assert.equal(inspect().mote.eye,2)
 key('KeyV');assert.equal(inspect().mote.eye,0)
 key('KeyV')
 for(const sequence of route){
   let elapsed=0
   for(const [at,command] of sequence){
     advance(at-elapsed);elapsed=at
     if(command==='grip')press('pilot:grip')
     else key(command==='right'?'ArrowRight':'ArrowDown')
   }
   advance(1)
   const time=inspect().mote.elapsed
   press('help');advance(3.5);press('close');near(inspect().mote.elapsed,time)
   advance(7.31)
 }
 assert.equal(inspect().mote.stage,'success')
 assert.deepEqual(read().patrols,[0,3])
 assert.match(u.text(),/Inspection complete/)
 press('retryPatrol');assert.equal(inspect().mote.stage,'flight')
 key('Escape');assert.equal(inspect().mote.go,false)
 key('Escape')
 assert.equal(inspect().mote,null)
 assert.equal(u.location.hash,'#sunrise')
 press('dawnShot:thermal')
 u.input('dawnClock',327)
 key('KeyI')
 assert.equal(u.location.hash,'#mote')
 key('Space');advance(2.5)
 press('pilot:slow','pilot:fine','pilot:right','pilot:brake')
 u.hidden(true);advance(3);u.hidden(false);press('close')
 near(inspect().mote.elapsed,2.5)
 press('endPatrol')
 assert.equal(inspect().focus,'thermal')
 near(inspect().phase,.327)
 assert.deepEqual(u.errors,[])
})
