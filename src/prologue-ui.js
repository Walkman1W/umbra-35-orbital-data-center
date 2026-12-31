import {btn,ib,ico} from './glyph.js'
import {films,currentFilm,receiverWait} from './reels.js'
import {sequenceIndex} from './prologue.js'

const time=s=>[Math.floor(s/60),Math.floor(s%60)].map(n=>String(n).padStart(2,'0')).join(':')
export function filmShelf(u,t){
 const item=([id,f])=>{
   const src=window.orbitAssets?.['journal/'+f.poster]||'./journal/'+f.poster+'.jpg'
   const current=id===u.preview.name
   const row=`<img width="88" height="50" src="${src}" alt="" draggable="false"><span><b>${t(...f.title)}</b><small>${t(...f.sub)}</small></span><time>${time(f.duration)}</time>`
   return current?`<div class="filmRow current" aria-current="page">${row}</div>`:btn(id,row,'filmRow')
 }
 return `<details class="filmShelf"><summary>${ico('film')}${t('放映室','Cinema')}${ico('next')}</summary>
    <section><header>${t('实时预演','Live previews')} <small>UMBRA 35</small></header>
    ${Object.entries(films).map(item).join('')}</section></details>`
}
const chapters=[
 ['出发前','Prologue','第一次日出','First light'],
 ['发射场','Launch','穿过云层，分离助推器与整流罩','Climb through the clouds and release the boosters and fairing'],
 ['交会','Rendezvous','消除漂移，减速靠港','Cancel drift and brake for capture'],
 ['在轨展开','Deployment','太阳翼追光，散热翼避光','Face the arrays into the Sun. Keep the radiators edge-on.'],
 ['机械臂','Assembly','校正姿态，把算力舱送入卡槽','Align and latch the compute rack'],
 ['轨道船坞','Shipyard','用轨道拖船交换舱位','Swap modules with orbital tugs'],
 ['地影 35','Eclipse','调整负载，在地面站过境时下传','Balance the load and transmit during the ground pass'],
 ['组网','Constellation','连接三个观测区 · 编队距离已压缩','Connect three observation regions · not to scale'],
 ['下一次日出','Another dawn','地影结束，太阳翼重新供电','Sunlight returns to the arrays']
]
const service=[
 ['日出复电','Black start','接通冷却泵与两路电源，守住应急电量','Prime the coolant pump and both array contactors before sunrise'],
 ['卷轴制动','Roll-out','控制磁制动，减速通过柔性连接片','Regulate the drum brake to protect each flexible joint'],
 ['热控联调','Coolant loop','调节旁通阀，应对两块散热板离线','Change the flow as two radiator panels go offline'],
 ['带载检修','Live service','迁移计算任务，找到热阻异常的冷板','Migrate running jobs and find the plate with excess thermal resistance'],
 ['萤火检修艇','Mote','靠近 06 号接口，制动，闭合夹具','Coast in, brake and clamp onto service port 06'],
 ['双镜接力','Optical relay','捕获移动信标，切换光学终端','Acquire a moving beacon and hand over the optical link'],
 ['轨道日出','First light','进入实景，自由旋转、取景和拍摄','Orbit the station and take your own photographs']
]
const orbital=[
 ['晨昏线','Terminator','城市灯光下沉，一线金光越过云顶','The first sliver of sunlight reaches the cloud tops'],
 ['潮汐相机','Tide','跟踪河口，在海岸线穿过画面中心时曝光','Track the estuary and expose as the coast crosses the reticle'],
 ['鸢号中继星','Kite','从折叠的翼根到激光终端，自由环绕观察','Orbit the relay from the folded wing root to its laser terminal'],
 ['回转零位','Vernier','减速，让码盘的零刻线停在指针下','Brake the bearing and stop its zero mark under the pointer'],
 ['光链交接','Handover','让第二台望远镜在第一台转开前锁定信标','Lock the second telescope before the first one turns away'],
 ['山顶接收站','Echo peak','用导星镜捕获过境目标，把数据带回地面','Acquire the pass in the finder and receive the observation'],
 ['星座过境','Formation','在近距构图中查看整支编队 · 间距已压缩','Inspect the relay fleet in a compressed formation'],
 ['重返主站','Homecoming','日光回到整座计算站，接管镜头自由拍摄','Move around the station in morning light and take a photograph']
]
export function previewBar(p,u,t){
 const {time:s,play,clean,name}=u.preview
 const {chaptersAt,duration,entrances,title}=currentFilm(u)
 const wait=receiverWait(u),retry=wait&&u.receiver==='failed'
 const i=sequenceIndex(s,chaptersAt)
 const [zh,en,brief,action]=({inspection:service,arc:orbital,preview:chapters}[name]||chapters)[i]
 if(clean&&!wait)return ''
 const enter=entrances?.[i]
 const head=retry?t('地面接收站未载入，请重试或跳至下一段。','Receiver unavailable. Retry or skip to the next scene.'):
   wait?t('正在载入地面接收站…','Loading the ground receiver…'):t(brief,action)
 const free=enter&&['meridian','dispatchKite','dispatchGroup','sunrise'].includes(enter)
 const ready=retry?t('重试','Retry'):free?t('自由探索','Explore'):t('我来操作','Try it')
 const state=s>=duration?t('重播','Replay'):play?t('暂停预演','Pause preview'):t('播放预演','Play preview')
 const pct=100*s/duration
 return `<section class="rehearsal">
   <div class="cutTitle"><small>${t(...title).toUpperCase()}　 /　 ${String(i+1).padStart(2,'0')} — 0${chaptersAt.length}</small>
     <h2>${t(zh,en)}</h2><p>${head}</p></div>
   <div class="cutControls">
     <div class="cutTrack"><time>${time(s)}</time>
       <div class="cutSlider" style="--at:${pct.toFixed(2)}%">
       <div class="cutLine"><b></b>${chaptersAt.slice(1).map(sec=>`<i style="left:${sec/duration*100}%"></i>`).join('')}</div>
       <input id="previewClock" type="range" min="0" max="${duration*100}" step="1" value="${Math.round(s*100)}" aria-label="${t('预演进度','Preview position')}" aria-valuetext="${time(s)} · ${t(zh,en)}">
       </div><time>${time(duration)}</time>
     </div>
     <div class="cutButtons">
       ${ib('previewStep:-1','prev',t('上一段','Previous scene'))}
       ${btn('previewPlay',ico(play?'pause':'play')+'<span>'+state+'</span>','cutPlay','aria-label="'+state+'"')}
       ${ib('previewStep:1','next',t('下一段','Next scene'))}
       <i></i>
       ${btn('previewChoose',ico('campaign')+t('选择任务','Missions'),'cutList')}
       ${enter?btn(retry?'retryReceiver':'practiceShot',ready+ico('next'),'cutGo',u.ready&&(!wait||retry)?'title="E"':'disabled'):btn('start',p.active?t('继续任务','Continue'):t('从发射开始','Start launch')+ico('next'),'cutGo')}
     </div>
   </div>
 </section>`
}
