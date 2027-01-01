import {cupolaSession,consoleTelemetry} from './cupola-shot.js'
import {saveDesk} from './saves.js'
import {presets,frames} from './portraits.js'
import {tabRoutes,inLog} from './journal.js'
import {sameHull} from './watch.js'
import {linkControl,linkSession} from './link-actions.js'
import {linkFrame} from './link-optics.js'
import {downloadLink} from './link-plate.js'
import {groupSession} from './group-play.js'
import {primeControl,primeSession} from './prime-actions.js'
import {primeScene} from './prime-shots.js'
import {trimControl,trimSession} from './trim-actions.js'
import {trimScene} from './trim-shots.js'
import {zeroSession,zeroControl,zeroScene} from './zero-actions.js'
import {relaySession,relayScene,relayControl} from './relay-actions.js'
import {kiteControl,kiteSession,tangentSession,vernierSession,limenSession,ternSession,plateSession,kiteFrame,relayCuts} from './kite-actions.js'
import {surveySession,surveyControl,surveyFrame,recentSurvey} from './survey-actions.js'
import {downloadPlate} from './survey-plate.js'
import {arraySession,arrayControl,arrayFrame} from './array-actions.js'
import {thermalControl,loopSession,loopFrame} from './thermal-actions.js'
import {cabinetControl,coldSession,rackFrame} from './cold-actions.js'
import {sequenceIndex} from './prologue.js'
import {currentFilm,startFilm,receiverWait} from './reels.js'
import {recovery} from './recovery.js'
import {dockControl,dockSession} from './berth-actions.js'
import {dispatchState,zones,stationSpec,plan,balanced,invest,sameKit,changeOrder,commit,starsEarned} from './dispatch.js'
import {recordControl,saveFlight,reviewFlight,moveFlight,seekFlight,runFlight} from './recorder.js'
import {mote,commandMote,motePhase,lastStage,serviceTimes} from './mote.js'
import {guide,advancePilot} from './mote-assist.js'
import {handoff,steer,aimHead,advanceOptics} from './handoff.js'
import {blackStart,command,advanceBus,skipToLight} from './blackstart.js'
import {dawnActuators} from './horizon.js'
import {dawnCameras,meridianTracks} from './shots.js'
import {shots,endTime} from './fleet.js'
import {approach,dockRead,pulse,retryDock} from './rendezvous.js'
import {director} from './director.js'
import {sound} from './sound.js'
import {screen} from './screens.js'
import {storyHash,storyControl} from './until-actions.js'
import {journey} from './until.js'
import {prepareRecord} from './until-card.js'
import {storyFrame,applyWatch} from './until-scene.js'
import {flightStore,chapters,init,mod} from './profile.js'
import {bound,round,parts,geometry,armState,aligned,nextArm,launchState,burn,latch,repeatBurn,flightData,advance,telemetry,verdict,topology,networkState,sites,designStats,blueprints} from './flight.js'
import {ico,btn,number as num} from './glyph.js'
import {levelRoot} from './texture-levels.js'
import {sample} from './physics.js'
import {newSlide,strokeStep,change as setDrive,catchLoad,latchTime,seated} from './seating.js'
import {logMessage} from './seating-ui.js'

const $=s=>document.getElementById(s)
const cardArt=document.querySelector('.bootPhoto')
if(window.orbitAssets){
   const root=document.documentElement.style
   root.setProperty('--daybreak','url("'+window.orbitAssets['01-daybreak.png']+'")')
   root.setProperty('--bay','url("'+window.orbitAssets['25-tidal-delta.png']+'")')
}else document.documentElement.style.setProperty('--bay-preview','url("'+levelRoot+'bay.webp")')
const store=flightStore()
const p=store.profile
import {studies,poseFor,studyIndex,plateValues} from './exhibit.js'
const bootPath=location.hash
let openingPlate=studyIndex(bootPath),earlyRoute=false
const twinGate=window.matchMedia?.('(max-aspect-ratio: 5/8) and (min-height: 560px)')
twinGate?.addEventListener('change',()=>{
 if(u.view==='exhibit'){
    u.paired=twinGate.matches&&u.split===50
    draw()
 }
})
const firstDeck=location.hash==='#mimo'
const firstPatrol=firstDeck||location.hash==='#mote'
const firstRack=location.hash==='#rack'
const firstLoop=location.hash==='#thermal'
const firstSail=location.hash==='#array'
const firstLink=location.hash==='#downlink'
const firstEcho=firstLink||location.hash==='#echo'
const firstGroup=location.hash==='#formation'
const firstZero=location.hash==='#zero'
const firstRelay=location.hash==='#relay'
const firstPrime=location.hash==='#prime'
const firstTrim=location.hash==='#trim'
const firstPlate=location.hash==='#palisade'
const firstTern=location.hash==='#tern'
const firstLimen=location.hash==='#limen'
const firstVernier=location.hash==='#vernier'
const firstTangent=location.hash==='#tangent'
import {expedition,newDesk} from './far-actions.js'
import {farClean} from './far-ui.js'
import {downloadCard} from './far-card.js'
const firstShore=/^#farshore(?:-([1-3]))?$/.exec(location.hash)
import {craneControl,craneSession,craneView} from './gantry-actions.js'
const requestedCrane=/^#hoist-([1-3])$/.exec(location.hash)
import {nodeSession} from './seed-console.js'
const requestedSeed=/^#seed(?:-([1-3]))?$/.exec(location.hash)
import {spacer} from './bolt-actions.js'
const requestEva=/^#(?:eva|bolt-([1-3]))$/.exec(location.hash)
import {roofSession} from './rail-actions.js'
const requestRoof=/^#(?:rail|scan-([1-3]))$/.exec(location.hash)
const firstCrane=!!requestEva||!!requestRoof||!!requestedCrane||!!requestedSeed||location.hash==='#gantry'
const firstWindow=location.hash==='#cupola'
const firstKite=firstWindow||firstPrime||firstPlate||firstTrim||firstTern||firstLimen||firstZero||firstVernier||firstRelay||firstTangent||firstGroup||firstEcho||location.hash==='#kite'
const firstSurvey=location.hash==='#survey'
const firstEye=firstSurvey||location.hash==='#imager'
const firstMeridian=location.hash==='#meridian'
const first=firstMeridian||firstKite||firstEye||firstSail||firstLoop||firstPatrol||firstRack||location.hash==='#sunrise'
const firstBerth=location.hash==='#shipyard'
const firstFilm=startFilm(location.hash)
let openingGrip=location.hash==='#grapple'
let openingPage=inLog(location.hash)
const firstStory=location.hash===storyHash
const u={until:firstStory?journey(p.until):null,fr:newDesk(p),hoist:requestEva?spacer(p,requestEva[1]?+requestEva[1]-1:-1):requestRoof?roofSession(p,requestRoof[1]?+requestRoof[1]-1:-1):requestedSeed?nodeSession(requestedSeed[1]?+requestedSeed[1]-1:-1):firstCrane?craneSession():null,plate:null,split:50,logPage:0,preview:{time:0,play:false,clean:false,name:firstFilm||'preview'},build:dockSession(),dawn:{returnTo:null,reel:false,kite:firstWindow?cupolaSession():firstPrime?primeSession(p):firstPlate?plateSession():firstTrim?trimSession(p):firstTern?ternSession():firstLimen?limenSession():firstZero?zeroSession(p):firstVernier?vernierSession():firstRelay?relaySession(p):firstTangent?tangentSession():firstLink?linkSession(p):firstGroup?groupSession(p):firstKite?kiteSession(firstEcho):null,survey:firstSurvey?surveySession(p):null,sail:firstSail?arraySession():null,thermo:firstLoop?loopSession():null,cold:firstRack?coldSession():null,review:null,patrol:firstPatrol?{...mote(),deck:firstDeck}:null,pair:null,run:null,region:0,phase:firstMeridian?.738:.805,play:false,started:false,clean:false},mode:0,pickMode:0,relay:-1,station:-1,transfer:null,film:0,view:firstStory?'until':firstShore?'farshore':firstCrane?'gantry':firstFilm?'preview':first?'sunrise':firstBerth?'berth':'home',focus:firstMeridian?'meridian':firstKite?'wide':firstEye?'imager':firstSail?'solar':firstLoop?'thermal':first?'vista':'overview',dark:false,light:0,slot:0,index:0,modal:'',ready:false,
  stats:false,armEye:0,ground:true,launchView:0,photo:false,photoLight:1,photoPhase:.805,lensOpen:true,result:null,stored:true,
  lab:{time:0,go:false,wings:12,load:100,panels:12}}
const t=(zh,en)=>p.lang==='zh'?zh:en
const sfx=sound(()=>p)
const ui=screen(p,u,t)
let scene,refresh=0,last=performance.now(),toastTimer,finish=0,dragging=null
function saveWarning(){
  if(!u.ready||u.stored)return
  if(u.conflict)toast(t('另一窗口更新了进度。请先导出本页存档，再刷新。','Progress changed in another tab. Export this run before reloading.'),6200)
  else toast(t('自动保存失败。关闭前请到设置 → 存档管理导出文件。','Autosave failed. Before closing, export this run in Settings → Saved games.'),6200)
}
const persist=()=>{
  const previous=u.stored,conflict=u.conflict
  u.stored=store.write()
  u.conflict=store.conflict
  if(previous||u.conflict!==conflict)saveWarning()
}
const guard=recovery($('recovery'),t,()=>{
  dragging=null
  persist()
  sfx.pause(true)
},()=>{
  last=performance.now()
  if(hardwareWait)hardwareStatus(hardwareWait)
  pauseAudio()
  dawnAudio()
},()=>{
  scene?.dispose()
  scene=null
  p.quality=0
  startDisplay()
})
const files=saveDesk(p,u,t,{show,toast,store,resume(){
  Object.assign(u.build,dockSession())
  navigate('home')
}})
const route=expedition(p,u,t,{draw,redraw:()=>update('content',ui.content()),fit:()=>scene?.fit(true),persist,toast,
  fragment:replaceFragment,sound:name=>sfx.fire(name),action:act,open:()=>navigate('farshore'),leave:()=>navigate('home'),
  stop:()=>{sfx.follow(null);sfx.stop()},music:name=>sfx.theme(name),download:r=>downloadCard(p,u,r,t,scene).then(
    ()=>toast(t('航程纪念票已生成','Flight card ready')),()=>toast(t('生成失败，请重试','Could not save the card')))})
const hauler=craneControl(p,u,{draw,fit:()=>scene?.fit(true),persist,redraw:()=>update('content',ui.content()),
  fragment:replaceFragment,sound:name=>sfx.fire(name),action:act,
  open:()=>navigate('gantry'),leave:()=>navigate('home')})
if(requestedCrane){
 const mode=+requestedCrane[1]-1
 u.hoist=craneSession(mode)
 const current=p.craneWork[mode]
 if(current)u.hoist.s=playCrane(current)||u.hoist.s
}
import {playCrane} from './gantry.js'
const story=storyControl(p,u,{draw,navigate,persist,startClock:()=>{last=performance.now()},action:id=>act(id),fit:()=>scene?.fit(true),
  redraw:()=>update('content',ui.content()),sound:name=>sfx.fire(name),theme:name=>sfx.theme(name)})
const shipyard=dockControl(p,u,t,{draw,show,close,persist,toast,fit:now=>scene?.fit(now),
  sound:name=>sfx.fire(name),hud,navigate})
const links=linkControl(p,u,{draw,fit:()=>scene?.fit(true),persist,redraw:()=>update('content',ui.dawnPanel()),
  fragment:replaceFragment,sound:name=>sfx.fire(name),
  theme:()=>{sfx.follow(null);sfx.theme('eclipse')},
  open:()=>{u.dawn.phase=.805;u.dawn.started=false;navigate('sunrise','wide')},
  savePlate:c=>downloadLink(c,t).catch(()=>toast(t('导出未完成，请重试','Export interrupted. Retry.')))})
const primes=primeControl(p,u,{draw,fit:()=>scene?.fit(true),persist,redraw:()=>update('content',ui.dawnPanel()),
  fragment:replaceFragment,sound:name=>sfx.fire(name),
  theme:()=>{sfx.follow(null);sfx.theme('eclipse')},
  open:()=>{u.dawn.phase=.598;u.dawn.started=false;navigate('sunrise','wide')}})
const trims=trimControl(p,u,{draw,fit:()=>scene?.fit(true),persist,redraw:()=>update('content',ui.dawnPanel()),
  fragment:replaceFragment,sound:name=>sfx.fire(name),
  theme:()=>{sfx.follow(null);sfx.theme('eclipse')},
  open:()=>{u.dawn.phase=.46;u.dawn.started=false;navigate('sunrise','wide')}})
const zeros=zeroControl(p,u,{draw,fit:()=>scene?.fit(true),persist,redraw:()=>update('content',ui.dawnPanel()),
  fragment:replaceFragment,sound:name=>sfx.fire(name),
  theme:()=>{sfx.follow(null);sfx.theme('eclipse')},
  open:()=>{u.dawn.phase=.805;u.dawn.started=false;navigate('sunrise','wide')}})
const relays=relayControl(p,u,{draw,fit:()=>scene?.fit(true),persist,redraw:()=>update('content',ui.dawnPanel()),
  fragment:replaceFragment,sound:name=>sfx.fire(name),bridge:links.bridge,
  theme:()=>{sfx.follow(null);sfx.theme('eclipse')},
  open:()=>{u.dawn.phase=.805;u.dawn.started=false;navigate('sunrise','wide')}})
const birds=kiteControl(p,u,{draw,fit:()=>scene?.fit(true),redraw:()=>update('content',ui.dawnPanel()),
   fragment:replaceFragment,audio:dawnAudio,sound:name=>sfx.fire(name),leave:view=>{
     if(view==='finale'){navigate('home');show(view)}else navigate(view)
   }})
const tides=surveyControl(p,u,{draw,persist,redraw:()=>update('content',ui.dawnPanel()),back:()=>{
     const report=u.dawn.coastReport
     navigate('live')
     if(report){u.result=report;show('report')}
   },
   saveMap:s=>downloadPlate(s,t).catch(()=>toast(t('导出未完成，请重试','Export interrupted. Retry.'))),
   fit:()=>scene?.fit(true),sound:name=>sfx.fire(name)})
const rollout=arrayControl(p,u,{draw,persist,redraw:()=>update('content',ui.dawnPanel()),
  fit:()=>scene?.fit(true),sound:name=>sfx.fire(name)})
const circulation=thermalControl(p,u,{draw,persist,redraw:()=>update('content',ui.dawnPanel()),
  fit:()=>scene?.fit(true),sound:name=>sfx.fire(name)})
const cabinet=cabinetControl(p,u,{draw,persist,redraw:()=>update('content',ui.dawnPanel()),
  fit:()=>scene?.fit(true),sound:name=>sfx.fire(name)})
