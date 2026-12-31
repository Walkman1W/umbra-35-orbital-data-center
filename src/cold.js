// 03 / Evacuate a processor drawer, restore its thermal interface and
// rebalance all jobs. Each board has four sites. The allowed masks model
// which boards can run a job, never a recipe for physical equipment.
export const rows=[0,1,2,3]
export const contracts=[
 {w:[2,2,2,1,1,1,1],home:[0,1,2,2,0,1,3],foil:[2],allow:[13,14,13,7,13,14,13],par:3},
 {w:[2,1,2,1,2,1,2,1],home:[0,0,1,1,2,2,3,3],foil:[1,3],allow:[13,3,11,14,5,13,14,9],par:8},
 {w:[3,2,1,2,1,2,1],home:[0,1,1,2,2,3,3],foil:[3,2,0],allow:[13,10,11,14,6,14,14],par:12}
]
export const limit=384
const reference=24
export const inlet=reference
export const tolerance=4
// Logged readings during an earlier test pulse. Numbers are intentionally
// small enough to read on a phone. One outlier per test, not always hottest.
const tests=[
 [[[2,6],[2,4],[2,14],[2,8]]],
 [[[2,4],[1,7],[4,16],[3,9]],[[3,6],[2,8],[3,9],[1,8]]],
 [[[2,13],[3,12],[4,16],[1,3]],[[4,16],[1,4],[1,7],[2,4]],[[1,4],[2,11],[3,9],[4,16]]]
]
export function readings(s){
 const cycle=tests[s.mode][s.step]
 return cycle?cycle.map(([power,dt])=>({power,temp:reference+dt,ratio:dt/power,hot:dt>power*tolerance})):[]
}
export function powerUse(s){
 const a=[0,0,0,0],w=contracts[s.mode].w
 for(let j=0;j<s.home.length;j++)a[s.home[j]]+=w[j]
 return a
}
export const problem=s=>contracts[s.mode].foil[s.step]??-1
export const current=s=>problem(s)>=0?problem(s):powerUse(s).findIndex(x=>x>3)
export const cost=s=>s.moves+s.misses
export const starsFor=s=>s.phase!=='done'?0:1+Number(cost(s)<=contracts[s.mode].par+3)+Number(cost(s)<=contracts[s.mode].par)
export const balanced=s=>problem(s)<0&&powerUse(s).every(n=>n>0&&n<4)
export const matchJob=(m,j,b)=>!!(m.allow[j]&(1<<b))
export function initial(mode=0){
 const m=contracts[mode]
 return {mode,home:[...m.home],step:0,phase:'online',moves:0,misses:0,probe:-1,bad:0}
}
export function canSend(s,job,to){
 const m=contracts[s.mode]
 if(s.phase!=='online'||!Number.isInteger(job)||job<0||job>=m.w.length||!rows.includes(to)||s.home[job]===to)return 'blocked'
 if(!matchJob(m,job,to))return 'profile'
 if(powerUse(s)[to]+m.w[job]>4)return 'capacity'
 return ''
}
// 0..31 = 4*job+destination. Other commands are explicit electrical,
// mechanical and diagnostic state edges. Invalid commands are atomic.
export const cut=32,extend=33,probe=34,retract=38,restore=39
export function stepCold(s,cmd){
 if(!Number.isInteger(cmd)||cmd<0||cmd>restore||s.phase==='done')return false
 const b=problem(s)
 let event=''
 if(cmd<cut){
   const j=cmd>>2,row=cmd&3
   if(canSend(s,j,row))return false
   s.home[j]=row;s.moves++;event='sent'
 }else if(s.phase==='online'&&cmd===cut&&b>=0&&!powerUse(s)[b]){
   s.phase='off';event='off'
 }else if(s.phase==='off'&&cmd===extend){
   s.phase='open';event='open'
 }else if(s.phase==='open'&&cmd>=probe&&cmd<retract){
   const i=cmd-probe
   if(s.bad&(1<<i))return false
   if(readings(s)[i].hot){
     s.phase='fixed';s.probe=i;event='fix'
   }else{
     s.bad|=1<<i;s.misses++;event='miss'
   }
 }else if(s.phase==='fixed'&&cmd===retract){
   s.phase='closed';event='close'
 }else if(s.phase==='closed'&&cmd===restore){
   s.phase='online';s.step++;s.probe=-1;s.bad=0;event='online'
 }else return false
 if(balanced(s)){s.phase='done';event='done'}
 return event
}
export function replayCold(mode,commands){
 if(!rows.slice(0,3).includes(mode)||!Array.isArray(commands)||commands.length>limit)return null
 const s=initial(mode)
 for(const cmd of commands)if(!stepCold(s,cmd))return null
 return s
}
export function restoreService(raw){
 return contracts.map((_,mode)=>{
    const prev=raw?.[mode]
    const best=replayCold(mode,prev?.best)
    const play=replayCold(mode,prev?.play)
    const out={play:play?prev.play.slice():[],best:best?.phase==='done'?prev.best.slice():null}
    if(play)certifyCold(out,play)
    return out
 })
}
export function certifyCold(slot,s){
 if(s.phase!=='done')return
 const best=replayCold(s.mode,slot.best)
 if(!best||cost(best)>cost(s))slot.best=slot.play.slice()
}
// Breadth first over assignments, not the animation. Performing a free
// service immediately when empty cannot invalidate a later transfer.
export function suggest(s){
 const p=problem(s),m=contracts[s.mode]
 if(s.phase==='done')return null
 if(s.phase!=='online')return {command:({off:extend,open:probe+readings(s).findIndex(v=>v.hot),fixed:retract,closed:restore})[s.phase]}
 if(p>=0&&!powerUse(s)[p])return {command:cut}
 let origin=0
 for(const [j,b] of s.home.entries())origin|=b<<(2*j)
 const seen=new Set(),list=[[origin,s.step,-1,0]]
 const load=new Uint8Array(4)
 for(let pointer=0;pointer<list.length;pointer++){
   let [mask,k,first,depth]=list[pointer]
   load.fill(0)
   for(let j=0;j<m.w.length;j++)load[(mask>>(2*j))&3]+=m.w[j]
   while(k<m.foil.length&&load[m.foil[k]]===0)k++
   if(k===m.foil.length&&load.every(v=>v>=1&&v<=3))return {command:first,depth}
   if(seen.has(mask+k*65536))continue
   seen.add(mask+k*65536)
   for(let j=0;j<m.w.length;j++)for(const b of rows){
     const from=(mask>>(2*j))&3
     if(from===b||load[b]+m.w[j]>4||!matchJob(m,j,b))continue
     const to=mask^((from^b)<<(2*j))
     list.push([to,k,first<0?j*4+b:first,depth+1])
   }
 }
 return null
}
