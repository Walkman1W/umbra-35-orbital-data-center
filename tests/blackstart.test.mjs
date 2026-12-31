import test from 'node:test'
import assert from 'node:assert/strict'
import {blackStart,command,advanceBus,skipToLight,bus,startModes,transmitTime} from '../src/blackstart.js'
import {restartView} from '../src/restart-ui.js'
import {defaults,restore} from '../src/profile.js'

const issue=(s,...commands)=>{for(const id of commands)assert.equal(command(s,id),true,String(id))}
const near=(x,y,e=1e-4)=>assert.ok(Math.abs(x-y)<e,x+' differs from '+y)
function update(s,seconds,dt){
  const target=s.seconds+seconds
  let count=0
  while(s.seconds<target-1e-8&&s.go){
    advanceBus(s,Math.min(target-s.seconds,dt[count++%dt.length]))
    if(count>1e5)throw Error('stalled clock')
  }
}
function run(mode,cadence){
  const s=blackStart(mode)
  const step=t=>update(s,t,cadence)
  issue(s,'port','starboard','clock')
  step(10.33);issue(s,'pump')
  step(6.47)
  near(s.seconds,16.8)
  near(bus(s).fraction,.5)
  issue(s,24)
  step(4.42)
  issue(s,36)
  step(2.03)
  assert.equal(command(s,'tx'),true)
  assert.ok(s.queued)
  assert.ok(!s.sending)
  step(10)
  assert.equal(s.result,'ok')
  assert.equal(s.stars,3)
  near(s.tx,transmitTime)
  near(s.work,startModes[mode].target)
  return s
}
test('both emergency runs award three stars across slow, regular and nonuniform frames',()=>{
  for(const mode of [0,1]){
    const result=run(mode,[.01])
    for(const cadence of [[60],[1/60],[.025,.146,.011,.001,.5],[1/120]]){
      const s=run(mode,cadence)
      for(const k of ['work','peak','energy','low','seconds'])near(s[k],result[k])
    }
  }
})
test('two low-voltage converters arm independently and a light-only skip keeps losses',()=>{
  const s=blackStart()
  assert.equal(command(s,'tx'),false)
  assert.equal(command(s,12),false)
  assert.equal(skipToLight(s),false)
  issue(s,'port','pump')
  assert.equal(command(s,'port'),false)
  advanceBus(s,5)
  assert.equal(s.seconds,0)
  assert.equal(bus(s).available,0)
  issue(s,'clock')
  advanceBus(s,3)
  assert.deepEqual(s.motors,[1,1,-1])
  assert.equal(bus(s).ready,false)
  issue(s,'starboard')
  advanceBus(s,2.42)
  issue(s,'clock')
  const control=structuredClone(s)
  assert.equal(skipToLight(s),true)
  assert.ok(!s.go)
  assert.equal(skipToLight(s),false)
  issue(control,'clock')
  advanceBus(control,12.8-control.seconds)
  near(control.energy,s.energy)
  near(bus(s).fraction,0)
  issue(s,'clock')
  advanceBus(s,8.5)
  near(bus(s).available,36)
  near(bus(s).net,29)
  assert.ok(s.energy>control.energy)
})
test('the controller rejects incomplete signals, allows an explicit downlink and ends at exactly three seconds',()=>{
  const s=blackStart()
  issue(s,'port','starboard','pump','clock')
  advanceBus(s,16.8)
  issue(s,'24')
  advanceBus(s,5.81)
  assert.equal(command(s,'tx'),false)
  advanceBus(s,2.6)
  assert.equal(s.work,200)
  assert.equal(s.power,0)
  issue(s,'tx')
  assert.equal(command(s,'tx'),false)
  advanceBus(s,2.93)
  assert.equal(s.result,'')
  advanceBus(s,.07)
  assert.equal(s.result,'ok')
  assert.equal(s.stars,3)
  const frozen=structuredClone(s)
  advanceBus(s,100)
  assert.equal(command(s,'clock'),false)
  assert.deepEqual(s,frozen)
})
test('shutdown, missed contact and depletion are distinct and finite',()=>{
  for(const [mode,at,load,reason] of [[0,3.1,36,'empty'],[1,19,36,'hot'],[0,16.8,12,'timeout']]){
    const s=blackStart(mode)
    issue(s,'port','starboard','pump','clock')
    advanceBus(s,at)
    issue(s,load)
    advanceBus(s,50)
    assert.equal(s.result,reason)
    assert.equal(s.stars,0)
    assert.ok(s.seconds<=30.001)
    assert.ok(!s.go&&s.energy>=0)
  }
})
test('the restart panel renders both languages at each event and medal saves leave the campaign intact',()=>{
  const p=defaults()
  p.active=true;p.cursor=3
  p.restarts=[3,2]
  const r=restore(JSON.parse(JSON.stringify(p)))
  assert.deepEqual(r.restarts,[3,2]);assert.equal(r.cursor,3)
  assert.deepEqual(restore({restarts:[-1,20]}).restarts,[0,3])
  for(const lang of ['zh','en']){
    const u={dawn:{run:blackStart()}}
    const ui=restartView(p,u,(zh,en)=>lang==='zh'?zh:en)
    assert.equal(ui.help().length,3)
    const s=u.dawn.run
    issue(s,'port','starboard','pump','clock')
    for(let j=0;j<100;j++){
      const html=ui.render()
      assert.ok(html.includes('busUI')&&!/NaN|undefined|Infinity/.test(html))
      if(!s.power&&s.seconds>16.5&&!s.work)command(s,24)
      if(s.work>149&&!s.queued&&!s.sending)command(s,'tx')
      advanceBus(s,.31)
    }
    assert.equal(s.result,'ok')
    assert.ok(ui.render().includes('busResult'))
  }
})
