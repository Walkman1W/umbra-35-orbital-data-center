import test from 'node:test'
import assert from 'node:assert/strict'
import {balance,revise,drydock,dryRun,stepTrial,certify,restoreBerth,moveModule,safeDesign,meters} from '../src/berth.js'
import {predict} from '../src/physics.js'
const examples=[
 [13,14,0,0,13,6,0],
 [30,13,30,13,13,6,0],
 [30,13,6,13,14,29,6],
 [29,6,29,26,12,29,6]
]
const near=(x,y)=>assert.ok(Math.abs(x-y)<.00001,x+' vs '+y)
test('four different hardware plans commission at the three-star mass targets',()=>{
 const b=drydock()
 for(const [i,design] of examples.entries()){
   b.mode=i;b.drafts[i]=design.slice()
   const s=dryRun(i,design)
   assert.ok(s)
   assert.equal(s.model.stars,3)
   assert.equal(s.model.c.par,s.model.mass)
   assert.equal(s.model.c.kw*s.model.c.need,s.model.it)
   assert.equal(certify(b,s),false)
   for(let n=0;n<1004;n++)stepTrial(s,.016)
   assert.equal(s.done,true)
   assert.equal(s.minute,90)
   assert.equal(s.stage,2)
   assert.equal(s.play,false)
   assert.equal(certify(b,s),true)
   assert.deepEqual(restoreBerth(JSON.parse(JSON.stringify(b))),b)
   b.drafts[i][0]=0
   assert.equal(certify(b,s),false)
   assert.equal(b.best[i][0],design[0])
 }
})
test('one independent module can move without removing the power and radiator hinges',()=>{
 const d=examples[0]
 assert.deepEqual(moveModule(d,0,2),[12,14,1,0,13,6,0])
 assert.deepEqual(moveModule(d,0,1),[14,13,0,0,13,6,0])
 assert.equal(moveModule(d,0,0),null)
 assert.equal(revise(d,6,'bridge'),null)
 assert.equal(revise(d,6,'fin'),null)
 assert.equal(revise(d,6,'hull'),null)
 assert.equal(revise(d,1,'bridge')[1],30)
 assert.equal(revise(d,0,'cpu')[0],12)
 assert.equal(revise(d,0,'battery')[0],14)
 assert.equal(revise(d,0,'pv')[0],9)
 assert.deepEqual(d,[13,14,0,0,13,6,0])
})
test('a protective relay acts on its actual phase, one timely reinforcement is sufficient',()=>{
 let tries=0
 for(const [i,design] of examples.entries())for(const [k,v] of design.entries()){
   if(!(v&16))continue
   const trial=dryRun(i,revise(design,k,'bridge'))
   assert.ok(trial)
   assert.equal(trial.model.reasons[0],'link')
   assert.equal(trial.trip,k)
   assert.equal(trial.model.stars,0)
   trial.play=false
   stepTrial(trial,400);assert.equal(trial.done,false)
   trial.play=true
   stepTrial(trial,400)
   assert.equal(trial.done,true)
   assert.equal(trial.minute,trial.model.firstDay>=0||trial.model.firstHeat>=0?0:55)
   assert.equal(balance(i,design).links[k].over,false)
   tries++
 }
 assert.equal(tries,8)
 assert.equal(dryRun(3,Array(7).fill(0)),null)
})
test('the fourth scenario isolates exactly one pair in each network',()=>{
 const design=examples[3],m=balance(3,design)
 let n=revise(design,1,'fin')
 n=revise(n,3,'pv')
 const fault=balance(3,n)
 assert.equal(fault.mass,m.mass+4)
 assert.equal(fault.eq[1].rad,false)
 assert.equal(fault.eq[3].pv,false)
 assert.equal(fault.panels,m.panels);assert.equal(fault.radiators,m.radiators)
 near(fault.raw,m.raw)
})
test('no local file can claim a medal with empty equipment or a corrupt link',()=>{
 const v={mode:999,selected:6,drafts:[[3,1.4,6,78,11,-1,29]],best:[[],[31],examples[2],null]}
 const b=restoreBerth(v)
 assert.equal(b.mode,0);assert.equal(b.selected,6)
 assert.deepEqual(b.drafts[0],[0,0,6,0,0,0,5])
 assert.deepEqual(b.best,[null,null,examples[2],null])
 assert.deepEqual(restoreBerth(null),drydock())
})

function check(model){
 const {mode,design,c}=model
 // Independent minute-by-minute battery state; do not call the game
 // forecast to compute the reference capacity or charge profile.
 const indices=design.map((v,i)=>({n:i,pv:(v&4)&&!(mode===3&&i===3),fin:(v&8)&&!(mode===3&&i===1),cell:(v&3)===2,ai:(v&3)===1}))
 const count=(a,k)=>a.filter(e=>e[k]).length
 const solar=count(indices,'pv')*2*18.2*6*.15
 const batteries=count(indices,'cell'),rad=count(indices,'fin')
 const load=count(indices,'ai')*c.kw+14
 let state=18*batteries,fast=state
 for(let minute=1;minute<=90;minute++){
   const net=(minute<=55?solar:0)-load
   // The MPPT setpoint spreads any excess charge across the whole
   // daylight interval to reduce current through the DC couplers.
   const unlimited=(net>0?net*.95:net/.95)/60
   fast=Math.max(0,Math.min(batteries*40,fast+unlimited))
   state=Math.max(0,Math.min(batteries*40,state+Math.min(unlimited,batteries*(40-18)/55)))
   assert.ok(state<=fast+1e-7)
   if(minute===55||minute===90)near(fast,state)
   if(minute===55||minute===90||minute===12||minute===71)near(meters(model,minute).energy,state)
 }
 near(model.dawn,state)
 near(model.cooling,predict({panels:rad*2}).rejected)
 // Independent cuts. A contiguous prefix's sink demand and its source
 // allocation must account for the observed signed flow at each joint.
 const held=Math.min(solar-load,batteries*22/(55/60*.95))
 const daylight=Math.min(solar,load+Math.max(held,0))
 for(const [i,l] of model.links.entries()){
   const a=indices.slice(0,i+1)
   const ratio=count(a,'cell')/Math.max(batteries,1)
   const watts=a.length*2+count(a,'ai')*c.kw
   near(l.daylight,count(a,'pv')/Math.max(1,count(indices,'pv'))*daylight-ratio*held-watts)
   near(l.umbra,ratio*load-watts)
   near(l.loop,watts+4*a.length/7-count(a,'fin')/Math.max(1,rad)*(load+4))
   assert.equal(l.over,Math.abs(l.daylight)>l.power+1e-6||Math.abs(l.umbra)>l.power+1e-6||Math.abs(l.loop)>l.thermal+1e-6)
 }
}
test('power and fluid cuts agree with reference sums on 4,096 primary and 4,096 held-out designs',()=>{
 for(let seed of [357019,297063821]){
   const next=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>11)
   for(let j=0;j<4096;j++){
     const plan=safeDesign(Array.from({length:7},()=>next()%32))
     check(balance(j%4,plan))
   }
 }
})
