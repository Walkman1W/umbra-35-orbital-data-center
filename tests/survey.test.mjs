import test from 'node:test'
import assert from 'node:assert/strict'
import {testRig} from '../tools/test-rig.mjs'
import {jobs,marks,aim,footprint,Hz,drain,pass,passEnd,reserve,preview,playOrder,frameAt,delivery,record,restoreSurvey,commands,replay,span,gimbal,settle,trace,packAction} from '../src/survey.js'
import {defaults,restore} from '../src/profile.js'
import {readLog,logFile} from '../src/saves.js'
const paths=[[3,7,19,29],[11,3,5,15,19,29],[3,7,9,13,25,23,19,29]]
const route=(a,mode)=>{
 const {press,key,advance}=a
 if(mode!==0)press('surveyMode:'+mode)
 for(const q of paths[mode]){
   if(q===29)press('surveyPlay')
   else press('surveySelect:'+Math.floor(q/4),'surveyDetail:'+(q>>1&1),'surveyPlay')
   advance(.06)
   key('KeyE');advance(.02)
 }
}
test('equatorial pass, inertial line of sight and footprint round trip over a full clear interval',()=>{
 for(let mode=0;mode<3;mode++)for(let id=0;id<7;id++){
   const [u,v]=marks[id]
   for(let tick=0;tick<passEnd(mode,'laser');tick+=5){
      const a=aim(id,tick,mode)
      assert.equal(a.visible,true)
      const f=footprint(a.az,a.tilt,tick/Hz,mode)
      assert.ok(Math.abs(f.u-u)+Math.abs(f.v-v)<1e-10)
      assert.ok(Math.abs(f.range-a.range)<1e-9)
   }
   assert.equal(aim(id,2700*Hz,mode).visible,false)
   assert.equal(footprint(0,Math.PI/2,0,mode),null)
 }
})
test('finite queue and burst semantics agree with a stepped packet counter including a final odd unit',()=>{
 for(let b=0;b<=span;b+=3)for(let t=0;t<300;t+=7)for(const k of [0,1,16,120,160])for(const quick of [false,true]){
    let buffer=b,burst=k
    for(let i=0;i<t;i++){
       if(quick&&burst&&buffer>=2){burst--;buffer--}
       if(buffer)buffer--
    }
    assert.deepEqual(drain(b,k,t,quick),{buffer,burst})
 }
 assert.equal(reserve(0,'cell'),reserve(0)+4*Hz)
 assert.equal(reserve(2,'cool'),reserve(2)+3*Hz)
 assert.equal(passEnd(1,'laser'),passEnd(1)+2*Hz)
})
test('multi-scene routes can earn every three-star threshold on a stock payload at bounded actuator rates',()=>{
 for(const [mode,path] of paths.entries()){
    let s=pass(mode)
    for(const code of path){
       const q=preview(s,code)
       const before=JSON.stringify(s)
       if(!q.finish){
         assert.ok(q.ok&&q.complete<q.close)
         let last=frameAt(s)
         for(let t=s.clock;t<=q.complete;t++){
            const f=frameAt(s,q,t)
            assert.ok(Math.abs(f.az-last.az)<gimbal.az+1e-8&&Math.abs(f.tilt-last.tilt)<gimbal.tilt+1e-8)
            if(t>q.expose-settle){
              const a=aim(q.id,t,s.mode)
              assert.ok(Math.abs(a.az-f.az)+Math.abs(a.tilt-f.tilt)<1e-7)
            }
            assert.ok(f.buffer>=0&&f.buffer<=span&&f.burst>=0)
            last=f
         }
         assert.deepEqual(frameAt(s,q,Infinity),last)
       }
       const next=playOrder(s,q)
       assert.equal(JSON.stringify(s),before)
       assert.equal(preview(next,code),null)
       s=next
    }
    const d=delivery(s)
    assert.equal(d.stars,3);assert.equal(d.score,jobs[mode].goals[2])
    assert.equal(d.done.size,jobs[mode].rows.length)
    assert.deepEqual(commands(s),path)
 }
})
test('camera rejects missed gates, bad telemetry, edited scores, unmapped or repeated scenes and post-cutoff actions',()=>{
 const base=pass(0)
 assert.equal(preview(base,9),null)
 assert.equal(trace(base,6),null)
 const later=playOrder(base,preview(base,19))
 assert.equal(preview(later,3).ok,false)
 assert.equal(preview(later,3).reason,'cloud')
 assert.equal(playOrder(later,preview(later,3)),null)
 assert.equal(preview(later,3,trace(base,0)),null)
 for(const seq of [[-1],[1,3],[29,3],[5.1],[NaN],[30],[31],[9],[3,7,19,29,29],{},null,[null]]){
    assert.equal(replay(0,'',seq),null)
 }
 for(const mode of [9,NaN,null,'0'])assert.equal(replay(mode,'',[]),null)
 assert.equal(replay(0,'warp',[1]),null)
 const book=restoreSurvey([{best:{play:[1,29],kit:'',score:99,stars:3},draft:{kit:'cell',play:[1,1]}},{best:{kit:'xyz',play:[29]}},{draft:{kit:'',play:[29]}}])
 assert.equal(book[0].best.score,1);assert.equal(book[0].best.stars,0)
 assert.equal(book[0].draft,null);assert.equal(book[1].best,null);assert.equal(book[2].draft,null)
 const s=replay(0,'',[1,7,19])
 assert.equal(delivery(s,1).score,3);assert.equal(delivery(s,160).score,3);assert.equal(delivery(s,161).score,1)
})
test('survey hotkeys allow planning, pausing, fractional camera progress, cancelling an order and resuming from storage',()=>{
 const u=testRig({start:'#imager'})
 const {key,inspect,advance,press,read}=u
 assert.equal(inspect().focus,'imager')
 key('KeyG');advance(.03)
 assert.equal(u.location.hash,'#survey');assert.equal(inspect().survey.mode,0)
 key('KeyF');key('KeyB');key('Space');advance(.55)
 assert.ok(inspect().survey.time>0&&inspect().survey.time<1)
 key('Space');advance(.1)
 const old=inspect().survey
 advance(.53);assert.deepEqual(inspect().survey,old)
 key('KeyZ');advance(.05);assert.equal(inspect().survey.time,0)
 press('surveyPlay','surveySkip');advance(.05)
 assert.deepEqual(read().surveys[0].draft.play,[0])
 key('Digit2');key('Space');advance(.3);key('KeyH');key('KeyV');advance(.1)
 assert.ok(inspect().survey.clean);assert.equal(inspect().survey.eye,1)
 key('Escape');key('KeyE');advance(.04)
 const data=read()
 assert.equal(data.surveys[0].draft.play.length,2)
 const v=testRig({start:'#survey',save:data})
 v.advance(.02)
 assert.equal(v.inspect().survey.time,inspect().survey.time)
 v.key('KeyZ');v.advance(.03)
 assert.equal(v.inspect().survey.orders.length,1)
 v.key('KeyR');v.advance(.03);assert.equal(v.inspect().survey.orders.length,1)
 v.key('KeyR');v.advance(.03);assert.equal(v.inspect().survey.orders.length,0)
 v.key('Escape');assert.equal(v.location.hash,'#imager')
 assert.deepEqual([...u.errors,...v.errors],[])
})
test('survey medals, replay, imported orders and undo survive multiple independent assignments',()=>{
 const a=testRig({start:'#survey',save:{lang:'en'}})
 for(const [mode,path] of paths.entries()){
    route(a,mode)
    assert.deepEqual(a.read().surveys[mode].best,record(replay(mode,'',path)))
    assert.equal(a.inspect().survey.receipt,true)
    assert.match(a.get('content').textContent,/Full coverage/)
    a.press('surveyBest')
    if(!mode)a.press('surveySpeed','surveySpeed')
    a.advance(jobs[mode].seconds/4+.05,.096)
    assert.equal(a.inspect().survey.receipt,true)
    assert.equal(a.inspect().survey.review,true)
    assert.deepEqual(a.read().surveys[mode].best.play,path)
    a.press('surveyBack')
 }
 const state=a.read()
 assert.deepEqual(readLog(logFile(state)).profile.surveys,state.surveys)
 assert.deepEqual(restore({surveys:null}).surveys,defaults().surveys)
 assert.equal(state.active,false)
 assert.deepEqual(a.errors,[])
})
test('chapter five can request survey, resume the same flight and open a completed plate with its existing successor intact',()=>{
 const a=testRig({start:'#missions',save:{arm:{installed:['ai','cell']}}})
 const {press,advance,inspect,read,input,key,get}=a
 press('level:4','coastSurvey');advance(.04)
 assert.equal(inspect().survey.burst,7)
 route(a,0);press('surveyExit');advance(.04)
 assert.equal(inspect().view,'live')
 input('load',92);press('speed:3','runLive');advance(6.1)
 press('panels:12','runLive');advance(3.51)
 press('coastSurvey');advance(.03);press('surveyExit');advance(.02)
 assert.equal(read().live.time,55)
 press('runLive');advance(3)
 press('send');advance(2.6);press('runLive');advance(1)
 const end=read()
 assert.equal(end.cursor,5);assert.equal(end.surveys[0].best.stars,3)
 press('coastSurvey');advance(.05)
 assert.equal(inspect().survey.receipt,true)
 key('Escape');key('Escape');advance(.05)
 assert.equal(get('modal').dataset.type,'report')
 assert.deepEqual(read().map,end.map)
 assert.equal(read().cursor,5)
 press('firstSun');advance(.05)
 assert.equal(inspect().view,'sunrise')
 assert.deepEqual(a.errors,[])
})

test('the optical loupe can inspect previous sites and receipt crops without appending commands',()=>{
 const a=testRig({start:'#survey',save:{lang:'en'}})
 a.key('KeyL');a.key('ArrowRight')
 assert.match(a.get('content').textContent,/02\s+Bridge/)
 a.key('Escape');a.key('Digit1')
 route(a,0)
 const old=a.read()
 a.press('surveySelect:4')
 assert.match(a.get('content').textContent,/RX\s+\/\s+FINE/)
 a.key('ArrowLeft')
 assert.match(a.get('content').textContent,/02\s+Bridge/)
 a.key('Escape')
 assert.deepEqual(a.read().surveys,old.surveys)
 assert.deepEqual(a.errors,[])
})
