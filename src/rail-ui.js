import {btn,ib,ico,pad,stars} from './glyph.js'
import {bound} from './flight.js'
import {roofNames,railGate} from './rail-shots.js'
import {way,bayS} from './rail-drive.js'
import {scanJobs,scanStop,scanGoal,beam,railLimit,jobStep,sample,remedy,shotProgress} from './rail-ops.js'
import {roofCamera,canBrake} from './rail-actions.js'

export const roverHelp=t=>[
 t('车顶的两条导轨连接七个测点。C 看 30 秒巡检短片，B 选机位或工单，E 上车，K 返回。拖动自由观察，V 回到跟拍，H 隐藏界面，P 摄影。','Twin rails connect seven targets. C plays the 30 s film, B opens cameras and jobs, E takes the controls and K goes back. Drag to orbit, V to reframe, H to hide controls and P for a photograph.'),
 t('点按 A 或 D 持续行驶。菱形是现在制动的停车点。菱形进入橙框时按 S，偏停不超过 52 厘米会自动起臂。错过时先刹车，再反向行驶。','Tap A or D to drive. The diamond predicts your braking point. Press S in the amber box. Stop within 52 cm to deploy. After an overshoot, brake and reverse.'),
 t('用方向键、WASD 或在瞄准镜上滑动，把镜头中心移到橙点。保持 1.3 秒读取靶标。切到其他机位仍能调节，按 7 回到探头。','Move the crosshair onto the orange dot with arrows, WASD or a swipe on the sight. Hold for 1.3 s to read the target. Key 7 returns to the optical view.'),
 t('接头达到 60 °C 时切换供电支路。冷却液温差达到 15 °C 时开备用泵。铰链降至 −20 °C 时打开加热器。','At a 60 °C contact, switch feeds. At a 15 °C coolant difference, start the backup pump. At a −20 °C hinge, turn on the heater.'),
 t('空格暂停或继续，F 慢放，R 重试，Y 回看最佳成绩。限时内每站一次制动、无触限、无误判得三星。G 代驾并完成诊断，最多一星。','Space pauses, F slows time, R retries and Y replays your best run. Earn three medals under par, with one stop per visit and no buffer trips or wrong diagnoses. G gives an assisted run for one medal.')
]
export const roverNames=t=>[t('发热接头','Hot contact'),t('回水异常','Return line'),t('两站联检','Double call')]
const fixed=(x,n=2)=>x.toFixed(n)
const delta=(x,n=2)=>Math.abs(x)<.5*10**-n?fixed(0,n):(x>0?'+':'')+fixed(x,n)
const terms=t=>[t('接头','Contact'),t('温差','Coolant Δ'),t('铰链','Hinge')]
const remedyLabels=t=>[t('切换支路','Reroute'),t('备用泵','Pump'),t('加热','Heat')]
const remedies=['shunt','pump','heat']
const next=['boltRun:0','dispatchLoop:0','dispatchSail:0']
const onward=t=>[t('舱外锁紧','Torque tool'),t('热控联调','Coolant loop'),t('卷轴制动','Roll-out')]
export function roverTasks(p,t){
 return scanJobs.map((v,i)=>btn('scanRun:'+i,`<small>${pad(i+1)}</small><span>${roverNames(t)[i]}</span>${p.scanWork[i]?ico('play'):stars(p.scans[i]?.mark||0)}`,'gcPick')).join('')
}
function cmd(key,label,k,active=false,d=false){
 return btn('scanCmd:'+key,`<small>${k}</small><b>${label}</b>`,active?'gcPulse':'',d?'disabled':'')
}
const wrap=(title,main,tip,bar='')=>`<div class="rvBody"><div class="rvPair">${title}</div>${main}</div>
  <div class="gcHint">${tip}</div>${bar}`
