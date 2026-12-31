import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {previewFrame,previewPose,sequence,chaptersAt,duration} from '../src/prologue.js'
import {flightRig} from '../src/rocket.js'
import {contact} from '../src/contact.js'
import {finale} from '../src/fleet.js'
import {testRig} from '../tools/test-rig.mjs'

const data=fs.readFileSync('public/models/aurora.glb')
const asset=(await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')).scene
const scene=new T.Scene(),stamp=new T.Texture()
const fly=flightRig(scene,asset,stamp,{plates:{coast:new T.Texture()}})
const meet=contact(scene,asset,stamp)
const constellation=finale(scene,{arrays:[{obj:{children:[new T.Mesh()]}}]},stamp)
const close=(a,b,eps=.00001)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b)
function pose(seconds,aspect){
 const d=previewFrame(seconds),mobile=aspect<=1.04
 const flight=fly(d,d.preview.elapsed,seconds,aspect,mobile)
 const dock=meet(d,seconds,aspect,mobile,false)
 const map=constellation(d,aspect)
 return previewPose(d,aspect,flight||dock||map)
}
test('all 1800 rehearsal frames use clear, finite camera booms and the low slider stays above the road',()=>{
 const seen=new Set()
 for(const a of [.37,375/812,9/16,1,4/3,16/9,2.33]){
   let prior=null,angle=0
   for(let n=0;n<duration*24;n++){
     const t=(n+.5)/24,d=previewFrame(t),key=d.preview.key
     const {pos,look,fov}=pose(t,a)
     seen.add(key)
     if(![...pos.toArray(),...look.toArray(),fov].every(Number.isFinite))assert.fail(key+' '+t)
     if(pos.distanceTo(look)<1.2)assert.fail('film gate '+key+' '+t)
     if(key==='rain'||key==='ignite')assert.ok(pos.y>-7.8)
     if(key==='rain')assert.ok(pos.y<-1.7)
     if(prior?.key===key){
       const yaw=look.clone().sub(pos).angleTo(prior.look.clone().sub(prior.pos))
       angle=Math.max(angle,yaw)
       assert.ok(yaw<.137,'unscheduled camera jump '+key+' '+a+' '+n+' '+yaw)
     }
     prior={key,pos,look}
   }
   assert.ok(angle>0)
 }
 assert.deepEqual([...seen],sequence.map(s=>s[1]))
})
test('seeking across all cuts is deterministic and never edits the current plan',()=>{
 const sample=t=>({state:previewFrame(t),camera:pose(t,16/9)})
 const keys=sequence.map(([n])=>n/24+.018)
 const frames=keys.map(t=>JSON.stringify(sample(t)))
 for(let i=keys.length-1;i>=0;i--){
   if(JSON.stringify(sample(keys[i]))!==frames[i])assert.fail(sequence[i][1]+' contains residual animation')
 }
 const hold=previewFrame(47.96),next=previewFrame(48.25)
 assert.equal(hold.berth.cargo,2);assert.equal(next.berth.move.fromBay,2)
 assert.ok(next.berth.move.from.every((v,i)=>v===hold.berth.plan[i]))
 assert.equal(next.berth.move.carry,1);assert.equal(next.berth.move.clock,0)
 assert.equal(next.berth.model.valid,true)
})
test('direct preview, transport keys, chapter jumps, media, devices and settings keep the current campaign intact',()=>{
 const u=testRig({start:'#flight',save:{cursor:3,active:true,marks:[3,3,3,0,0,0]}})
 const {inspect,key,press,advance,input,actions,read,hidden}=u
 const saved=JSON.stringify(read())
 const media=()=>u.media.find(m=>m.path.endsWith('/voyage.mp3'))
 assert.equal(inspect().preview.seconds,0)
 key('Space');advance(4)
 close(inspect().preview.seconds,4);close(media().currentTime,4)
 press('previewStep:1');advance(.5)
 close(inspect().preview.seconds,27);close(media().currentTime,27)
 press('settings');advance(.5)
 assert.ok(media().paused);press('close')
 hidden(true);advance(2);hidden(false);advance(1)
 close(inspect().preview.seconds,28)
 key('KeyH');assert.deepEqual(actions(),['previewClean'])
 key('Escape');assert.ok(actions().includes('previewChoose'))
 key('Space')
 for(const t of chaptersAt){
   input('previewClock',Math.round(100*t));advance(.1)
   close(inspect().preview.seconds,t,.006)
 }
 input('previewClock',7300)
 key('Space');advance(2.12)
 close(inspect().preview.seconds,75)
 assert.ok(media().paused)
 key('Space');advance(.2);close(inspect().preview.seconds,.2)
 key('ArrowRight');advance(.2);assert.equal(inspect().preview.key,'rain')
 key('ArrowLeft');advance(.2);assert.equal(inspect().preview.key,'lock')
 assert.equal(JSON.stringify(read()),saved)
 press('start');assert.equal(inspect().view,'arm')
 assert.equal(read().cursor,3);assert.equal(u.location.hash,'#grapple')
 assert.deepEqual(u.errors,[])
})
test('menu route, subtitle localization, reduced-motion entry and subsequent level selection',()=>{
 const u=testRig({start:'',save:{lang:'en',reduce:true}})
 u.press('chapters','preview');u.advance(1)
 assert.equal(u.location.hash,'#flight')
 assert.equal(u.inspect().preview.seconds,0)
 assert.match(u.text(),/Prologue/)
 u.press('previewPlay');u.advance(.4)
 assert.ok(u.inspect().preview.seconds>0)
 u.press('previewChoose');u.advance(1)
 close(u.inspect().preview.seconds,.4)
 u.press('level:2')
 assert.equal(u.inspect().view,'deploy')
 assert.deepEqual(u.errors,[])
})
