import test from 'node:test'
import assert from 'node:assert/strict'
import {launchState,burn,latch,repeatBurn,flightData,deployState,armState,aligned,nextArm,attitude,geometry,parts,arrayRoll,radiatorFold,
  orbitState,advance,telemetry,forecast,integrate,verdict,topology,sites,separation,visibleEdge,networkState,kit,designStats,blueprints} from '../src/flight.js'
import {rendezvousState,approach,dockRead,pulse,retryDock} from '../src/rendezvous.js'
import {defaults,restore,init,mod} from '../src/profile.js'
import {elbow,vec} from '../src/rig.js'
import {sample,predict} from '../src/physics.js'

const near=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,`${a} ≠ ${b}`)
const optimal={pv:1,fin:1,yaw:25,roll:0,shade:90}
const limit=()=>{let seed=3542;return ()=>((seed=seed*16807%2147483647)/2147483647)}
test('manual staging requires edges, Max Q throttle and a manual cutoff',()=>{
  const s=launchState()
  latch(s);assert.equal(s.stage,0)
  s.go=true
  burn(s,7);near(s.time,4)
  s.throttle=70;burn(s,16);near(s.time,11);assert.ok(s.hold&&!s.miss)
  burn(s,3);assert.equal(s.time,11)
  latch(s);s.throttle=100;burn(s,10)
  near(s.loss,0);assert.equal(s.time,17.5);assert.ok(s.hold)
  latch(s);burn(s,5);assert.equal(s.time,22)
  latch(s);burn(s,5.68);latch(s)
  assert.equal(s.stage,4);assert.ok(s.accuracy<.005);assert.equal(s.used,false)
  near(flightData(s).speed,7.671,.001)
})
test('stress restart, insufficient speed and retrying just the upper stage',()=>{
  const s=launchState()
  s.go=true;burn(s,80);assert.equal(s.miss,'stress')
  repeatBurn(s);assert.equal(s.time,-3);assert.equal(s.aborts,1)
  s.go=true;s.throttle=55
  for(let i=0;i<3;i++){burn(s,40);latch(s)}
  near(s.loss,40*6.5*.115)
  latch(s);assert.equal(s.miss,'speed')
  repeatBurn(s);assert.equal(s.time,22)
  burn(s,40);assert.equal(s.miss,'speed')
  repeatBurn(s);s.assist=true;burn(s,40)
  assert.equal(s.stage,4);assert.equal(s.aborts,3);assert.equal(s.used,true)
})
test('guidance never skips a separation, at variable and long frames',()=>{
  const random=limit()
  for(let n=0;n<32;n++){
    const s={...launchState(),go:true,assist:true}
    for(let i=0;i<4;i++){
      for(let k=0;k<500&&s.go;k++)burn(s,random()*.38+.008)
      assert.equal(s.miss,false);assert.equal(s.hold,true)
      if(i<3){assert.equal(s.stage,i);latch(s)}
    }
    assert.equal(s.stage,4)
    assert.ok(s.accuracy<.005)
  }
})
test('drift arrest, finite braking and the capture envelope all matter',()=>{
  for(const dt of [1/144,1/60,1/30,.146]){
    const s={...rendezvousState(),go:true}
    while(s.go&&s.time<70){
      if(s.time>=7.5)s.steady=true
      if(s.gap<3)s.brake=true
      approach(s,dt)
    }
    assert.ok(s.locked&&dockRead(s).ready)
    near(s.v,.18);near(s.gap,.32);assert.ok(s.budget>=1.2)
    assert.equal(s.used,false)
  }
  const slow={...rendezvousState(),brake:true,go:true,steady:true}
  approach(slow,90);assert.equal(slow.miss,'offset')
  const r={...rendezvousState(),go:true}
  approach(r,80);assert.equal(r.miss,'speed')
  retryDock(r);r.assist=true;r.go=true;approach(r,90)
  assert.ok(r.used&&r.locked&&r.budget>.56)
  const f={...rendezvousState(),go:true}
  pulse(f,'up');near(f.vy,0)
  f.budget=.012;f.brake=true;approach(f,30)
  assert.equal(f.miss,'fuel');near(f.budget,0)
})
test('all deployment motor curves are monotone and isolate incomplete pairs',()=>{
  for(const [fn,count] of [[arrayRoll,7],[radiatorFold,3]])for(let i=0;i<count;i++){
    const v=Array.from({length:101},(_,k)=>fn(k/100,i))
    assert.equal(v[0],0);assert.equal(v[100],1)
    for(let k=1;k<v.length;k++)assert.ok(v[k]>=v[k-1])
  }
  assert.equal(geometry(deployState()).cooling,0)
  assert.equal(geometry({...optimal,fin:.99}).ready,false)
  const a=geometry(optimal)
  assert.equal(a.ready,true);near(a.p,229.32);near(a.cooling,predict().rejected)
  const b={...optimal,yaw:20,roll:5}
  near(attitude(b).absorbed,8.54,.01)
  assert.ok(geometry(b).ready)
  assert.ok(!geometry({...optimal,shade:35}).ready)
})
test('the entire two-slot movement envelope preserves both rigid boom lengths',()=>{
  const P=vec(-3.35,3.47,3.92)
  for(const offset of [10.38,3.92])for(let x=-14;x<=14;x++)for(let z=-14;z<=14;z++)for(const y of [5.925,7.25,8.45]){
    const tip=vec(x*.14,y,offset+z*.14)
    const joint=elbow(P,tip)
    near(joint.distanceTo(P),6.25);near(tip.distanceTo(joint),6.2)
  }
  const arm=armState()
  assert.equal(aligned(arm),false)
  Object.assign(arm,{x:0,z:0,yaw:0})
  assert.ok(aligned(arm));nextArm(arm)
  assert.deepEqual(arm.installed,['ai']);assert.equal(arm.item,'')
})
test('continuous bus energy matches the original lab without a transmitter',()=>{
  for(let load=60;load<=100;load++)for(const panels of [8,10,12]){
    const s={...orbitState(),load,panels}
    for(const t of [1,12.8,35,54.8,55,71,72,86,90]){
      integrate(s,t-s.time)
      const b=sample({load,panels},t)
      near(s.battery,b.battery);near(s.work,b.processed)
      near(telemetry(s).solar,b.solar)
    }
  }
})
test('every valid pose and upgrade supports a complete orbit at 92 kW',()=>{
  let valid=0
  for(let yaw=-45;yaw<=45;yaw+=5)for(let roll=-30;roll<=30;roll+=5)for(let shade=35;shade<=90;shade+=5){
    const d={...optimal,yaw,roll,shade}
    if(!geometry(d).ready)continue
    valid++
    for(const kind of ['',...parts]){
      const s=orbitState(kind,d);s.load=92
      assert.deepEqual(s.orientation,{yaw,roll,shade})
      const predicted=forecast(s)
      for(const target of [35,55,72,86,90]){
        s.go=true
        if(s.time===35){assert.equal(s.panels,10);s.panels=12}
        if(s.time===72)s.sending=true
        assert.equal(advance(s,120),true)
        assert.equal(s.go,false);assert.equal(s.time,target)
      }
      assert.deepEqual(verdict(s).flags,[true,true,true,true])
      near(s.battery,predicted.battery);near(s.work,138)
      assert.equal(s.trace.length,91)
    }
  }
  assert.ok(valid>8)
})
test('nonuniform time steps, interrupted save and resume retain all 91 samples',()=>{
  const rng=limit()
  for(let i=0;i<40;i++){
    const p=defaults()
    let s=p.live=orbitState(parts[i%3]);s.load=90+i%7
    const f=forecast(s)
    for(let k=0;k<2000&&s.time<90;k++){
      s.go=true
      if(s.time===35)s.panels=12
      if(s.time===72)s.sending=true
      advance(s,.01+rng()*.91)
      if(k%21===9){
        p.live=s
        s=restore(JSON.parse(JSON.stringify(p))).live
        assert.equal(s.go,false)
      }
    }
    assert.equal(s.step,5)
    for(let k=0;k<=90;k++)near(s.trace[k],f.trace[k],.00001)
    near(s.hot,f.hot);near(s.work,f.work)
    assert.deepEqual(verdict(s),verdict(f))
  }
})
test('a late packet, battery deficit, heat overload and low work fail independently',()=>{
  const run=(load,panels,start)=>{
    const s={...orbitState(),load,panels}
    integrate(s,start);s.sending=true;integrate(s,90-start)
    return verdict(s).flags
  }
  assert.deepEqual(run(92,12,81.1),[true,true,true,false])
  assert.deepEqual(run(100,12,72),[false,true,true,true])
  assert.deepEqual(run(92,8,72),[true,false,true,true])
  assert.deepEqual(run(85,12,72),[true,true,false,true])
  assert.ok(!verdict({...orbitState(),high:2}).flags[1])
})
test('all link distances, line of sight, order-independent connectivity and budgets',()=>{
  for(const m of ['','laser']){
    for(const i of sites.keys())for(const j of sites.keys()){
      near(separation(i,j),separation(j,i))
      if(visibleEdge(i,j,m))assert.ok(i!==j&&Math.cos(separation(i,j)*Math.PI/360)*1.067>1)
    }
    const s=networkState(m)
    for(const i of [1,3,2,5,6,8]){
      assert.ok(topology(s).available[i])
      s.built.push(i)
    }
    const n=topology(s)
    assert.equal(n.win,true);assert.equal(n.funds,3);assert.equal(n.edges.length,m?7:6)
    assert.equal(topology({...s,built:[...s.built].reverse()}).win,true)
    assert.equal(topology({...s,built:[0,3,5,8]}).sectors,0)
    let best=0
    for(let b=0;b<1024;b++){
      const built=sites.flatMap((v,i)=>!i||b&(1<<(i-1))?[i]:[])
      const g=topology({...s,built})
      if(g.win)best=Math.max(best,g.funds)
    }
    assert.equal(best,3)
  }
})
test('all five shipyard contracts have distinct feasible hardware sets',()=>{
  const parts=['',...kit],seen=new Set()
  for(const [contract,[cap]] of blueprints.entries()){
    const good=new Set()
    for(let wings=3;wings<=7;wings++)for(let fins=1;fins<=3;fins++)
    for(const a of parts)for(const b of parts)for(const c of parts)for(let it=60;it<=cap;it+=5){
      const racks=[a,b,c]
      const stats=designStats({wings,fins,racks,it,contract})
      if(stats.pass)good.add([wings,fins,...racks.sort()].join('/'))
    }
    assert.ok(good.size>0);assert.ok(!seen.has([...good].sort().join('|')))
    seen.add([...good].sort().join('|'))
  }
})
test('medals migrate and invalid save data cannot insert unknown modules or ranges',()=>{
  const p=restore({marks:[3,2,3,1,3],cursor:2,lang:'<b>',arm:{installed:['ai','<b>'],item:'<img>'},launch:{stage:14,miss:'bad'},map:{built:[0,20,9,'oops']},live:{load:8000,time:56.6,go:true,orientation:{}},yard:{contract:52,racks:['solar','<script>',false]}})
  assert.deepEqual(p.marks,[3,0,2,3,1,3]);assert.equal(p.cursor,3);assert.equal(p.lang,'en')
  assert.equal(p.live.go,false);assert.equal(p.live.load,100);assert.equal(p.live.step,2)
  assert.deepEqual(p.map.built,[0]);assert.equal(p.arm.item,'');assert.equal(mod(p),'')
  assert.deepEqual(p.yard.racks,['solar','',''])
  p.arm.installed=['ai','laser'];p.deploy=optimal
  init(p,4);init(p,5)
  assert.equal(p.live.mod,'laser');assert.equal(p.map.mod,'laser')
  assert.equal(restore(null).active,false)
})