function control(s,t,playback){
 const id=jobStep(s).bay,aim=scanGoal(s)
 const bearing=aim>s.s?1:-1,remaining=aim-scanStop(s),brake=canBrake(s)
 const at=Math.abs(remaining)<=railLimit
 const passed=s.drive&&remaining*s.drive<0&&!at
 const left=s.v>0,right=s.v<0
 const route=t('测点','Bay')+' '+pad(id+1)
 const title=`<b>${route}　${delta(aim-s.s)} m</b><span>${delta(s.v)} m/s</span>`
 const x=val=>bound((val-way.low)/(way.high-way.low))*94+3
 const track=`<div class="rvTrack ${brake?'ready':''}" style="--here:${x(s.s)}%;--lead:${x(scanStop(s))}%;--goal:${x(aim)}%">
   ${Array.from({length:7},(_,i)=>`<i style="left:${x(bayS(i))}%" class="${id===i?'active':''}">${pad(i+1)}</i>`).join('')}
   <b></b><em></em><strong></strong></div>
   <div class="rvPair"><span>◇ ${t('刹车偏差','Brake error')}</span>
    <b class="${at?'good':''}">${delta(-remaining)} m <small> / ±0.52</small></b></div>`
 let tip=t('点按 '+(bearing<0?'A 向左':'D 向右')+'，菱形进入橙框时按 S。','Tap '+(bearing<0?'A for left':'D for right')+'. Press S when the diamond enters amber.')
 if(s.warn==='edge')tip=t('限位保护。停稳后反向行驶。','Travel limit. Reverse after stopping.')
 else if(s.warn==='short')tip=t('偏停过远。按 '+(bearing<0?'A':'D')+' 重新接近。','Outside reach. Press '+(bearing<0?'A':'D')+' to approach again.')
 else if(!s.drive&&s.v)tip=t('制动中。停车后检查臂长。','Braking. Checking reach at rest.')
 else if(s.drive)tip=brake?t('现在按 S 制动。','Brake now with S.'):passed?t('已过目标。刹车后反向行驶。','Overshoot. Brake, then reverse.'):t('观察青色菱形，进入橙框后按 S。','Watch the cyan diamond. Brake with S inside amber.')
 const keys=`<div class="gcStick">${cmd('fore',t('向左','Left'),'A',s.drive<0||!s.drive&&bearing<0&&!s.v,left)}
 ${cmd('stop',t('制动','Brake'),'S',brake||passed,!s.drive)}
 ${cmd('aft',t('向右','Right'),'D',s.drive>0||!s.drive&&bearing>0&&!s.v,right)}</div>`
 if(playback||s.auto)tip=s.drive?t('行驶中，观察制动菱形如何接近测点。','Watch the stopping point approach the target.'):s.v?t('制动中。停车后检查臂长。','Braking. Checking reach at rest.'):t('等待换向。','Waiting for direction.')
 return wrap(title,track,tip,s.auto||playback?'':keys)
}
function capture(s,t,playback){
 const b=beam(s),limit=scanJobs[s.mode].limit
 const ok=b.within
 const x=b.dx,y=b.dy
 const title=`<b>${t('靶心偏差','Spot error')}</b><span class="${ok?'good':''}">${fixed(b.gap,1)} / ${limit} mm</span>`
 const ticks=`<div class="rvRead"><div>X <b>${delta(x,1)}</b></div><div>Y <b>${delta(y,1)}</b></div><div>${t('读入','Read')} <b>${Math.floor(100*shotProgress(s))}%</b></div></div>`
 const vertical=Math.abs(y)>11
 const hint=ok?t('靶心在范围内，保持镜头不动。','On target. Hold the sight still.'):
   t('向'+(vertical?(y>0?'上':'下'):(x>0?'右':'左'))+'微调，让十字对准橙点。','Trim '+(vertical?(y>0?'up':'down'):(x>0?'right':'left'))+' to centre the orange dot.')
 return wrap(title,ticks,playback||s.auto?t('自动读取需稳定瞄准 1.3 秒。','The scan needs 1.3 seconds of steady aim.'):hint,s.auto||playback?'':`<div class="gcStick rvTrim">
 ${cmd('left','←','A',!ok&&!vertical&&x<0,s.x<=-9)}${cmd('up','↑','W',!ok&&vertical&&y>0,s.y>=6)}
 ${cmd('down','↓','S',!ok&&vertical&&y<0,s.y<=-6)}${cmd('right','→','D',!ok&&!vertical&&x>0,s.x>=9)}</div>`)
}
function repair(s,t,playback){
 const trial=s.stage==='read'
 const temp=sample(s)
 const text=terms(t),labels=remedyLabels(t),tags=['≥60','≥15','≤−20']
 const hot=[temp[0]>=60,temp[1]>=15,temp[2]<=-20]
 const title=`<b>${t('测点','Bay')} ${pad(jobStep(s).bay+1)}　/　IR</b><span>${trial?t('异常','Alert'):t('复检','Recheck')}　°C</span>`
 const panel=`<div class="rvRead rvSensors">${temp.map((v,i)=>`<div class="${hot[i]?'alarm':''}">${text[i]} <small>${tags[i]}</small><b>${fixed(v,1)}°</b></div>`).join('')}</div>`
 const danger=remedies.indexOf(remedy(s))
 const hint=!trial?t('复检中，收臂后可移动。','Rechecking. Stowing before travel.'):s.warn?
   t('保护已拦截。'+text[danger]+'异常，需要'+labels[danger]+'。','Interlocked. '+text[danger]+' alert. Select '+labels[danger]+'.'):
   t('查找越限值。接头切支路，温差开泵，铰链开加热。','Check amber. Contact → reroute, coolant → pump, hinge → heat.')
 const buttons=`<div class="gcStick">${labels.map((l,i)=>cmd(remedies[i],l,['Q','W','E'][i],s.warn&&danger===i)).join('')}</div>`
 return wrap(title,panel,hint,!trial||s.auto||playback?'':buttons)
}
function end(p,k,t){
 const s=k.task
 const nextRun=btn('scanNext',t('下一单','Next job')+ico('arrow'),'primary')
 const list=scanJobs[s.mode].visits.map(row=>pad(row.bay+1)).join(' → ')
 const best=p.scans[s.mode]
 return `<div class="rvResult"><div>${k.tape?t('最佳回放','Replay'):t('复检合格','All clear')}　${stars(s.mark)}</div>
   <b>${t('测点','Bay')} ${list}　/　${fixed(s.tick/60)} s</b>
   <div>${t('最大停车偏差','Max. stop error')} <b>${fixed(s.max*100,1)} cm</b></div>
   <div>${t('制动 / 误判','Stops / errors')} <b>${s.stops} / ${s.strikes+s.bump}</b></div>
   <div>${t('个人最佳','Best')} <b>${fixed((best?.tick||s.tick)/60)} s</b></div></div>
   <div class="gcHint">${s.auto?t('已用代驾。手动制动和诊断可争取三星。','Assisted run. Drive and diagnose manually for three medals.'):s.mark===3?t('制动和诊断一次通过，全部测点已恢复。','Clean approach and correct diagnosis. All visits complete.'):t('每站只刹车一次，在限时内完成诊断可获三星。','Try one brake per visit and a clean diagnosis under par.')}</div>
   <div class="gcActions">${ib('scanRetry','reset',t('重试','Retry'))}
    ${k.tape?btn('scanExit',t('退出回放','End replay')):btn('scanTape',ico('play')+t('回放','Replay'))}${nextRun}</div>
   <div class="rvBranches">${s.mode===0?btn('dispatchRack:0',t('冷板检修','Cold plate'),'rvOnward'):''}${btn(next[s.mode],onward(t)[s.mode]+ico('arrow'),'rvOnward')}</div>`
}
function sight(s,k,eye){
 if(eye!==6||!k.follow||s.stage!=='aim')return ''
 const gate=railGate(globalThis.innerWidth||1280,globalThis.innerHeight||720)
 const b=beam(s)
 return `<div class="rvLens ${b.within?'ready':''}" style="--dx:${gate.x}px;--dy:${gate.y}px;--ap:${Math.max(120,Math.min(gate.a,gate.b)*.755)}px;--t:${shotProgress(s)*360}deg">
   <span></span><i></i><b></b><em></em>
   ${!k.tape&&!s.auto?'<div id="roverTouch"></div>':''}
   </div>`
}
export function roverUI(p,k,t){
 const s=k.task
 const job=scanJobs[s.mode]
 const eye=roofCamera(k,p.reduce)
 const head=`<div class="gcHeading">${ib('hoistBack','back',t('返回','Back'))}<h2>${roverNames(t)[s.mode]}</h2>
   <span>R / ${pad(s.mode+1)}</span>${btn('hoistEyes',ico('camera')+'<small>'+pad(eye+1)+'</small>','gcCam','aria-label="'+t('机位和工单','Views and jobs')+'"')}</div>`
 const shelf=k.menu?`<div class="gcLiveMenu">
     <div class="gcShelf"><span>R-35</span>${ib('hoistEyes','close',t('关闭','Close'))}</div>
     <div class="gcMenu">${[t('跟拍','Auto'),...roofNames.map(row=>t(...row))].map((v,i)=>btn('scanEye:'+i,v,i===k.eye?'active':'')).join('')}</div>
     <div class="gcJobs">${roverTasks(p,t)}${p.scans[s.mode]&&!k.tape?btn('scanTape',ico('play')+t('最佳回放','Best run')):''}</div>
   </div>`:''
 const progress=`<div class="rvTime"><span>${k.tape?t('回放','Replay'):s.auto?t('代驾','Auto'):t('巡检','Run')} ${s.part+1}/${job.visits.length}</span><b>${fixed(s.tick/60,1)} <small>/ ${job.time} s</small></b></div>`
 const section=s.stage==='drive'?control(s,t,k.tape):s.stage==='aim'?capture(s,t,k.tape):s.stage==='deploy'?
    wrap(`<b>${t('起臂','Deploying')}</b><span>${Math.floor(100*s.arm)}%</span>`,`<div class="rvFill"><i style="width:${s.arm*100}%"></i></div>`,
         t('停车误差 '+fixed(Math.abs(s.s-scanGoal(s))*100,1)+' cm。起臂后用方向键对准。','Stopped within '+fixed(Math.abs(s.s-scanGoal(s))*100,1)+' cm. Use arrows to aim.')):repair(s,t,k.tape)
 const play=s.go?t('暂停','Pause'):s.tick?t('继续','Resume'):t('开始','Start')
 const action=`<div class="gcActions">${ib('scanRetry','reset',t('重试','Retry'))}
   ${btn('hoistRate',k.rate===1?'1×':'⅓×','gcRate')}
   ${k.tape?btn('scanExit',t('退出回放','End replay')):btn('scanCmd:auto',t('代驾','Auto')+' G','',s.auto?'disabled':'')}
   ${btn('scanPlay',ico(s.go?'pause':'play')+'<b>'+play+'</b>','primary','title="Space"')}</div>`
 return `<section class="gcScope gcLive rvPilot">${sight(s,k,eye)}
 <aside class="gcBoard">${head}${shelf}${s.mark?end(p,k,t):progress+section+action}</aside></section>`
}
