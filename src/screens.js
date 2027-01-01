import {manifestMenu} from './manifest-menu.js'
import {slideUI,releaseUI,viewSwitch,logMessage} from './seating-ui.js'
import {presets} from './portraits.js'
import {vaultScreen} from './saves.js'
import {missionDesk} from './journal.js'
import {previewBar,filmShelf} from './prologue-ui.js'
import {berthUI} from './berth-ui.js'
import {relayCuts} from './kite-actions.js'
import {recentSurvey} from './survey-actions.js'
import {storyPanel,untilHelp} from './until-ui.js'
import {dawnUI} from './sunrise.js'
import {routes} from './dispatch.js'
import {operations} from './control.js'
import {ico,ib,btn,brand,mark,pad,number as num,measured,signed,formatTime,stars} from './glyph.js'
import {capture} from './limen-drive.js'
import {dockRead} from './rendezvous.js'
import {chapters,mod} from './profile.js'
import {bound,parts,geometry,aligned,flightData,telemetry,forecast,verdict,duration,sites,topology,routeBudget,designStats,kit,blueprints} from './flight.js'
import {predict,sample} from './physics.js'

const active=on=>on?'on':''
const pressed=v=>`aria-pressed="${v}"`
const disable=v=>v?'disabled':''
const flash=(text,good=true)=>`<span class="${good?'good':'bad'}">${text}</span>`
const primary=(a,text,icon='arrow',disabled=false)=>btn(a,`<span>${text}</span>${ico(icon)}`,'primary',disable(disabled))
const small=(en)=>`<small class="mono">${en}</small>`
const bar=(n,cls='')=>`<div class="meter ${cls}"><i style="width:${bound(n)*100}%"></i></div>`
const metric=(label,value,good)=>`<div class="metric"><span>${label}</span><b class="${good===undefined?'':good?'good':'bad'}">${value}</b>${good===undefined?'':`<i class="${good?'good':'bad'}">${good?ico('check'):'!'}</i>`}</div>`
function range(id,label,v,min,max,step,unit='',band=null,disabled=false){
  const pct=x=>(x-min)*100/(max-min)
  return `<div class="range"><label for="${id}">${label}<b>${v} ${unit}</b></label><div class="track">${band?`<div class="band" style="left:${pct(band[0])}%;width:${pct(band[1])-pct(band[0])}%"></div>`:''}
  <input ${disable(disabled)} id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${v}" style="--pct:${pct(v)}%"></div></div>`
}
const options=(id,arr,value)=>`<div class="segments">${arr.map(o=>{const [k,label]=Array.isArray(o)?o:[o,o];return btn(id+':'+k,label,active(k===value),pressed(k===value))}).join('')}</div>`
const hint=(msg,kind='')=>`<div class="hint ${kind}">${msg}</div>`
const multi=(label,controls)=>`<div class="multi"><span>${label}</span>${controls}</div>`
import {exhibitUI,albumRail} from './exhibit.js'
import {nodeHelp} from './seed-console.js'
import {farUI,farHeader,farLabels,farHelp} from './far-ui.js'
import {boltHelp} from './bolt-ui.js'
import {roverHelp} from './rail-ui.js'
import {gantryUI,gantryHelp} from './gantry-ui.js'
const artFiles=__ART__
const imageSrc=file=>window.orbitAssets?.[file]||'./art/'+file
const art=[['日出过境','First light'],['夜面巡航','Night pass'],['热控旋转接头','Rotary joint'],['算力匣','Compute cartridge'],['构型研究','Silhouettes'],['在轨展开','Unfolding'],['在轨检修','Orbital service'],['轨道集群','Constellation'],['散热翼选型','Radiators'],['光通信终端','Optical terminal'],['曙光号发射台','Aurora launchpad'],['抓取机构','Grapple'],['近距交会','Rendezvous'],['轨道计算站日出','Orbital dawn'],['货运对接环','Berthing collar'],['双轴光通信舱','Optical relay deck'],['海岸导流槽','Coastal flame trench'],['在轨船坞','Orbital shipyard'],['移舱拖船','Transfer tug'],['米墨巡检','MIMO inspection craft'],['液冷算力柜','Liquid-cooled drawers'],['太阳翼卷轴','Solar mandrel'],['机械腕抓取','Grapple wrist'],['潮汐遥感相机','Estuary imager'],['澜湾演练','Lan Bay · simulation'],['鸢 · 中继计算站','Kite relay'],['回声 · 光学地面站','Echo receiver'],['隔热层与线束','Blanket and harness'],['晨光编队','Procession'],['光学转台','Crosslink terminal'],['游标 · 回转环','Vernier bearing'],['昼门 · 软捕获环','Limen docking collar'],['燕鸥 · 货运船','Tern freighter'],['护环 · 检修口 07','Palisade · Service panel 07'],['晨昏线 · 海岸灯火','Meridian · Coast lights'],['舷窗 · 观测舱','Cupola · Pilot seat'],['远岸 · 轨道门架','Far Shore · Gantry'],['星种 · 算力节点','Seed · Edge node'],['车顶巡检 · R-35','Roof inspection · R-35'],['舱外作业 · EVA','Spacewalk · EVA']]

