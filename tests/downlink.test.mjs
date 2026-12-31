import test from 'node:test'
import assert from 'node:assert/strict'
import {chassis,command,tick,advance,finished,rating,modes,dense,standard,pulse,
  error,linkRecord,Hz,resumeLink,status,frameSeconds,restoreLinks} from '../src/downlink.js'
import {passes,path,compass,unit,contact,dawnCross,shortest} from '../src/passes.js'
import {tapes,run} from '../tools/link-study.mjs'
import {testRig} from '../tools/test-rig.mjs'
import {linkSession,forecast} from '../src/link-actions.js'
import {linkFrame,linkShot,linkLayout,finderDelta,receiverGate} from '../src/link-optics.js'
import {restore,defaults} from '../src/profile.js'
import {replay} from '../src/survey.js'
import {rad} from '../src/flight.js'
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b)

test('ECHO elevation, azimuth, forecast and line of sight share the local coordinates',()=>{
 near(compass(0),180);near(compass(Math.PI*.5),90)
 near(shortest(359*rad),-rad)
 for(const [mode,list] of passes.entries()){
   const bands=forecast(mode,'')
   for(const [id,o] of list.entries()){
     const p=path(o,o.time)
     near(p.alt/rad,o.peak);near(p.az/rad,o.azimuth)
     const u=unit(p.az,p.alt)
     near(u[0],p.x/p.range);near(u[1],p.y/p.range);near(u[2],p.z/p.range)
     const target=finderDelta(p,p)
     near(target.u,0);near(target.v,0);assert.ok(!target.edge)
     assert.ok(finderDelta({...p,az:p.az+2.27,alt:.25},p).edge)
     assert.equal(bands[id][0].start,o.open)
     assert.equal(bands[id].at(-1).end,o.close)
     for(const band of bands[id]){
        for(let t=band.start+.25;t<band.end;t+=.5){
           const q=contact(o,t,dawnCross(mode))
           assert.ok(q.gate);assert.equal(band.grade,q.margin>=6?2:q.margin>=0?1:0)
        }
     }
   }
 }
})
test('every downlink has a complete stock tape, with servo limits and packet accounting enforced',()=>{
 for(const [mode,task] of modes.entries()){
    const safe=run(mode,tapes[mode][0],{verify:true}).summary
    assert.ok(safe.stars>=1)
    const {summary,servo}=run(mode,tapes[mode][2],{verify:true})
    assert.equal(summary.stars,3)
    assert.deepEqual(summary.tiles,task.packets)
    assert.deepEqual(servo.lostAt,[])
    assert.ok(servo.maxSettled<.1)
    for(const kit of ['cell','laser','cool'])assert.equal(run(mode,tapes[mode][2],{kit,verify:true}).summary.stars,3)
 }
})
test('interrupted frames are lost and a rate change takes effect on a frame boundary',()=>{
 const s=chassis()
 assert.ok(!command(s,pulse))
 while(s.rx<Hz)tick(s)
 assert.equal(s.total,0);assert.equal(s.channel,standard)
 assert.ok(command(s,dense))
 assert.equal(s.coding,standard);assert.equal(s.channel,dense)
 advance(s,s.tick+Hz*(frameSeconds-1))
 assert.equal(s.total,1);assert.equal(s.coding,dense)
 advance(s,s.tick+2*Hz)
 assert.ok(command(s,pulse));assert.ok(!command(s,pulse))
 assert.equal(s.used,1)
 command(s,1)
 assert.equal(s.lost,1);assert.equal(s.rx,0);assert.equal(s.total,1)
 assert.equal(s.lock,false)
 const record=linkRecord(s)
 assert.deepEqual(resumeLink(0,record),s)
 for(const row of [{...record,kit:'new'},{...record,tick:0},{...record,orders:[3]},
   {...record,orders:[7]},{...record,orders:[5,5]},{...record,orders:[1.3]},
   {...record,orders:Array(800).fill(0)},{...record,survey:{kit:'',play:[987]}}])
   assert.equal(resumeLink(0,row),null)
 assert.equal(restoreLinks([{best:{...record,total:1000,stars:3}}])[0].best,null)
 advance(s,s.end)
 const b=restoreLinks([{best:{...linkRecord(s),total:-200,tiles:[],stars:3}}])[0].best
 assert.equal(b.total,s.total);assert.equal(b.stars,rating(s).stars)
})
test('the aim and instrument view use the live lock and remain in frame across aspect ratios',()=>{
 const c=linkSession(defaults()).link
 for(const [w,h] of [[320,568],[375,812],[740,740],[980,780],[1024,720],[568,320],[1920,1080]]){
   const {room,dx,dy}=linkLayout(w,h)
   assert.ok(room>.25&&room<=1&&Math.abs(dx)<w*.32&&Math.abs(dy)<h*.22)
   for(const t of [1,11,23,59]){
     c.s=advance(chassis(),t*Hz)
     for(const finder of [true,false]){
        c.finder=finder
        const f=linkFrame(c,false)
        assert.equal(Boolean(f.kite),finder&&c.s.lock)
        const {pos,look,fov}=linkShot(f.echo,w,h)
        assert.ok(fov>0&&fov<155&&pos.distanceTo(look)>1)
        if(f.kite){
          const p=status(c.s)
          const dir=look.sub(pos).normalize()
          near(dir.x,p.x/p.range);near(dir.y,p.y/p.range)
          near(error(p.az,p.alt,p),0)
        }
     }
   }
 }
})
test('live receiver, best replay, rewind, timeline, pause, autosave and restore stay in sync',()=>{
 const rig=testRig({start:'#downlink',save:{lang:'en'}})
 const {inspect,read,advance,press,key,actions,location,get}=rig
 assert.ok(actions().includes('rxFinder'))
 assert.equal(inspect().echo.link.mode,0)
 assert.equal(inspect().echo.link.q.now,0)
 key('KeyD');key('Space');advance(5)
 key('KeyV')
 near(inspect().echo.link.q.now,20)
 assert.ok(inspect().echo.link.optic&&inspect().kite)
 press('help');advance(4);press('close')
 near(inspect().echo.link.q.now,20)
 key('Space');advance(4);near(inspect().echo.link.q.now,20)
 const again=testRig({start:'#downlink',save:read()})
 near(again.inspect().echo.link.q.now,20);again.advance(1)
 near(again.inspect().echo.link.q.now,20)
 key('KeyV');key('ArrowLeft');near(inspect().echo.link.q.now,10)
 key('Space');advance(12.5)
 key('Digit2');advance(27)
 assert.equal(read().links[0].best.stars,3)
 assert.equal(read().links[0].best.total,63)
 assert.ok(actions().includes('rxSave'))
 press('rxBest');advance(3)
 near(inspect().echo.link.q.now,12)
 press('rxLeaveBest');near(inspect().echo.link.q.now,0)
 press('rxMode:1','rxReset','rxRate','rxRun');advance(3)
 key('KeyR');assert.match(get('content').textContent,/Confirm reset/)
 key('KeyR');near(inspect().echo.link.q.now,0)
 press('rxExit');assert.equal(location.hash,'#echo')
 press('rxEnter:0');assert.equal(location.hash,'#downlink')
 assert.deepEqual(rig.errors,[])
})
test('a TIDE report transfers the actual ordered tiles, preserves the campaign and can be revisited',()=>{
 const a=testRig({start:'#survey',save:{lang:'zh'}})
 for(const k of [3,7,19,29]){
   if(k===29)a.press('surveyPlay')
   else a.press('surveySelect:'+Math.floor(k/4),'surveyDetail:'+(k>>1&1),'surveyPlay')
   a.advance(.06);a.key('KeyE');a.advance(.02)
 }
 assert.ok(a.actions().includes('surveyLink'))
 const saved=a.read().surveys
 a.press('surveyLink')
 assert.equal(a.location.hash,'#downlink')
 assert.match(a.text(),/测绘演练/)
 a.press('rxRun');a.advance(4);a.press('rxExit')
 assert.equal(a.location.hash,'#survey')
 assert.deepEqual(a.read().surveys,saved)
 assert.deepEqual(a.read().links[0].draft.survey.play,[3,7,19,29])
 const p=restore({...a.read(),surveys:[]})
 const c=linkSession(p,0).link
 assert.deepEqual(c.manifest.tiles,[[0,4],[1]])
 assert.equal(c.s.tick,16*Hz)
 assert.equal(finished(c.s),false)
})

