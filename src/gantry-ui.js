import {boltUI,boltTasks} from './bolt-ui.js'
import {evaNames,evaCut} from './eva-shots.js'
import {roverUI,roverTasks} from './rail-ui.js'
import {roofCut,roofNames} from './rail-shots.js'
import {seedCut,seedNames} from './seed-shot.js'
import {nodePanel,nodeTasks,nodeUI} from './seed-console.js'
import {btn,ib,ico,pad,stars} from './glyph.js'
import {craneCut} from './gantry-shot.js'
import {jobs,advice,canLower,railStop,hoistBrake,guideError,offsets} from './gantry.js'
import {bound} from './flight.js'
export const gantryHelp=t=>[
 t('上方只有抓取头。硬捕获后，门架会将舱体抬到 6.04 米，滑过已安装的机柜，再对齐四个销孔。','Capture the module from above. The bridge raises it 6.04 m clear of installed equipment. Align all four guide cups.'),
 t('按 A 或 D 选择方向，按一次持续行驶。蓝色菱形是此刻制动的落点，接近目标会自动慢放。在目标附近按 S 刹车，偏差在 76 厘米内会自动微调。按 I 辅助对位。','Tap A or D to keep travelling. The cyan diamond shows where braking now would stop the bridge. Time slows on approach. Press S to brake within 76 cm of the target for final indexing. I requests assistance.'),
 t('Q 和 E 每次转动 0.25°。销位误差全部合格后按 W 下放。在橙色制动区按 X 减速，末段会自动导正。错过时保护电路会先回抬，再给一次机会。','Q and E rotate the payload in 0.25° steps. W begins lowering once all four pins are in range. Tap X in the amber zone for soft seating. An overrun triggers an automatic retry.'),
 t('空格暂停，F 慢放，V 切换跟拍，G 代驾到落锁。使用远程对位或代驾最多一星。三星需要在目标时间内无保护停车，手动制动不超过两次。','Space pauses. F slows time. V cycles cameras. G handles the rest for one medal, as does remote indexing. Three medals require a clean run within par and at most two manual stops.'),
 t('观摩模式中 C 播放 40 秒运镜，B 选机位，E 接管第一单，K 返回。H 隐藏界面，P 摄影。','In the gallery, C starts a 40 s film. B selects a camera, E takes the first job, and K goes back. H hides controls. P takes you to photo mode.')]