function read(){
  const view=u.view
  if(view==='exhibit')return {...u.plate,stats:u.stats,quality:p.quality}
  const d={view,film:u.film,focus:u.focus,day:u.dark?0:1,load:100,failed:false,panels:12,
    stats:u.stats,quality:p.quality,reduce:p.reduce,freeze:guard.active||!!u.modal||u.photo,arm:p.arm,rendezvous:p.rendezvous,map:p.map,launch:p.launch,launchView:u.launchView,
    racks:['ai',mod(p)||'cell','cool']}
  switch(view){
    case 'until':return storyFrame(u.until,d)
    case 'preview':return currentFilm(u).frame(u.preview.time,d)
    case 'farshore':Object.assign(d,route.frame());break
    case 'gantry':Object.assign(d,craneView(u.hoist,p.reduce,u.photo,u.photoPhase,u.photo?u.lens?.tilt??0:0));break
    case 'berth':shipyard.observe(d);break
    case 'ops':{
      const s=p.shifts[u.mode]
      if(u.station<0){
        d.view='map';d.map=s.grid;d.dispatch=s
        d.pulse=u.transfer?bound(u.transfer.time/u.transfer.span):0
      }else{
        const spec=stationSpec(s,u.station)
        Object.assign(d,spec.model,{view:'outpost',slot:u.slot,load:s.orders[u.station]*20})
      }
      break
    }
    case 'film':d.racks=['ai',mod(p)||'cell',''];break
    case 'home':d.day=[1,0,.62][u.light];d.phase=[.899,.039,.548][u.light];d.tilt=5.7;d.shade=69;break
    case 'sunrise':
      d.phase=u.photo?u.photoPhase:u.dawn.review?motePhase(u.dawn.review.sample):u.dawn.phase
      d.day=d.phase>.68?1:d.phase<.4?0:.58
      if(u.focus==='meridian'&&!u.dawn.kite&&!u.dawn.reel)d.meridian=u.dawn.region
      d.reel=u.dawn.reel
      d.play=u.dawn.play
      d.restart=u.dawn.run
      d.handoff=u.dawn.pair
      d.mote=u.dawn.review?.sample??u.dawn.patrol
      if(u.dawn.cold)d.cold=rackFrame(u.dawn.cold)
      if(d.restart){
        d.transmitting=d.restart.sending
        d.load=d.restart.power*100/36
        if(u.dawn.skiff&&!u.dawn.outside)d.cupola={camera:6,frame:1+d.phase*719,
           rail:false,clean:false,reduce:p.reduce,shade:0,telemetry:consoleTelemetry(d.restart)}
      }
      if(u.dawn.kite?.link)Object.assign(d,linkFrame(u.dawn.kite.link,p.reduce))
      else if(u.dawn.kite?.prime)Object.assign(d,primeScene(u.dawn.kite,p.reduce))
      else if(u.dawn.kite?.trim)Object.assign(d,trimScene(u.dawn.kite,p.reduce))
      else if(u.dawn.kite?.zero)Object.assign(d,zeroScene(u.dawn.kite))
      else if(u.dawn.kite?.relay)Object.assign(d,relayScene(u.dawn.kite))
      else if(u.dawn.kite)Object.assign(d,kiteFrame(u.dawn.kite,p.reduce,u.photo,u.photoPhase,u.lens?.tilt??0,u.preset))
      else if(u.dawn.survey)Object.assign(d,surveyFrame(u.dawn.survey))
      else if(u.dawn.sail)Object.assign(d,arrayFrame(u.dawn.sail))
      else if(u.dawn.thermo)Object.assign(d,loopFrame(u.dawn.thermo,p.reduce))
      else Object.assign(d,dawnActuators(d.phase))
      break
    case 'rendezvous':
      d.extension=d.extensionFin=0;d.racks=[]
      d.tracking=u.focus==='tracking'
      break
    case 'deploy':{
      let s=p.deploy
      d.racks=[]
      d.extension=s.pv;d.extensionFin=s.fin
      d.bus=s.yaw-25;d.tilt=s.roll;d.shade=s.shade
      break
    }
    case 'arm':d.racks=p.arm.installed;d.armEye=u.armEye;break
    case 'live':{
      const s=p.live
      d.bus=s.orientation.yaw-25;d.tilt=s.orientation.roll;d.shade=s.orientation.shade
      d.failed=true;d.load=s.load;d.panels=s.panels
      d.orbitTime=s.time;d.ground=u.ground;d.transmitting=telemetry(s).link
      d.day=telemetry(s).day?1:0;d.racks=['ai',s.mod,'']
      break
    }
    case 'lab':{
      const a=u.lab
      d.bus=0;d.tilt=0;d.shade=90
      d.load=a.load;d.panels=a.panels;d.failed=a.wings===12;d.single=a.wings===13
      d.day=a.time?sample(a,a.time).day:u.dark?0:1
      break
    }
    case 'yard':d.slot=u.slot;d.load=p.yard.it;d.wings=p.yard.wings;d.fins=p.yard.fins;d.racks=p.yard.racks;break
  }
  if(u.until&&!u.photo&&(d.mote||d.eva))return applyWatch(u.until,d,d.eva?u.hoist.task.tick/60:0)
  if(u.photo)d.day=u.photoLight
  return d
}
function toast(text,ms=2600){
  $('toast').textContent=text
  $('toast').classList.add('show')
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('toast').classList.remove('show'),ms)
}
// Patch just text and changed attributes. Native range controls retain pointer
// capture across live telemetry updates, and buttons keep keyboard focus.
const stencil=document.createElement('template')
function sync(node,target){
  if(node.nodeType===3){if(node.data!==target.data)node.data=target.data;return}
  if(node.nodeType===1){
    for(const a of Array.from(node.attributes))if(!target.hasAttribute(a.name))node.removeAttribute(a.name)
    for(const a of target.attributes)if(node.getAttribute(a.name)!==a.value)node.setAttribute(a.name,a.value)
    if(node.nodeName==='INPUT'&&node.value!==target.value)node.value=target.value
  }
  const a=node.childNodes,b=target.childNodes
  for(let i=0;i<b.length;i++){
    if(!a[i])node.append(b[i].cloneNode(true))
    else if(a[i].nodeName!==b[i].nodeName)node.replaceChild(b[i].cloneNode(true),a[i])
    else sync(a[i],b[i])
  }
  while(node.childNodes.length>b.length)node.lastChild.remove()
}
function update(id,html){
  const el=$(id)
  if(!el)return
  stencil.innerHTML=html
  const c=stencil.content
  const a=el.childNodes,b=c.childNodes
  for(let i=0;i<b.length;i++){
    if(!a[i])el.append(b[i].cloneNode(true))
    else if(a[i].nodeName!==b[i].nodeName)el.replaceChild(b[i].cloneNode(true),a[i])
    else sync(a[i],b[i])
  }
  while(el.childNodes.length>b.length)el.lastChild.remove()
}
function hud(){
  if(u.photo||u.view==='exhibit'||u.view==='until')return
  update('console',ui.panel())
  update('telemetry',ui.telemetryLabel())
}
let beforeQuestion=null
function focusQuestion(){
  const ask=document.querySelector('.fsAsk')
  if(ask){
    if(!ask.contains(document.activeElement)){
      beforeQuestion=document.activeElement
      ask.querySelector('[data-go="farCancel"]')?.focus({preventScroll:true})
    }
  }else if(beforeQuestion){
    if(beforeQuestion.isConnected)beforeQuestion.focus?.({preventScroll:true})
    beforeQuestion=null
  }
}
function draw(aim=false){
  const localeChanged=!!(u.view==='farshore'||u.dawn.kite?.link||u.dawn.kite?.relay||u.dawn.kite?.zero||u.dawn.kite?.trim||u.dawn.kite?.prime)&&document.documentElement.lang!==(p.lang==='zh'?'zh-CN':'en')
  document.documentElement.lang=p.lang==='zh'?'zh-CN':'en'
  const matChanged=(document.body.dataset.view==='exhibit')!==(u.view==='exhibit')
  document.body.dataset.view=u.view
  document.body.classList.toggle('twins',u.view==='exhibit'&&!!u.paired)
  document.body.classList.toggle('transferring',!!u.transfer)
  document.body.classList.toggle('outpost',u.view==='ops'&&u.station>=0)
  document.body.classList.toggle('photography',u.photo)
  document.body.classList.toggle('yardFilm',u.view==='berth'&&u.build.film&&!u.photo)
  document.body.classList.toggle('dawnClean',(u.view==='farshore'&&farClean(u.fr)||u.view==='gantry'&&u.hoist.clean||u.view==='preview'&&u.preview.clean||u.view==='sunrise'&&(u.dawn.clean||u.dawn.kite?.clean||u.dawn.review?.clean||u.dawn.cold?.clean||u.dawn.thermo?.clean||u.dawn.sail?.clean||u.dawn.survey?.clean)||u.view==='berth'&&u.build.film&&u.build.clean)&&!u.photo)
  document.body.classList.toggle('reduced',p.reduce)
  if(u.view==='exhibit'){
    for(const id of ['nav','foot','modeltools','labels','telemetry'])update(id,'')
    update('content',ui.exhibit())
    if(matChanged)scene?.resize()
    else if(aim)scene?.fit(true)
    return
  }
  update('nav',ui.nav())
  update('content',ui.content())
  update('foot',ui.foot())
  update('modeltools',ui.tools())
  update('labels',ui.labels())
  update('telemetry',ui.telemetryLabel())
  if(u.modal)update('modal',ui.modal(u.modal))
  if(u.view==='farshore'||beforeQuestion)focusQuestion()
  if(matChanged)scene?.resize()
  else if(aim||localeChanged)scene?.fit()
}
let lastTouch=0
function showReelTools(){
  lastTouch=performance.now()
  document.body.classList.remove('reelIdle')
}
function releaseCamera(){
  if(hardwareWait)return
  if(u.view==='farshore')return route.manual()
  if(u.view==='gantry')return hauler.manual()
  if(u.view==='berth'&&u.build.film){
    u.build.tracking=false;showReelTools();draw();return
  }
  if(u.dawn.kite?.prime)return primes.manual()
  if(u.dawn.kite?.trim)return trims.manual()
  if(u.dawn.kite?.link)return links.manual()
  if(u.dawn.kite)return birds.manual()
  if(!u.dawn.reel)return
  u.dawn.reel=false;showReelTools()
  draw()
}
function dawnAudio(){
  if(u.view==='preview')return sfx.follow(u.preview.time,u.preview.play&&!receiverWait(u),1,currentFilm(u).track)
  if(u.view==='berth'&&u.build.film)return sfx.follow(u.build.clock,u.build.play&&!u.photo)
  if(u.view!=='sunrise')return
  if(u.dawn.kite?.link||u.dawn.kite?.relay||u.dawn.kite?.zero||u.dawn.kite?.trim||u.dawn.kite?.prime)return sfx.follow(null)
  if(u.dawn.kite){
    const k=u.dawn.kite
    return k.started?sfx.follow((k.frame-1)/24,k.play&&!u.photo,k.rate,k.ground?'return':'dawn'):sfx.follow(null)
  }
  if(u.dawn.survey||u.dawn.sail||u.dawn.thermo||u.dawn.cold||u.dawn.pair||u.dawn.patrol)return sfx.follow(null)
  const {run,started,phase,play}=u.dawn
  if(run&&!run.result&&(run.go||run.seconds>0))sfx.follow(run.seconds,run.go&&!u.photo,run.rate)
  else if(!run&&started)sfx.follow(phase*30,play&&!u.photo)
  else sfx.follow(null)
}
function pauseAudio(){
  sfx.pause(!!hardwareWait||guard.active||document.hidden||u.modal==='pause'||Boolean(u.modal&&['until','preview','film','launch','sunrise','berth','gantry','farshore'].includes(u.view)&&!['report','finale'].includes(u.modal)))
}
function replaceFragment(fragment){
  if(location.hash===fragment)return
  try{history.replaceState({},'',location.pathname+location.search+fragment)}catch{}
}
function browseLog(page,keyboard=false){
  if(!tabRoutes[page])return
  u.logPage=page
  if(u.view==='home')replaceFragment(tabRoutes[page])
  show('chapters')
  if(keyboard)$('modal').querySelector('.logNav .current')?.focus({preventScroll:true})
}
function showEntry(el){
  if(u.modal!=='chapters')return
  const row=el?.closest('.logRecord'),cover=$('logCover')
  if(!row||!cover||row.dataset.row===cover.dataset.row)return
  $('logList').querySelector('.viewing')?.classList.remove('viewing')
  row.classList.add('viewing')
  cover.dataset.row=row.dataset.row
  update('logCover',ui.logCover(+row.dataset.row))
}
function close(){
  if(u.modal==='postcard')u.card=null
  if(inLog(location.hash)>=0)replaceFragment('')
  if((u.modal==='report'||u.modal==='finale')&&u.result){
    if(u.result.win)return navigate('home')
    u.result=null
  }
  if(u.modal==='vault')u.box=null
  u.modal=''
  $('modal').close()
  last=performance.now()
  pauseAudio()
  dawnAudio()
}
function show(name){
  if(name!=='chapters'&&inLog(location.hash)>=0)replaceFragment('')
  if(name!=='vault')u.box=null
  u.modal=name
  const el=$('modal')
  el.dataset.type=name
  el.scrollTop=0
  el.innerHTML=ui.modal(name)
  if(!el.open)el.showModal()
  pauseAudio()
  el.querySelector('button')?.focus({preventScroll:true})
}
function shareFlight(){
  if(u.modal||u.view!=='until'||u.until?.stage!=='report'||u.until.confirm)return
  u.card=null
  show('postcard')
  const card=$('orbitalCard')
  prepareRecord(card,p.until,p.lang,cardArt).then(blob=>{
    if(!blob||!card.isConnected||u.modal!=='postcard')return
    u.card=blob
    card.removeAttribute('hidden')
    $('cardWait').hidden=true
    $('saveFlightCard').disabled=false
    $('saveFlightCard').focus({preventScroll:true})
  }).catch(()=>{
    if(card.isConnected)$('cardWait').textContent=t('无法生成飞行卡。关闭后重试。','Could not print the card. Close and try again.')
  })
}
function saveFlightCard(){
  if(u.modal!=='postcard'||!u.card)return
  const anchor=document.createElement('a'),url=URL.createObjectURL(u.card)
  anchor.download='UMBRA-35-Until-Sunrise-'+p.lang+'.png'
  anchor.href=url
  anchor.click()
  setTimeout(()=>URL.revokeObjectURL(url),45000)
}
function watchStudy(i){
  if(!studies[i]||!u.ready||document.body.classList.contains('flat'))return
  u.index=i;u.plate=poseFor(i)
  if(u.view!=='exhibit'){u.split=50;u.paired=!!twinGate?.matches;navigate('exhibit')}
  else draw(true)
  replaceFragment('#compare-'+(i+1))
}
function wipe(value){
  const rect=$('proof'),thumb=$('proofWipe')
  if(!rect||!thumb||u.view!=='exhibit')return
  if(u.paired||value===-1&&twinGate?.matches){
    u.paired=value===-1;u.split=u.paired?50:value
    draw()
    return
  }
  const next=bound(Math.round(value),0,100)
  if(!Number.isFinite(next)||next===u.split)return
  u.split=next
  const {zone,value:spoken}=plateValues(next,t)
  rect.style.setProperty('--split',next+'%')
  rect.dataset.side=zone
  rect.dataset.edge=next<24?'left':next>76?'right':''
  thumb.setAttribute('aria-valuenow',next)
  thumb.setAttribute('aria-valuetext',spoken)
  for(const [i,b] of Array.from(rect.querySelectorAll('.proofMode button')).entries())b.setAttribute('aria-pressed',['art','both','pair','live'][i]===zone?'true':'false')
}
let divider=null
document.addEventListener('pointerdown',e=>{
  if(hardwareWait||guard.active||u.view!=='exhibit'||e.button!==0||e.isPrimary===false)return
  const handle=e.target.closest?.('#proofWipe')
  if(!handle)return
  const box=handle.parentNode.getBoundingClientRect()
  divider={id:e.pointerId,x:e.clientX,value:u.split,width:box.width}
  handle.setPointerCapture(e.pointerId)
})
document.addEventListener('pointermove',e=>{
  if(divider&&divider.id===e.pointerId&&!guard.active)wipe(divider.value+(e.clientX-divider.x)*100/divider.width)
})
document.addEventListener('lostpointercapture',e=>{if(divider?.id===e.pointerId)divider=null})
function navigate(view,focus='overview',storySource=null){
  if(u.view==='farshore'&&view!=='farshore'){
    if(u.modal!=='vault')route.save()
    u.fr=newDesk(p);sfx.stop();replaceFragment('')
  }
  if(u.view==='gantry'&&view!=='gantry'){
    if(u.modal!=='vault')hauler.stash()
    u.hoist=null;replaceFragment('')
  }
  if(u.view==='sunrise'&&u.dawn.kite?.prime&&u.modal!=='vault')primes.stash()
  if(u.view==='sunrise'&&u.dawn.kite?.trim&&u.modal!=='vault')trims.stash()
  if(u.view==='sunrise'&&u.dawn.kite?.zero&&u.modal!=='vault')zeros.stash()
  if(u.view==='arm'&&p.arm.slide)p.arm.slide.go=false
  u.armEye=view==='arm'&&p.arm.slide?2:0
  if(u.view==='berth'&&view!=='berth'){shipyard.reset();showReelTools()}
  if(u.view==='launch'&&view!=='launch')sfx.stop()
  if(u.view==='sunrise'||u.view==='preview'){sfx.follow(null);showReelTools()}
  if(['launch','live','rendezvous'].includes(u.view)&&view!==u.view)p[u.view].go=false
  if(u.photo){putAway();u.photo=false;scene?.photo(false)}
  u.result=null
  finish=0
  if(u.modal)close()
  u.station=-1;u.transfer=null
  u.dawn.returnTo=null;u.dawn.coastReport=null;u.dawn.skiff=null;u.dawn.outside=false;u.dawn.reel=false;u.dawn.play=false;u.dawn.clean=false;u.dawn.kite=u.dawn.survey=u.dawn.sail=u.dawn.thermo=u.dawn.cold=u.dawn.run=u.dawn.pair=u.dawn.review=u.dawn.patrol=u.dawn.saved=null
  divider=null
  if(view!=='exhibit')u.plate=null
  if(studyIndex(location.hash)>=0||inLog(location.hash)>=0||['arm','preview','sunrise','berth'].includes(view)||['#cupola','#meridian','#prime','#palisade','#trim','#tern','#limen','#zero','#vernier','#relay','#tangent','#formation','#downlink','#echo','#kite','#survey','#imager','#grapple','#flight','#inspection','#return','#sunrise','#shipyard','#mote','#mimo','#rack','#thermal','#array'].includes(location.hash)){
    try{history.replaceState({},'',location.pathname+location.search+(view==='arm'?'#grapple':view==='sunrise'?focus==='meridian'?'#meridian':focus==='imager'?'#imager':'#sunrise':view==='berth'?'#shipyard':view==='preview'?currentFilm(u).hash:''))}catch{}
  }
  u.until=view==='until'?journey(p.until):storySource
  if(u.until){replaceFragment(storyHash);last=performance.now()}
  else if(location.hash===storyHash)replaceFragment('')
  u.view=view;u.focus=focus;u.dark=false
  pauseAudio();sfx.follow(null)
  if(view==='preview')dawnAudio()
  else if(u.until)sfx.theme(['opening','array','fin','payload','light','report'].includes(u.until.stage)?'dawn':'eclipse')
  else sfx.theme(view==='film'||view==='gantry'||view==='farshore'?'dawn':['rendezvous','live','map','ops','sunrise'].includes(view)?'eclipse':'score',view==='film')
  dragging=null
  u.lab.go=false
  $('toast').classList.remove('show')
  draw(true)
  if($('console'))$('console').scrollTop=0
  persist()
}
function enter(i,restart=false){
  const ch=chapters[i]
  if(!ch)return
  if(restart||ch==='live'&&mod(p)!==p.live.mod||ch==='map'&&p.map.mod!==mod(p))init(p,i)
  p.cursor=i;p.active=true
  navigate(ch,ch==='arm'?'slot':ch==='rendezvous'?'tracking':'overview')
  if(ch==='launch'&&p.launch.stage===4||ch==='arm'&&p.arm.installed.length>1||
    ch==='map'&&p.map.linked||ch==='live'&&p.live.time>=90||ch==='rendezvous'&&p.rendezvous.locked){
    finish=.75
  }
}
function select(id,slot){
  if(hardwareWait||u.view==='until')return
  if(u.view==='farshore'){
    if(u.modal||guard.active||farClean(u.fr))return
    if(id==='berth'&&Number.isInteger(slot)&&slot>=0){
       if(u.fr.r?.stage==='rig')act('farSlot:'+slot)
       if(u.fr.r?.stage==='bay')act('farBay:'+slot)
    }
    return
  }
  if(u.view==='exhibit')return
  if(guard.active||u.photo||u.modal)return
  if(u.view==='berth'){
    if(id==='berth'&&Number.isInteger(slot)&&slot>=0&&!u.build.film)return act('bayFocus:'+slot)
    return
  }
  if(u.view==='gantry'){
    if(u.hoist.s||u.hoist.task)return
    if(u.hoist.eva&&(id==='eva'||id==='compute'))return act('hoistCamera:'+(id==='eva'?5:3))
    if(u.hoist.roof&&id==='roof')return act('hoistCamera:4')
    if(id==='gantry')act('hoistCamera:5')
    else if(id==='berth')act('hoistCamera:6')
    return
  }
  if(id==='shoe'&&!u.dawn.cold)id='compute'
  if(u.view==='home'){
    u.dawn.phase=.805;u.dawn.started=false
    return navigate('sunrise',dawnCameras.includes(id)?id:'vista')
  }
  if(u.view==='sunrise'){
    if(u.dawn.kite?.cupola&&id==='instrument')return act('kiteDisplay:'+slot)
    if(u.dawn.kite?.group&&id==='formation'&&Number.isInteger(slot))return act('kiteView:'+slot)
    if(u.dawn.kite||u.dawn.survey||u.dawn.sail)return
    if(u.dawn.thermo){
      if(id==='valve'&&!u.dawn.thermo.clean&&Number.isInteger(slot))return act('loopLevel:'+slot)
      return
    }
    if(u.dawn.cold){
      const c=u.dawn.cold
      if(c.motion||c.clean||c.stage!=='work'||!Number.isInteger(slot))return
      if(id==='shoe'&&c.state.phase==='open'&&Math.floor(slot/4)===c.selected)return act('coldProbe:'+(slot%4))
      if(id==='compute'&&c.state.phase==='online')return act('coldRow:'+slot)
      return
    }
    if(u.dawn.run||u.dawn.pair||u.dawn.patrol)return
    releaseCamera()
    u.focus=dawnCameras.includes(id)?id:'wide'
    if(u.focus==='meridian')replaceFragment('#meridian')
    else if(u.focus==='imager')replaceFragment('#imager')
    else if(location.hash==='#imager'||location.hash==='#meridian')replaceFragment('#sunrise')
    return draw(true)
  }
  if(u.view==='yard'&&Number.isInteger(slot)){u.slot=slot;show('rack');return}
  u.focus=u.focus===id&&u.view!=='tour'?'overview':id
  draw(true)
}
function report(){
  const i=chapters.indexOf(u.view==='film'?'map':u.view)
  if(i<0||u.result)return
  let head,desc,rank=3,win=true,stats=''
  if(u.view==='launch'){
    const s=p.launch
    head=t('有效载荷已入轨','Payload in orbit')
    rank=1+Number(s.accuracy<.09)+Number(!s.used&&!s.aborts&&s.stress<12)
    desc=t(`速度 ${flightData(s).speed.toFixed(2)} km/s。货运飞船脱离上面级，下一步与主桁架对接。`,`Insertion at ${flightData(s).speed.toFixed(2)} km/s. Cargo vehicle released. Rendezvous with the station next.`)
  }else if(u.view==='rendezvous'){
    const s=p.rendezvous
    rank=1+Number(s.budget>=.56)+Number(!s.used&&!s.aborts&&s.budget>=1.2)
    head=t('捕获环锁定','Docking confirmed')
    desc=t(`接触速度 ${s.v.toFixed(2)} m/s，横向偏差 ${(dockRead(s).offset*100).toFixed(1)} cm。卸载完成，货船即将撤离。`,`Contact at ${s.v.toFixed(2)} m/s with ${(dockRead(s).offset*100).toFixed(1)} cm offset. Cargo transferred. Tug departing.`)
  }else if(u.view==='deploy'){
    const a=geometry(p.deploy)
    rank=1+Number(a.p>229)+Number(a.cooling>149)
    head=t('母线接通','Power online')
    desc=t(`发电 ${num(a.p)} kW，净排热 ${num(a.cooling)} kW。下一步，安装算力匣。`,`Generating ${num(a.p)} kW with ${num(a.cooling)} kW heat capacity. Time to install the AI core.`)
  }else if(u.view==='arm'){
    const s=p.arm
    rank=1+Number(s.moves<=34)+Number(!s.assist)
    head=t('两舱锁定','Both bays secured')
    desc=t('自检发现两片太阳翼失效。保持算力站在线，在下次日出前传回洪水图。','Two solar wings have gone offline. Keep computing and deliver the flood map before dawn.')
    const note=logMessage(s.landed,t)
    if(note)desc=note+' · '+desc
  }else if(u.view==='live'){
    const s=p.live,check=verdict(s)
    win=check.win
    rank=1+Number(s.battery>=56-1e-6)+Number(s.work>=138-1e-6&&s.high<.2)
    head=win?t('地图已送达','Map delivered'):t('未能完成本圈','Orbit incomplete')
    const issues=[t('降低 IT 功率以保住 52 kWh。','Trim IT to retain 52 kWh.'),t('阀门跳闸后恢复 12 块散热板。','Reopen all 12 panels after the trip.'),t('提升日照段功率，完成 135 kWh 计算量。','Raise daylight load to reach 135 kWh.'),t('第 72 分钟点击启动下传。','Start downlink at minute 72.')]
    desc=win?t(`日出电量 ${num(s.battery)} kWh。单站已经跑通，现在把三个观测区接起来。`,`Reserve at sunrise ${num(s.battery)} kWh. Connect three observation regions.`):issues.filter((_,i)=>!check.flags[i]).join(' ')
  }else{
    const n=topology(p.map)
    rank=1+Number(n.funds>=1)+Number(n.funds>=3)
    head=t('星座上线','Network online')
    desc=t(`${p.map.built.length} 座计算站，${n.edges.length} 条链路，三个观测区同时在线。你还留有 ${n.funds} 单位补给。`,`${p.map.built.length} stations, ${n.edges.length} links, 3 observation regions online. ${n.funds} supply left.`)
  }
  u.result={index:i,win,head,desc,rank,stats}
  if(win){
    p.marks[i]=Math.max(p.marks[i],rank)
    p.cursor=(i+1)%chapters.length
    p.active=p.cursor!==0
    if(p.active)init(p,p.cursor)
  }
  if(u.view!=='film')sfx.fire(win?'success':'failure')
  persist()
  show('report')
}
function checkStage(){
  const s=p.launch
  if(s.miss){sfx.fire('failure');sfx.stop();persist();hud();return}
  if(s.stage===4&&!finish){sfx.fire('link');finish=2.2}
  else if(s.hold)sfx.fire('pulse')
  hud()
}
function putAway(){
  if(u.shutter)scene?.cancel()
  if(u.lastPlate)URL.revokeObjectURL(u.lastPlate.url)
  u.shutter=u.lastPlate=null
  u.framePoint=null
}
async function exposeFrame(){
  if(!u.photo||u.shutter||!scene)return
  const shutter=u.shutter={}
  draw()
  try{
    const plate=await scene.capture(fraction=>{
      const el=$('shutterPulse')
      if(el)el.value=Math.round(fraction*100)
    })
    if(!plate||u.shutter!==shutter||!u.photo)return
    const link=document.createElement('a')
    if(u.lastPlate)URL.revokeObjectURL(u.lastPlate.url)
    link.download='UMBRA35-'+Date.now()+'.jpg'
    link.href=URL.createObjectURL(plate.blob)
    u.lastPlate={name:link.download,url:link.href,width:plate.width,height:plate.height,samples:plate.samples}
    link.click()
    sfx.fire('clamp')
    if(!p.reduce)$('space').animate?.([{filter:'brightness(1.57)'},{filter:'none'}],235)
    toast(t('照片已生成','Photo ready')+'　'+plate.width+' × '+plate.height)
  }catch{toast(t('拍摄失败，请降低画质后再试','Capture failed. Try a lower quality setting.'))}
  finally{if(u.shutter===shutter){u.shutter=null;draw()}}
}
function focusMeter(){
  const lens=u.lens
  if(!lens.supported||u.shutter)return
  if(lens.point&&lens.point!==u.framePoint){
    const {u:x,v:y}=u.framePoint=lens.point
    if(u.lensOpen){
      update('content',ui.content())
      const ring=document.createElement('b')
      ring.className='focusMark'
      ring.style.left=x*100+'%';ring.style.top=y*100+'%'
      $('space').appendChild(ring)
      setTimeout(()=>ring.remove(),p.reduce?390:650)
    }
  }
  const plane=$('focusReadout')
  if(!plane)return
  const label=Number.isFinite(lens.depth)?lens.depth.toFixed(2)+' m':'∞'
  if(plane.textContent!==label)plane.textContent=label
  const film=$('filmCount')
  const number=lens.samples+' / '+lens.total
  if(film&&film.textContent!==number)film.textContent=number
}
function viewPhoto(){
  if(!scene)return
  const day=read().day
  if(u.photo)putAway()
  u.photo=!u.photo;u.lensOpen=true;u.lensPage=0;u.preset=-1
  u.photoLight=day
  if(u.view==='gantry')u.photoPhase=craneView(u.hoist,p.reduce).phase
  else if(u.view==='berth'&&u.build.film){
    u.photoPhase=u.build.clock/30
    dawnAudio()
  }else if(u.view==='sunrise'){
    u.photoPhase=u.dawn.kite?kiteFrame(u.dawn.kite,p.reduce).phase:u.dawn.phase
    dawnAudio()
  }
  scene.photo(u.photo)
  draw()
}
function align(x,z){
  const s=p.arm
  if(s.locked||s.slide||!s.item||u.view!=='arm')return
  s.x=Math.round(bound(x,-1.96,1.96)*100)/100
  s.z=Math.round(bound(z,-1.96,1.96)*100)/100
  if(Math.abs(s.x)<=.08)s.x=0
  if(Math.abs(s.z)<=.08)s.z=0
  hud()
}
function move(dir){
  const s=p.arm
  if(s.locked||s.slide||!s.item)return
  const step=n=>Math.sign(n)*Math.max(0,Math.abs(n)-.2)
  let x=s.x,z=s.z
  if(dir==='left')x=x>0?step(x):x-.2
  if(dir==='right')x=x<0?step(x):x+.2
  if(dir==='up')z=z>0?step(z):z-.2
  if(dir==='down')z=z<0?step(z):z+.2
  s.moves++
  align(x,z)
}
function togglePhotoScreen(){
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
  else document.documentElement.requestFullscreen?.().catch(()=>toast(t('浏览器未允许全屏','Fullscreen unavailable')))
}