export function screen(p,u,t){
 const sun=dawnUI(p,u,t)
 const build=berthUI(p,u,t)

 const title=()=>[t('曙光升空','Liftoff'),t('近距交会','Rendezvous'),t('迎向太阳','First light'),t('在轨组装','Assembly'),t('地影 35','Eclipse'),t('星座织网','Constellation')]
 const short=()=>[t('发射','Launch'),t('交会','Dock'),t('展开','Deploy'),t('组装','Build'),t('运行','Operate'),t('星座','Network')]
 const glyphs=['launch','focus','solar','arm','lab','map']
 const names=()=>({ai:t('算力匣','AI core'),cell:t('储能匣','Battery'),cool:t('冷却泵','Pump'),laser:t('光终端','Laser'),solar:t('增效器','PV boost'),'':t('空位','Empty')})
 const brief=()=>[
  t('把最后一批设备送到近地轨道。主桁架已经就位，等待交会。','Deliver the final payload to the orbital truss waiting above Earth.'),
  t('用姿控喷嘴消除横向漂移，减速接入主桁架。','Brake lateral drift and make a slow approach to the docking ring.'),
  t('展开两组翼面。让蓝翼正对太阳，同时让白翼尽量避开直射。','Roll out the arrays. Turn the cells toward the Sun and the radiators edge-on.'),
  t('操纵机械臂，把计算模块和一件自选设备放进导轨。','Guide two modules onto the rails. Your choice of spare changes the next orbit.'),
  t('两片太阳翼失效。完成洪水制图，在地面站离线前传回结果。','Two wings failed. Process a flood map and deliver it before losing ground contact.'),
  t('在有限的补给下，把三个观测区接入第一座计算站。','Reach three observation regions on a limited deployment budget.')
 ]
 const pageTitle=(label,caption)=>`<div class="plateTitle"><small>${caption}</small><h2>${label}</h2></div>`
 const moduleIcon=k=>ico(k||'plus')+names()[k]
 const selected=(k)=>btn('focus:'+k,ico(k==='overview'?'station':k==='compute'?'ai':k==='network'?'laser':k)+`<span>${focusText()[k]}</span>`,active(u.focus===k),pressed(u.focus===k))
 const focusText=()=>({overview:t('全站','All'),solar:t('太阳翼','Solar'),thermal:t('散热翼','Thermal'),compute:t('算力舱','Compute'),arm:t('机械臂','Arm'),network:t('光通信','Optics')})
 const picTools=()=>`${ib('photo','camera',t('摄影模式','Photo mode'))}${ib('reset','focus',t('重置视角','Reset view'))}`
 function nav(){
  if(u.view==='until'){
     const quiet=u.until.book.quiet
     return btn('home',brand+'<strong>UMBRA <em>35</em></strong>','word','aria-label="'+t('返回主菜单','Main menu')+'"')+
       '<div class="navActions">'+btn('us:quiet','CC','usCC '+(quiet?'':'on'),'aria-label="'+t('剧情字幕','Story captions')+'" aria-pressed="'+!quiet+'"')+
       ib('us:view','focus',t('复位视角','Reset view'),'usView')+ib('help','info',t('操作说明','Flight guide'))+
       ib('sound',p.audio?'sound':'mute',p.audio?t('静音','Mute'):t('开启声音','Unmute'))+
       ib('settings','gear',t('设置','Settings'))+btn('lang',p.lang==='zh'?'EN':'中文','lang')+
       ib('pause','pause',t('暂停菜单','Pause menu'))+'</div>'
  }
  if(u.view==='farshore')return farHeader(p,u.fr,t)
  if(u.view==='gantry'&&u.hoist.clean&&!u.photo)return ib('hoistHud','full',t('恢复界面','Show controls'),'restoreCrane')
  if(u.view==='preview'){
    if(u.preview.clean)return ib('previewClean','full',t('恢复界面','Show controls'),'restoreHUD')
    return btn('home',brand+'<strong>UMBRA <em>35</em></strong>','word','aria-label="'+t('返回主菜单','Main menu')+'"')+
      '<div class="navActions">'+filmShelf(u,t)+ib('previewClean','focus',t('隐藏界面','Hide controls'))+
      ib('sound',p.audio?'sound':'mute',p.audio?t('静音','Mute'):t('开启声音','Unmute'))+
      ib('settings','gear',t('设置','Settings'))+(document.fullscreenEnabled?ib('full',document.fullscreenElement?'exit':'full',t('全屏切换','Toggle fullscreen'),'full'):'')+
      btn('home',t('退出','Exit'),'lang')+'</div>'
  }
  if(u.view==='berth'&&u.build.film&&u.build.clean&&!u.photo)return ib('bayClean','full',t('恢复界面','Show controls'),'restoreHUD')
  if(u.view==='sunrise'&&u.dawn.kite?.clean)return ib('kiteClean','full',t('恢复界面','Show controls'),'restoreHUD')
  if(u.view==='sunrise'&&u.dawn.survey?.clean)return ib('surveyClean','full',t('恢复界面','Show controls'),'restoreHUD')
  if(u.view==='sunrise'&&u.dawn.sail?.clean)return ib('sailClean','full',t('恢复界面','Show controls'),'restoreHUD')
  if(u.view==='sunrise'&&u.dawn.thermo?.clean)return ib('loopClean','full',t('恢复界面','Show controls'),'restoreHUD')
  if(u.view==='sunrise'&&u.dawn.cold?.clean)return ib('coldClean','full',t('恢复界面','Show controls'),'restoreHUD')
  if(u.view==='sunrise'&&u.dawn.review?.clean)return ib('rec:clean','full',t('恢复界面','Show controls'),'restoreHUD')
  if(u.view==='sunrise'&&u.dawn.clean&&!u.photo)return ib('dawnClean','full',t('恢复界面','Show controls'),'restoreHUD')
  if(u.view==='film')return `<div class="filmTag">${brand} <span>UMBRA 35</span></div><div class="navActions">${ib('sound',p.audio?'sound':'mute',p.audio?t('静音','Mute'):t('启用声音','Unmute'))}${ib('pause','pause',t('暂停菜单','Pause menu'))}</div>`
  if(u.photo)return ''
  const home=u.view==='home',i=chapters.indexOf(u.view)
  const markHome=home?`<div class="signature">${brand}<span>FLYNN GUO</span></div>`:btn('home',brand+`<strong>UMBRA <em>35</em></strong>`,'word',`aria-label="${t('返回主菜单','Main menu')}"`)
  return markHome+(i>=0?`<div class="steps">${short().map((s,n)=>`<div class="${n===i?'now':n<i?'done':''}">${n<i?ico('check'):pad(n+1)} <span>${s}</span></div>`).join('')}</div>`:'')+
  `<div class="navActions">${home?btn('preview',ico('play')+'<span>'+t('任务预演','Preview')+'</span>','artBtn previewLink','aria-label="'+t('任务预演','Preview')+'" '+disable(!u.ready))+btn('art',ico('art')+`<span>${t('概念图集','Art book')}</span>`,'artBtn',`aria-label="${t('概念图集','Art book')}"`):ib('help','info',t('操作说明','Flight guide'))}
  ${u.view==='sunrise'&&!u.dawn.run&&!u.dawn.pair&&!u.dawn.patrol&&!u.dawn.cold&&!u.dawn.thermo&&!u.dawn.survey&&!u.dawn.sail&&!u.dawn.kite?.link?ib(u.dawn.kite?'kiteClean':'dawnClean','focus',t('隐藏界面','Hide controls'))+(u.dawn.kite?.relay||u.dawn.kite?.zero||u.dawn.kite?.trim||u.dawn.kite?.prime?'':ib('photo','camera',t('摄影模式','Photo mode'))):''}
  ${u.view==='gantry'&&u.hoist?.until?ib('hoistHud','focus',t('隐藏界面','Hide controls')):u.view==='gantry'?ib('hoistHud','focus',t('隐藏界面','Hide controls'))+ib('photo','camera',t('摄影模式','Photo mode')):''}
  ${u.view==='berth'&&u.build.film?ib('bayClean','focus',t('隐藏界面','Hide controls'))+ib('photo','camera',t('摄影模式','Photo mode')):''}
  ${ib('sound',p.audio?'sound':'mute',p.audio?t('静音','Mute'):t('开启声音','Unmute'))}
  ${ib('settings','gear',t('设置','Settings'))}
  ${document.fullscreenEnabled?ib('full',document.fullscreenElement?'exit':'full',t('全屏切换','Toggle fullscreen'),'full'):''}
  ${home?btn('lang',p.lang==='zh'?'EN':'中文','lang'):ib('pause','pause',t('暂停菜单','Pause menu'))}</div>`
 }
 function home(){
  const r=p.until,done=r?.arrived&&r?.bolt,lost=r?.arrived&&!done
  const st=done?t('记录','LOG'):lost?t('复盘','REVIEW'):r?t('继续','RESUME'):'MIMO 07'
  const detail=done?t('澜湾已收图 · 查看飞行记录','Map delivered · View flight log'):lost?t('本圈未达标 · 查看复盘','Orbit incomplete · Review flight'):
    r?.bolt?t('03B 已复核 · 返回日照区','03B verified · Fly into sunlight'):
    r?.sortie?t('检查 03B 锁扣','Check the 03B latch'):
    r?.steps?.length===5?t('02 / 04 / 06 · 接管米墨','Pilot MIMO to ports 02, 04, 06'):
    r?.mod?t('第 '+[0,35,55,72,86][r.steps.length]+' 分钟 · 平衡供电与散热','Minute '+[0,35,55,72,86][r.steps.length]+' · Balance power and heat'):
    r?.switched===2?t('选择一件备用设备','Choose a spare for the last bay'):r?.switched===1?t('展开散热翼','Unfold the radiators'):
    t('和米墨一起，在一圈内传回洪水图','Deliver a flood map in one orbit.')

  return `<section class="menu">
    <div class="overline">AN ORBITAL AI DATA CENTER</div>
    <h1>${mark}</h1>
    <div class="subtitle">${t('地 影  3 5','ORBITAL ENGINEERING')}<i></i></div>
    <div class="games">
    ${btn('until',ico(done?'check':lost?'undo':'play')+'<span class="usEntryText">'+t('直到日出','Until Sunrise')+'<em>'+detail+'</em></span><small>'+st+'</small>'+ico('next'),'startGame untilEntry',disable(!u.ready))}
        ${btn('sunrise',ico('solar')+`<span>${t('轨道日出','Orbital dawn')}</span><small>FIRST LIGHT</small>`,'game sunriseLink',disable(!u.ready))}
    <div class="yardLinks">${btn('chapters',ico('campaign')+`<span>${t('任务选择','Missions')}</span>`,'game')}${btn('farshore',t('远岸计划','Far Shore')+ico('next'),'sideBuild fsEntry',disable(!u.ready))}</div>
    <div class="yardLinks">${btn('berth',ico('yard')+'<span>'+t('轨道船坞','Shipyard')+'</span>','game',disable(!u.ready))}${btn('yard',t('自由建造','Free build')+ico('next'),'sideBuild')}</div>
    <div class="yardLinks">${btn('opsList',ico('link')+`<span>${t('星座运营','Fleet operations')}</span>`,'game')}${btn('gantry',t('轨道吊装','Gantry')+ico('next'),'sideBuild',disable(!u.ready))}</div>
    <div class="usClassic">${btn('start',ico(p.active?'play':'launch')+`<span>${p.active?t('继续经典战役','Resume classic'):t('经典战役','Classic campaign')}</span>`,'game',disable(!u.ready))}${btn('tour',ico('orbit')+`<span>${t('在轨巡览','Explore station')}</span>`,'game')}</div>
    </div>
  </section>`
 }
 const captions=()=>[t('日出过境','First light'),t('地球夜面','Night pass'),t('晨昏交界','Terminator')]
 function foot(){
  if(u.view==='until'||u.view==='farshore')return ''
  if((u.view==='gantry'&&!u.photo)||u.view==='preview')return ''
  if(u.view==='berth'&&!u.photo)return build.foot()
  if(u.view==='sunrise'&&!u.photo)return ''
  if(u.view==='film')return `<span class="mono">${t('编队演示 · 距离已压缩','FORMATION · DISTANCES COMPRESSED')}</span>${btn('skipFilm',t('跳过','Skip')+ico('next'),'skip')}`
  if(u.photo&&u.shutter)return btn('cancelPhoto',t('取消曝光','Cancel exposure'),'exitPhoto')
  if(u.photo&&!u.lensOpen)return ib('toggleLens','gear',t('显示摄影参数','Show camera settings'),'quietOptic')+ib('shoot','camera',t('拍照保存','Capture'),'quietOptic')
  if(u.photo)return btn('photo','× '+t('退出摄影','Exit camera'),'exitPhoto')+btn('toggleLens',ico('gear')+t('参数','Lens'),'glass')+btn('shoot',ico('camera')+t('拍照保存','Capture'),'glass hot')
  if(u.view==='home')return `<div class="coords"><i></i>${t('近地轨道','LOW EARTH ORBIT')}<span>·</span> 90 MIN<span> / </span> 35 MIN ${t('地影','ECLIPSE')}</div><div class="scenery">${ib('backdrop:-1','prev',t('上一景','Previous light'))}<span>${pad(u.light+1)} <i></i> ${captions()[u.light]}</span>${ib('backdrop:1','next',t('下一景','Next light'))}</div>`
  if(u.view==='tour')return `<div class="strip">${Object.keys(focusText()).map(selected).join('')}</div>`
  if(u.view==='rendezvous')return `<span class="keynote">W A S D　${t('脉冲','PULSE')}　　X　${t('消漂','STOP DRIFT')}　　B　${t('制动','BRAKE')}　　C　${t('视角','CAMERA')}</span>`
  if(u.view==='ops')return `<span class="keynote">${u.station>=0?t('旋转检查设备　·　点击增配改装','DRAG TO INSPECT　·　SELECT A RETROFIT'):t('C　E　H　改装机组　　 ＋　增建中继　　 ●　路由负载','C　E　H　REFIT　　 ＋　ADD RELAY　　 ●　TRAFFIC')}</span>`
  if(u.view==='live'&&!p.reduce)return `<span class="keynote">G　${u.ground?t('切换站体跟随','FOLLOW STATION'):t('切换地平线跟随','TRACK EARTH')}　 ·　${t('拖动旋转　滚轮缩放','DRAG TO ORBIT　SCROLL TO ZOOM')}</span>`
  if(u.view==='arm'&&p.arm.slide)return `<span class="keynote">0–3 &nbsp; ${t('速度','SPEED')}　 X &nbsp; +0.25 s　 E &nbsp; ${t('锁止','LATCH')}</span>`
  if(u.view==='arm'&&p.arm.installed.length===2)return ''
   if(u.view==='arm')return `<span class="keynote">W A S D &nbsp; ${t('平移','MOVE')}　 Q E &nbsp; ${t('滚转','ROLL')}　 SPACE &nbsp; ${t('锁定','LOCK')}</span>`
  if(u.view==='launch')return `<div class="flyclock">AURORA &nbsp; / &nbsp; 35<i></i>${t('沿海发射场','COASTAL RANGE')}</div>`
  return `<span class="keynote">${u.view==='map'?t('点选节点 · 拖动地球 · 滚轮缩放','SELECT SITE · DRAG TO ROTATE · SCROLL TO ZOOM'):t('拖动旋转　滚轮缩放　点选设备聚焦','DRAG TO ORBIT　SCROLL TO ZOOM　SELECT A COMPONENT')}</span>`
 }
 function tools(){
  if(u.view==='until'||u.view==='farshore')return ''
  if((u.view==='gantry'&&!u.photo)||u.view==='preview')return ''
   if(u.view==='berth'&&!u.photo)return build.tools()
   if(u.view==='launch'&&!u.photo){
     const labels=[t('全景','Wide'),t('近景','Close'),t('箭载','Onboard')]
     return btn('rangeCam',ico('camera')+'<b>'+labels[u.launchView]+'</b><kbd>V</kbd>','rangeCam','aria-label="'+t('切换机位，当前','Change camera, current view ')+labels[u.launchView]+'"')
   }
   if(u.photo||['home','launch','film','sunrise'].includes(u.view))return ''
   if(u.view==='arm')return `<div class="rail armRail">${p.arm.item?viewSwitch(u.armEye,t):''}${picTools()}${!u.armEye?ib('zoom:1','plus',t('放大','Zoom in'))+ib('zoom:-1','minus',t('缩小','Zoom out')):''}</div>`
   if(u.view==='rendezvous')return `<div class="rail">${ib('photo','camera',t('摄影模式','Photo mode'))}${ib('tracking',u.focus==='tracking'?'orbit':'focus',u.focus==='tracking'?t('切换自由视角','Free view'):t('跟随视角','Tracking view'))}</div>`
   if(u.view==='ops'&&u.station<0)return `<div class="rail">${ib('opsList','campaign',t('选择班次','Scenarios'))}${ib('reset','focus',t('归位','Reset'))}${ib('zoom:1','plus',t('放大','Zoom in'))}${ib('zoom:-1','minus',t('缩小','Zoom out'))}</div>`
   const anchor=u.view==='live'&&!p.reduce?ib('liveFrame','map',u.ground?t('保持站体稳定','Follow station'):t('保持地平线稳定','Track Earth'),u.ground?'on':''):''
    const free=['tour','yard','lab'].includes(u.view)
   return `<div class="rail">${anchor}${free?ib('day',u.dark?'solar':'moon',t('切换昼夜','Toggle eclipse')):''}${u.view!=='map'?picTools():ib('reset','focus',t('归位','Reset'))}${ib('zoom:1','plus',t('放大','Zoom in'))}${ib('zoom:-1','minus',t('缩小','Zoom out'))}</div>`
 }
 function tour(){
  const words={
    overview:[t('轨道数据中心','Orbital AI data center'),'01 / 06 · UMBRA 35',t('沿主桁架安装的算力舱处理观测数据。点选设备，跟踪电力、热量和数据流。','Compute bays process observations. Select a component to follow power, coolant or data.')],
    solar:[t('追日阵列','Sun-tracking arrays'),'02 / 06 · 14 × 16.38 kW',t('日照下太阳翼给全站供电，余电存入电池。地影中发电归零。','Solar arrays power the bus and recharge batteries. Output drops to zero in eclipse.')],
    thermal:[t('双面散热翼','Two-sided radiators'),'03 / 06 · 480 m²',t('橙线为热液供给，蓝线为冷却回流。翼面以红外辐射向太空排热。','The hot supply is amber. The return is blue. Infrared radiation carries heat to space.')],
    compute:[t('模块化算力舱','Compute bays'),'04 / 06 · 100 kW IT',t('冷板带走芯片热量。紫色标记沿光纤主干流向前端通信设备。','Cold plates draw heat from the processors. Violet paths follow the optical trunk.')],
    arm:[t('检修机械臂','Service manipulator'),'05 / 06 · 6.25 + 6.20 m',t('双连杆调整腕部位置。两只夹爪抓住算力匣的顶部接头。','Two rigid booms position the wrist. Twin jaws engage the grapple collar.')],
    network:[t('光通信终端','Optical terminals'),'06 / 06 · CROSS-LINK',t('双终端为星间中继提供路径。星座任务中，要保证节点间的视线不被地球遮挡。','Twin heads relay data between stations. Earth must stay clear of the line of sight.')]
  }[u.focus]
  return `<section class="tourText">${small(words[1])}<h2>${words[0]}</h2><p>${words[2]}</p></section>`
 }


 function flight(){
  const s=p.launch
  const data=flightData(s)
  const phase=s.time<0?0:s.time<4?1:s.time<10?2:s.stage===0?3:s.stage===1?4:s.stage===2?5:6
  const labels=[t('点火准备','Preflight'),t('垂直爬升','Liftoff'),t('最大动压','Max Q'),t('助推器分离','Booster release'),t('一级分离','Staging'),t('抛整流罩','Fairing'),t('入轨关机','Cutoff')]
  const now=phase===6
  const sst=s.stage===0&&phase===2
  let advice=[
    t('主桁架已在轨。发射最后一批算力匣。起飞后按提示减推，保护载荷。','The truss is waiting. Deliver the last computing modules. Throttle back on cue.'),
    t('起飞后第 4 秒，推力降至 70% 左右，避开动压峰值。','At T+04 ease the throttle to about 70% to protect the payload.'),
    t('现在减推至绿色区间，保持到助推器分离。动压超过 32 kPa 会累积损伤。','Move into the green band now. Hold until booster release. Stress builds above 32 kPa.'),
    t('通过稠密大气，解锁两侧助推器。','Clear of dense air. Release the twin boosters.'),
    t('恢复满推，储备入轨速度。燃料耗尽后执行一级分离。','Restore full power to build speed. Release the core at burnout.'),
    t('二级点火。离开稠密大气后，抛开整流罩。','Upper stage firing. Jettison the fairing once clear.'),
    t('速度进入绿色区间时立即关机。目标 7.67 km/s。','Cut the engine in the green zone. Target 7.67 km/s.')
  ][phase]
  if(s.assist){
    if(phase<=2)advice=t('辅助驾驶接管推力。穿过最大动压区后，等待助推器分离指令。','Guidance is controlling thrust. Wait for booster release after Max Q.')
    if(phase===4)advice=t('辅助驾驶恢复满推。一级燃料耗尽后执行分离。','Guidance has restored full thrust. Release the core at burnout.')
    if(now)advice=t('辅助驾驶会在 7.67 km/s 关机。','Guidance will cut the engine at 7.67 km/s.')
  }
  if(s.miss)advice=s.miss==='speed'?t('速度超出 7.45–7.89 km/s。可以从最后一次点火重试。','Outside 7.45–7.89 km/s. Retry the final burn.'):t('动压超限。起飞第 4 秒将推力降至 70%，或打开辅助驾驶。','Pressure overload. Reduce thrust to 70% at T+04, or enable assistance.')
  const mainAction=s.miss?primary('retryBurn',t('重试本段','Retry burn'),'reset'):s.hold?
    primary('latch',[t('分离助推器','Release boosters'),t('分离一级','Separate core'),t('抛整流罩','Jettison fairing')][s.stage]||t('完成入轨','Orbit secured'),'launch'):
    !s.go?primary('ignite',s.time===-3?t('点火升空','Ignite'):t('继续飞行','Resume flight'),'launch'):
    now?primary('latch',t('立即关机','Cut engine'),'pause'):btn('pause',ico('pause')+t('暂停飞行','Pause flight'),'secondary wide')
  return `${pageTitle(s.miss?t('飞行中止','Hold'):labels[phase],'01　/　ASCENT')}
    <div class="readouts"><div>${small(t('高度','ALTITUDE'))}<strong>${Math.round(data.alt)} <em>km</em></strong></div><div>${small(t('速度','VELOCITY'))}<strong>${data.speed.toFixed(2)} <em>km/s</em></strong></div></div>
    ${now?`<div class="cutband"><i style="left:${data.trim*100}%"></i></div>${metric(t('关机窗口','Cutoff band'),'7.45 – 7.89',data.good)}`:
      range('throttle',t('推力','Thrust'),s.throttle,55,100,1,'%',sst?[62,76]:[92,100],s.assist||s.stage>1)+metric(t('动压','Dynamic pressure'),num(data.q)+' kPa',data.q<=32)+bar(s.stress/100,'stress')}
    ${hint(advice,s.miss?'bad':sst?'hot':'')}
    ${multi(t('辅助驾驶','Guidance'),btn('assist',s.assist?t('已开启','On'):t('关闭','Off'),'switch '+active(s.assist),pressed(s.assist)))}
    ${mainAction}`
 }

 function rendezvous(){
   const s=p.rendezvous,a=dockRead(s)
   if(s.locked){
      const state=capture(s)
      const engagement=Math.round(100*state.lock)
      const text=state.gap>.0001?t('导向瓣入槽，保持两端对准。','Seating the guides. Hold alignment.'):
        state.lock===1?t('锁钩闭合，正在压紧密封面。','Hooks seated. Compressing the seal.'):
        t('缓冲杆正在回拉，三个锁钩开始啮合。','Retracting dampers. Engaging the three hooks.')
      return `<div class="captureReport">
        ${pageTitle(state.pull>=1?t('捕获环锁定','Capture secure'):t('软捕获','Soft capture'),'02　/　LIMEN')}
        <div class="captureStroke">
          <div><small>${t('接口间隙','Face gap')}</small><strong>${Math.round(1000*state.gap)} mm</strong></div>
          <div><small>${t('回拉行程','Pull-in')}</small><strong>${Math.round(690*state.pull)} mm</strong></div>
        </div>
        <div class="captureHook" style="--jaw:${engagement}%">${t('锁钩','Hooks')} <i></i><i></i><i></i>${engagement}%</div>
        ${hint(text,'good')}${bar(s.action,'lock')}
      </div>`
   }
   const enabled=!s.assist&&!s.miss
   const issue={
     drift:t('横向漂移过大。进入圆心区时点消漂。','Excess drift. Arrest motion inside the target.'),
     fuel:t('推进剂已耗尽。减少反复变速，用初始漂移接近中心。','No propellant left. Use the initial drift to reach the center.'),
     speed:t('接近过快，已中止。余距进入绿色区间时制动。','Closing too fast. Brake inside the green band.'),
     offset:t('偏差超限。点方向键改变速度，进绿圈时消漂。','Missed the port. Adjust velocity with the arrows. Stop drift in the ring.')
   }
   let msg=s.miss?issue[s.miss]:
    s.assist?t('交会辅助已接管横移与制动。','Guidance is controlling translation and braking.'):
    !s.go?t('接近后，光点进绿圈时点消漂。余距 3 米时点制动。','Start. Stop drift in the green circle. Brake at 3 m.'):
    a.window&&!s.brake?t('现在制动，接触速度须低于 0.23 m/s。','Brake now. Approach at 0.23 m/s or less.'):
    a.aim&&!a.still?t('光点在圈内，立即消漂。','In the ring. Stop drift now.'):
    a.aim&&a.still?s.brake?t('保持对准，等待自动捕获。','Aligned. Wait for capture.'):t('横向已稳。余距 3 米时制动。','Alignment stable. Brake at 3 m.'):
    !a.still&&s.x*s.vx+s.y*s.vy<0?t('虚线预示漂移。光点进入圆心绿圈时，立即消漂。','Dashes show drift. Stop when the dot enters the green circle.'):
    t('方向键改变漂移速度。把光点送回绿圈，点消漂。','Pulse the arrows toward the center. Stop drift inside the ring.')
   const px=bound(50+s.x*26,3,97),py=bound(50-s.y*26,3,97)
   const jog=(k,icon,title,eng)=>btn('rcs:'+k,ico(icon),'ib',`aria-label="${t(title,eng)}" ${disable(!enabled)}`)
   const cue=s.go&&a.aim&&!a.still&&!s.assist
   return pageTitle(s.miss?t('交会中止','Approach aborted'):title()[1],'02　/　RENDEZVOUS')+
    `<div class="readouts"><div>${small(t('余距','DISTANCE'))}<strong>${s.gap.toFixed(2)} <em>m</em></strong></div><div>${small(t('接近速度','CLOSURE'))}<strong class="${a.slow?'good':''}">${s.v.toFixed(2)} <em>m/s</em></strong></div></div>
    <div class="brakeBand"><i style="left:${bound(s.gap/11.2)*100}%"></i></div>
    <div class="align">
      <div class="pad approachScope"><svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="38"/><circle cx="50" cy="50" r="22"/>
        <circle class="capture" cx="50" cy="50" r="6.37"/>
        <line x1="${px}" x2="${px+26*s.vx*8}" y1="${py}" y2="${py-26*s.vy*8}"/>
        <circle fill="${a.aim?'#81ffde':'#ffac69'}" cx="${px}" cy="${py}" r="2.65" />
      </svg></div>
      <div class="jog">${jog('up','up','向上脉冲','Pulse up')}${jog('left','back','向左脉冲','Pulse left')}
        ${btn('steady',t('消漂','Stop'),cue?'cue':'',disable(!enabled))}${jog('right','arrow','向右脉冲','Pulse right')}${jog('down','down','向下脉冲','Pulse down')}</div>
    </div>
    <div class="jogData">${flash(t('偏差 ','Δ ')+a.offset.toFixed(2)+' m',a.aim)}${flash(t('横移 ','Drift ')+a.drift.toFixed(2)+' m/s',a.still)}</div>
    ${hint(msg,s.miss?'bad':s.locked||a.ready?'good':cue||a.window&&!s.brake?'hot':'')}
    ${multi(t('交会辅助','Guidance'),btn('dockAssist',s.assist?t('已开启','On'):t('关闭','Off'),'switch '+active(s.assist),pressed(s.assist)))}
    ${s.miss?primary('approach',t('重试交会','Retry approach'),'reset'):
      `<div class="linear">${btn('brake',ico(s.brake?'play':'pause')+(s.brake?t('加速','Cruise'):t('制动','Brake')),'secondary brake '+(s.go&&a.window&&!s.brake&&enabled?'cue':''),disable(!enabled))}
      ${primary('approach',s.go?t('暂停接近','Hold'):s.time?t('继续接近','Resume'):t('开始接近','Approach'),s.go?'pause':'play')}</div>`}`
 }


 function deploy(){
  const s=p.deploy,{p:output,cooling,ready,absorbed}=geometry(s)
  const done=s.pv===1&&s.fin===1
  const deployButton=(n,title,icon)=>btn('open:'+n,ico(icon)+title+`<b>${s[n]===1?'✓':s.busy===n?Math.floor(s[n]*100)+'%':'＋'}</b>`,'wing '+active(s[n]===1),disable(s[n]===1||!!s.busy))
  const diff=s.yaw+s.roll-25
  return `${pageTitle(done?t('姿态校准','Sun alignment'):title()[2],'03　/　DEPLOYMENT')}
    ${done?'':`<p>${brief()[2]}</p><div class="controls">${deployButton('pv',t('展开太阳翼','Extend arrays'),'solar')}${deployButton('fin',t('展开散热翼','Extend radiators'),'thermal')}</div>`}
    ${done?`<div class="ranges">${range('yaw',t('整站偏航','Bus yaw'),s.yaw,-45,45,5,'°')}${range('roll',t('太阳翼微调','Array trim'),s.roll,-30,30,5,'°')}${range('shade',t('散热翼夹角','Radiator angle'),s.shade,35,90,5,'°')}</div>`:''}
    <div class="read">${metric(t('太阳能','Solar'),num(output)+' / 227 kW',output>=227)}${bar(output/229.32)}${metric(t('净排热','Heat rejection'),num(cooling)+' / 140 kW',cooling>=140)}${bar(cooling/150.42,'cool')}</div>
    ${hint(!done?t('共用电机母线，一次只能驱动一组翼面。','One motor bus. Deploy one assembly at a time.'):ready?(diff||absorbed>.01?t(`可以锁定。追日误差 ${diff}°，散热翼吸热 ${num(absorbed)} kW。继续微调可增加第 05 关余量。`,`Lock available. Sun error ${diff}°, panel heating ${num(absorbed)} kW. Trim both to zero for more margin in 05.`):t('太阳翼正对太阳，散热板避开直射。','Sun aligned. Radiators clear of direct light.')):t(`先将偏航调到太阳方位 25°，再调两组翼面。追日误差 ${diff}°，散热翼吸热 ${num(absorbed)} kW。`,`Slew the bus to 25°, then trim both panels. Solar error ${diff}°. Solar heating ${num(absorbed)} kW.`),ready?'good':'')}
    ${done?`<div class="linear deployActions">${btn('sunrise',ico('solar')+t('预览日出','View dawn'),'secondary')}${primary('commitDeploy',t('锁定姿态','Lock attitude'),'check',!ready)}</div>`:''}`
 }
 function arm(){
  const s=p.arm,w=s.installed.length,ok=aligned(s)
  const stats={cell:t('初始电量增加 9 kWh','Begin with 9 kWh extra'),cool:t('净排热能力提高 18 kW','Add 18 kW heat capacity'),laser:t('下传只需 2 分钟，星间链路更远','2 minute downlink and longer cross-links')}
  if(w===2)return pageTitle(t('两舱锁定','Both bays secured'),'04　/　ASSEMBLY　·　2 / 2')+
    '<div class="read">'+s.installed.map((k,i)=>metric(pad(i+1)+'　'+names()[k],ico('check'),true)).join('')+'</div>'+
    hint(t('查看已完成的装配不会改变其它航段。','Viewing this assembly keeps your flight checkpoint intact.'),'good')+
    (p.active&&p.cursor!==3?primary('start',t('继续 · ','Resume · ')+title()[p.cursor]):primary('chapters',t('任务选择','Missions')))+
    btn('retry',ico('reset')+t('重玩装配','Replay assembly'),'secondary')
  if(s.locked||s.slide)return pageTitle((s.locked?t('机械锁定','Capture'):t('精密落座','Soft seat')),'04　/　'+names()[s.item]+'　·　'+(w+1)+' / 2')+(s.locked?releaseUI(s,t):slideUI(s,t))
  const body=s.item?`<div class="align">
     <div class="pad" id="reticle" aria-label="${t('拖动定位','Drag to align')}"><i class="ring"></i><b style="left:${50+s.x*21}%;top:${50+s.z*21}%;transform:translate(-50%,-50%) rotate(${s.yaw}deg)"></b></div>
     <div class="jog">
       ${ib('move:up','up',t('向前','Forward'))}${ib('move:left','back',t('向左','Left'))}${ib('center','focus',t('微调至中心','Center translation'))}${ib('move:right','arrow',t('向右','Right'))}${ib('move:down','down',t('向后','Aft'))}
     </div>
    </div>
    <div class="jogData">${flash('X '+s.x.toFixed(2)+'m',Math.abs(s.x)<.082)}${flash('Z '+s.z.toFixed(2)+'m',Math.abs(s.z)<.082)}</div>
    ${multi(t('腕部旋转','Roll'),`<div class="turn">${ib('turn:-1','minus',t('逆时针','Roll left'))}${flash(s.yaw+'°',s.yaw===0)}${ib('turn:1','plus',t('顺时针','Roll right'))}</div>`)}
    ${hint(s.locked?t('抓爪下放，检查锁销…','Lowering and securing…'):ok?t('对准完成，允许下放。','Aligned. Clear to lower.'):t('拖动准星或点方向键，偏移不超过 0.08 m，再把腕部角度调到 0°。','Drag or nudge within 0.08 m of center, then roll to 0°.'),ok?'good':'')}
    ${ok?`<div class="seatChoice">${btn('seatManual',ico('focus')+t('精密落座','Soft seat'),'manualSeat','title="F"')}${primary('dock',t('自动下放','Auto lower'),'arm')}</div>`:primary('dock',t('下放并锁定','Lower and latch'),'arm',true)}`:
    `${logMessage(s.landed,t)?hint(logMessage(s.landed,t),'good'):''}<p>${t('主算力匣已接入。第二个舱位装什么？它会影响接下来的任务。','The AI core is online. Choose one upgrade for the next missions.')}</p>
     <div class="kitList">${parts.map(k=>btn('fit:'+k,ico(k)+`<span>${names()[k]}<small>${stats[k]}</small></span>`+ico('next'),'choice')).join('')}</div>`
  return pageTitle(s.item?names()[s.item]+t('对接',' capture'):t('选择增配','Choose payload'),'04　/　ASSEMBLY　·　'+(w+1)+' / 2')+body
 }


 function plot(trace,clock){
   const y=v=>63-bound(v/130)*59
   const poly=trace.map((v,i)=>`${i*4},${y(v)}`).join(' ')
   return `<svg class="plot" viewBox="0 0 360 68" preserveAspectRatio="none" aria-label="${t('储能曲线','Energy curve')}">
   <rect x="220" width="140" height="68" fill="#85b3ff" opacity=".125"/><rect x="288" width="56" height="68" fill="#8affdd" opacity=".11"/>
   <path stroke="#ffc696" stroke-dasharray="3 5" opacity=".55" d="M0 ${y(52)}h360"/>
   <polyline points="${poly}" fill="none" stroke="#74b5bc" opacity=".76" stroke-width="1.6" stroke-dasharray="3 2"/>
   <polyline points="${poly.split(' ').slice(0,Math.floor(clock)+1).join(' ')}" fill="none" stroke="#9cfbf0" stroke-width="2"/>
   <path d="M${clock*4} 0v68" stroke="#ffbd81" stroke-width="1.5"/>
   <circle cx="${clock*4}" cy="${y(trace[Math.floor(clock)])}" r="3.1" fill="#fff"/></svg>`
 }
 function liveAdvice(s,fc){
   const a=telemetry(s)
   if(s.time===90)return t('轨道结束。读取本圈飞行记录。','Orbit complete. Review flight data.')
   if(s.high>=2)return t('热缓冲已耗尽。本圈无法达标，可重试。','Thermal buffer exceeded. Retry the orbit.')
   if(s.time>=72&&s.time<86&&s.tx<duration(s.mod)){
     const latest=86-duration(s.mod)
     if(s.time>latest+s.tx+1e-7)return t(`已来不及传完。下次请在 ${latest}:00 前开始。`,`Too late to finish. Start by ${latest}:00 on the next orbit.`)
     return s.sending?t('下传中，保持散热。传输期间额外耗电 18 kW。','Transmitting at an extra 18 kW. Watch the heat.'):t(`地面站可见。最晚 ${latest}:00 启动，86:00 失联。`,`Start by ${latest}:00. Contact ends at 86:00.`)
   }
   if(s.time>=86&&s.tx<duration(s.mod))return t('错过地面站，下圈在第 72 分钟开始下传。','Contact lost. Retry and send at minute 72.')
   if(s.low<52-1e-6)return t('储能已低于 52 kWh。重试时降低地影功率。','Reserve fell below 52 kWh. Use less power in shadow on your next run.')
   if(s.work+(90-s.time)*100/60<135-1e-6)return t('剩余时间不足。重试时在白昼多算一些。','Even full power falls short. Process more in daylight on the next run.')
   if(s.time===35&&s.panels<=10)return t('阀门跳闸，散热板减少。手动恢复至 12 块，或降低负载。','Valve trip. Restore 12 panels or reduce load.')
   if(a.margin<0)return t('排热不足。增加散热板，避免热积累达到 2 kWh。','Open more panels. Stored heat must stay below 2 kWh.')
   if(fc.battery<52-1e-6)return t('预计日出电量偏低，降低 IT 功率。预测含下传耗电。','Reduce IT power. Dawn forecast includes downlink.')
   if(fc.work<135-1e-6)return t('运算量不足，适当增加 IT 功率。','Increase IT power to finish the flood map.')
   if(s.time<55)return t('日照段正在储能。第 55 分钟进入地影。','Bank energy for the eclipse at minute 55.')
   return s.time<72?t('电池供电。第 72 分钟打开下传链路。','On batteries. Open downlink at minute 72.'):t('下传完成。保持电量到日出。','Map delivered. Hold the reserve until sunrise.')
 }
 function coastLink(done=false){
   const found=recentSurvey(p)
   const label=found?t('澜湾 · '+found.best.count+' 张图块','Lan Bay · '+found.best.count+' tiles'):t('选拍 · 澜湾地图','Optional · Map Lan Bay')
   const detail=found&&done?t('查看影像','Open map'):t('遥感演练','Survey')
   return btn('coastSurvey',ico('camera')+'<span>'+label+'</span><small>'+detail+'</small>'+ico('next'),'coastLink')
 }
 function live(){
   const s=p.live,fc=forecast(s),a=telemetry(s)
   const tx=s.time>=72&&s.time<86,done=s.time>=90
   const ok=verdict(s).flags
   const clock=formatTime(s.time)
   return pageTitle((done?t('日出','Dawn'):a.day?t('日照','Sunlight'):t('地影','Umbra'))+'　'+clock,`05　/　OPERATIONS　·　${names()[s.mod]||'U35'}`)+
     (done?`<div class="read">${metric(t('最低电量','Min charge'),measured(s.low,52)+' / 52 kWh',ok[0])}${metric(t('最高积热','Peak heat'),measured(s.high,2)+' / 2 kWh',ok[1])}${metric(t('计算用能','IT energy'),measured(s.work,135)+' / 135 kWh',ok[2])}${metric(t('洪水图下传','Downlink'),Math.floor(s.tx/duration(s.mod)*100)+'%',ok[3])}</div>`:
     `<div class="orbitMini">${ico(a.day?'solar':'moon')} ${num(a.solar)} kW <span>${t('电池','Cell')} ${num(s.battery)} kWh</span></div>`)+
     plot(fc.trace,s.time)+
     (done?primary('report',t('飞行报告','Flight report')):
       `<div class="read">
       ${metric(t('预计日出','Dawn forecast'),measured(fc.battery,52)+' / 52 kWh',fc.battery>=52-1e-6)}
       ${metric(t('预计计算用能','IT forecast'),measured(fc.work,135)+' / 135 kWh',fc.work>=135-1e-6)}
       ${metric(t('排热余量','Heat margin'),signed(a.margin)+' kW',a.margin>=0)}
       </div>
       ${range('load',t('IT 功率','IT power'),s.load,60,100,1,'kW')}
       ${multi(t('散热板','Panels'),options('panels',[8,10,12],s.panels))}
       ${hint(s.time===0?t('两片翼失效。','Two arrays offline. ')+liveAdvice(s,fc):liveAdvice(s,fc),a.margin<0||fc.battery<52?'hot':'')}
       ${tx?btn('send',ico('laser')+(s.tx>=duration(s.mod)?t('地图送达','Delivered'):s.sending?t('传输中','Sending')+' '+Math.floor(s.tx/duration(s.mod)*100)+'%':t('启动下传','Start downlink')),'transmit',disable(s.sending||s.tx>=duration(s.mod))):''}
       <div class="linear">${primary('runLive',s.go?t('暂停','Pause'):s.time?t('继续','Resume'):t('开始运行','Start orbit'),s.go?'pause':'play')}${options('speed',[[1,'1×'],[3,'3×'] ],s.rate)}</div>${!s.go?coastLink():''}`)
 }
 function lab(){
   const s=u.lab,a=predict(s),b=sample(s,s.time),over=s.time>=90
   const trace=Array.from({length:91},(_,i)=>sample(s,i).battery)
   return pageTitle(t('撑到下次日出','Until sunrise'),'LAB　/　CLASSIC')+
     `<div class="orbitMini">${formatTime(s.time)}　${ico(b.day?'solar':'moon')} ${num(b.solar)} kW<span>${num(b.battery)} kWh</span></div>
      ${plot(trace,s.time)}
      <input type="range" id="scrub" min="0" max="90" value="${s.time}" step=".1" aria-label="${t('轨道时间','Orbit time')}">
      ${range('labLoad',t('IT 功率','IT power'),s.load,70,100,1,'kW')}
      ${multi(t('可用太阳翼','Arrays'),options('labWings',[12,13,14],s.wings))}
      ${multi(t('散热板','Panels'),options('labPanels',[8,10,12],s.panels))}
      <div class="read">${metric(t('日出储能','Dawn charge'),num(a.end)+' / 52 kWh',a.end>=52)}
      ${metric(t('排热余量','Heat margin'),signed(a.margin)+' kW',a.margin>=0)}
      ${metric(t('计算用能','Compute'),num(a.tasks)+' / 135 kWh',a.tasks>=135)}</div>
      ${hint(over?(a.success?t('已通过，三项条件均满足。','Success. All targets met.'):t('风险预演未通过。调整负载后重新验证。','Forecast failed. Adjust the load and retry.')):t('固定负载试验。日照 55 分钟，地影 35 分钟。','Fixed load. 55 minutes of sun, 35 of eclipse.'))}
      <div class="linear">${primary('labPlay',s.go?t('暂停','Pause'):over?t('重播','Replay'):a.success?t('验证一圈','Run orbit'):t('预演风险','Preview risk'),s.go?'pause':'play')}${btn('scrub:55','55′','secondary')}${btn('scrub:90','90′','secondary')}</div>`
 }
 const sectors=()=>[t('中继','Relay'),t('北方观测区','North sector'),t('南方观测区','South sector'),t('东部观测区','East sector')]
 function network(){
   const s=p.map,n=topology(s),i=s.pick,site=sites[i],online=s.built.includes(i)
   const plan=routeBudget(s)
   const msg=n.win?t('三个观测区全部接入，可以启动星座。','All sectors online. Activate the constellation.'):
     plan.undo?t(`补给还差 ${plan.total-17}。撤回最近 ${plan.undo} 次部署后可以重新选路。`,`Short by ${plan.total-17} supply. Undo ${plan.undo} deployment${plan.undo===1?'':'s'} to reopen a route.`):
     n.available[i]&&plan.after>17?t(`部署 ${site[0]} 后将差 ${plan.after-17} 单位补给。可改选其他节点。`,`Deploying ${site[0]} leaves the route ${plan.after-17} supply short. Try another node.`):
     online?t('从琥珀色节点继续铺设，目标为 C、E、H。','Extend through amber sites to C, E and H.'):
     !n.access(i)?t('超出直连范围。先从已有节点铺设中继。','Out of range. Place a relay from the current network.'):
     n.funds<site[3]?t('补给不足，撤回不必要的中继。','Over budget. Undo an unnecessary relay.'):
     t('虚线为拟建链路，选择中继连接 C、E、H。','Dashed lines preview new links. Reach C, E and H.')
   return pageTitle(title()[5],'06　/　CONSTELLATION')+`
     <div class="readouts"><div>${small(t('观测区','SECTORS'))}<strong>${n.sectors} <em>/ 3</em></strong></div><div>${small(t('补给余额','SUPPLY'))}<strong>${n.funds} <em>/ 17</em></strong></div></div>
     <div class="sites">${sites.map(([k,,,,goal],j)=>btn('pickSite:'+j,k,`node ${goal?'target':''} ${s.built.includes(j)?'built':n.available[j]?'possible':''} ${active(i===j)}`,pressed(i===j))).join('')}</div>
     <div class="read">${metric(site[0]+'　'+(i===0?t('主站','Home'):sectors()[site[4]]),online?t('已接入','Online'):site[3]+t(' 补给',' supply'),online||n.available[i])}
     ${metric(t('最大跨角','Link range'),(s.mod==='laser'?36:32)+'°')}</div>
     ${hint(msg,n.win?'good':plan.undo||n.available[i]&&plan.after>17?'hot':'')}
     ${s.built.length>1?btn('mapGroup',ico('solar')+t('进入我的编队','View my formation'),'secondary'):''}
     ${btn('mapKite',ico('orbit')+t('检视鸢号中继站','Inspect Kite relay'),'secondary')}
      ${n.win?btn('relayDrill:0',ico('laser')+t('双镜接力 · 可选','Relay drill · optional')+stars(p.handoffs[0]),'secondary'):''}
     <div class="linear">${ib('undo','undo',t('撤回上次部署','Undo deployment'),'secondary')}${ib('resetMap','reset',t('重新组网','Reset network'),'secondary')}
      ${n.win?primary('connect',t('启动星座','Go online'),'link'):primary('buildSite',t('部署节点 ','Deploy ')+site[0],'plus',!n.available[i])}</div>`
 }
 function labels(){
  if(u.view==='farshore')return farLabels(u.fr,p,t)
   if(u.view==='berth'&&!u.photo)return build.labels()
   if(u.view==='ops'&&!u.photo&&p.shifts[u.mode]?.turn!==routes[u.mode].turns)return ops.labels()
   if(u.view!=='map'||u.photo)return ''
   const s=p.map,n=topology(s)
   return sites.map(([code,,,,target],i)=>btn('pickSite:'+i,(target?'◇ ':'')+code,`buoy ${target?'target':''} ${s.built.includes(i)?'built':n.available[i]?'possible':''} ${active(s.pick===i)}`,`id="site${i}" aria-label="${t('轨道节点','Orbital node')} ${code}"`)).join('')
 }
 const jobs=()=>[t('气象推演','Weather'),t('遥感归档','Earth archive'),t('夜面推理','Night inference'),t('低温观测','Cold optics'),t('深空训练','Deep training')]
 const desk=missionDesk(p,u,t,{title,brief,glyphs,jobs})
 const ops=operations(p,u,t,{primary,small,hint,metric,multi,names,jobs})
 function designHint(s,stats){
   const [,task,heat,reserve,mass]=blueprints[s.contract]
   const min=Math.ceil(task/7.5)*5
   const [cpu,work,cooling,energy]=stats.flags
   if(stats.pass)return t('各系统就绪，可交付这座计算站。','Station ready for delivery.')
   if(stats.max<min)return t(`至少需要 ${min} kW 算力。给舱位加装算力匣。`,`Need ${min} kW of IT. Fit an AI core in a bay.`)
   if(!cpu)return t(`算力上限 ${stats.max} kW。调低负载或加装算力匣。`,`Capacity ${stats.max} kW. Lower the load or fit an AI core.`)
   if(!work)return t(`目标 ${task} kWh。将 IT 功率提高到至少 ${min} kW。`,`For ${task} kWh of work, raise IT to at least ${min} kW.`)
   if((!cooling||!energy)&&s.it>min)return t(`功率可降至 ${min} kW，仍能完成计算任务。`,`Trim IT to ${min} kW and still meet the work target.`)
   if(!cooling)return s.fins<3?t('散热余量不足。展开更多散热板，或加装冷却泵。','Low heat margin. Add radiators or fit a pump.'):
     t(`散热板已全部展开。加装冷却泵，补足 ${num(heat-stats.margin)} kW。`,`All panels open. Fit a pump. Cooling gap ${num(heat-stats.margin)} kW.`)
   if(!energy){
     // If even a full battery would miss the target, only adding capacity helps.
     const required=reserve+(s.it+20)*35/60/.95
     if(stats.cap<required)return t('即使满电也撑不过地影。给舱位加装储能匣。','A full charge falls short. Fit a battery for the eclipse.')
     if(s.wings<7)return t('白昼充电不足。增加太阳翼对数，或加装增效器。','Daylight charging is short. Add a solar pair or a PV boost.')
     return t('太阳翼已全部展开。加装增效器提高白昼发电量。','All wings open. Fit a PV boost to charge faster.')
   }
   return t(`超重 ${stats.mass-mass} t。清空多余舱位，或收减有余量的翼面。`,`Over by ${stats.mass-mass} t. Empty a spare bay or trim excess panels.`)
 }
 function yard(){
   const s=p.yard,stats=designStats(s)
   const [,task,heat,reserve,mass]=blueprints[s.contract]
   const idx=s.contract
   return `<div class="contract">${small('SHIPYARD　/　'+pad(idx+1))}${btn('contracts',jobs()[idx]+ico('next'),'linkBtn')}</div>
   <div class="read">
     ${multi(t('太阳翼对数','Solar pairs'),options('yardWing',[3,4,5,6,7],s.wings))}
     ${multi(t('散热板数量','Radiators'),options('yardFin',[[1,4],[2,8],[3,12]],s.fins))}
     <div class="racks">${s.racks.map((k,j)=>btn('rack:'+j,`<small>${pad(j+1)}</small>${moduleIcon(k)}`,k||'empty')).join('')}</div>
     ${range('it',t('IT 功率','IT load')+' ≤ '+stats.max,s.it,60,blueprints[idx][0],5,'kW')}
   </div>
   <div class="read">${metric(t('计算用能','Work'),num(stats.work)+' / '+task+' kWh',stats.flags[1])}
   ${metric(t('排热余量','Margin'),signed(stats.margin)+' / '+heat+' kW',stats.flags[2])}
   ${metric(t('日出储能','Dawn'),num(stats.dawn)+' / '+reserve+' kWh',stats.flags[3])}
   ${metric(t('发射质量','Mass'),stats.mass+' / '+mass+' t',stats.flags[4])}</div>
   ${hint(designHint(s,stats),stats.pass?'good':'')}
   <div class="linear">${s.history[idx]?ib('restoreJob:'+idx,'undo',t('载入已验收方案','Load certified design'),'secondary'):''}${primary('deliver',s.finished.includes(idx)?t('重新验收','Review again'):t('交付计算站','Deliver station'),'check',!stats.pass)}${ib('contracts','campaign',t('建造合同','Contracts'),'secondary')}</div>`
 }


 function lens(){
  if(u.shutter)return `<div class="expose"><span>U35　/　${t('正在曝光','EXPOSURE')}</span><progress id="shutterPulse" max="100" value="0"></progress></div>`
  if(!u.lensOpen)return ''
  const l=u.lens
  return `<div class="lens ${l.supported?'opticTray page'+u.lensPage:''}">
  <div class="opticLabel">${small('U35　/　CAMERA')}<output id="filmCount" class="mono"></output></div>
  ${l.supported?`<div class="opticTabs">${options('lensPage',[[0,t('镜头','Focus')],[1,t('光线','Light')]],u.lensPage)}</div>
  ${u.view==='sunrise'?`<div class="photoPoses">
    ${ib('photoPose:-1','prev',t('上一个摄影机位','Previous camera preset'))}
    ${btn('photoPose:1',u.preset<0?t('精选机位','Camera presets'):pad(u.preset+1)+'　'+t(...(u.dawn.kite?relayCuts(u.dawn.kite)[u.preset]:presets[u.preset].slice(1))),'presetName')}
    ${ib('photoPose:1','next',t('下一个摄影机位','Next camera preset'))}</div>`:''}
  <div class="lensFocus">
  <div class="opticLabel"><span>${t('焦平面','Focus plane')}</span><output id="focusReadout"></output></div>
  ${options('plane',[[0,t('跟随','Auto')],[1,t('点选','Spot')],[-1,'∞']],Math.sign(l.distance))}
  <div class="opticLabel"><span>${t('光圈直径','Pupil')}</span><b>${l.diameter?l.diameter+' mm':t('全清晰','Deep focus')}</b></div>
  ${options('pupil',[[0,t('关','Off')],32,80,160],l.diameter)}
  </div>`:''}
  ${range('fov',t('视角','Field of view'),l.fov,u.dawn.kite?.vernier?10:18,75,1,'°')}
  ${range('exposure',t('曝光','Exposure'),l.exposure,.45,1.85,.01)}
  ${range('sun',t('日晕','Flare'),l.sun,0,1.5,.05)}
  ${range('tilt',u.dawn.kite?.ground?t('太阳方位偏移','Sun azimuth offset'):t('地平线','Horizon'),l.tilt,-.58,.58,.01,'rad')}
  ${u.dawn.kite?.ground?range('sunDial',t('山顶日出','Summit dawn'),+(u.photoPhase*40).toFixed(2),0,40,.01,'s'):u.view==='gantry'&&u.hoist?.seed?
    range('sunDial',t('过境时刻','Pass clock'),+(u.photoPhase*30).toFixed(2),0,189,.01,'s'):
    u.view==='sunrise'||u.view==='gantry'||u.view==='berth'&&u.build.film?
    range('sunDial',t('日出时刻','Sunrise'),+(u.photoPhase*30).toFixed(2),0,30,.01,'s'):
    options('photoLight',[[1,t('日照','Sun')],[.58,t('黄昏','Dusk')],[0,t('地影','Night')]],u.photoLight)}
  ${u.lastPlate?`<a class="developed" download="${u.lastPlate.name}" href="${u.lastPlate.url}"><img alt="" src="${u.lastPlate.url}"><span>${t('保存上一张','Save last shot')}<small>${u.lastPlate.width} × ${u.lastPlate.height}　/　${u.lastPlate.samples}×</small></span></a>`:
  `<p>${l.supported?t('点设备对焦。拖动旋转，右键平移。','Tap a surface to focus. Drag to orbit, right drag to pan.'):t('拖动旋转，右键平移，滚轮缩放。','Drag to orbit, right drag to pan, scroll to zoom.')}</p>`}
  </div>`
 }
 function panel(){
  if(u.photo)return lens()
  return ({berth:build.panel,launch:flight,rendezvous,arm,deploy,live,map:network,ops:ops.body,yard,lab})[u.view]?.()||''
 }

 function film(){
   const n=topology(p.map),stations=p.map.built.length
   return `<section id="film" data-shot="0" style="--cut:1;--type:0;--head:0">
    <div class="montage">
       <div>${small('03 / 03　·　C   E   H')}<h2>${t('观测区全部接入','All sectors connected')}</h2></div>
       <div>${small('OPTICAL LINK　/　U–35')}<h2>${t('光链路锁定','Optical lock')}</h2></div>
       <div>${small('ORBIT 01　/　90 MIN')}<h2>${t('日出前的最后一帧','Last frame before dawn')}</h2></div>
       <div>${small('UMBRA 35　/　AN ORBITAL AI DATA CENTER')}<h2>${t('下一次日出','Another dawn')}</h2>
       <p>${t(`${stations} 座计算站　·　${n.edges.length} 条星间链路`,`${stations} stations　·　${n.edges.length} optical links`)}</p></div>
    </div><i></i></section>`
 }

 function content(){
  if(u.view==='until')return storyPanel(u.until,t)
  if(u.view==='farshore')return farUI(p,u,t)
  if(u.view==='preview')return previewBar(p,u,t)
  if(u.view==='film')return film()
  if(u.photo)return panel()
  if(u.view==='gantry')return gantryUI(p,u,t)
  if(u.view==='sunrise')return sun.panel()
  if(u.view==='home')return home()
  if(u.view==='tour')return tour()
  return `<section class="console" id="console">${panel()}</section>`
 }
 function telemetryLabel(){
  if(u.photo)return ''
  if(u.view==='rendezvous'){
    const s=p.rendezvous
    return `<div class="count">${small(t('剩余速度增量','REMAINING ΔV'))}<strong>${s.budget.toFixed(2)} <em>m/s</em></strong><span>${u.focus==='tracking'?'CAM 02 / TRACK':'CAM 03 / FREE'}</span></div>`
  }
  if(u.view==='launch'){
    const s=p.launch
    return `<div class="count">${small(s.time<0?'COUNTDOWN':'MISSION TIME')}<strong>T ${s.time<0?'−':'+'} ${formatTime((s.time<0?Math.ceil(-s.time):s.time)/60)}</strong>${s.hold?small(s.miss?'HOLD':'AWAITING COMMAND'):''}</div>`
  }
  if(u.view==='live'){
    const s=p.live
    return `<div class="count">${small(t('已计算','PROCESSED'))}<strong>${measured(s.work,135)} <em>kWh</em></strong><span>${t('积热','Heat')} ${measured(s.hot,2)} / 2 kWh</span></div>`
  }
  if(u.view==='yard'){
    const s=p.yard,m=designStats(s)
    return `<div class="count">${small(t('日照发电','PV POWER'))}<strong>${num(m.solar)} <em>kW</em></strong><span>${t('电池','Cell')} ${m.cap} kWh</span></div>`
  }
  return ''
 }
 function guide(){
  const v=u.view
  const lines={
    until:untilHelp(t),
    farshore:farHelp(u.fr,t),
    gantry:u.hoist?.eva?boltHelp(t):u.hoist?.roof?roverHelp(t):u.hoist?.seed?nodeHelp(t):gantryHelp(t),
    berth:build.help(),
    launch:[t('启动点火，倒数结束后开始爬升。第 4 秒用推力滑杆或方向键减至 70%，直到助推器分离。','Ignite. At T+04 move the slider or arrow keys to 70% until booster separation.'),t('依次释放助推器、恢复满推、分离一级并抛开整流罩。速度进入 7.45–7.89 km/s 后立刻关机。','Release boosters. Restore full thrust, drop the core and jettison the fairing. Cut off at 7.45–7.89 km/s.'),t('按 V 在全景、近景与箭载机位间切换。辅助驾驶可以调推力、关机，分离仍由你完成。轨迹和时间为游戏设定。','Press V to switch between wide, close and onboard views. Guidance handles throttle and cutoff. You still stage. Flight path and timing are illustrative.')],
    rendezvous:[t('点击开始接近。橙点是货舱的横向偏差，虚线是按当前速度漂移的方向。初始速度正好可以漂向中心。','Start the approach. The dot is lateral position and the dashes project the current drift. Initial motion leads to the center.'),t('光点进入绿圈后，立即点消漂或按 X。WASD 和四个方向键可点动喷嘴，每次改变 0.095 m/s。','Tap Stop or X inside the green ring. Each tap of WASD or an arrow adds 0.095 m/s.'),t('剩 3 米时按 B 或点制动。捕获前，偏差要在 24.5 cm 内、横向速度不超过 0.064 m/s、接近速度不超过 0.23 m/s。辅助可以代为操作。','Brake with B at 3 m. Capture needs offset ≤24.5 cm, drift ≤0.064 m/s and closure ≤0.23 m/s. Guidance can fly the approach.')],
    deploy:[t('先后展开两组翼面。太阳翼误差等于偏航加微调再减 25°，越接近 0° 越好。','Unfold both assemblies. Minimize array error (yaw + trim − 25°).'),t('两侧散热翼反向旋转。偏航 25°、微调 0°、夹角 90° 时吸收的直射热量最少。锁定值会沿用到运行关。','Radiators turn in opposite directions. At yaw 25°, trim 0° and angle 90°, heating is minimal. These settings carry over to operations.')],
    arm:[t('拖动小方格上的准星，或用 WASD 平移。Q、E 每次旋转 15°。V 切换抓盘、导轨、转轴、俯视、侧视和自由机位。','Drag the reticle or use WASD. Q and E roll the wrist by 15°. V cycles the grapple, rail, bearing, overhead, broadside and free cameras.'),
    t('归中并调到 0° 后按空格自动下放，或按 F 精密落座。两种方式都能完成主线。','Center at 0° and press Space to lower automatically, or F for a soft seat. Both complete the chapter.'),
    t('精密落座时，2 快降，1 微降，0 制停，3 回升。预计停距接近 300 mm 切微降，20 mm 左右制停。间隙 13–27 mm 且完全静止时按 E 锁止。触发保护后回升到 33 mm 以上。','For a soft seat, press 2 for fast descent, 1 for fine, 0 to brake and 3 to raise. Select Fine near a 300 mm stop gap. Brake near 20 mm and press E when stopped within 13–27 mm. Raise past 33 mm to reset a guard trip.'),
    t('空格暂停或继续，F 慢速，X 推进 0.25 秒并暂停，B 显示建议。未触发保护且偏差在 2 mm 内可获得三枚精度标记，不改变主线奖章。','Space pauses, F slows time, X advances a quarter second and pauses, and B gives guidance. No guard trips and ≤ 2 mm error earn three precision marks. Chapter medals are independent.')],
    live:[brief()[4],t('地平线跟随时能看到站体追日。按 G 或点地图图标可固定站体，观察地球转动。降低动态效果会固定背景视角。','Track the horizon to see the station follow the Sun. Press G or use the map icon to hold the station steady. Reduced motion uses a fixed view.'),t('日出储能至少 52 kWh，计算用能至少 135 kWh，积热始终低于 2 kWh。每次事件都会自动暂停。','Retain 52 kWh, deliver 135 kWh of IT work and keep stored heat below 2 kWh. Events pause time.'),t('奖励星各一颗，日出储能达到 56 kWh，或完成 138 kWh 计算且峰值积热低于 0.2 kWh。第 03 关的姿态会沿用到此。','Earn one bonus star for 56 kWh at dawn and one for 138 kWh of compute with peak heat below 0.2 kWh. Alignment carries over from 03.'),t('虚线预测沿用当前负载及散热板数，假设在窗口开启后立刻传输。35 分钟检查阀门，55 分钟入影。','Dotted forecasts assume current settings and the earliest possible downlink. Check valves at 35 min. Eclipse begins at 55.'),t('第 72 分钟起可下传，耗电 18 kW。常规链路需 5 分钟，最晚 81:00 开始。光终端需 2 分钟，最晚 84:00 开始。发送的是已算出的图块，日出仍需完成本圈计算配额。','Downlink draws 18 kW. Start between 72:00 and 81:00 for a 5-minute transfer, or by 84:00 with the 2-minute laser. Send finished tiles and meet the full workload by sunrise.')],
    map:[brief()[5],t('从 U 出发，依次点选金色节点并部署。C、E、H 用菱形标记。虚线预览视距内的路径。','From U, select amber sites and deploy. Diamond sites C, E and H must be reached. Dashed lines preview routes.'),t('每次部署消耗补给。撤回能全额回收，蓝绿色实线代表已连接。','Undo the last site for a full refund. Cyan paths are active.')],
    sunrise:sun.help(),
    ops:ops.guide(),
    yard:[t('按合同设计计算站。可增减成对的翼面，选择三个舱位安装模块。相同增益可叠加，空位不消耗质量。','Select a contract. Change wing counts and equip three bays. Bonuses stack. Empty slots save mass.'),t('发射质量不得超过上限。储能、散热和计算量要同时达到下限。后续合同有升级的硬件参数。','Stay within launch mass and meet the minimum energy, cooling and work. Later contracts use higher-spec hardware.')],
    lab:[t('这是第一版的稳态挑战。满载并停用两翼时，日出只剩 45 kWh。试着平衡任务量、储能和排热。','Classic steady-state challenge. With two failed wings, full load leaves 45 kWh. Balance energy, heat and work.')],
    tour:[t('拖动旋转，双指或滚轮缩放。点选模型部件或底部图标切换设备。摄影模式可以生成无界面照片。','Drag to orbit, pinch or scroll to zoom. Select parts or tabs to inspect. Capture a clean image in photo mode.')]
  }
  return `<article>${(lines[v]||[brief()[0]]).map(x=>`<p>${x}</p>`).join('')}<hr/><p>${t('Esc 打开暂停菜单。任务和建造进度保存在此浏览器。','Esc opens the pause menu. Progress stays in this browser.')}</p></article>`
 }
 function report(){
  const r=u.result
  if(!r)return ''
  const action=r.win?(r.index===chapters.length-1?'finale':'continue'):'retry'
  return `<div class="report"><div class="award ${r.win?'good':'bad'}">${ico(r.win?'trophy':'reset')}</div>
  <h2>${r.head}</h2>${r.win?stars(r.rank):''}
  <p>${r.desc}</p>${r.stats||''}${u.view==='live'&&r.win?coastLink(true):''}
  ${primary(action,r.win?r.index===chapters.length-1?t('查看任务档案','Mission log'):t('下一阶段','Next mission'):t('再试一圈','Retry orbit'))}
  <div class="linear">${u.view==='live'&&r.win?btn('firstSun',ico('solar')+t('看日出','Watch sunrise'),'linkBtn'):''}${u.view==='film'?btn('endGroup',t('进入编队','Inspect fleet'),'linkBtn')+btn('replayFilm',t('重看编队','Replay film'),'linkBtn'):''}${btn('retry',t('重玩本关','Replay'),'linkBtn')}${btn('home',t('主菜单','Main menu'),'linkBtn')}</div></div>`
 }
 function modal(which){
  const idx=u.index
  const headings={postcard:t('日出飞行卡','Sunrise flight card'),manifests:t('数据批次','Data manifests'),...ops.headings(),...build.headings(),art:t('概念图集','Art book'),chapters:t('任务选择','Mission select'),settings:t('设置','Settings'),vault:t('存档管理','Saved games'),help:t('操作指南','Flight guide'),about:t('模拟说明','Simulation notes'),pause:t('已暂停','Paused'),rack:t('装配舱位','Configure bay')+' '+pad(u.slot+1),contracts:t('建造合同','Contracts'),report:t('飞行记录','Flight log'),finale:t('地影计划','Mission archive'),delivered:t('验收报告','Handover'),restart:t('重新开始本关','Restart mission')}
  let body=build.modal(which)||ops.modal(which)||''
  switch(which){
    case 'postcard':body=`<div class="usPaper">
       <p id="cardWait" role="status" ${u.card?'hidden':''}>${t('复核航迹与扭矩记录…','Verifying the flight and torque logs…')}</p>
       <canvas id="orbitalCard" role="img" aria-label="${t('洪水图已送达，含本次运行的能量曲线、米墨巡检及扭矩记录。','Map delivered. Your battery trace, MIMO inspection and torque log.')}" ${u.card?'':'hidden'} width="1440" height="1800"></canvas>
       ${btn('saveFlightCard',ico('camera')+t('保存 PNG','Save PNG'),'primary','id="saveFlightCard" '+disable(!u.card))}
       </div>`;break
    case 'manifests':body=manifestMenu(p,u.dawn.kite,t);break
    case 'art':body=`<div class="artFrame"><img alt="${art[idx][+(p.lang==='en')]}" src="${imageSrc(artFiles[idx])}"></div>
     <div class="artcaption">${ib('artStep:-1','prev',t('上一张','Previous'))}<span>${pad(idx+1)} / ${art.length}　${art[idx][+(p.lang==='en')]}<small>${t('AI 概念图','AI CONCEPT')}</small></span>${document.body.classList.contains('flat')?'':btn('proof',ico('focus')+t('实机对照','Compare 3D'),'compareBook',disable(!u.ready))}${ib('artStep:1','next',t('下一张','Next'))}</div>
     ${albumRail(artFiles,idx,imageSrc,art,t)}`;break
    case 'chapters':body=desk.render();break
    case 'finale':{
      body=(which==='finale'?`<div class="endpiece"><h2>${t('下一次日出','Another dawn')}</h2><p>${p.marks[4]?t('洪水图已送达。第一座计算站和三个观测区之间，光正在接力。','The map reached Earth. Light passes between three observation regions and the first station.'):t('北、南、东三个观测区已全部接入计算站。','The station now links the north, south and east observation regions.')}</p>${small('UMBRA 35 / '+p.marks.reduce((a,b)=>a+b,0)+' / 18')}</div>`:'')+
       (which==='finale'?btn('endGroup',ico('solar')+t('进入晨光编队','View your formation')+ico('next'),'choice')+btn('endKite',ico('orbit')+t('走近鸢号中继站','Visit Kite relay')+ico('next'),'choice'):'')+
       btn('chapters',ico('campaign')+t('全部任务','All missions')+ico('next'),'choice previewChoice')+
       `<div class="chapterList">${chapters.map((ch,i)=>btn('level:'+i,`<em>${pad(i+1)}</em>${ico(glyphs[i])}<span>${title()[i]}<small>${brief()[i]}</small></span>`+stars(p.marks[i])+ico('next'),'choice')).join('')}</div>
       ${btn('opsList',ico('link')+t('星座运营 · 调度三区算力','Fleet operations · Dispatch')+ico('next'),'choice classic')}
       ${btn('lab',ico('lab')+t('经典挑战 · 撑到下次日出','Classic · Until sunrise')+ico('next'),'choice classic')}`;break
    }
    case 'vault':body=vaultScreen(p,u,t,desk.summary);break
    case 'settings':body=`<div class="pref">
      ${multi(t('语言','Language'),options('language',[['zh','中文'],['en','EN']],p.lang))}
      ${multi(t('画质','Quality'),options('quality',[[0,t('流畅','Eco')],[1,t('均衡','High')],[2,t('电影','Ultra')]],p.quality))}
      ${multi(t('帧率统计 · F3','Frame rate · F3'),btn('stats',u.stats?t('开启','On'):t('关闭','Off'),'switch '+active(u.stats),pressed(u.stats)))}
      ${multi(t('减少动效','Reduce motion'),btn('reduce',p.reduce?t('开启','On'):t('关闭','Off'),'switch '+active(p.reduce),pressed(p.reduce)))}
      ${multi(t('声音','Audio'),btn('sound',p.audio?t('开启','On'):t('静音','Muted'),'switch '+active(p.audio),pressed(p.audio)))}
      ${range('music',t('音乐','Music'),p.music,0,100,1,'%')}${range('fx',t('音效','Effects'),p.fx,0,100,1,'%')}
      ${btn('vault',ico('campaign')+'<span>'+t('存档管理','Saved games')+'</span>'+ico('next'),'choice')}
      <div class="linear">${btn('about',ico('info')+t('模拟说明','Credits'),'linkBtn')}${btn('close',t('完成','Done'),'secondary')}</div>
      ${small(u.stored?t('自动保存已开启','LOCAL AUTOSAVE'):t('此浏览器仅能临时保存','SESSION ONLY'))}</div>`;break
    case 'pause':body=`<div class="pref">${primary('close',t('继续','Resume'),'play')}${btn('help',ico('info')+t('操作指南','Flight guide'),'choice')}${u.view==='ops'&&!u.transfer?btn('opsList',ico('link')+t('选择班次','Scenarios'),'choice'):''}${u.view==='until'?btn('usRestart',ico('reset')+t('从头开始','Restart Until Sunrise'),'choice'):''}${chapters.includes(u.view)?btn('restart',ico('reset')+t('重新开始本关','Restart mission'),'choice'):''}${btn('chapters',ico('campaign')+t('任务选择','Missions'),'choice')}${btn('home',ico('home')+t('返回主菜单','Main menu'),'choice')}</div>`;break
    case 'restart':body=`<p>${t('清空本关当前进度，保留已获得的勋章。','Restart this mission and retain medals.')}</p><div class="linear">${btn('close',t('取消','Cancel'),'secondary')}${primary('retry',t('重新开始','Restart'),'reset')}</div>`;break
    case 'help':body=guide();break
    case 'about':body=`<article><h2>UMBRA 35</h2>
      <p>${t('Flynn GUO 的独立原创太空工程游戏。地球影像来自 NASA Worldview / GIBS。NASA 与 SpaceX 未参与制作，也未为本项目背书。','An original orbital engineering game by Flynn GUO. Earth imagery courtesy NASA Worldview / GIBS. No affiliation with or endorsement by NASA or SpaceX.')}</p>
      <p>${t('轨道以 55 分钟光照和 35 分钟地影为例。IT 功率之外另需 20 kW。充放电效率各 95%，电池 130 kWh，保护线 52 kWh。用 IT 用能代替工作量。','Illustrative orbit with 55 minutes of sun and 35 of eclipse. Add 20 kW for auxiliaries. 95% efficiency in each direction. 130 kWh storage with 52 kWh reserve. IT energy proxies for work.')}</p>
      <p>${t('14 片太阳翼标称每片 16.38 kW，12 块双面辐射板按 300 K 估算。发射轨迹、调姿、热缓冲、星间可见性均为教学简化，不可用于飞行设计。','14 arrays rated at 16.38 kW each. 12 double-sided radiators at 300 K. Launch profile, attitude, heat buffer and optical links are game models only.')}</p>
      <hr/><p>Three.js · Blender 5.3 · NASA GIBS<br>OpenAI ImageGen · Sound<br>Space Grotesk · IBM Plex Mono</p></article>`;break
    case 'rack':{
      const c=p.yard.contract
      const tip={ai:'+'+(c>=3?60:30)+' kW IT · 4 t',cell:'+36 kWh · 5 t',cool:'+'+(c===4?46:32)+' kW · 3 t',solar:'+1.9 kW / '+t('片','wing')+' · 2 t','':'0 t'}
      body=`<div class="kitList">${[...kit,''].map(k=>btn('equip:'+k,ico(k||'minus')+`<span>${names()[k]}<small>${tip[k]}</small></span>`+(p.yard.racks[u.slot]===k?ico('check'):''),'choice')).join('')}</div>`;break
    }
    case 'contracts':body=`<div class="kitList">${blueprints.map(([,task,heat,cell,mass],i)=>btn('contract:'+i,`<em>${pad(i+1)}</em><span>${jobs()[i]}<small>${t('计算','IT')} ${task} kWh · ${t('排热','Heat')} +${heat} kW · ${t('储能','Cell')} ${cell} kWh · ${mass} t</small></span>${ico(p.yard.finished.includes(i)?'check':'next')}`,'choice '+active(i===p.yard.contract))).join('')}</div>`;break
    case 'report':body=report();break
    case 'delivered':{
      const s=p.yard
      body=`<div class="report"><div class="award good">${ico('trophy')}</div><h2>${jobs()[s.contract]}</h2><p>${t('计算站已通过整轨验收。已完成','Station certified. Contracts complete')} ${s.finished.length} / 5</p>
      ${primary(s.finished.length<5?'nextJob':'contracts',s.finished.length<5?t('下一份合同','Next contract'):t('查看合同','Contracts'))}${btn('close',t('继续建造','Keep building'),'linkBtn')}</div>`;break
    }
  }
  return `<div class="dialogBar">${headings[which]}${ib('close','close',t('关闭','Close'))}</div><div class="dialogBody">${body}</div>`
 }
 const exhibit=()=>exhibitUI(u,p,t,imageSrc(artFiles[u.index]),t(...art[u.index]))
 return {exhibit,logCover:desk.covers,dawnPlayer:sun.player,dawnPanel:sun.panel,content,nav,foot,tools,panel,labels,telemetryLabel,modal,title,artFiles}

}

