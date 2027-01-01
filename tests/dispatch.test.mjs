import test from 'node:test'
import assert from 'node:assert/strict'
import {dispatchState,routes,incident,plan,maxOrders,changeOrder,balanced,budgetAt,route,threshold,invest,commit,starsEarned,stationSpec,planLinks,zones,starter} from '../src/dispatch.js'
import {restore,defaults} from '../src/profile.js'
import {topology,designStats,sites} from '../src/flight.js'
const sum=a=>a.reduce((n,v)=>n+v,0)
const store=s=>{
  const p=defaults()
  p.shifts[s.mode]=s
  return restore(JSON.parse(JSON.stringify(p))).shifts[s.mode]
}
const run=(s,actions,check=true)=>{
  let total=0
  while(incident(s)){
    for(const [turn,k,i] of actions)if(s.turn===turn){
      assert.ok(invest(s,k,i),[s.mode,s.turn,k,i,s.supply].join('/'))
      if(check)assert.deepEqual(store(s),s)
    }
    balanced(s)
    const r=plan(s)
    assert.equal(r.valid,true)
    assert.equal(r.path.delivered,sum(s.orders))
    assert.ok(r.local.every(q=>!q.reason&&q.peak<=q.cap&&q.dawn>=52-1e-7&&q.margin>=0))
    total+=sum(r.ev.fresh)
    assert.ok(commit(s))
    assert.equal(s.sent+s.expired+sum(s.queue),total)
    if(check)assert.deepEqual(store(s),s)
  }
  assert.equal(sum(s.queue),0)
  assert.equal(s.sent+s.expired,routes[s.mode].requests)
  assert.equal(commit(s),false)
  assert.equal(invest(s,'cell',0),false)
  return s
}
const gold=[
  [[0,'cell',2],[1,'relay',4],[3,'relay',10],[6,'cell',1],[7,'solar',2]],
  [[0,'ai',0],[0,'relay',4],[3,'optical'],[7,'ai',2],[9,'relay',10]],
  [[0,'relay',4],[2,'relay',7],[2,'solar',2],[4,'ai',0],[6,'cell',1],[8,'relay',10],[11,'optical']]
]
test('three unassisted gold runs, including saves after every build and every orbit',()=>{
  assert.deepEqual(routes.map(v=>v.turns),[8,10,12])
  assert.deepEqual(routes.map(v=>v.requests),[96,131,170])
  for(const [mode,actions] of gold.entries()){
    const s=run(dispatchState(mode),actions)
    assert.equal(s.sent,[96,117,142][mode])
    assert.equal(starsEarned(s),3)
    assert.equal(starsEarned({...s,sent:threshold(mode)-1}),0)
    assert.equal(starsEarned({...s,sent:threshold(mode,1)-1}),1)
    assert.equal(starsEarned({...s,sent:threshold(mode,2)-1}),2)
  }
})
test('the first orbit carries work once, the last orbit expires everything left',()=>{
  const s=dispatchState(0)
  s.orders.fill(0)
  assert.ok(commit(s))
  assert.deepEqual(s.queue,[3,3,3])
  assert.equal(s.expired,0)
  assert.ok(commit(s))
  assert.deepEqual(s.queue,[4,4,4])
  assert.equal(s.expired,9)
  while(incident(s))assert.ok(commit(s))
  assert.equal(s.expired,96)
  assert.equal(s.sent,0)
})
test('the three terminals and every active relay conserve transmitted work',()=>{
  let checks=0
  for(let mode=0;mode<3;mode++)for(const mod of ['', 'laser','cell','cool']){
    const s=dispatchState(mode,{built:starter,linked:true,mod})
    assert.ok(s.fromStory)
    for(const id of [4,7,9,10])invest(s,'relay',id)
    for(let at=0;at<routes[mode].turns;at++){
      s.turn=at
      const e=incident(s),{terminal}=planLinks(s)
      for(let a=0;a<=6;a+=2)for(let b=0;b<=6;b+=2)for(let c=0;c<=6;c+=2){
        const order=[a,b,c],r=route(s,order)
        const flow=sites.map(()=>0)
        for(const {from,to,n,cap} of r.flows){
          assert.ok(n>=0&&n<=cap)
          if(e.edge.includes(from)&&e.edge.includes(to))assert.equal(n,0)
          flow[from]-=n;flow[to]+=n
        }
        assert.ok(r.delivered<=terminal)
        assert.equal(r.delivered+sum(r.missing),a+b+c)
        flow[0]-=r.delivered
        zones.forEach((node,i)=>flow[node]+=order[i]-r.missing[i])
        assert.ok(flow.every(x=>x===0))
        checks++
      }
    }
  }
  assert.equal(checks,7680)
})
test('capacity cut is exact for all three initial topologies with and without laser upgrade',()=>{
  // Independent min-cut oracle: assign each spacecraft to a side of the cut.
  for(let mode=0;mode<3;mode++)for(const mod of ['','laser']){
    const s=dispatchState(mode,{built:starter,linked:true,mod})
    for(let turn=0;turn<routes[mode].turns;turn++){
      s.turn=turn
      const {edges,terminal}=planLinks(s)
      const cuts=[]
      for(let bit=0;bit<64;bit++){
        const mask=new Set(starter.slice(1).filter((_,i)=>(1<<i)&bit))
        cuts.push({lost:zones.map(z=>!mask.has(z)),cap:sum(edges.map(({a,b,cap})=>mask.has(a)!==mask.has(b)?cap:0))})
      }
      for(const orders of [[0,2,6],[1,6,6],[3,3,3],[4,6,5],[6,6,6],[5,0,6]]){
        const best=Math.min(terminal,...cuts.map(({lost,cap})=>cap+sum(lost.map((x,i)=>x?orders[i]:0))))
        assert.equal(route(s,orders).delivered,best)
      }
    }
  }
})
test('upgrades preserve the original story graph, apply locally and reject illegal spending',()=>{
  const plot={mod:'laser',built:[...starter],linked:true}
  assert.equal(topology(plot).win,true)
  const s=dispatchState(0,plot)
  assert.equal(planLinks(s).rate,8)
  assert.ok(invest(s,'relay',4))
  assert.deepEqual(plot.built,starter)
  assert.ok(!invest(s,'relay',4))
  assert.ok(!invest(s,'optical'))
  assert.ok(invest(s,'cell',0))
  assert.equal(stationSpec(s,0).cap,166)
  assert.equal(stationSpec(s,2).cap,130)
  assert.equal(s.energy[0],122)
  assert.deepEqual(s,store(s))
  assert.equal(invest(s,'solar',3),false)
  assert.equal(invest(s,'unknown',2),false)
  const y={contract:0,wings:6,fins:3,racks:['solar','',''],it:85}
  assert.equal(designStats(y).pass,true)
  const f=dispatchState(1)
  assert.equal(invest(f,{...y,wings:3},1),false)
  assert.equal(invest(f,y,1),true)
  assert.deepEqual(store(f),f)
  assert.equal(stationSpec(f,1).power,designStats(y).solar)
  assert.equal(stationSpec(f,1).cooling,designStats(y).margin+y.it+30)
  const bad={...f,energy:[9999,-99,0],orders:[888,-10,{}],turn:9,supply:7000,sent:111111}
  const recovered=store(bad)
  assert.equal(recovered.turn,0)
  assert.deepEqual(recovered.energy,f.energy)
  assert.equal(recovered.supply,f.supply)
  assert.equal(recovered.sent,0)
  assert.deepEqual(recovered.orders,[maxOrders(f)[0],0,0])
})
test('a link bottleneck blocks a commit before any power or currency is consumed',()=>{
  const s=dispatchState(0)
  for(let j=0;j<4;j++)assert.ok(commit(s))
  assert.equal(incident(s).type,'break')
  s.orders=maxOrders(s)
  const p=plan(s)
  assert.ok(!p.valid)
  const before=JSON.stringify(s)
  assert.equal(commit(s),false)
  assert.equal(JSON.stringify(s),before)
  balanced(s)
  assert.equal(plan(s).valid,true)
  assert.equal(changeOrder(s,2,9),false)
  assert.ok(budgetAt(s,2,7).reason)
})
test('fresh computation can be shed and all 30 turns have at least one valid allocation',()=>{
  for(let mode=0;mode<routes.length;mode++){
    const s=dispatchState(mode)
    while(incident(s)){
      const max=maxOrders(s)
      s.orders=max.slice()
      for(let i=0;i<3;i++){
        assert.equal(changeOrder(s,i,1),false)
        if(max[i])assert.equal(changeOrder(s,i,-1),true)
      }
      balanced(s)
      assert.ok(commit(s))
      assert.deepEqual(s,store(s))
    }
  }
})

test('reinstalling an identical certified hull is free of side effects, but v2 ledgers keep earlier charges',()=>{
 const s=dispatchState(0)
 balanced(s)
 assert.ok(commit(s))
 const kit={contract:0,wings:4,fins:3,racks:['solar','solar','solar'],it:80}
 assert.ok(invest(s,kit,0))
 const clone=JSON.parse(JSON.stringify(s))
 assert.equal(invest(s,JSON.parse(JSON.stringify(kit)),0),false)
 assert.deepEqual(s,clone)
 const old=store({...s,pending:[...s.pending,{k:kit,i:0}]})
 assert.equal(old.supply,s.supply-4)
 assert.equal(old.pending.length,2)
 assert.ok(invest(s,{...kit,wings:6,racks:['solar','','']},0))
 assert.equal(s.supply,old.supply)
 assert.equal(s.kits[0].wings,6)
})