function dispatchAction(id,key,n){
    if(u.transfer)return false
    const current=p.shifts[u.mode]
    switch(id){
      case 'opsList':case 'log':case 'relays':case 'certified':case 'confirmOps':
        if(id==='relays')u.relay=-1
        show(id);return true
      case 'campaign':u.pickMode=n;show('briefing');return true
      case 'resumeOps':case 'newOps':{
        if(u.modal==='briefing'||u.modal==='confirmOps')u.mode=u.pickMode
        if(id==='newOps'||!p.shifts[u.mode])p.shifts[u.mode]=dispatchState(u.mode,p.archive)
        navigate('ops');return true
      }
      case 'opsNode':{
        const i=zones.indexOf(n)
        if(i>=0){
          if(u.modal)close()
          u.station=i;u.focus='overview';u.dark=false
          draw(true);$('console').scrollTop=0
        }else{
          u.relay=n
          show(current.grid.built.includes(n)?'log':'relays')
        }
        return true
      }
      case 'returnGrid':u.station=-1;u.focus='overview';u.dark=false;draw(true);$('console').scrollTop=0;return true
      case 'more':case 'less':changeOrder(current,n,id==='more'?1:-1);break
      case 'balance':balanced(current);sfx.fire('link');break
      case 'runOps':{
        const a=plan(current)
        if(a?.valid){
          u.transfer={time:0,span:p.reduce?.05:1.7}
          sfx.fire('link')
        }
        break
      }
      case 'addRelay':case 'optical':case 'refit':case 'transferKit':{
        const item=id==='transferKit'?{contract:n,...p.yard.history[n]}:id==='refit'?key:id==='addRelay'?'relay':'optical'
        if(id==='transferKit'&&(u.station<0||!p.yard.history[n]||sameKit(item,current.kits[u.station])))return true
        if(invest(current,item,id==='addRelay'?n:Math.max(0,u.station))){
          if(u.modal)close()
          sfx.fire('clamp')
          toast(id==='addRelay'?t('中继上线','Relay online'):id==='optical'?t('链路扩容完成','Link capacity boosted'):t('站体改装完成','Station refit complete'))
          if(u.station>=0){u.focus='kit';u.slot=2;scene?.fit()}
        }
        break
      }
      default:return false
    }
    persist();draw()
    return true
}
const reelEnd=()=>currentFilm(u).duration
function seekPreview(time,play=false){
  showReelTools()
  u.preview.time=bound(time,0,reelEnd())
  u.preview.play=play&&u.preview.time<reelEnd()
  last=performance.now()
  dawnAudio()
  update('content',ui.content())
}
function act(raw,internal=false){
  if(guard.active||!raw)return
  if(hardwareWait&&!internal){
    if(raw==='hardwareRetry')scene?.retryHardware?.()
    if(raw==='hardwareHome')navigate('home')
    return
  }
  if(raw==='reload3D')return location.reload()
  if(u.shutter){if(raw==='cancelPhoto')scene?.cancel();return}
  const [id,key]=raw.split(':')
  const n=+key,la=p.launch,d=p.deploy,a=p.arm,r=p.rendezvous,l=p.live,m=p.map,y=p.yard,lab=u.lab
  const i=chapters.indexOf(u.view==='film'?'map':u.view)
  if(u.dawn.reel||u.build.film||u.view==='preview')showReelTools()
  if(!internal){
    sfx.unlock()
    if(!['sound','move','turn'].includes(id))sfx.fire('press')
  }
  // A new scenario abandons only the pending transfer animation. No
  // order is debited until its transfer has been committed.
  if(u.transfer&&u.modal==='chapters'&&['campaign','opsList'].includes(id))u.transfer=null
  if(id==='postcard')return shareFlight()
  if(id==='saveFlightCard')return saveFlightCard()
  if(id==='vault'||u.modal==='vault'&&['exportSave','importSave','writeSlot','viewSlot','confirmSave','beforeLoad'].includes(id))return files.action(id,n)
  if(u.transfer&&u.modal!=='chapters'&&!['pause','close','sound','home','full','help','settings','reset','zoom','chapters','level'].includes(id))return
  if(finish>0&&!['pause','close','home','sound','settings','full','help','retry','restart'].includes(id))return
  if(u.view==='arm'&&(a.slide||a.locked||a.installed.length===2)&&['center','turn','move','fit','dock'].includes(id))return
  if(id.startsWith('seat')&&(u.view!=='arm'||a.locked||(!a.slide)!==(id==='seatManual')))return
  if(id==='retryReceiver'){scene?.retryReceiver?.();return}
  if(u.dawn.kite?.ground&&u.receiver&&u.receiver!=='ready'&&
    (id.startsWith('kite')&&!['kiteExit','kitePartner'].includes(id)||id==='photo'))return
  if(id==='manifests'){
    const k=u.dawn.kite
    if(k?.link&&!k.link.relive||k?.relay&&!k.relay.pending&&!k.relay.relive)show('manifests')
    return
  }
  if(u.modal==='manifests'&&['rxChain','rxManifest','relayManifest'].includes(id))close()
  if(id==='usRestart'&&u.view==='until'&&u.modal==='pause'){close();u.until.confirm=true;draw();return}
  if(story.handle(id,key,n))return
  if(route.handle(id,key,n))return
  if(hauler.handle(id,key,n))return
  if(primes.handle(id,key,n))return
  if(trims.handle(id,key,n))return
  if(zeros.handle(id,key,n))return
  if(relays.handle(id,key,n))return
  if(links.handle(id,key,n))return
  if(birds.handle(id,key,n)){
    if(['cupola','palisade','tern','limen','vernier','kiteBearing','tangent','kite','echo','formation','kiteGroup'].includes(id)||id==='kitePartner'&&!u.dawn.kite?.started||id==='kiteExit'&&u.view==='sunrise'&&!u.dawn.started)sfx.theme('eclipse')
    return
  }
  if(tides.handle(id,key,n)){
    if(id==='survey'||id==='surveyExit'){sfx.follow(null);sfx.theme('eclipse')}
    return
  }
  if(rollout.handle(id,key,n)){
    if(id==='sail'||id==='sailExit'){sfx.follow(null);sfx.theme('eclipse')}
    return
  }
  if(circulation.handle(id,key,n)){
    if(id==='loop'||id==='loopExit'){sfx.follow(null);sfx.theme('eclipse')}
    return
  }
  if(cabinet.handle(id,key,n)){
    if(id==='cold'||id==='coldExit'){sfx.follow(null);sfx.theme('eclipse')}
    return
  }
  if(shipyard.handle(id,key,n)){
    if(u.build.film){showReelTools();dawnAudio()}
    if(id==='bayExit'){sfx.follow(null);sfx.theme('score');showReelTools()}
    return
  }
  if(dispatchAction(id,key,n))return
  switch(id){
    case 'previewChoose':return browseLog(currentFilm(u).log)
    case 'chapters':return browseLog(0)
    case 'logPage':return browseLog(n,true)
    case 'dispatchGroup':case 'endGroup':case 'mapGroup':
    case 'dispatchCupola':case 'dispatchPalisade':case 'dispatchTern':case 'dispatchLimen':case 'dispatchVernier':case 'dispatchTangent':case 'dispatchEcho':case 'dispatchKite':case 'mapKite':case 'endKite':{
      u.dawn.phase=.805;u.dawn.started=false
      navigate('sunrise','wide')
      if(id==='dispatchCupola')return act('cupola',true)
      if(id==='dispatchPalisade')return act('palisade',true)
      if(id==='dispatchTern')return act('tern',true)
      if(id==='dispatchLimen')return act('limen',true)
      if(id==='dispatchVernier')return act('vernier',true)
      if(id==='dispatchTangent')return act('tangent',true)
      if(id==='dispatchEcho')return act('echo',true)
      if(id.endsWith('Group')){
        if(id!=='dispatchGroup')u.dawn.returnTo=id==='mapGroup'?'map':'finale'
        return act('formation',true)
      }
      if(id!=='dispatchKite')u.dawn.returnTo=id==='mapKite'?'map':'finale'
      return act('kite',true)
    }
    case 'coastSurvey':{
      if(u.view!=='live'||l.go)return
      const best=recentSurvey(p),report=u.result
      u.dawn.phase=.805;u.dawn.started=false
      navigate('sunrise','imager')
      u.dawn.returnTo='live';u.dawn.coastReport=report
      act('survey:'+(best?.mode??p.surveys.findIndex(row=>!!row.draft)),true)
      if(best&&l.time>=90)act('surveyBest:still',true)
      return
    }
    case 'dispatchSurvey':case 'logFilm':case 'dispatchBoot':case 'dispatchBeam':case 'dispatchMote':case 'dispatchRack':case 'dispatchLoop':case 'dispatchSail':{
      const kind={dispatchSurvey:'survey',dispatchBoot:'blackStart',dispatchBeam:'relayDrill',dispatchMote:'patrol',dispatchRack:'cold',dispatchLoop:'loop',dispatchSail:'sail',logFilm:'dawnReel'}[id]
      u.dawn.phase=.805;u.dawn.started=false
      navigate('sunrise',kind==='survey'?'imager':kind==='relayDrill'?'network':kind==='cold'?'compute':kind==='loop'?'thermal':kind==='sail'?'solar':'vista')
      return act(kind+(key===undefined?'':':'+n),true)
    }
    case 'dispatchBuild':
      if(!blueprints[n])return
      y.contract=n;y.it=Math.min(y.it,blueprints[n][0])
      return navigate('yard')
    case 'dispatchShift':{
      if(!p.berth.drafts[n])return
      const duty=p.watches[n],record=p.berth.best[n],draft=p.berth.drafts[n]
      shipyard.handle('berth',key,n)
      if(sameHull(duty?.design,draft)||sameHull(record,draft))return shipyard.handle('bayShift')
      if(duty||record)return show('bayReset')
      toast(t('先建造并验收这座计算站。','Build and commission this hull first.'))
      return
    }
    case 'art':case 'help':case 'settings':case 'pause':case 'about':case 'contracts':case 'restart':case 'finale':return show(id)
    case 'close':return close()
    case 'proof':return watchStudy(u.index)
    case 'proofStep':return watchStudy((u.index+n+studies.length)%studies.length)
    case 'proofBack':navigate('home');return show('art')
    case 'proofReset':return scene?.fit(true)
    case 'proofMode':return wipe(n)
    case 'proofGo':{
      const dest=studies[u.index][1]
      if(dest[0]==='@'){
        Object.assign(u.preview,{time:+dest.slice(1),play:!p.reduce,clean:false,name:'preview'})
        showReelTools();last=performance.now();return navigate('preview')
      }
      if(dest==='darkroom'){u.dawn.phase=.122;u.dawn.started=false;return navigate('sunrise','vista')}
      return act(dest,true)
    }
    case 'artStep':u.index=(u.index+n+ui.artFiles.length)%ui.artFiles.length;return show('art')
    case 'artPick':u.index=n;return show('art')
    case 'practiceShot':{
      const {entrances,chaptersAt}=currentFilm(u)
      if(u.view!=='preview'||!entrances||!u.ready)return
      if(receiverWait(u)){if(u.receiver==='failed')scene?.retryReceiver?.();return}
      u.preview.play=false
      return act(entrances[sequenceIndex(u.preview.time,chaptersAt)],true)
    }
    case 'arc':case 'inspection':case 'preview':
      Object.assign(u.preview,{time:0,play:!p.reduce,clean:false,name:id})
      showReelTools();last=performance.now();return navigate('preview')
    case 'previewPlay':
      return seekPreview(u.preview.time>=reelEnd()?0:u.preview.time,!u.preview.play)
    case 'previewStep':{
      const times=currentFilm(u).chaptersAt
      const i=sequenceIndex(u.preview.time,times)
      const j=n===-1&&u.preview.time-times[i]>2?i:bound(i+n,0,times.length-1)
      return seekPreview(times[j],u.preview.play)
    }
    case 'previewClean':u.preview.clean=!u.preview.clean;break
    case 'home':case 'tour':case 'yard':case 'lab':return navigate(id)
    case 'imager':u.dawn.phase=.805;u.dawn.started=false;return navigate('sunrise','imager')
    case 'meridian':u.dawn.region=0;u.dawn.phase=.738;u.dawn.started=false;return navigate('sunrise','meridian')
    case 'meridianNext':
      if(u.view!=='sunrise'||u.focus!=='meridian'||u.photo||u.dawn.reel||u.dawn.kite)return
      u.dawn.region=(u.dawn.region+1)%meridianTracks.length
      sfx.fire('tick');draw();return
    case 'sunrise':u.dawn.phase=.805;u.dawn.started=false;return navigate('sunrise','vista')
    case 'patrol':
    case 'retryPatrol':{
      if(u.view!=='sunrise'||u.dawn.pair||u.dawn.run)return
      const sun=u.dawn,old=sun.patrol
      sun.saved??={phase:sun.phase,focus:u.focus,started:sun.started}
      sun.reel=sun.clean=sun.play=false
      sun.review=null
      sun.patrol=mote(id==='retryPatrol'?old?.mode:n)
      sun.patrol.slow=old?.slow??p.reduce
      sun.patrol.deck=old?.deck??false
      if(id==='retryPatrol')commandMote(sun.patrol,'launch')
      sun.phase=motePhase(sun.patrol);u.focus='vista'
      replaceFragment(u.until?storyHash:sun.patrol.deck?'#mimo':'#mote')
      last=performance.now();sfx.follow(null);sfx.theme('eclipse')
      draw();scene?.fit(true);return
    }
    case 'flightLog':{
      const sun=u.dawn,a=sun.patrol
      if(u.view!=='sunrise'||!a||!u.ready||sun.review||!(a.stage==='brief'||lastStage(a)))return
      sun.review=reviewFlight(a,p,key==='best')
      if(!sun.review)return
      last=performance.now();draw();scene?.fit(true);return
    }
    case 'rec':{
      const r=u.dawn.review
      if(!r||u.view!=='sunrise')return
      if(key==='back')u.dawn.review=null
      else if(!moveFlight(r,key))return
      last=performance.now();draw()
      if(['eye','back','clean'].includes(key))scene?.fit(true)
      return
    }
    case 'pilot':{
      const patrol=u.dawn.patrol
      if(u.view!=='sunrise'||!patrol||u.dawn.review||!u.ready)return
      const result=key==='guide'?guide(patrol):commandMote(patrol,key)
      if(!result)return
      if(key==='deck'&&!u.until)replaceFragment(patrol.deck?'#mimo':'#mote')
      if(result==='pulse'||result==='brake'||result==='capture'){
        patrol.guide=null;recordControl(patrol,key)
      }
      if(result==='guide'||result==='manual')sfx.fire('data')
      if(result==='launch'||result==='play')last=performance.now()
      u.dawn.phase=motePhase(patrol)
      if(result==='pulse')sfx.fire('puff')
      else if(result==='capture'||result==='launch')sfx.fire('servo')
      else if(result==='brake')sfx.fire('pulse')
      update('content',ui.dawnPanel())
      if(result==='launch'||result==='view')scene?.fit(true)
      return
    }
    case 'endPatrol':{
      if(!u.dawn.patrol)return
      try{history.replaceState({},'',location.pathname+location.search+'#sunrise')}catch{}
      const {saved}=u.dawn
      u.dawn.phase=saved?.phase??.805;u.dawn.started=saved?.started??true
      u.focus=saved?.focus||'vista'
      u.dawn.review=u.dawn.patrol=u.dawn.saved=null
      sfx.theme('eclipse');draw();scene?.fit(true);return
    }
    case 'bootDeck':
      if(!u.dawn.run||!u.dawn.skiff)return
      u.dawn.outside=!u.dawn.outside
      draw();scene?.fit(true);return
    case 'blackStart':{
      const sun=u.dawn
      if(sun.kite?.cupola){
         sun.skiff=sun.kite;sun.kite=null
         sun.skiff.menu=sun.skiff.play=sun.skiff.clean=false
         sun.outside=false;sfx.follow(null)
      }
      sun.saved??={phase:sun.phase,focus:u.focus,started:sun.started}
      sun.reel=false;sun.run=blackStart(n);sun.phase=0;sun.clean=false;sun.play=false;u.focus='vista'
      sfx.theme('eclipse')
      draw(true);return
    }
    case 'relayDrill':{
      const sun=u.dawn
      if(u.view==='map'){
        navigate('sunrise','network');sun.returnTo='map'
      }
      if(u.view!=='sunrise'||sun.run)return
      sun.saved??={phase:sun.phase,focus:u.focus,started:sun.started}
      sun.reel=sun.clean=sun.play=false
      sun.phase=.805;u.focus='relay';sun.pair=handoff(n)
      sfx.follow(null);sfx.theme('eclipse');draw(true)
      return
    }
    case 'slew':{
      const pair=u.dawn.pair
      if(!steer(pair,key))return
      if(key==='play')last=performance.now()
      if(key==='send'){
        if(pair.result==='ok'){
          p.handoffs[pair.mode]=Math.max(p.handoffs[pair.mode],pair.stars)
          sfx.fire('success');persist()
        }else sfx.fire('link')
      }
      update('content',ui.dawnPanel())
      return
    }
    case 'endLink':if(u.dawn.returnTo==='map')return navigate('map')
    // Other relay entries return to the same camera and time as a restart drill.
    case 'endBoot':{
      if(u.dawn.skiff){
         const d=u.dawn
         d.kite=d.skiff;d.skiff=d.run=null;d.outside=false;u.focus='wide'
         dawnAudio();draw();scene?.fit(true);return
      }
      const {saved}=u.dawn
      u.dawn.phase=saved?.phase??.805;u.dawn.started=saved?.started??true;u.focus=saved?.focus||'vista'
      u.dawn.run=u.dawn.pair=u.dawn.review=u.dawn.patrol=u.dawn.saved=null
      sfx.theme('eclipse')
      draw(true);return
    }
    case 'boot':{
      const s=u.dawn.run
      if(!s)return
      const did=key==='skip'?skipToLight(s):command(s,key)
      if(!did)return
      u.dawn.phase=s.seconds/30
      if(key==='clock')last=performance.now()
      else if(key==='skip')sfx.fire('tick')
      else if(key!=='slow')sfx.fire(key==='tx'?'link':'servo')
      dawnAudio()
      update('content',ui.dawnPanel())
      return
    }
    case 'firstSun':{
      // Preserve the constellation checkpoint earned on this orbit.
      if(!u.result?.win||u.result.index!==4)return
      navigate('sunrise','vista');u.dawn.returnTo=5
      if(p.reduce){u.dawn.phase=.805;draw(true);return}
      return act('dawnReel')
    }
    case 'dawnReel':{
      const s=u.dawn
      if(s.run||s.pair||s.patrol)return
      if(location.hash==='#imager'||location.hash==='#meridian')replaceFragment('#sunrise')
      if(s.reel){s.play=false;s.reel=false;dawnAudio();showReelTools();draw(true);return}
      s.reel=true;s.clean=false;s.phase=0;s.play=true;s.started=true
      u.focus='vista';last=performance.now()
      showReelTools();dawnAudio();draw(true);return
    }
    case 'dawnShot':
      u.dawn.reel=false;showReelTools();u.focus=key
      if(key==='meridian')replaceFragment('#meridian')
      else if(key==='imager')replaceFragment('#imager')
      else if(location.hash==='#imager'||location.hash==='#meridian')replaceFragment('#sunrise')
      draw(true);return
    case 'dawnClean':if(u.dawn.run||u.dawn.pair||u.dawn.patrol)return;u.dawn.clean=!u.dawn.clean;break
    case 'dawnMission':{
      if(u.dawn.returnTo===5)return enter(5)
      // Use the extended ship for the first jump. Resume any deployment
      // already in progress without overwriting the player's actuator state.
      if(!p.deploy.pv&&!p.deploy.fin&&!p.deploy.busy&&p.cursor!==2)p.deploy.pv=p.deploy.fin=1
      return enter(2)
    }
    case 'dawnReset':u.dawn.phase=0;u.dawn.play=false;u.dawn.started=true;if(u.focus!=='imager'&&u.focus!=='meridian')u.focus='vista';dawnAudio();draw(true);return
    case 'dawnPlay':{
      const d=u.dawn
      if(!d.started||d.phase>=.998){d.phase=0;if(u.focus!=='imager'&&u.focus!=='meridian')u.focus='vista'}
      d.play=!d.play;d.started=true;last=performance.now()
      dawnAudio()
      if(d.play&&d.phase===0)draw(true)
      break
    }
    case 'start':return enter(p.active?p.cursor:0,!p.active)
    case 'level':return enter(n,n!==p.cursor||!p.active)
    case 'continue':return enter(u.result.index+1)
    case 'retry':return enter(i,true)
    case 'report':return report()
    case 'focus':return select(key)
    case 'backdrop':u.light=(u.light+n+3)%3;break
    case 'reset':if(u.view==='arm')u.armEye=0;u.focus=u.view==='arm'?'slot':u.view==='rendezvous'?'tracking':'overview';scene?.fit();break
    case 'day':if(u.view==='lab'){lab.time=lab.time>=55&&lab.time<90?0:55;lab.go=false}else u.dark=!u.dark;break
    case 'zoom':return scene?.zoom(n===1?.83:1.21)
    case 'full':return togglePhotoScreen()
    case 'photo':if(u.dawn.survey||u.dawn.sail||u.dawn.thermo||u.dawn.cold||u.dawn.run||u.dawn.pair||u.dawn.patrol)return;if(u.view==='ops'&&u.station<0)return;return viewPhoto()
    case 'photoPose':{
      if(u.view!=='sunrise'||!u.photo||!u.lens.supported)return
      const count=u.dawn.kite?relayCuts(u.dawn.kite).length:presets.length
      u.preset=((n<0&&u.preset<0?0:u.preset)+n+count)%count
      if(u.dawn.kite){
        scene.preset?.((u.dawn.kite.cupola?'cupola':u.dawn.kite.palisade?'palisade':u.dawn.kite.tern?'tern':u.dawn.kite.limen?'limen':u.dawn.kite.tangent?'tangent':u.dawn.kite.group?'formation':u.dawn.kite.ground?'echo':'kite')+u.preset)
        break
      }
      const [key]=presets[u.preset]
      u.photoPhase=frames[key][1]
      u.photoLight=u.photoPhase>.68?1:u.photoPhase<.4?0:.58
      scene.preset?.(key)
      break
    }
    case 'lensPage':u.lensPage=n;break
    case 'toggleLens':u.lensOpen=!u.lensOpen;break
    case 'photoLight':u.photoLight=n;u.photoPhase=n===1?.805:n===0?0:.553;break
    case 'shoot':return exposeFrame()
    case 'pupil':
      if(u.photo&&[0,32,80,160].includes(n))u.lens.diameter=n
      break
    case 'plane':{
      if(!u.photo)return
      if(n===1){
        const depth=scene.focusAt?.(.5,.5)
        if(depth!=null&&depth<0)toast(t('中心是天空，可直接点选舱体','Sky at center. Tap a surface to focus.'))
      }else u.lens.distance=n<0?-1:0
      break
    }
    case 'lang':p.lang=p.lang==='en'?'zh':'en';break
    case 'language':p.lang=key;break
    case 'stats':u.stats=!u.stats;break
    case 'quality':p.quality=n;scene?.resize();break
    case 'reduce':p.reduce=!p.reduce;break
    case 'sound':p.audio=!p.audio;pauseAudio();dawnAudio();sfx.unlock();sfx.update();break
    case 'rangeCam':if(u.view==='launch')u.launchView=(u.launchView+1)%3;break
    case 'ignite':if(!la.hold){la.go=true;last=performance.now();sfx.fire('tick')}break
    case 'assist':la.assist=!la.assist;break
    case 'latch':if(la.stage<4){latch(la);sfx.fire('release');checkStage()}break
    case 'retryBurn':repeatBurn(la);sfx.stop();break
    case 'approach':
      if(r.miss){retryDock(r);u.focus='tracking';scene?.fit(true);break}
      if(!r.locked){r.go=!r.go;last=performance.now();sfx.fire(r.go?'tick':'pulse')}
      break
    case 'rcs':if(!r.assist&&!r.miss&&!r.locked){pulse(r,key);sfx.fire('puff')}break
    case 'steady':if(!r.assist&&!r.miss&&!r.locked){r.steady=true;sfx.fire('puff')}break
    case 'brake':if(!r.assist&&!r.miss&&!r.locked){r.brake=!r.brake;sfx.fire('puff')}break
    case 'dockAssist':r.assist=!r.assist;break
    case 'tracking':u.focus=u.focus==='tracking'?'free':'tracking';scene?.fit();break
    case 'open':if(!d.busy&&d[key]<1){d.busy=key;sfx.fire('servo');u.focus='overview';scene?.fit()}break
    case 'commitDeploy':if(geometry(d).ready)return report();break
    case 'openArm':
      // An external link to a completed bay is a visit, not a replay.
      // Re-awarding it would reinitialize the pilot's next orbit.
      if(a.installed.length===2&&(p.marks[3]||p.cursor!==3))return navigate('arm','arm')
      enter(3)
      if(!a.slide&&a.item&&!p.reduce){u.armEye=1;draw();scene?.fit(true)}
      return
    case 'armEye':
      if(u.view!=='arm'||!a.item)return
      u.armEye=(u.armEye+1)%6
      draw();scene?.fit(true);return
    case 'seatManual':
      if(!aligned(a)||!a.item)return toast(t('先将位置与角度归零','Center the load and zero the roll first'))
      a.x=a.z=0;a.slide=newSlide();u.armEye=2
      persist();draw();scene?.fit(true);return
    case 'seatDrive':
      if(!setDrive(a.slide,n))sfx.fire('alert')
      else sfx.fire('servo')
      break
    case 'seatSlow':a.slide.slow=!a.slide.slow;break
    case 'seatHelp':a.slide.help=!a.slide.help;break
    case 'seatRun':if(a.slide.v||a.slide.gear)a.slide.go=!a.slide.go;break
    case 'seatStep':{
      const s=a.slide
      if(!s.v&&!s.gear)break
      s.go=true
      feedSlide(a,.25)
      s.go=false
      break
    }
    case 'seatExit':a.slide=null;u.armEye=0;persist();draw();scene?.fit(true);return
    case 'seatLatch':
      if(catchLoad(a.slide)){a.locked=true;a.action=0;sfx.fire('servo')}
      else sfx.fire('alert')
      break
    case 'fit':a.item=key;sfx.fire('servo');u.focus='slot';scene?.fit();break
    case 'move':move(key);sfx.fire('hover');break
    case 'center':if(!a.locked){a.assist=true;align(0,0)}break
    case 'turn':if(!a.locked&&a.item){a.yaw=bound(a.yaw+n*15,-90,90);a.moves++;sfx.fire('servo')}break
    case 'dock':if(aligned(a)&&a.item&&!a.locked){a.locked=true;a.action=0;sfx.fire('servo')}else sfx.fire('alert');break
    case 'liveFrame':if(u.view==='live'&&!p.reduce){u.ground=!u.ground;toast(u.ground?t('地平线跟随','Tracking the horizon'):t('站体跟随','Tracking the station'))}break
    case 'runLive':if(l.time<90)l.go=!l.go;break
    case 'speed':l.rate=n;break
    case 'panels':l.panels=n;sfx.fire('servo');break
    case 'send':if(l.time>=72&&l.time<86){l.sending=true;l.go=true;sfx.fire('link')}break
    case 'labLoad':lab.load=n;break
    case 'labWings':lab.wings=n;lab.go=false;lab.time=0;break
    case 'labPanels':lab.panels=n;lab.go=false;lab.time=0;break
    case 'labPlay':if(lab.time>=90)lab.time=0;lab.go=!lab.go;break
    case 'scrub':lab.time=n;lab.go=false;break
    case 'pickSite':m.pick=n;break
    case 'buildSite':{
      if(topology(m).available[m.pick]){
        m.built.push(m.pick);sfx.fire('link')
        const g=topology(m)
        let next=g.available.findIndex((ok,j)=>ok&&sites[j][4])
        if(next<0)next=g.available.findIndex(Boolean)
        if(next>=0)m.pick=next
      }
      break
    }
    case 'undo':if(m.built.length>1)m.pick=m.built.pop();break
    case 'resetMap':p.map=networkState(mod(p));scene?.fit();break
    case 'connect':case 'replayFilm':
      if(topology(m).win){
        m.linked=true
        p.archive={...m,built:m.built.slice()}
        u.film=p.reduce&&id==='connect'?endTime-.6:0
        navigate('film')
        sfx.fire('link')
      }
      break
    case 'skipFilm':u.film=endTime;paintFilm();report();break
    case 'yardWing':y.wings=n;sfx.fire('servo');if(['arm','kit'].includes(u.focus)){u.focus='overview';scene?.fit()}break
    case 'yardFin':y.fins=n;sfx.fire('servo');if(['arm','kit'].includes(u.focus)){u.focus='overview';scene?.fit()}break
    case 'rack':u.slot=n;return show('rack')
    case 'equip':y.racks[u.slot]=key;sfx.fire('clamp');close();u.focus='kit';scene?.fit();break
    case 'restoreJob':{
      const h=y.history[n]
      if(h){Object.assign(y,h,{contract:n,racks:[...h.racks]});close();u.focus='overview';scene?.fit();sfx.fire('clamp')}
      break
    }
    case 'contract':case 'nextJob':{
      y.contract=id==='contract'?n:blueprints.findIndex((_,j)=>!y.finished.includes(j))
      y.it=Math.min(y.it,blueprints[y.contract][0]);close()
      u.focus='overview';scene?.fit();break
    }
    case 'deliver':if(designStats(y).pass){
      if(!y.finished.includes(y.contract))y.finished.push(y.contract)
      y.history[y.contract]={racks:[...y.racks],wings:y.wings,fins:y.fins,it:y.it}
      persist();sfx.fire('success');return show('delivered')
    } break
  }
  persist()
  draw()
}

