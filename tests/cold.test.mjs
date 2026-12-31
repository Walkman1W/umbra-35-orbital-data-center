import test from 'node:test'
import assert from 'node:assert/strict'
import {contracts,stepCold,initial,suggest,readings,problem,canSend,powerUse,replayCold,cost,balanced,starsFor,limit} from '../src/cold.js'
import {coldMotion} from '../src/cold-actions.js'
import {coldShot,stroke} from '../src/cold-rig.js'
import {minMoves} from '../tools/cold-search.mjs'
import {restore} from '../src/profile.js'
import {testRig} from '../tools/test-rig.mjs'

const graphs=[
 [11,12,32,33,36,38,39,2],
 [14,28,11,32,33,35,38,39,9,25,32,33,37,38,39,11,5,15],
 [8,17,22,25,32,33,34,38,39,15,23,32,33,36,38,39,2,18,9,32,33,35,38,39,0,14,11]
]
const near=(v,w)=>assert.ok(Math.abs(v-w)<1e-8,v+' vs '+w)
// Enumerate every assignment without relying on the game's bit-packed
// traversal. Build an undirected migration graph and price service in
// reverse order with a zero-cost edge only at a truly vacant shelf.
function oracle(m){
 const nodes=new Map()
 function list(site=[],u=[0,0,0,0]){
    const j=site.length
    if(j===m.w.length){
       nodes.set(site.join(''),{site,u,edges:[],price:Array(m.foil.length+1).fill(Infinity)})
       return
    }
    for(const i of [0,1,2,3]){
       if(!(m.allow[j]&(1<<i))||u[i]+m.w[j]>4)continue
       const sum=u.slice();sum[i]+=m.w[j];list([...site,i],sum)
    }
 }
 list()
 for(const node of nodes.values())for(let j=0;j<m.w.length;j++)for(let b=0;b<4;b++){
    if(node.site[j]===b)continue
    const next=nodes.get(node.site.with(j,b).join(''))
    if(next)node.edges.push(next)
 }
 for(let k=m.foil.length;k>=0;k--){
    const queue=[]
    for(const n of nodes.values()){
       if(k===m.foil.length){
         if(n.u.every(v=>v>=1&&v<=3))n.price[k]=0
       }else if(!n.u[m.foil[k]])n.price[k]=n.price[k+1]
       if(n.price[k]<Infinity)queue.push(n)
    }
    for(const current of queue)for(const other of current.edges){
       const tentative=current.price[k]+1
       if(other.price[k]>tentative){other.price[k]=tentative;queue.push(other)}
    }
 }
 return nodes
}
test('reverse costs across all allowed placements match 3, 8 and 12 moves and hints at held out sites',()=>{
 let checked=0
 for(const [mode,m] of contracts.entries()){
   const nodes=oracle(m)
   const first=nodes.get(m.home.join(''))
   assert.equal(first.price[0],m.par)
   assert.equal(minMoves(m).depth,m.par)
   let pairs=0,tested=0
   for(const n of nodes.values()){
     for(let k=0;k<=m.foil.length;k++)if(Number.isFinite(n.price[k]))pairs++
     if(checked++%Math.max(1,Math.ceil(nodes.size/32))!==0)continue
     for(let k=0;k<=m.foil.length;k++){
        if(n.price[k]===0||!Number.isFinite(n.price[k]))continue
        const s={...initial(mode),home:n.site.slice(),step:k}
        const hint=suggest(s)
        if(problem(s)>=0&&!n.u[problem(s)]){assert.equal(hint.command,32);continue}
        const [task,to]=[Math.floor(hint.command/4),hint.command%4]
        assert.equal(canSend(s,task,to),'')
        assert.equal(n.price[k],hint.depth)
        assert.ok(stepCold(s,hint.command))
        assert.equal(nodes.get(s.home.join('')).price[k],hint.depth-1)
        tested++
     }
   }
   console.log({mode,par:first.price[0],assignments:nodes.size,solvablePairs:pairs,tested})
   assert.ok(tested>12)
 }
})
test('all single-command mistakes are atomic, maintain online tasks, and enforce interlocks at every step',()=>{
 for(const [mode,sequence] of graphs.entries()){
    const s=initial(mode),m=contracts[mode],total=m.w.reduce((a,b)=>a+b)
    for(const [i,op] of sequence.entries()){
       for(const bad of [undefined,NaN,1.5,{},-1,...Array.from({length:41},(_,i)=>i)]){
         const candidate=structuredClone(s)
         const event=stepCold(candidate,bad)
         if(!event){assert.deepEqual(candidate,s);continue}
         const loads=powerUse(candidate)
         assert.equal(loads.reduce((a,b)=>a+b),total)
         assert.ok(loads.every(v=>v>=0&&v<=4))
         if(!['online','done'].includes(candidate.phase))assert.equal(loads[problem(candidate)],0)
         if(event==='miss'){
            assert.equal(candidate.misses,s.misses+1)
            assert.equal(stepCold(candidate,bad),false)
         }
       }
       assert.deepEqual(s,replayCold(mode,sequence.slice(0,i)))
       if(s.phase==='open'){
         const row=readings(s)
         assert.equal(row.filter(v=>(v.temp-24)>4*v.power).length,1)
         assert.ok(row[op-34].hot)
       }
       assert.ok(stepCold(s,op))
    }
    assert.ok(balanced(s))
    assert.equal(starsFor(s),3);assert.equal(cost(s),m.par)
    assert.equal(stepCold(s,6),false)
    assert.equal(suggest(s),null)
 }
})
test('corrupted command journals cannot unlock repair, reverse committed work or forge a best score',()=>{
 const win=graphs[0],two=[...win.slice(0,4),34,...win.slice(4)]
 const one=[11,10,11,...two.slice(1,5),35,37,...two.slice(5)]
 assert.equal(starsFor(replayCold(0,two)),2)
 assert.equal(starsFor(replayCold(0,one)),1)
 assert.deepEqual(restore({service:[{play:two,best:win}]}).service[0],{best:win,play:two})
 for(const inputs of [[32],[0],[0.7],[null],[40],['11'],[35],[11,12,32,33,34,38],{},new Array(limit+1).fill(11),[...win,0]]){
    const p=restore({service:[{play:inputs,best:inputs}]})
    assert.deepEqual(p.service[0],{best:null,play:[]})
 }
})
test('minimum jerk, independent rail and lever motion and macro views stay bounded throughout the shot',()=>{
 for(const f of Array.from({length:301},(_,i)=>i/300)){
   const a=coldMotion('open',f),b=coldMotion('close',1-f)
   near(a.extension,b.extension);near(a.lever,b.lever)
   if(a.extension>1e-7)near(a.lever,1)
   assert.ok(a.extension*stroke<=.682001)
   const h=coldMotion('fix',f).reseat
   assert.ok(h>=-1e-6&&h<=1.00001)
   for(const eye of [0,1,2,3])for(const aspect of [.46,.62,1.333,1.61,1.777,2.16]){
      const {pos,look,fov}=coldShot({...a,eye,selected:2},aspect)
      assert.ok(pos.distanceTo(look)>.95&&fov>20&&fov<119)
   }
 }
})
test('flight controls through migration, model selection, pause, undo/redo, service and persistence in all three contracts',()=>{
 for(const [mode,ops] of graphs.entries()){
   const u=testRig({start:'#sunrise',save:{lang:'en'}})
   const {key,press,inspect,read,advance,select}=u
   key('Digit3')
   assert.ok(u.actions().includes('cold:0'))
   press('cold:0','coldPull','coldSkip','coldPull','coldSkip','coldMode:'+mode,'coldStart')
   assert.equal(u.location.hash,'#rack')
   for(const [i,op] of ops.entries()){
     if(op<32){
        press('coldJob:'+(op>>2))
        if(i%2)press('coldRow:'+(op&3))
        else select('compute',op&3)
        if(i<ops.length-1)press('coldUndo','coldRedo')
        else assert.equal(inspect().cold.stage,'done')
     }else if(op>=34&&op<=37){
        const pos=inspect().cold
        assert.equal(pos.eye,2)
        select('shoe',pos.selected*4+op-34)
     }else press('coldAct')
     if(u.actions().includes('coldSkip')){
        advance(.82);press('help')
        const frozen=inspect().cold
        advance(3);press('close')
        assert.deepEqual(inspect().cold,frozen)
        if(op===33&&i===3){
           advance(3.6)
           press('coldUndo');advance(1)
           const rollback=inspect().cold
           assert.ok(rollback.extension>0&&rollback.extension<1)
           press('coldSkip','coldRedo','coldSkip')
        }else press('coldSkip')
     }
     assert.deepEqual(read().service[mode].play,ops.slice(0,i+1))
   }
   assert.equal(inspect().cold.stage,'done')
   assert.deepEqual(read().service[mode].best,ops)
   press('coldAgain','coldHome','coldExit')
   assert.equal(u.location.hash,'#sunrise');assert.equal(inspect().focus,'compute')
   assert.deepEqual(u.errors,[])
 }
})
test('deep link, keys, reduced motion, auto hint and a fresh page resume in the middle of an open drawer',()=>{
 const a=testRig({start:'#rack',save:{reduce:true}})
 a.key('Space')
 a.key('KeyE');a.key('Digit4');a.key('KeyR');a.key('Digit1')
 a.key('Space');a.key('Space')
 assert.ok(!a.actions().includes('coldSkip'))
 const b=testRig({start:'#rack',save:a.read()})
 b.press('coldStart')
 assert.equal(b.inspect().cold.extension,1)
 b.key('KeyB');b.key('Digit3');b.key('Space');b.key('Space')
 b.key('KeyB');b.key('Space')
 assert.equal(b.inspect().cold.stage,'done')
 assert.deepEqual(b.read().service[0].best,graphs[0])
 b.key('KeyH');assert.ok(b.actions().includes('coldClean'))
 b.key('Escape');b.key('Escape');b.key('Escape')
 assert.equal(b.location.hash,'#sunrise')
 assert.deepEqual(b.errors,[])
})

test('cabinet preview isolates first, slides last, and never affects a player log',()=>{
 const u=testRig({start:'#rack'})
 const {press,key,inspect,advance}=u
 const initial=u.read().service
 key('KeyC')
 advance(.87)
 assert.equal(inspect().cold.offline,2)
 assert.ok(inspect().cold.extension>0&&inspect().cold.extension<1)
 assert.equal(inspect().cold.lever,1)
 key('Space')
 advance(.76)
 near(inspect().cold.extension,0)
 advance(.8)
 assert.equal(inspect().cold.offline,-1)
 key('KeyC')
 advance(.4)
 near(inspect().cold.extension,0)
 assert.ok(inspect().cold.lever>0&&inspect().cold.lever<1)
 key('Enter')
 assert.equal(inspect().cold.extension,1)
 assert.deepEqual(u.read().service,initial)
 press('coldStart','coldJob:2')
 u.select('compute',1)
 assert.match(u.text(),/不兼容|Incompatible/)
 u.select('compute',0)
 assert.match(u.text(),/空间不足|Too little space/)
 assert.deepEqual(u.read().service,initial)
 assert.deepEqual(u.errors,[])
})