const refNames=t=>[t('船坞','Yard'),t('锁头','Chuck'),t('起吊','Hoist'),t('抱轨轮','Rollers'),t('横移','Travel'),t('隔热罩','Blanket'),t('越站','Bridge'),t('导向销','Pins'),t('落锁','Mating')]
export const railNames=t=>[t('首台算力舱','First compute'),t('重载电池','Heavy battery'),t('狭缝穿行','Tight passage')]
const liveNames=t=>[t('跟拍','Follow'),t('门架','Bridge'),t('侧向','Side'),t('抱轨轮','Rollers'),t('锁头','Chuck'),t('导向销','Pins'),t('全景','Wide')]
const fixed=(n,places=2)=>n.toFixed(places)
const signed=(n,places=2)=>(n>0?'+':'')+fixed(n,places)
const attrs=(label,key='')=>`aria-label="${label}" title="${label}${key?' · '+key:''}"`
function indexedMenu(list,active){
 return `<div class="gcMenu">${list.map((label,i)=>btn('hoistCamera:'+i,`<small>${pad(i+1)}</small>${label}`,i===active?'active':'')).join('')}</div>`
}
function contracts(p,t){
 return jobs.map((j,i)=>btn('hoistJob:'+i,`<small>${pad(i+1)}</small><span>${railNames(t)[i]}</span>${p.craneWork[i]?ico('play'):stars(p.cranes[i]?.mark||0)}`,'gcPick')).join('')
}
function gallery(p,k,t){
 const current=k.rail?(k.eva?evaCut(k.frame):k.roof?roofCut(k.frame):k.seed?seedCut(k.frame):craneCut(k.frame)):k.camera
 const film=k.rail?t('停止运镜','End film'):k.eva?t('播放舱外作业短片','Play EVA film'):k.roof?t('播放巡检短片','Play the rover film'):k.seed?t('播放展开短片','Play deployment film'):t('播放吊装短片','Play gantry film')
 const frames=k.seed||k.roof||k.eva?720:960
 const names=k.eva?evaNames.map(n=>t(...n)):k.roof?roofNames.map(n=>t(...n)):k.seed?seedNames.map(n=>t(...n)):refNames(t)
 const menuJobs=k.eva?boltTasks(p,t):k.roof?roverTasks(p,t):k.seed?nodeTasks(p,t):contracts(p,t)
 const title=k.eva?t('舱外作业','Spacewalk'):k.roof?t('车顶巡检','Roof inspection'):k.seed?t('星种','Seed'):t('轨道吊装','Orbital gantry')
 return `<div class="gcScope">
 ${k.seed?nodePanel(k,t):`<div class="gcCaption"><small>${k.eva?'EVA　 /　 BAY 03':k.roof?'R–35　 /　 SERVICE':'FAR SHORE　 /　 35'}</small><h2>${title}</h2></div>`}
 <section class="gcBar" aria-label="${title}">
 ${k.menu?`<aside class="gcCatalog">${indexedMenu(names,current)}<div class="gcJobs">${menuJobs}
 ${k.eva?btn('dispatchRack:0',ico('station')+t('机柜检修','Rack service')):btn('eva',ico('focus')+t('舱外作业 · EVA','Spacewalk · EVA'))}${k.roof?btn('sunrise',ico('station')+t('轨道日出','Orbital dawn')):btn('rail',ico('camera')+t('巡检车 R-35','R-35 rover'))}${k.seed||k.roof?btn('gantry',ico('arm')+t('轨道吊装','Orbital gantry')):btn('seed',ico('solar')+t('星种 · 算力节点','Seed · Edge node'))}${btn('farshore',ico('launch')+t('远岸计划','Far Shore'))}</div></aside>`:''}
 ${ib('hoistBack','back',t('返回主菜单','Main menu'),'gcBack')}
 ${btn('hoistFilm',ico(k.rail?'close':'film')+`<span>${t('运镜','Film')}</span>`,'gcMovie',attrs(film,'C'))}
 ${ib('hoistPlay',k.clock?'pause':'play',k.clock?t('暂停','Pause'):t('走时','Run clock'),'gcPlay')}
 <output>${fixed((k.frame-1)/24,1)} s</output>
 <input type="range" min="1" max="${frames}" value="${Math.round(k.frame)}" id="hoistClock" aria-label="${k.eva?t('舱外时刻','Spacewalk time'):k.roof?t('巡检时刻','Inspection time'):k.seed?t('展开时刻','Deployment time'):t('吊装时刻','Hoist time')}" style="--p:${k.frame*100/frames}%">
 ${btn('hoistRate',k.rate===1?'1×':'⅓×','gcRate',attrs(t('切换慢放','Slow motion'),'F'))}
 ${btn('hoistEyes',ico('camera')+`<span>${names[current]}</span>`,'gcViews',attrs(t('选择机位和任务','Views and jobs'),'B')+` aria-expanded="${k.menu}"`)}
 ${k.eva?btn('boltRun:0',ico('focus')+t('接管工具','Take driver'),'primary gcStart','title="E"'):k.roof?btn('scanRun:0',ico('focus')+t('接管巡检','Take control'),'primary gcStart','title="E"'):k.seed?btn('seedRun:0',ico('solar')+t('试运行','Power test'),'primary gcStart','title="E"'):btn('hoistJob:0',ico('arm')+t('接管吊装','Take control'),'primary gcStart','title="E"')}
 </section></div>`
}
function instructions(s,t){
 const k=advice(s),next=s.source>s.bay?'A':'D'
 const fault=s.cue==='buffer'||s.errors&&s.stage==='ride'&&Math.abs(s.speed)<.04&&s.cue==='stopping'
 const n=Math.abs(s.aim/.25)
 if(s.mark)return ''
 if(s.auto)return t('自动控制已接管。可暂停查看门架和舱体的位置。','Automatic handling. Pause to inspect the placement.')
 if(!s.go&&s.stage!=='ready')return t('已暂停，空格继续。也可预置下一条指令。','Paused. Space resumes. A drive command will also resume.')
 if(k==='ready')return t('按 '+next+' 起吊，升至安全高度后驶向 '+pad(s.bay+1)+' 号位。','Tap '+next+' to lift and head to bay '+pad(s.bay+1)+'.')
 if(k==='pickup')return s.gear?t('已选方向。升至安全高度后自动驶出。','Direction set. Travel starts at safe height.'):t('正在抓取上升。门架到达 6.04 m 后可以横移。','Capturing and lifting to 6.04 m before travel.')
 if(k==='left'||k==='right')return (fault?t('已触发限位。','End stop. '):'')+t('按 '+(k==='left'?'A 向左':'D 向右')+'，蓝菱形是刹车落点。','Tap '+(k==='left'?'A for left':'D for right')+'. Watch the cyan stop marker.')
 if(k==='glide')return t('蓝菱形预测停车点。进入橙框后按 S 制动。','Brake with S when the cyan stop marker enters amber.')
 if(k==='brake')return Math.abs(railStop(s)-s.bay*7)<=.766?t('现在按 S 制动，进入精定位。','Brake now with S to engage fine alignment.'):t('接近制动区，准备按 S。','Approaching the brake zone. Get ready for S.')
 if(k==='reverse')return t('已过目标。按 S 刹车，停稳后反向行驶。','Overshoot. S to brake, then reverse.')
 if(k==='stopping'||k==='index')return t('减速对位中。用 Q / E 将转角调回零。','Indexing. Turn towards zero with Q / E.')
 if(k==='trim')return t('停稳后再按一次 S，完成精定位。','Press S again at rest to centre the trolley.')
 if(k==='turn')return t('旋转中。调节到 0°，等待四个导向销全部对齐。','Turning. Aim for 0° and wait for all four pins.')
 if(k==='yawL'||k==='yawR'){
    const a=k==='yawL'?'Q':'E'
    return t('按 '+a+' 键 '+n+' 次，转回 0°。','Tap '+a+' × '+n+' to return the chuck to 0°.')
 }
 if(k==='seat')return t('四销对正。按 W 下放，准备切换缓降。','Pins aligned. W to lower, then prepare to slow.')
 if(k==='lower')return t('下放中。等标记进入橙段，再按 X 缓降。','Lowering. Press X when the marker enters amber.')
 if(k==='ease')return t('立即按 X 缓降，保护舱底和导向销。','Press X now for a soft landing.')
 if(k==='settle')return t('低速靠拢中，等待自动落锁。','Soft approach. Wait for automatic capture.')
 if(k==='release')return t('四销锁定，锁头脱离并回收。','Four pins locked. Retracting the chuck.')
 return t('触发超速保护。回抬后等橙段再按 X。','Overspeed stop. After retraction press X on amber.')
}
function dial(s,t){
 const x=s.along/42*100,stop=bound(railStop(s)/42)*100,goal=s.bay/6*100
 const tilt=guideError(s),lim=jobs[s.mode].limit
 const gap=s.bay*7-s.along
 const lower=['descent','recover','retry','release'].includes(s.stage)
 const value=lower?s.lift:gap
 const code=s.stage==='pickup'?t('起吊','LIFT'):lower?t('高度','HEIGHT'):t('余程','TO GO')
 const graph=lower?`<div class="gcFall">
    <b style="width:${100*bound(s.lift/6.04)}%"></b>
    <i style="left:${100*bound(hoistBrake(s)/6.04)}%"></i>
    <span></span>
    <small>0 m</small><small>6.04 m</small>
    </div>`:`<div class="gcTrack">
    <b style="left:${goal}%"></b><strong style="left:${x}%"></strong><em style="left:${stop}%"></em>
    ${s.plan.map((_,i)=>`<i style="left:${i/6*100}%" class="${i===s.bay?'aim':''}">${pad(i+1)}</i>`).join('')}
    </div>`
 return `<div class="gcDials">
    <div><span>${code}</span><b>${fixed(s.stage==='pickup'?s.lift:Math.abs(value))}<small> m</small></b></div>
    <div><span>${lower?t('下放','VERTICAL'):t('速度','SPEED')}</span><b>${fixed(lower?s.drop:Math.abs(s.speed))}<small> m/s</small></b></div>
    <div><span>${t('转角','YAW')}</span><b>${signed(s.angle)}<small>°</small></b></div></div>${graph}
    <div class="gcError"><div>${offsets(s.along,s.angle,s.bay*7).map(q=>`<i class="${q.r<=lim+1e-8?'ok':''}"></i>`).join('')}</div>${t('销位偏差','Pin offset')}<b>${tilt>=1?fixed(tilt)+' m':fixed(1000*tilt,1)+' mm'}</b>
    <span>≤ ${lim*1000} mm</span></div>`
}