test('the optical gate clears three deck sizes, alternate language and the short landscape panel',()=>{
 const s=linkSession(defaults(),2).link
 s.finder=true
 s.s=advance(s.s,25*Hz)
 const l=linkFrame(s,false).echo
 for(const [w,h,width,upper,lower] of [
    [320,568,320,94,234],[375,812,375,97,403],[740,740,740,94,368],
    [568,320,307,85,281],[1280,720,857,120,641],[320,568,320,94,312]
 ]){
   const rect={'.rxDeck':{left:width},'.rxView':{top:upper-33,bottom:upper},
    header:{top:upper-33},footer:{top:lower},'.rxView button:last-child':{right:width*.57}}
   const stage={querySelector:k=>({getBoundingClientRect:()=>rect[k]}),getBoundingClientRect:()=>({left:0,top:0})}
   const gate=receiverGate(stage,w,h),layout=linkLayout(w,h,false,gate)
   const x=w/2+layout.dx,y=h/2+layout.dy,r=layout.room*h*.5
   assert.ok(y-r>=upper+3&&y+r<=lower-3&&x>r&&x+r<width&&r>=65)
   const shot=linkShot(l,w,h,false,layout)
   assert.ok(Number.isFinite(shot.fov)&&shot.fov<150)
   assert.deepEqual(linkLayout(w,h,true,gate),{dx:0,dy:0,room:1})
 }
})
