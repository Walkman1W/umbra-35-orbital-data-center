import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,restore} from '../src/profile.js'
import {farGuide} from '../src/far-guide.js'
import {grid,simulate,targets,schedule,validLayout,voyages,reserve,settled,layouts} from '../src/far-power.js'
import {launchButton,launchStep,booster,wrist,wristButton,wristStep,latched,pilotReader,pilotTape} from '../src/far-pilot.js'
import {readArray,restoreVoyage,validPath,relayPath,direct} from '../src/far-route.js'
import {farHeader,farLabels,farUI,farHelp} from '../src/far-ui.js'
import {newDesk,expedition,farReady} from '../src/far-actions.js'
import {seedBench,seedTick,seedCommand} from '../src/seed-ops.js'
import {seedProgress} from '../src/far-route.js'
import {predictStop,seated} from '../src/seating.js'
import {flightData} from '../src/flight.js'

const noop=()=>{},clone=o=>JSON.parse(JSON.stringify(o))
function controls(p=defaults()){
 let now=0
 const u={view:'farshore',fr:newDesk(p)}
 const act=raw=>{
    const [k,id]=raw.split(':')
    assert.ok(engine.handle(k,id,+id),'Unhandled '+raw)
 }
 const engine=expedition(p,u,a=>a,{draw:noop,redraw:noop,sound:noop,fit:noop,persist:noop,action:act,
   fragment:noop,open:noop,leave:noop,stop:noop,music:noop,toast:msg=>{throw Error(msg)}})
 const advance=(n=90)=>{
    for(let i=0;i<n*20&&!farReady(u.fr);i++){
       const dt=[.012,.066,.023,.101][i%4]
       engine.tick(dt,now+=dt*1000)
       if(!(i%47)){
          const box=engine.frame()
          assert.ok(['arm','launch','sunrise','berth','map'].includes(box.view))
       }
    }
    engine.save()
 }
 return {u,p,engine,advance,act,stage:()=>u.fr.r?.stage}
}
function draw(p,u){
 for(const locale of [0,1]){
    const t=(...args)=>args[locale]
    const html=farHeader(p,u.fr,t)+farLabels(u.fr,p,t)+farUI(p,u,t)
    assert.ok(html.includes('data-go='),u.fr.r?.stage)
    assert.ok(!/undefined|NaN|Infinity/.test(html),u.fr.r?.stage+html.match(/.{0,40}(?:undefined|NaN|Infinity).{0,26}/)?.[0])
    assert.ok(farHelp(u.fr,t).length>0)
 }
}
test('FAR SHORE · generated pilot cards reproduce every allowed arrival slot and cargo manifest',()=>{
 let n=0
 for(let m=0;m<3;m++)for(let pack=0;pack<3;pack++)for(let b of targets(m)){
    const q=farGuide[''+m+pack+b],g=grid(m,q.plan)
    assert.ok(validLayout(m,pack,b,q.plan))
    assert.ok(reserve(settled(m,b),q.plan,pack).every(x=>x>=0))
    const r=simulate(g,q.levels)
    assert.ok(r.ok)
    assert.deepEqual(q.levels,schedule(g).best)
    assert.ok(r.work>=voyages[m].goal&&r.peak<.95)
    assert.ok(r.slack>=-1e-7&&r.peak<=1+1e-7)
    n++
 }
 assert.equal(n,21)
})
test('FAR SHORE · latch failures, protect reserve and reject omitted bus limits',()=>{
 let failure
 for(let j=0;j<3;j++){
    for(const p of layouts(2,j,6)){
       const g=grid(2,p),r=simulate(g,[5,5,5,5,5])
       if(!r.ok&&['pipe','wire'].includes(r.first.kind)){
          assert.ok(r.first.link>=0&&r.first.link<6)
          failure=r;break
       }
    }
 }
 assert.ok(failure)
 const g=grid(0,farGuide['001'].plan)
 assert.equal(simulate(g,[1,1,0,0,0]).first.kind,'quota')
 assert.equal(simulate(g,[2,2,5,5,5]).first.kind,'reserve')
 assert.ok(simulate(g,[0,0,0,0,0]).spill>0)
 const bad=farGuide['001'].plan.slice()
 bad[6]|=8
 assert.ok(!validLayout(0,0,1,bad))
})
test('FAR SHORE · headless campaign from pad through final optical link, all 21 combinations',()=>{
 let count=0
 for(let i=0;i<3;i++)for(let pack=0;pack<3;pack++)for(let b of targets(i)){
    const {u,p,engine,act,advance,stage}=controls()
    act('farStart:'+i);act('farPack:'+pack)
    const orig=clone(p.trim),chapters=clone(p.marks)
    act('farNext')
    for(const leg of ['burn','trim','bay','crane','wrist','rig','prime','orbit','seed','link']){
       assert.equal(stage(),leg)
       draw(p,u)
       if(leg==='bay')act('farBay:'+b)
       else if(leg==='rig'){
          for(let q=0;q<8&&!farReady(u.fr);q++)act('farGuide')
       }else{
          act('farGuide')
          if(leg==='orbit')act('farRun')
          advance()
       }
       draw(p,u)
       assert.ok(farReady(u.fr),i+' '+pack+' '+b+' '+leg)
       assert.ok(restoreVoyage(clone(p.far.drafts[i]),i),leg)
       act('farNext')
       if(leg==='rig')for(let j=0;j<20;j++)engine.tick(.1,100000+j*100)
    }
    assert.equal(stage(),'arrival')
    draw(p,u)
    assert.ok(p.far.best[i].summary.score>=9)
    assert.deepEqual(p.far.best[i].summary,restore(clone(p)).far.best[i].summary)
    assert.equal(p.far.drafts[i],null)
    assert.deepEqual(p.marks,chapters)
    assert.deepEqual(p.trim,orig)
    assert.equal(p.nodes[i],null)
    assert.equal(p.cranes[i],null)
    assert.equal(engine.frame().view,'berth')
    count++
 }
 assert.equal(count,21)
})
test('FAR SHORE · close and reload in each time based segment, including assisted pressurization',()=>{
 let pilot=controls(),m=2
 pilot.act('farStart:'+m)
 pilot.act('farNext')
 for(const leg of ['burn','trim','bay','crane','wrist','rig','prime','orbit','seed','link']){
    assert.equal(pilot.stage(),leg)
    if(leg==='rig'){
       for(let n=0;n<10&&!farReady(pilot.u.fr);n++)pilot.act('farGuide')
    }else if(leg!=='bay'){
       pilot.act('farGuide')
       if(leg==='orbit')pilot.act('farRun')
       pilot.advance(4.5)
       pilot.act('farBack')
       const profile=restore(clone(pilot.p))
       assert.equal(profile.far.drafts[m]?.stage,leg)
       pilot=controls(profile)
       pilot.act('farResume')
       if(!farReady(pilot.u.fr)){
          const cmd={burn:'farPause',trim:'trimPlay',crane:'hoistPlay',wrist:'farPause',
              prime:'primePlay',seed:'seedEngage',orbit:'farRun'}[leg]
          pilot.act(cmd)
          pilot.advance()
          assert.ok(farReady(pilot.u.fr),leg)
       }
    }
    pilot.act('farNext')
    if(leg==='rig')for(let i=0;i<20;i++)pilot.engine.tick(.1,100000+i*100)
 }
 const ticket=pilot.p.far.best[m]
 assert.ok(ticket)
 for(const attack of [
   q=>{q.log.burn.ticks++},q=>{q.log.crane.mode=0},q=>q.log.wrist.tape.push([0,'auto']),
   q=>q.log.prime.tape.splice(1),q=>{q.minute=81},q=>q.plan[0]|=3,q=>{q.levels.fill(0)},q=>q.path.pop(),
   q=>q.log.trim.tape.splice(1),q=>q.log.seed.settings.fill(0),q=>q.used.push('not-a-stage')
 ]){
   const q=clone(ticket);attack(q);assert.equal(restoreVoyage(q,m,true),null,String(attack))
 }
 const q=clone(ticket)
 q.summary.score=99
 assert.equal(restoreVoyage(q,m,true).summary.score,ticket.summary.score)
})
test('FAR SHORE · manual throttle and arm approach agree with recorded controls',()=>{
 const l=booster()
 launchButton(l,'go')
 while(l.time<4.3)launchStep(l)
 launchButton(l,70)
 while(l.time<10)launchStep(l)
 launchButton(l,100)
 for(let j=0;j<3;j++){
    while(launchStep(l)){}
    assert.ok(!l.miss&&l.hold)
    launchButton(l,'go')
 }
 while(flightData(l).speed<7.67)launchStep(l)
 launchButton(l,'go')
 assert.equal(l.stage,4)
 assert.deepEqual(pilotReader(pilotTape(l)),l)
 const a=wrist(0,2)
 for(const key of ['x+','x+','x+','x+','x+','z-','z-','z-','r+','r+','grip'])assert.ok(wristButton(a,key))
 wristButton(a,2)
 while(wristStep(a)&&predictStop(a.slide,a.item)>.2){}
 wristButton(a,1)
 while(wristStep(a)&&predictStop(a.slide,a.item)>.0201){}
 wristButton(a,0)
 while(wristStep(a)){}
 assert.ok(seated(a.slide))
 wristButton(a,'grip')
 while(wristStep(a)){}
 assert.ok(latched(a))
 assert.deepEqual(pilotReader(pilotTape(a),0,2,true),a)
})
test('FAR SHORE · preserve a failed SEED sample at zero and reject impossible links',()=>{
 const s=seedBench(0)
 seedCommand(s,'play');seedTick(s,10)
 seedCommand(s,'play');seedTick(s,1)
 assert.equal(s.stage,'fault')
 const q=readArray(seedProgress(s),0)
 assert.equal(q.stage,'fault')
 assert.equal(q.miss,1)
 for(const [m,path] of direct.entries()){
    assert.ok(validPath(m,path)&&relayPath(m,path).win)
    assert.ok(!validPath(m,[0,path.at(-1)]))
    assert.ok(!validPath(m,[0,1,0,1]))
 }
})

import {deployment,extension} from '../src/far-shots.js'
test('FAR SHORE · interleaved panel toggles, reversals and retracts have no position discontinuity',()=>{
 const a=[0,0,0,0,0,0,0],b=[4,0,0,0,0,0,0],c=[4,8,0,0,0,0,0]
 const u=deployment(null,a,b)
 u.clock=.77
 const v=deployment(u,b,c)
 assert.equal(extension(v,0),extension(u,0))
 assert.equal(extension(v,4),0)
 v.clock=.12
 const w=deployment(v,c,a)
 assert.equal(extension(w,0),extension(v,0))
 assert.equal(extension(w,4),extension(v,4))
 w.clock=w.span
 assert.equal(extension(w,0),0)
 assert.equal(extension(w,4),0)
})
