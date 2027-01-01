// Constellation service. One decision covers a 90-minute orbit.
// Each tile is 20 kW of IT for a full orbit, including unused downlink time.
// Zone queues expire at the end of their second orbit. Power cannot move
// between spacecraft: each sector closes its own energy and heat balance.
import {sites,topology,visibleEdge,designStats,bound} from './flight.js'
import {predict} from './physics.js'
export const zones=[3,5,8] // C, E, H
export const sectors=['C','E','H']
export const starter=[0,1,3,2,5,6,8]
export const choiceTypes=['','solar','cool','cell','ai']
const indexOf=code=>sites.findIndex(row=>row[0]===code)
const total=a=>a.reduce((n,x)=>n+x,0)
const fullCooling=predict().rejected
const pack=[0,1,2]
const pair=(a,b)=>Math.min(a,b)+'-'+Math.max(a,b)
// A request is [C, E, H, incident, affected sector index or optical edge].
const tracks=[
  [
    [3,3,3],[4,4,4],[4,4,5,'heat',1],[5,4,4,'shade',2],
    [4,5,4,'break','EF'],[4,4,5],[5,3,4,'ground'],[3,4,4]
  ],[
    [4,4,4],[4,5,4,'shade',0],[5,4,5,'heat',0],[4,5,5,'break','AC'],
    [4,4,4,'ground'],[4,4,5,'dim'],[5,4,4,'break','BU'],[5,5,5,'heat',2],
    [5,5,4,'shade',1],[4,3,4]
  ],[
    [5,4,4,'shade',0],[5,5,5,'dim'],[4,4,6,'break','FH'],[4,5,5,'heat',0],
    [5,5,4,'ground'],[6,4,5,'break','AU'],[5,4,5,'shade',2],[4,5,5,'heat',1],
    [4,6,5,'break','BE'],[5,5,5,'dim'],[4,5,6,'heat',2],[4,4,4]
  ]
]
export const routes=tracks.map((rows,i)=>({
  turns:rows.length,requests:total(rows.map(row=>total(row.slice(0,3)))),
  thresholds:[[83,91,99],[78,83,88],[77,80,83]][i],
  rate:7
}))
export function threshold(mode,level=0){
  const {requests,thresholds}=routes[mode]
  return Math.ceil(requests*thresholds[level]/100)
}
export function incident(s,at=s.turn){
  const row=tracks[s.mode][at]
  if(!row)return null
  const [c,e,h,type='clear',key=-1]=row
  const edge=type==='break'?key.split('').map(indexOf):[]
  return {fresh:[c,e,h],type,key,edge}
}
export function stationSpec(s,i){
  const kit=s.kits[i]
  if(kit&&typeof kit==='object'){
    const stats=designStats(kit)
    return {cap:stats.cap,power:stats.solar,cooling:stats.margin+kit.it+30,
      cpu:stats.max,model:{wings:kit.wings,fins:kit.fins,racks:kit.racks}}
  }
  return {
    cap:130+(kit==='cell'?36:kit==='ai'?18:0),cpu:kit==='ai'?120:100,
    power:196.56+(kit==='solar'?25.2:0),
    cooling:fullCooling+(kit==='cool'?32:0)+(s.grid.mod==='cool'?18:0),
    model:{wings:6,fins:3,racks:['ai',s.grid.mod,kit]}
  }
}
export function budgetAt(s,i,n){
  const event=incident(s)
  const {power,cap,cooling,cpu}=stationSpec(s,i)
  const local=event?.key===i
  const factor=local&&event.type==='shade'?.56:event?.type==='dim'?.78:1
  const sun=power*factor
  const rejected=cooling-(local&&event.type==='heat'?fullCooling/3:0)
  const demand=20+20*n
  const excess=sun-demand
  const peak=Math.min(cap,s.energy[i]+excess*55/60*(excess>=0?.95:1/.95))
  const dawn=Math.max(0,peak-demand*35/60/.95)
  const margin=rejected-demand-10
  const reason=n*20>cpu?'cpu':margin<0?'heat':dawn<52-1e-7?'power':''
  return {sun,rejected,peak,dawn,margin,reason,cap,cpu}
}
function limit(s,i){
  let n=0
  while(n<7&&!budgetAt(s,i,n+1).reason)n++
  return n
}
export function maxOrders(s){
  const ev=incident(s)
  return pack.map(i=>ev?Math.min(limit(s,i),ev.fresh[i]+s.queue[i]):0)
}
export function planLinks(s){
  const ev=incident(s)
  const blocked=ev?.edge.length?pair(...ev.edge):''
  const rate=routes[s.mode].rate+(s.grid.mod==='laser'?1:0)+(s.optical?2:0)
  const terminal=ev?.type==='ground'?10:18
  const network=topology(s.grid)
  const edges=network.edges.map(([a,b])=>({a,b,cap:pair(a,b)===blocked?0:rate}))
  return {edges,rate,terminal}
}
// Undirected capacities share a residual pair. The single super-source
// injects work at the three active stations. U is the sink on the ground.
export function route(s,orders=s.orders){
  const {edges,rate,terminal}=planLinks(s)
  const source=sites.length
  const residual=Array.from({length:source+1},()=>new Int16Array(source+1))
  for(const {a,b,cap} of edges)residual[a][b]=residual[b][a]=cap
  for(const i of pack)residual[source][zones[i]]=orders[i]
  let delivered=0
  while(delivered<terminal){
    const prev=new Int16Array(source+1).fill(-1)
    prev[source]=source
    const q=[source]
    for(let k=0;k<q.length&&prev[0]===-1;k++){
      const n=q[k]
      for(let j=0;j<=source;j++)if(prev[j]<0&&residual[n][j]>0){q.push(j);prev[j]=n}
    }
    if(prev[0]===-1)break
    let n=terminal-delivered
    for(let j=0;j!==source;j=prev[j])n=Math.min(n,residual[prev[j]][j])
    for(let j=0;j!==source;j=prev[j]){
      residual[prev[j]][j]-=n
      residual[j][prev[j]]+=n
    }
    delivered+=n
  }
  const flows=edges.map(({a,b,cap})=>{
    const signed=cap-residual[a][b]
    return {from:signed>=0?a:b,to:signed>=0?b:a,n:Math.abs(signed),cap}
  })
  return {flows,delivered,requested:total(orders),rate,terminal,valid:delivered===total(orders),
    missing:zones.map(node=>residual[source][node])}
}
export function plan(s){
  const ev=incident(s)
  if(!ev)return null
  const last=routes[s.mode].turns===s.turn+1
  const local=pack.map(i=>budgetAt(s,i,s.orders[i]))
  const need=ev.fresh.map((n,i)=>n+s.queue[i])
  const expired=pack.map(i=>Math.max(0,(last?need[i]:s.queue[i])-s.orders[i]))
  const carry=pack.map(i=>need[i]-expired[i]-s.orders[i])
  const allowed=maxOrders(s)
  const path=route(s)
  const valid=path.valid&&s.orders.every((v,i)=>Number.isInteger(v)&&v>=0&&v<=allowed[i])
  return {ev,need,carry,local,allowed,path,last,valid,moved:path.delivered,lost:total(expired),
    income:1+Number(path.delivered>=12)}
}
export function balanced(s){
  if(!incident(s))return
  const max=maxOrders(s),next=[0,0,0]
  let changed=true
  while(changed){
    changed=false
    const order=pack.slice().sort((a,b)=>Math.max(0,s.queue[b]-next[b])-Math.max(0,s.queue[a]-next[a])||
      next[a]-next[b]||s.energy[b]-s.energy[a])
    for(const i of order)if(next[i]<max[i]){
      next[i]++
      if(!route(s,next).valid)next[i]--
      else changed=true
    }
  }
  s.orders=next
}
function resetOrders(s){
  const max=maxOrders(s)
  s.orders=s.orders.map((n,i)=>Math.min(n,max[i]))
  if(!route(s).valid){
    const previous=s.orders
    balanced(s)
    s.orders=s.orders.map((n,i)=>Math.min(n,previous[i]))
  }
}
export function dispatchState(mode,archive=null){
  const fromStory=!!archive?.linked&&topology(archive).win
  const grid={mod:fromStory?archive.mod:'',built:fromStory?[...archive.built]:[...starter],pick:3,linked:true,time:0}
  return {mode,fromStory,initial:fromStory?{...grid,built:[...grid.built]}:null,grid,turn:0,sent:0,expired:0,queue:[0,0,0],orders:[3,3,3],
    energy:pack.map(()=>grid.mod==='cell'?99:90),kits:['','',''],optical:false,
    supply:4+Math.max(0,topology(grid).funds),pending:[],history:[]}
}
export function price(k){
  return typeof k==='object'?4+Math.floor(k.contract/2):k==='optical'?6:3
}
export function availableRelays(s){
  return sites.flatMap(([name,,,cost],i)=>!s.grid.built.includes(i)&&s.grid.built.some(n=>visibleEdge(n,i,s.grid.mod))?
    [{i,name,cost:cost+1,edges:s.grid.built.filter(n=>visibleEdge(n,i,s.grid.mod))}]:[])
}
export function sameKit(a,b){
  if(a===b)return true
  if(!a||!b||typeof a!=='object'||typeof b!=='object')return false
  return ['wings','fins','contract','it'].every(k=>a[k]===b[k])&&
    a.racks?.length===3&&b.racks?.length===3&&a.racks.every((k,i)=>k===b.racks[i])
}
export function invest(s,k,i=0,history=false){
  if(!incident(s)||!k)return false
  if(k==='relay'){
    const target=availableRelays(s).find(e=>e.i===i)
    if(!target||target.cost>s.supply)return false
    s.grid.built.push(i)
    s.supply-=target.cost
  }else{
    const cost=price(k)
    if(s.supply<cost)return false
    if(k==='optical'){
      if(s.optical)return false
      s.optical=true
    }else{
      // Legacy ledgers contain repeated, already paid certified refits.
      if(!pack.includes(i)||!k||k===s.kits[i]||!history&&sameKit(k,s.kits[i]))return false
      if(typeof k==='object'){
        if(!designStats(k).pass)return false
        s.kits[i]={...k,racks:[...k.racks]}
      }else{
        if(!choiceTypes.includes(k))return false
        s.kits[i]=k
      }
      s.energy[i]=Math.min(s.energy[i]+(k==='cell'?32:0),stationSpec(s,i).cap)
    }
    s.supply-=cost
  }
  s.pending.push({k,i})
  resetOrders(s)
  return true
}
export function changeOrder(s,i,delta){
  if(!incident(s)||!pack.includes(i)||![-1,1].includes(delta))return false
  const v=bound(s.orders[i]+delta,0,maxOrders(s)[i])
  if(v===s.orders[i])return false
  s.orders[i]=v
  return true
}
export function commit(s){
  const a=plan(s)
  if(!a?.valid)return false
  s.history.push({orders:s.orders.slice(),lost:a.lost,changes:s.pending})
  s.pending=[]
  s.sent+=a.moved
  s.expired+=a.lost
  s.queue=a.carry
  s.energy=a.local.map(v=>v.dawn)
  s.supply+=a.income
  s.turn++
  resetOrders(s)
  return true
}
export function starsEarned(s){
  if(s.turn<routes[s.mode].turns)return 0
  return [0,1,2].filter(i=>s.sent>=threshold(s.mode,i)).length
}