document.addEventListener('click',e=>{
  const button=e.target.closest('button')
  const shelf=document.querySelector('.filmShelf[open]')
  if(shelf&&(button||!shelf.contains(e.target)))shelf.open=false
  if(button&&!button.disabled)act(button.dataset.go)
})
document.addEventListener('focusin',e=>showEntry(e.target))
document.addEventListener('pointerover',e=>{
  if(e.pointerType==='mouse')showEntry(e.target)
  const button=e.target.closest('button')
  if(e.pointerType==='mouse'&&button&&!button.contains(e.relatedTarget)&&!button.disabled)sfx.fire('hover')
})
document.addEventListener('change',e=>{
  if(e.target.id==='flightFile'&&!guard.active)files.file(e.target)
})
document.addEventListener('input',e=>{
  if(e.target.id==='flightFile')return
  if(hardwareWait||guard.active)return
  const id=e.target.id,val=+e.target.value
  if(!Number.isFinite(val))return
  if(['music','fx'].includes(id)){p[id]=val;sfx.update();update('modal',ui.modal('settings'))}
  if(['yaw','roll','shade'].includes(id))p.deploy[id]=val
  if(u.view==='farshore'&&/^seedDial[012]$/.test(id))return route.dial(+id.at(-1),val)
  if(u.view==='gantry'&&/^seedDial[012]$/.test(id))return hauler.dial(+id.at(-1),val)
  if(id==='hoistClock'&&u.view==='gantry')return hauler.seek(val)
  if(id==='primeClock'&&u.dawn.kite?.prime)return primes.seek(val)
  if(id==='trimClock'&&u.dawn.kite?.trim)return trims.seek(val)
  if(id==='kiteClock'&&u.dawn.kite)return birds.seek(val)
  if(id==='recClock'&&u.dawn.review){
    const r=u.dawn.review
    r.play=false;seekFlight(r,val/1000)
    update('content',ui.dawnPanel());return
  }
  if(id==='previewClock')return seekPreview(val/100)
  if(id==='sailLength'&&u.dawn.sail?.preview){
    u.dawn.sail.length=bound(val/100,0,18.2)
    update('content',ui.dawnPanel());return
  }
  if(id==='dawnClock'){
    u.dawn.phase=val/1000;u.dawn.play=false;u.dawn.started=true
    showReelTools();dawnAudio()
    update('sunPlayer',ui.dawnPlayer())
    return
  }
  if(id==='usIT'&&u.view==='until')return story.handle('usIt','',val)
  if(id==='throttle')p.launch.throttle=val
  if(id==='load')p.live.load=val
  if(id==='it')p.yard.it=val
  if(id==='labLoad'){u.lab.load=val;u.lab.time=0;u.lab.go=false}
  if(id==='scrub'){u.lab.time=val;u.lab.go=false}
  if(u.photo&&['sun','fov','exposure','tilt','sunDial'].includes(id)){
    if(id==='sunDial'){
      u.photoPhase=val/(u.dawn.kite?.ground?40:30)
      u.photoLight=u.photoPhase>.68?1:u.photoPhase<.4?0:.58
    }else u.lens[id]=val
    return update('content',ui.content())
  }
  hud()
  persist()
})
globalThis.addEventListener?.('resize',()=>{
  if(u.view==='gantry'&&u.hoist?.task&&!u.photo)update('content',ui.content())
})
function reticle(e){
  if(!dragging||dragging.id!==e.pointerId||!dragging.node.isConnected)return
  if(['boltTouch','roverTouch'].includes(dragging.node.id)){
    const cmd=dragging.node.id==='boltTouch'?'boltCmd:':'scanCmd:'
    if(u.view!=='gantry'||u.hoist?.task?.stage!=='aim'||u.modal||u.photo||guard.active)return
    const unit=Math.max(13,Math.min(28,dragging.node.clientWidth/12))
    const dx=Math.trunc((e.clientX-dragging.x)/unit),dy=Math.trunc((e.clientY-dragging.y)/unit)
    if(dx||dy){
       dragging.x+=unit*dx;dragging.y+=unit*dy
       for(let j=0;j<Math.min(Math.abs(dx),18);j++)act(cmd+(dx>0?'right':'left'),true)
       for(let j=0;j<Math.min(Math.abs(dy),12);j++)act(cmd+(dy<0?'up':'down'),true)
    }
    return
  }
  const rect=dragging.node.getBoundingClientRect()
  if(dragging.node.id==='relayScope'&&u.dawn.pair){
    if(aimHead(u.dawn.pair,((e.clientX-rect.left)/rect.width-.5)/.42,((e.clientY-rect.top)/rect.height-.5)/.42)){
      update('content',ui.dawnPanel())
    }
    return
  }
  align((e.clientX-rect.left-rect.width/2)/rect.width/.21,(e.clientY-rect.top-rect.height/2)/rect.height/.21)
}
document.addEventListener('pointerdown',e=>{
  if(hardwareWait)return
  if(['boltTouch','roverTouch'].includes(e.target.id)&&e.isPrimary!==false&&e.button===0&&!guard.active){
    e.target.setPointerCapture(e.pointerId)
    dragging={node:e.target,id:e.pointerId,x:e.clientX,y:e.clientY}
    return
  }
  const scope=e.target.closest('#relayScope')
  if(scope&&u.dawn.pair&&!u.dawn.pair.latched){
    scope.setPointerCapture(e.pointerId)
    dragging={node:scope,id:e.pointerId}
    reticle(e);return
  }
  const node=e.target.closest('#reticle')
  if(!node||p.arm.locked||p.arm.slide)return
  node.setPointerCapture(e.pointerId)
  p.arm.moves++
  dragging={node,id:e.pointerId}
  reticle(e)
})
document.addEventListener('pointermove',reticle)
for(const ev of ['pointermove','pointerdown','focusin'])document.addEventListener(ev,()=>{
  if(u.dawn.reel||u.build.film||u.view==='preview')showReelTools()
},{passive:true})
for(const ev of ['pointerup','pointercancel'])document.addEventListener(ev,e=>{
  if(dragging?.id!==e.pointerId)return
  dragging=null
  persist();sfx.fire('servo')
})
$('modal').addEventListener('cancel',e=>{e.preventDefault();close()})
$('modal').addEventListener('click',e=>{
  if(e.target===$('modal')){
    const box=e.target.getBoundingClientRect()
    if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)close()
  }
})
document.addEventListener('fullscreenchange',()=>draw())
document.addEventListener('keydown',e=>{
 if(!u.ready||guard.active)return
 if(hardwareWait){
   if(e.key==='Escape'){e.preventDefault();act('hardwareHome')}
   return
 }
 if(e.ctrlKey||e.metaKey||e.altKey)return
 if(u.shutter){if(e.key==='Escape')act('cancelPhoto');return}
 if(e.code==='F3'){e.preventDefault();if(!e.repeat)act('stats');return}
 if(u.modal){
   if(u.modal==='chapters'&&['ArrowRight','ArrowLeft','Digit1','Digit2','Digit3','Digit4'].includes(e.code)){
     const page=e.code.startsWith('Digit')?+e.code.slice(-1)-1:(u.logPage+(e.code==='ArrowRight'?1:3))%4
     e.preventDefault()
     if(!e.repeat)browseLog(page,true)
   }else if(u.modal==='chapters'&&['ArrowUp','ArrowDown'].includes(e.code)){
     const list=Array.from($('logList').querySelectorAll('.logRecord'))
     const i=list.indexOf(document.activeElement)
     e.preventDefault()
     const next=i<0?+($('logCover').dataset.row):bound(i+(e.code==='ArrowDown'?1:-1),0,list.length-1)
     list[next]?.focus()
   }
   if(u.modal==='art'&&['ArrowRight','ArrowLeft'].includes(e.key))act('artStep:'+(e.key==='ArrowRight'?1:-1))
   return
 }
 if(u.view==='exhibit'){
    if(e.target.id==='proofWipe'){
      const pct={Home:0,End:100,ArrowLeft:u.split-2,ArrowRight:u.split+2,ArrowDown:u.split-2,ArrowUp:u.split+2,PageUp:u.split+10,PageDown:u.split-10}[e.code]
      if(pct!==undefined){e.preventDefault();wipe(pct);return}
    }
    const k={ArrowLeft:'proofStep:-1',ArrowRight:'proofStep:1',KeyA:'proofMode:100',KeyB:'proofMode:0',KeyS:'proofMode:50',KeyR:'proofReset',KeyE:'proofGo',Escape:'proofBack'}[e.code]
    if(k){e.preventDefault();if(!e.repeat)act(k)}
    return
 }
 if(u.view==='until')return story.keyboard(e)
 if(u.view==='farshore')return route.hot(e)
 if(u.view==='gantry'&&!u.photo&&hauler.hot(e))return
 if(u.view==='preview'){
   const shelf=document.querySelector('.filmShelf[open]')
   if(shelf&&e.code==='Escape'){
      e.preventDefault();shelf.open=false;shelf.querySelector('summary')?.focus();return
   }
   if(e.target.closest?.('.filmShelf')&&['Space','Enter'].includes(e.code))return
   if(e.target.id==='previewClock'&&['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return
   const k={KeyE:currentFilm(u).entrances?'practiceShot':null,KeyH:'previewClean',Space:'previewPlay',ArrowLeft:'previewStep:-1',ArrowRight:'previewStep:1',Escape:u.preview.clean?'previewClean':'home'}[e.code]
   if(k){e.preventDefault();if(!e.repeat)act(k)}
   return
 }
 if(u.view==='berth'){
   const k=shipyard.keyboard(e)
   if(k){e.preventDefault();if(!e.repeat)act(k);return}
 }
 if(u.view==='sunrise'&&u.dawn.kite&&!u.photo){
   if(['kiteClock','trimClock','primeClock'].includes(e.target.id)&&['ArrowLeft','ArrowRight','Home','End'].includes(e.code))return
   const k=u.dawn.kite.prime?primes.keyboard(e.code):u.dawn.kite.trim?trims.keyboard(e.code):u.dawn.kite.zero?zeros.keyboard(e.code):u.dawn.kite.link?links.keyboard(e.code):u.dawn.kite.relay?relays.keyboard(e.code,e.shiftKey):birds.keyboard(e.code)
   if(k){e.preventDefault();if(!e.repeat||k.startsWith('kiteStep:'))act(k)}
   return
 }
 if(u.view==='sunrise'&&u.dawn.survey){
   const k=tides.keyboard(e.code)
   if(k){e.preventDefault();if(!e.repeat)act(k)}
   else if(e.code==='KeyM'&&!e.repeat)act('sound')
   return
 }
 if(u.view==='sunrise'&&u.dawn.sail){
   if(e.target.id==='sailLength'&&['ArrowLeft','ArrowRight','Home','End'].includes(e.code))return
   const k=rollout.keyboard(e.code)
   if(k){e.preventDefault();if(!e.repeat)act(k)}
   else if(e.code==='KeyM'&&!e.repeat)act('sound')
   return
 }
 if(u.view==='sunrise'&&u.dawn.thermo){
   const k=circulation.keyboard(e.code)
   if(k){e.preventDefault();if(!e.repeat)act(k)}
   else if(e.code==='KeyM'&&!e.repeat)act('sound')
   return
 }
 if(u.view==='sunrise'&&u.dawn.cold){
   const k=cabinet.keyboard(e.code)
   if(k){e.preventDefault();if(!e.repeat)act(k)}
   else if(e.code==='KeyM'&&!e.repeat)act('sound')
   return
 }
 if(u.view==='sunrise'&&u.dawn.review){
   const r=u.dawn.review
   if(e.target.id==='recClock'&&['End','Home'].includes(e.key))return
   const k={KeyH:'clean',KeyZ:'reverse',ArrowLeft:'left',ArrowRight:'right',Space:'play',KeyP:'play',KeyV:'eye',KeyB:'slow',
     Digit1:'0',Digit2:'1',Digit3:'2',Escape:r.clean?'clean':'back',KeyM:'mute'}[e.code]
   if(k){
     e.preventDefault()
     if(!e.repeat||e.code.startsWith('Arrow'))act(k==='mute'?'sound':'rec:'+k)
   }
   return
 }
 if(u.view==='sunrise'&&u.dawn.patrol){
   const a=u.dawn.patrol
   if(e.key==='Escape'){e.preventDefault();return act(a.go?'pilot:play':'endPatrol')}
   const atRest=lastStage(a)||a.stage==='brief'
   if(e.code==='KeyJ'&&atRest){
     e.preventDefault();if(!e.repeat)act(lastStage(a)?'flightLog:last':'flightLog:best')
     return
   }
   const k={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',
    KeyA:'left',KeyD:'right',KeyW:'up',KeyS:'down',KeyR:'grip',KeyG:'guide',KeyV:atRest?'deck':'eye',KeyF:'fine',KeyP:'play',KeyB:'slow',
    KeyM:'mute',Space:atRest?lastStage(a)?'retry':'launch':a.go?'brake':'play'}[e.code]
   if(k){
      e.preventDefault()
      const forward=a.stage==='success'&&u.until?.verified
      if(!e.repeat)act(k==='mute'?'sound':k==='retry'?(forward?'endPatrol':'retryPatrol'):'pilot:'+k)
   }
   return
 }
 if(u.view==='sunrise'&&!u.photo&&!u.dawn.run&&!u.dawn.patrol&&!u.dawn.pair&&e.code==='KeyO'){e.preventDefault();if(!e.repeat)act('palisade');return}
 if(u.view==='sunrise'&&!u.photo&&!u.dawn.run&&!u.dawn.pair&&!u.dawn.patrol&&e.code==='Digit0'){e.preventDefault();if(!e.repeat)act('rail');return}
 if(u.view==='sunrise'&&!u.photo&&!u.dawn.run&&!u.dawn.pair&&!u.dawn.patrol&&e.code==='KeyD'){e.preventDefault();if(!e.repeat)act('cupola');return}
 if(u.view==='sunrise'&&!u.photo&&!u.dawn.run&&!u.dawn.patrol&&!u.dawn.pair&&e.code==='KeyK'){e.preventDefault();if(!e.repeat)act('kite');return}
 if(u.view==='sunrise'&&!u.photo&&!u.dawn.run&&!u.dawn.patrol&&!u.dawn.pair&&e.code==='KeyG'){e.preventDefault();if(!e.repeat)act('survey:0');return}
 if(u.view==='sunrise'&&!u.photo&&!u.dawn.run&&!u.dawn.patrol&&!u.dawn.pair&&e.code==='KeyU'){e.preventDefault();if(!e.repeat)act('sail:0');return}
 if(u.view==='sunrise'&&!u.photo&&!u.dawn.run&&!u.dawn.patrol&&!u.dawn.pair&&e.code==='KeyT'){e.preventDefault();if(!e.repeat)act('loop:0');return}
 if(u.view==='sunrise'&&!u.photo&&!u.dawn.run&&!u.dawn.patrol&&!u.dawn.pair&&e.code==='KeyJ'){e.preventDefault();if(!e.repeat)act('cold:0');return}
 if(u.view==='sunrise'&&!u.photo&&!u.dawn.run&&!u.dawn.pair&&e.code==='KeyI'){e.preventDefault();if(!e.repeat)act('patrol:0');return}
 if(u.view==='sunrise'&&u.dawn.pair){
   if(e.key==='Escape')return act('pause')
   const k={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',KeyR:'send',Space:'play',KeyM:'mute'}[e.code]
   if(k){
     e.preventDefault()
     if(!e.repeat||e.code.startsWith('Arrow'))act(k==='mute'?'sound':'slew:'+k)
   }
   return
 }
 if(u.view==='sunrise'&&!u.photo&&u.focus==='network'&&e.code==='KeyL'){e.preventDefault();if(!e.repeat)act('relayDrill:0');return}
 if(u.view==='sunrise'&&u.dawn.run){
   if((e.code==='KeyV'||e.code==='KeyK')&&u.dawn.skiff){
     e.preventDefault();if(!e.repeat)act(e.code==='KeyV'?'bootDeck':'endBoot')
     return
   }
   if(e.key==='Escape')return act('pause')
   const k={KeyQ:'pump',KeyW:'port',KeyE:'starboard',KeyR:'tx',Digit1:'0',Digit2:'12',Digit3:'24',Digit4:'36',Space:'clock',KeyM:'mute'}[e.code]
   if(k){e.preventDefault();if(!e.repeat)act(k==='mute'?'sound':'boot:'+k)}
   return
 }
 if(u.view==='sunrise'&&!u.photo){
   if(e.code==='KeyH'||e.key==='Escape'&&u.dawn.clean){e.preventDefault();return act('dawnClean')}
   if(e.code==='KeyB'&&u.focus==='meridian'){e.preventDefault();if(!e.repeat)act('meridianNext');return}
   if(e.code==='KeyC'||e.key==='Escape'&&u.dawn.reel){e.preventDefault();if(!e.repeat)act('dawnReel');return}
   if(e.code==='Space'){e.preventDefault();if(!e.repeat)act('dawnPlay');return}
   if(+e.key>=1&&+e.key<=dawnCameras.length)return act('dawnShot:'+dawnCameras[+e.key-1])
 }
 if(e.key==='Escape')return act(u.photo?'photo':u.view==='home'?'settings':'pause')
 if(e.key==='Tab'||e.target.tagName==='INPUT'&&e.key.startsWith('Arrow'))return
 if(e.code==='KeyM'&&!e.repeat)return act('sound')
 if(u.photo){
   if(!e.repeat){
     if(e.code==='KeyH')act('toggleLens')
     if(e.code==='KeyP')act('shoot')
     if(e.code==='KeyF')act('plane:1')
     if(e.code==='BracketLeft')act('photoPose:-1')
     if(e.code==='BracketRight')act('photoPose:1')
   }
   return
 }
 if(u.view==='film'){if(e.code==='Space'){e.preventDefault();act('skipFilm')}return}
 if(e.code==='KeyP'&&!['launch','map','home'].includes(u.view)&&!(u.view==='ops'&&u.station<0))return act('photo')
 const hotkey={KeyA:'move:left',KeyW:'move:up',KeyS:'move:down',KeyD:'move:right',ArrowLeft:'move:left',ArrowUp:'move:up',ArrowDown:'move:down',ArrowRight:'move:right',KeyQ:'turn:-1',KeyE:'turn:1',Space:'dock'}
 if(u.view==='rendezvous'){
   const move=hotkey[e.code]
   const action=move?.startsWith('move:')?move.replace('move:','rcs:'):({Space:'approach',KeyX:'steady',KeyB:'brake',KeyC:'tracking'})[e.code]
   if(action){e.preventDefault();if(!e.repeat)act(action);return}
 }
 if(u.view==='arm'){
   if(p.arm.installed.length===2)return
   const cmd=e.code==='KeyV'?'armEye':p.arm.slide?{
     Digit0:'seatDrive:0',Digit1:'seatDrive:1',Digit2:'seatDrive:2',Digit3:'seatDrive:3',
     KeyB:'seatHelp',KeyF:'seatSlow',KeyX:'seatStep',Space:'seatRun',KeyE:'seatLatch',KeyR:'seatExit'
   }[e.code]:e.code==='KeyF'?'seatManual':null
   if(cmd){e.preventDefault();if(!e.repeat)act(cmd);return}
 }
 if(u.view==='arm'&&hotkey[e.code]){e.preventDefault();return act(hotkey[e.code])}
 if(u.view==='live'&&!u.photo&&!p.reduce&&e.code==='KeyG'){e.preventDefault();if(!e.repeat)act('liveFrame');return}
 if(u.view==='launch'&&(e.code==='KeyV'||e.code==='KeyC')){e.preventDefault();if(!e.repeat)act('rangeCam');return}
 if(u.view==='launch'&&e.key.startsWith('Arrow')&&p.launch.stage<2&&!p.launch.assist){
   e.preventDefault()
   p.launch.throttle=bound(p.launch.throttle+(['ArrowLeft','ArrowDown'].includes(e.key)?-5:5),55,100)
   hud();return
 }
 if(e.code==='Space'){
   const l=p.launch
   const action=({launch:l.miss?'retryBurn':l.hold||l.stage===3&&l.go?'latch':!l.go?'ignite':'pause',live:'runLive',lab:'labPlay'})[u.view]
   if(action){e.preventDefault();if(!e.repeat)act(action)}
 }
})
document.addEventListener('visibilitychange',()=>{
  last=performance.now()
  pauseAudio();dawnAudio()
  if(document.hidden&&!guard.active){
    route.pause();primes.stash();trims.stash();zeros.stash();links.stash()
    const gantry=u.view==='gantry'?u.hoist:null
    const operating=gantry&&!gantry.tape&&!gantry.relive&&(gantry.s?.go||gantry.check?.go||gantry.task?.go)
    if(gantry)hauler.stash()
    persist()
    if(!u.modal&&(operating||u.dawn.kite?.prime?.play||u.dawn.kite?.trim?.play||u.dawn.kite?.zero?.play||u.dawn.kite?.link?.play||u.dawn.kite?.relay?.play||u.dawn.patrol?.go||(u.view==='live'&&p.live.go)||(u.view==='launch'&&p.launch.go)||(u.view==='rendezvous'&&p.rendezvous.go)||u.view==='film'||u.view==='berth'&&(u.build.trial?.play||u.build.watch?.play||u.build.play)))show('pause')
  }
})
window.addEventListener('pagehide',()=>{if(u.view==='gantry')hauler.stash();route.save();primes.stash();trims.stash();zeros.stash();persist()})

let checkpoint=0
function paintFilm(){
  const f=$('film'),t=u.film
  if(!f)return
  const limit=(a,b)=>bound((t-a)/(b-a))
  const shot=shots.filter(v=>t>=v).length
  const cut=shots.reduce((most,pt)=>Math.max(most,bound(1-Math.abs(t-pt)/.42)),0)
  f.dataset.shot=shot
  f.style.setProperty('--cut',Math.max(1-limit(0,.65),cut))
  f.style.setProperty('--type',shot===0?limit(.53,1.4)*(1-limit(4,5.1)):
    shot===1?limit(6.1,6.9)*(1-limit(9.1,10.45)):shot===2?limit(11.85,12.66)*(1-limit(15,16.5)):limit(21.6,23.85))
  f.style.setProperty('--head',t/endTime)
}
function feedSlide(a,seconds){
 const s=a.slide,guard=s.guard
 strokeStep(s,a.item,seconds)
 if(!guard&&s.guard)sfx.fire('alert')
 else if(!s.go&&seated(s))sfx.fire('clamp')
}
function simulation(dt,now,realTime){
 // Cinematics and confirmed dispatch legs contain no timing input. Let
 // them follow visible wall time even on throttled displays. Continue to
 // cap the interactive stages at their own simulation step limits.
 if(u.view==='until')return story.tick(Math.min(realTime,1.5),now)
 if(u.view==='farshore')return route.tick(dt,now)
 if(u.view==='gantry')return hauler.tick(dt,now)
 if(u.view==='preview'){
   const cut=u.preview
   if(!cut.play||receiverWait(u))return
   cut.time=Math.min(reelEnd(),cut.time+dt)
   if(receiverWait(u)){cut.time=currentFilm(u).chaptersAt[5];refresh=0;cut.clean=false;showReelTools();draw()}
   if(cut.time>=reelEnd()){ 
     cut.play=cut.clean=false;showReelTools();draw()
   }
   if(now>=refresh||!cut.play){
      refresh=now+64
      dawnAudio()
      document.body.classList.toggle('reelIdle',cut.play&&now-lastTouch>2350)
      update('content',ui.content())
   }
   return
 }
 if(u.view==='berth'){
    shipyard.tick(dt,now)
    if(u.build.film&&now>=refresh){
      dawnAudio()
      document.body.classList.toggle('reelIdle',u.build.play&&now-lastTouch>2300)
      refresh=now+80
    }
    return
  }
 if(u.view==='sunrise'&&u.dawn.kite?.link)return links.run(dt,now)
 if(u.view==='sunrise'&&u.dawn.kite?.prime)return primes.run(dt,now)
 if(u.view==='sunrise'&&u.dawn.kite?.trim)return trims.run(dt,now)
 if(u.view==='sunrise'&&u.dawn.kite?.zero)return zeros.run(dt,now)
 if(u.view==='sunrise'&&u.dawn.kite?.relay)return relays.run(dt,now)
 if(u.view==='sunrise'&&u.dawn.kite)return birds.tick(dt,now)
 if(u.view==='sunrise'&&u.dawn.survey)return tides.tick(dt,now)
 if(u.view==='sunrise'&&u.dawn.sail)return rollout.tick(dt,now)
 if(u.view==='sunrise'&&u.dawn.thermo)return circulation.tick(dt,now)
 if(u.view==='sunrise'&&u.dawn.cold)return cabinet.tick(dt,now)
 if(u.view==='sunrise'&&u.dawn.review){
   const r=u.dawn.review
   if(!r.play)return
   const event=runFlight(r,Math.min(realTime,.176))
   if(event==='end'){draw();return}
   if(event)sfx.fire(event)
   if(!r.clean&&(event||now>=refresh)){update('content',ui.dawnPanel());refresh=now+34}
   return
 }
 if(u.view==='sunrise'&&u.dawn.patrol?.go){
    const a=u.dawn.patrol
    const previous=a.action
    const event=advancePilot(a,Math.min(.176,realTime))
    u.dawn.phase=motePhase(a)
    if(event==='success'){
       story.flight(a)
       saveFlight(p,a)
       p.patrols[a.mode]=Math.max(p.patrols[a.mode],a.stars)
       persist();sfx.fire('success')
    }else if(event==='timeout')sfx.fire('failure')
    else if(event==='lock')sfx.fire('clamp')
    else if(event==='aligned')sfx.fire('servo')
    else if(event==='repaired')sfx.fire('link')
    else if(event==='pilot')sfx.fire('puff')
    else if(event==='hold')sfx.fire('pulse')
    else if(event==='incomplete')sfx.fire('alert')
    else if(a.stage==='service'){
      if(previous<serviceTimes.brace&&a.action>=serviceTimes.brace)sfx.fire('brace')
      if(previous<serviceTimes.verify&&a.action>=serviceTimes.verify&&a.proof===3)sfx.fire('index')
    }
    if(now>=refresh||event){update('content',ui.dawnPanel());refresh=now+42}
    return
 }
 if(u.view==='sunrise'&&u.dawn.pair?.go){
    const pair=u.dawn.pair
    const event=advanceOptics(pair,Math.min(.18,realTime))
    if(event)sfx.fire(event==='lock'?'link':'failure')
    if(now>=refresh||event){update('content',ui.dawnPanel());refresh=now+32}
    return
 }
 if(u.view==='sunrise'&&u.dawn.run?.go){
    const s=u.dawn.run
    const event=advanceBus(s,Math.min(.17,realTime)*s.rate)
    u.dawn.phase=s.seconds/30
    if(s.result){
      p.restarts[s.mode]=Math.max(p.restarts[s.mode],s.stars)
      sfx.fire(s.stars?'success':'failure')
      sfx.theme(s.stars?'score':'eclipse')
      persist()
    }else if(event)sfx.fire(s.signal==='computed'?'link':s.signal==='ready'?'pulse':'clamp')
    if(now>=refresh||event){dawnAudio();update('content',ui.dawnPanel());refresh=now+75}
    return
 }
 if(u.view==='sunrise'&&u.dawn.play){
    const s=u.dawn
    s.phase=Math.min(1,s.phase+Math.min(realTime,.85)/30)
    if(s.phase>=1)s.play=false
    if(now>=refresh||!s.play){
      dawnAudio()
      if(s.reel&&s.play){
        document.body.classList.toggle('reelIdle',now-lastTouch>2300)
      }
      if(s.reel&&!s.play){
        s.reel=false;s.clean=false;showReelTools();draw(true)
      }else update('sunPlayer',ui.dawnPlayer())
      refresh=now+52
    }
    return
 }
 if(u.view==='ops'&&u.transfer){
   u.transfer.time+=dt
   const ratio=bound(u.transfer.time/u.transfer.span)
   $('console')?.style.setProperty('--sent',ratio)
   if(ratio===1){
     const s=p.shifts[u.mode],a=plan(s)
     u.transfer=null
     if(!commit(s))return draw()
     if(a.last){
       p.best[u.mode]=Math.max(s.sent,p.best[u.mode]);sfx.fire(starsEarned(s)?'success':'failure')
     }else{
       sfx.fire(a.lost?'alert':'pulse')
       toast(t(`已交付 ${a.moved} 块 · 过期 ${a.lost} 块 · 补给 +${a.income}`,`${a.moved} delivered · ${a.lost} expired · +${a.income} supply`))
     }
     persist();draw()
     const node=$('console')
     if(node)node.scrollTop=0
   }
   return
 }
 if(u.view==='film'){
   const clock=sfx.playhead()
   const step=u.film+Math.min(.35,realTime)
   u.film=Math.min(endTime,clock!==null&&p.audio&&clock>u.film&&Math.abs(clock-step)<1.5?clock:step)
   paintFilm()
   if(u.film>=endTime)report()
   return
 }
 let changed=false
 if(finish){
   finish=Math.max(0,finish-dt)
   if(!finish)return report()
   return
 }
 if(u.view==='launch'&&p.launch.go){
   const s=p.launch
   const before=s.time
   burn(s,dt)
   if(Math.ceil(before)!==Math.ceil(s.time)&&before<-.01)sfx.fire('tick')
   if(before< -1.09&&s.time>=-1.09)sfx.fire('lift')
   if(before<4&&s.time>=4)sfx.fire('alert')
   if(before<10&&s.time>=10)sfx.fire('link')
   if(s.hold||s.miss)checkStage()
   changed=true
 }
 if(u.view==='rendezvous'&&(p.rendezvous.go||p.rendezvous.locked)){
   const s=p.rendezvous
   if(s.locked){
     const old=s.action
     s.action=Math.min(1,old+dt/2.08)
     if(old<.7&&s.action>=.7)sfx.fire('clamp')
     if(s.action>=1)return report()
   }else{
     const before=dockRead(s),braking=s.brake
     approach(s,dt)
     const current=dockRead(s)
     if(s.miss||s.locked){sfx.fire(s.miss?'failure':'servo');persist()}
     else if(!before.window&&current.window&&!s.brake)sfx.fire('alert')
     else if(!before.aim&&current.aim)sfx.fire('link')
     else if(!braking&&s.brake)sfx.fire('puff')
   }
   changed=true
 }
 if(u.view==='deploy'&&p.deploy.busy){
   const d=p.deploy,k=d.busy
   d[k]=Math.min(1,d[k]+dt/(p.reduce?.45:3.85))
   if(d[k]>=1){d.busy='';sfx.fire('clamp');persist()}
   changed=true
 }
 if(u.view==='arm'&&p.arm.slide?.go&&!p.arm.locked){
   feedSlide(p.arm,dt*(p.arm.slide.slow?.25:1))
   changed=true
 }
 if(u.view==='arm'&&p.arm.locked){
   const s=p.arm,v=s.action
   s.action=Math.min(1,v+dt/latchTime(s))
   if(v<.621&&s.action>=.621){
     sfx.fire('clamp')
     if(!p.reduce&&u.armEye===2){u.armEye=1;draw();scene?.fit(true)}
   }
   if(v<.8&&s.action>=.8)sfx.fire('servo')
   if(s.action>=1){
     nextArm(s)
     u.armEye=0
     persist()
     if(s.installed.length===2)return report()
     u.focus='arm'
     draw();scene?.fit(true)
   }
   changed=true
 }
 if(u.view==='live'&&p.live.go){
   const s=p.live
   const sent=s.sending
   if(advance(s,dt*2*s.rate)){
     sfx.fire('pulse')
     if(s.time===35)sfx.fire('alert')
     if(s.time===72&&$('console'))requestAnimationFrame(()=>{$('console')?.scrollTo(0,999)})
     persist()
     if(s.time>=90){hud();return report()}
     if(s.time===55||s.time===72||s.time===35){
        toast(s.time===55?t('进入地影 · 电池接管负载','Eclipse · on batteries'):s.time===72?t('地面站可见 · 开始下传','Ground contact · send the map'):t('阀门跳闸 · 检查散热','Valve trip · check cooling'))
     }
   }
   if(sent&&!s.sending)sfx.fire('link')
   changed=true
 }
 if(u.view==='lab'&&u.lab.go){
    u.lab.time=Math.min(90,u.lab.time+dt*5)
    if(u.lab.time===90)u.lab.go=false
    changed=true
 }
 if(changed){
    if(now>checkpoint){checkpoint=now+900;persist()}
    if(now>=refresh||(!p.launch.go&&!p.rendezvous.go&&!p.live.go&&!u.lab.go&&!p.deploy.busy&&!p.arm.locked&&!p.arm.slide?.go)){hud();refresh=now+64}
 }
}
let hardwareWait='',hardwareTimer=0
// A scene transfer must never run down a timed operation or a film cue.
// Keep cached transitions quiet, and leave a way out even on a stalled link.
function hardwareStatus(status){
  hardwareWait=status==='ready'?'':status
  // Protect sliders and captured drags immediately, before the prompt delay.
  $('content').inert=$('space').inert=!!hardwareWait
  if(hardwareWait)dragging=divider=null
  last=performance.now()
  pauseAudio()
  clearTimeout(hardwareTimer)
  const current=$('hardwarePrompt')
  if(!hardwareWait){
    current?.close();current?.remove()
    dawnAudio()
    return
  }
  function prompt(){
    if(guard.active||!hardwareWait)return
    const failed=hardwareWait==='failed'
    const panel=current??document.createElement('dialog')
    panel.id='hardwarePrompt'
    panel.setAttribute('aria-labelledby','hardwareTitle')
    const home=t('返回首页','Main menu'),retry=t('重新加载','Retry')
    const title=failed?t('设备模型加载失败','Equipment unavailable'):t('正在加载设备模型…','Loading equipment…')
    panel.innerHTML='<div class="dialogBar" role="status" id="hardwareTitle">'+title+'</div>'+
      '<div class="dialogBody linear"><button class="secondary" data-go="hardwareHome">'+home+'</button>'+
      (failed?'<button class="primary" data-go="hardwareRetry" autofocus>'+retry+'</button>':'')+'</div>'
    if(!current){
      document.body.appendChild(panel)
      panel.addEventListener('cancel',e=>{e.preventDefault();act('hardwareHome')})
      panel.showModal()
    }else panel.querySelector(failed?'.primary':'.secondary')?.focus()
  }
  if(!current&&status==='loading')hardwareTimer=setTimeout(prompt,220)
  else prompt()
}
function display(status){
  if(status.startsWith('station-')){
    if(!$('splash'))return
    const [,count,total]=status.split('-')
    $('partCount').textContent=count+' / '+total
    $('firstPass').max=Number(total)
    $('firstPass').value=Number(count)
    const retry=$('splash').querySelector('.reloadScene')
    for(const anim of retry?.getAnimations?.()||[])anim.currentTime=0
    if(count===total)$('flightLoading').textContent=t('准备首帧','Preparing first frame')
    return
  }
  if(status.startsWith('hardware-'))return hardwareStatus(status.slice(9))
  if(status.startsWith('echo-')){
    u.receiver=status.slice(5)
    if(u.view==='preview'&&u.preview.name==='arc'){
      last=performance.now()
      dawnAudio();draw()
    }
    if(u.dawn.kite?.ground||u.view==='exhibit'&&u.plate?.echo){
      last=performance.now()
      draw()
    }
    return
  }
  if(status==='restored'){
    try{
      scene.render(performance.now(),0)
      if(!scene.unavailable())guard.show('online')
      else guard.show('failed')
    }catch(err){console.error(err);guard.show('failed')}
  }else guard.show(status)
}
function bootControls(busy){
  for(const id of ['nav','content','foot','labels','telemetry','modeltools'])$(id)?.toggleAttribute('inert',busy)
}
function boot(ok){
  u.ready=true
  last=performance.now()
  $('splash')?.remove()
  saveWarning()
  bootControls(false)
  $('fallback').hidden=ok
  const retry=$('fallback').querySelector('button')
  if(ok)retry.removeAttribute('data-go')
  if(!ok){
    $('flatNote').textContent=t('三维场景未载入。检查网络与 WebGL 2。','3D unavailable. Check connection and WebGL 2.')
    retry.dataset.go='reload3D'
    retry.textContent=t('重试','Retry')
  }
  if(!guard.active)document.body.classList.toggle('flat',!ok)
  draw()
  if(earlyRoute&&!guard.active){
    earlyRoute=false
    openingPlate=openingPage=-1
    openingGrip=false
    applyRoute()
  }
  if(openingPlate>=0&&ok&&!guard.active){
    const page=openingPlate;openingPlate=-1
    watchStudy(page)
  }
  if(openingGrip&&!guard.active){openingGrip=false;act('openArm',true)}
  if(openingPage>=0&&!guard.active){
    const page=openingPage;openingPage=-1
    browseLog(page)
  }
  if(guard.active){
    if(!ok)guard.show('failed')
    else if(!scene.unavailable()){
      if(u.photo)scene.photo(true)
      display('restored')
    }
  }
}
function startDisplay(){
  if(hardwareWait)hardwareStatus('ready')
  try{
    const previous=u.lens
    scene=director($('space'),read,select,boot,releaseCamera,null,display)
    u.lens=Object.assign(scene.lens,previous)
  }catch(err){console.error(err);boot(false)}
}
// While assembling, only the destination can change. A selection never
// advances the clock or commits gameplay. The last route wins at boot.
function flightChoice(hash){
  const row=$('bootPicks')
  if(!row)return
  row.hidden=!['',storyHash,'#mimo','#mote','#missions'].includes(hash)
  $('bootChoice').textContent=t('载入后进入','Start with')
  const labels=[t('直到日出','Until Sunrise'),t('米墨 07','MIMO 07'),t('任务选择','Missions')]
  row.querySelectorAll('a').forEach((a,i)=>{
    a.textContent=labels[i]
    const href=a.getAttribute('href')
    if(hash===href)a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
  })
}
function applyRoute(){
  const hash=location.hash,page=inLog(hash)
  if(!u.ready){
    earlyRoute=hash!==bootPath
    flightChoice(hash)
    scene?.warmInspection?.(hash===storyHash||hash==='#mimo'||hash==='#mote')
    const reload=$('splash')?.querySelector('.reloadScene')
    reload?.setAttribute('href',location.pathname+location.search+hash)
    return
  }
  if(guard.active||finish>0)return
  if(studyIndex(hash)>=0)return watchStudy(studyIndex(hash))
  if(page>=0){
    if(u.view==='exhibit')navigate('home')
    return browseLog(page)
  }
  if(hash==='#mimo'){
    act('dispatchMote:0',true)
    if(u.dawn.patrol?.stage==='brief'&&!u.dawn.patrol.deck)act('pilot:deck',true)
    return
  }
  const allowed={[storyHash]:'until','#eva':'eva','#bolt-1':'boltRun:0','#bolt-2':'boltRun:1','#bolt-3':'boltRun:2','#rail':'rail','#scan-1':'scanRun:0','#scan-2':'scanRun:1','#scan-3':'scanRun:2','#farshore':'farshore','#farshore-1':'farStart:0','#farshore-2':'farStart:1','#farshore-3':'farStart:2','#seed':'seed','#seed-1':'seedRun:0','#seed-2':'seedRun:1','#seed-3':'seedRun:2','#gantry':'gantry','#hoist-1':'hoistJob:0','#hoist-2':'hoistJob:1','#hoist-3':'hoistJob:2','#cupola':'dispatchCupola','#meridian':'meridian','#prime':'dispatchPrime:0','#palisade':'dispatchPalisade','#trim':'dispatchTrim:0','#tern':'dispatchTern','#limen':'dispatchLimen','#zero':'dispatchZero:0','#vernier':'dispatchVernier','#relay':'dispatchRelay:0','#tangent':'dispatchTangent','#formation':'dispatchGroup','#downlink':'dispatchLink:0','#echo':'dispatchEcho','#kite':'dispatchKite','#survey':'dispatchSurvey:0','#imager':'imager','#grapple':'openArm','#mote':'dispatchMote:0','#array':'dispatchSail:0','#thermal':'dispatchLoop:0','#rack':'dispatchRack:0','#flight':'preview','#inspection':'inspection','#return':'arc','#sunrise':'sunrise','#shipyard':'berth','':'home'}
  if(Object.prototype.hasOwnProperty.call(allowed,hash))act(allowed[hash],true)
}
window.addEventListener('hashchange',applyRoute)
if($('splash')){
  bootControls(true)
  flightChoice(location.hash)
  $('flightLoading').textContent=t('载入轨道计算站','Preparing orbital station')
  const reload=$('splash').querySelector('.reloadScene')
  reload.textContent=t('重新加载','Reload')
  reload.setAttribute('href',location.pathname+location.search+location.hash)
}
if(firstShore?.[1])route.handle('farStart','',+firstShore[1]-1)
draw()
startDisplay()
persist()
function tick(now){
  requestAnimationFrame(tick)
  const realTime=Math.max(0,(now-last)/1000)
  const dt=Math.min(realTime,.146)
  last=now
  if(!u.ready||hardwareWait||guard.active||document.hidden||u.modal&&u.modal!=='report')return
  if(!u.photo&&!u.modal&&u.view!=='exhibit')simulation(dt,now,realTime)
  sfx.wrench(u.view==='gantry'&&u.hoist?.eva&&!u.photo?u.hoist.task:null,u.hoist?.rate||1)
  scene?.render(now,dt)
  if(u.photo)focusMeter()
}
requestAnimationFrame(tick)


