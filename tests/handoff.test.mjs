import test from 'node:test'
import assert from 'node:assert/strict'
import {aimHead,advanceOptics,handoff,steer,greenLight,beacon,newHead,headAngles} from '../src/handoff.js'
import {rad} from '../src/flight.js'
import {restore} from '../src/profile.js'
const fly=(s,frac,step=.1,method='tap')=>{
  const ticks=Math.round(s.duration*frac/step)
  for(let k=0;k<ticks;k++){
    const p=beacon(s),q=s.aim
    if(method==='tap')aimHead(s,p.x,p.y)
    if(method==='keyboard'){
      if(Math.abs(p.x-q.x)>.049)steer(s,p.x>q.x?'right':'left')
      if(Math.abs(p.y-q.y)>.049)steer(s,p.y>q.y?'down':'up')
    }
    advanceOptics(s,step)
  }
}
test('paired transmitters hand off in order with tap or arrow controls at ordinary and reduced rates',()=>{
  for(const mode of [0,1])for(const speed of [1,.5])for(const method of ['tap','keyboard'])for(const frame of [1/30,1/20,.1]){
    const s=handoff(mode)
    if(speed===.5)steer(s,'slow')
    steer(s,'play')
    for(let i=0;i<s.total;i++){
      assert.equal(s.active,i%2)
      assert.equal(newHead(s),1-s.active)
      assert.equal(steer(s,'send'),false)
      fly(s,.737/speed,frame,method)
      assert.ok(s.latched,'lost '+[speed,mode,method,frame,i])
      assert.equal(s.tracking,1);assert.ok(greenLight(s))
      assert.equal(steer(s,'send'),true)
    }
    assert.equal(s.stars,3)
    assert.equal(s.result,'ok')
    assert.equal(s.go,false)
    assert.equal(s.log.map(v=>v.id).join(''),mode?'CEHK':'CEH')
    const final=structuredClone(s)
    steer(s,'play');steer(s,'send');advanceOptics(s,.15);aimHead(s,.1,.4)
    assert.deepEqual(s,final)
  }
})
test('a weak pass costs one star and a late or blind pass loses contact with an explicit cause',()=>{
  for(const times of [[.32,.7,.7],[.28,.92,.6]]){
    const s=handoff();steer(s,'play')
    for(const n of times){fly(s,n);steer(s,'send')}
    assert.equal(s.stars,times[1]>.9?1:2)
  }
  const s=handoff(1);steer(s,'play');advanceOptics(s,9)
  assert.equal(s.result,'miss')
  const z=handoff();steer(z,'play');fly(z,.4)
  assert.ok(z.latched);advanceOptics(z,7);assert.equal(z.result,'late')
})
test('the gimbal stays on its mechanical stops and the fine tracker releases missed samples',()=>{
  for(const mode of [0,1]){
    const s=handoff(mode)
    assert.equal(aimHead(s,NaN,0),false)
    aimHead(s,3,-42);assert.deepEqual(s.aim,{x:1,y:-1})
    assert.ok(!advanceOptics(s,1));assert.equal(s.elapsed,0)
    steer(s,'play')
    for(let i=0;i<s.total;i++){
      for(let k=0;k<=480;k++){
        const p=beacon(s,i,k/240)
        assert.ok(Math.abs(p.x)<=.84&&Math.abs(p.y)<=.75)
      }
    }
    for(let i=0;i<35;i++){
      advanceOptics(s,1/60)
      for(const j of [0,1]){
        const {yaw,pitch}=headAngles(s,j)
        assert.ok(Math.abs(yaw)<=14.01*rad);assert.ok(Math.abs(pitch)<=9.01*rad)
      }
    }
    steer(s,'play');const prev=structuredClone(s)
    advanceOptics(s,16);assert.deepEqual(s,prev)
    steer(s,'play')
    const p=beacon(s);aimHead(s,p.x,p.y)
    while(!s.tracking&&s.go)advanceOptics(s,.01)
    assert.ok(s.tracking)
    aimHead(s,-1,1);advanceOptics(s,.6)
    assert.equal(s.tracking,0)
  }
})
test('fixed time steps produce the same receiver state at 15, 24, 60 and 144 Hz',()=>{
  const runs=[15,24,60,144].map(fps=>{
    const s=handoff()
    aimHead(s,.6,-.56);steer(s,'play')
    for(let j=0;j<6*fps;j++)advanceOptics(s,1/fps)
    assert.ok(s.latched)
    assert.ok(Math.abs(s.partial)<1e-8)
    delete s.partial
    return s
  })
  for(const other of runs.slice(1))assert.deepEqual(runs[0],other)
})
test('local best scores survive old, partial and malformed saves',()=>{
  assert.deepEqual(restore({handoffs:[3,2]}).handoffs,[3,2])
  assert.deepEqual(restore({handoffs:[5,{}]}).handoffs,[3,0])
  assert.deepEqual(restore({restarts:[2,3]}).handoffs,[0,0])
})