function pilot(p,k,t){
 const s=k.s,j=jobs[k.mode],names=liveNames(t)
 const ready=s.stage==='ready',ride=s.stage==='ride',drop=s.stage==='descent'
 const task=advice(s)
 const hot=task==='brake'&&Math.abs(railStop(s)-s.bay*7)<=.766
 const dim=(name,key,title,token,enabled,light=false)=>btn('hoistCmd:'+name,
     (token?ico(token):'')+`<b>${title}</b><small>${key}</small>`,light?'gcPulse':'',
     `title="${key}" ${enabled?'':'disabled'}`)
 const drive=`<div class="gcStick">
    ${dim('left','A',t('左行','Left'),'prev',ride||ready,task==='left'||s.gear<0)}
    ${dim('brake','S',t('制动','Brake'),'',ride,hot||task==='trim'||task==='reverse')}
    ${dim('right','D',t('右行','Right'),'next',ride||ready,task==='right'||s.gear>0)}
    ${dim('yawL','Q','−0.25°','',ride&&s.aim>-3,task==='yawL')}
    ${dim('yawR','E','+0.25°','',ride&&s.aim<3,task==='yawR')}
    ${drop?dim('creep','X',s.slow?t('缓降中','Slow'):t('缓降','Ease'),'',!s.slow,task==='ease'):dim('lower','W',t('下放','Lower'),'',canLower(s),task==='seat')}
   </div>`
 const booked=!!p.cranes[k.mode]
 const grade=s.assisted?t('辅助吊装','Assisted'):s.mark===3?t('精准落座','Precision fit'):t('吊装完成','Module seated')
 const result=`<div class="gcGrade">
    <small>${k.relive?t('个人最佳回放','PERSONAL BEST'):t('装配记录','TRANSFER LOG')}</small>${stars(s.mark)}
    <h2>${grade}</h2><div>${t('落座','Seat')} <b>${s.elapsed.toFixed(2)} s</b><span>/ ${j.par} s</span></div>
    <div>${t('接触速度','Contact')} <b>${s.peak.toFixed(3)} m/s</b></div>
    <div>${t('保护停车','Interlocks')} <b>${s.errors}</b></div>
    <div>${t('手动制动','Manual stops')} <b>${s.grabs}</b><span>/ 2</span></div>
    </div>`
 const guide=k.relive?`<div class="gcHint">${t('正在按你的原始指令重演，不会改写成绩。','Replaying saved controls. Your record is safe.')}</div>`:
    `<div class="gcHint ${hot||task==='ease'?'urgent':''}">${instructions(s,t)}</div>`
 return `<section class="gcScope gcLive" aria-label="${t('门架操控','Crane controls')}">
  <aside class="gcBoard">
    <div class="gcHeading">
      ${ib('hoistBack','back',k.route?t('返回航程','Return to mission'):t('返回门架','Return to gantry'))}
      <h2>${k.route?t('在轨组装','Assembly'):railNames(t)[s.mode]}</h2>
      <em class="gcLiveClock">${s.mark?'':(s.elapsed||s.tick/60).toFixed(1)+' / '+j.par+' s'}</em><span>${pad(s.source+1)} ${ico('arrow')} ${pad(s.bay+1)}</span>
      ${btn('hoistEyes',ico('camera')+`<small>${k.follow?names[k.eye]:t('自由','Free')}</small>`,'gcCam',attrs(t('选择机位','Choose camera'),'B'))}
    </div>
    <div class="gcStatus"><span>${k.relive?'REPLAY':s.auto?'AUTO':s.piece===1?'HPC':'CELL'} · ${k.route?'OPS':'0'+(s.mode+1)}</span>
      ${booked&&!k.route&&!k.relive&&!s.mark?btn('hoistReview',ico('film')+t('最佳','Best'),'gcBest'):''}
      <em>${(s.elapsed||s.tick/60).toFixed(1)} / ${j.par} s</em></div>
    ${k.menu?`<div class="gcLiveMenu"><div class="gcShelf">${booked&&!k.route&&!k.relive?btn('hoistReview',ico('film')+t('最佳回放','Best run'),'gcBest'):`<span>${t('选择机位','Choose camera')}</span>`}${ib('hoistEyes','close',t('关闭机位菜单','Close cameras'))}</div>${indexedMenu(names,k.eye)}${!k.route?`<div class="gcJobs">${contracts(p,t)}</div>`:''}</div>`:''}
    ${s.mark?result:dial(s,t)+guide+(k.relive?'':drive)}
    <div class="gcActions">
      ${ib('hoistReset','reset',t('重来','Reset'))}
      ${s.mark?(!k.route&&!k.relive?btn('hoistReview',ico('play')+t('最佳回放','Best run'),'gcReplay'):'')+
        (k.relive?btn('hoistLeaveReview',t('返回操作','Take control'),'primary'):btn('hoistNext',t(k.route?'交接':'下一单',k.route?'Handover':'Next job')+ico('next'),'primary')):
        btn('hoistRate',k.rate===1?'1×':'⅓×','gcRate',attrs(t('慢放','Slow motion'),'F'))+
        (k.relive?btn('hoistLeaveReview',t('返回操作','Take control'),''):
         dim('auto','G',t('辅助','Auto'),'',!s.auto)+
         (ride?dim('index','I',t('对位','Index'),'',!s.index):''))+
        btn('hoistPlay',ico(s.go?'pause':'play')+`<b>${s.go?t('暂停','Pause'):ready&&!k.relive?t('起吊','Lift'):t('继续','Resume')}</b>`,'primary')}
    </div>
  </aside></section>`
}
export function gantryUI(p,u,t){
 const k=u.hoist
 if(!k||k.clean)return ''
 return k.eva&&k.task?boltUI(p,k,t):k.task?roverUI(p,k,t):k.check?nodeUI(p,k,t):!k.s?gallery(p,k,t):pilot(p,k,t)
}
