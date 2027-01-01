import {sightTarget} from './mimo-driver.js'
import {fieldClock} from './until-ui.js'
import {windowSec} from './until.js'
import {btn,ib,ico,pad,stars} from './glyph.js'
import {bound,rad} from './flight.js'
import {vec} from './rig.js'
import {railGate} from './rail-shots.js'
import {evaShot,evaNames,toolNames} from './eva-shots.js'
import {boltAt,evaToWorld} from './eva-drive.js'
import {boltJobs,boltPass,hitWindow,predictStop,readyBolt,handMotion} from './bolt-ops.js'
import {suitCamera} from './bolt-actions.js'
const names=t=>[t('锁紧下排','Lower lock'),t('双排换位','Both rows'),t('交替预紧','Cross-tighten')]
const f=(x,d=1)=>x.toFixed(d)
const sign=n=>(n>0?'+':'')+n
export const boltHelp=t=>[
 t('舱外作业。C 播放 30 秒短片，B 打开镜头和工单，E 接管扭矩工具。拖动旋转，双指缩放，V 换机位，H 隐藏界面，P 拍照。','C plays the 30 s spacewalk. B opens cameras and jobs. E takes the tool. Drag to orbit, pinch to zoom, V to switch view, H to hide controls and P to shoot.'),
 t('先用方向键、WASD 或滑动对准工具。X 和 Y 都归零后按空格套紧，再按一次启动。位置每格 3 毫米。','Arrows, WASD or swipe move the driver in 3 mm steps. At zero X and Y, press Space to seat it. Tap Space again to start.'),
 t('菱形预报现在停机后的最终扭矩。进入色带就再按空格。早停可以补拧，过冲会触发离合，等待工具回位再试。','The diamond includes run-on after cutoff. Press Space again inside the band. A short pull can be topped up. The clutch unwinds an overshoot.'),
 t('交替预紧会保留两排各自的扭矩。最多补拧一次、无失误且在目标时间内完成可获三星。G 辅助，F 慢放，回车暂停，Y 回放，R 重来，K 返回。','Each socket retains its torque in the four-pass job. Finish under par with no faults and at most one top-up for three stars. G assists, F slows, Enter pauses, Y replays, R retries and K returns.')
]
export function boltTasks(p,t){
 return boltJobs.map((v,i)=>btn('boltRun:'+i,`<small>${pad(i+1)}</small><span>${names(t)[i]}</span>${p.boltWork[i]?ico('play'):stars(p.bolts[i]?.mark||0)}`,'gcPick')).join('')
}
export function boltPoint(k,s,w,h,eye){
 const gate=railGate(w,h)
 const command=handMotion(s)
 const {pos,look,fov}=evaShot({camera:eye,mimo:!!k.until,live:true,command,steady:true},w/h,false,w,h)
 const forward=look.clone().sub(pos).normalize(),right=forward.clone().cross(vec(0,1,0)).normalize(),up=right.clone().cross(forward)
 const rel=(k.until?sightTarget.clone():evaToWorld(boltAt(boltPass(s).row))).sub(pos)
 const mag=h*.5/Math.tan(fov*rad/2)/rel.dot(forward)
 return {x:w*.5+gate.x+mag*rel.dot(right),y:h*.5+gate.y-mag*rel.dot(up)}
}
function sight(k,s,eye){
 if(!k.follow||s.stage!=='aim'||![3,6].includes(eye))return ''
 const w=globalThis.innerWidth||1280,h=globalThis.innerHeight||720
 const a=boltPoint(k,s,w,h,eye)
 const b=bound(Math.min(w,h)*.15,56,103)
 if(a.x<b*.49||a.y<b*.49||a.x>w-b*.49||a.y>h-b*.49)return ''
 return `<div class="etRing ${readyBolt(s)?'centred':''}" style="left:${a.x}px;top:${a.y}px;width:${b}px" aria-hidden="true"></div>`
}
function hint(s,t){
 if(s.stage==='expired')return t('已达四分钟上限，点重试重新作业。','Four-minute limit. Retry to begin again.')
 if(s.stage==='aim'){
    if(readyBolt(s))return t('已对中。按空格让套筒咬合。','Centred. Tap Space to seat the socket.')
    if(s.hint)return t('工具未对中。先将两轴偏差调到 0。','Off axis. Zero both offsets first.')
    return t('滑动准星或点方向键，把菱形移到中心。','Swipe the grid or tap arrows to centre the diamond.')
 }
 if(s.stage==='seat')return t('套筒正在咬合，准备点按启动。','Seating the socket. Get ready to start.')
 if(s.stage==='slip')return s.reason==='heat'?t('温度保护。等工具冷却后重试。','Heat limit. Wait for the driver to cool.'):t('超过上限。离合正在回退，稍后再试。','Overshoot. Let the clutch unwind and try again.')
 if(s.stage==='coast')return t('电源已切断，等余转停下。','Power off. Waiting for the shaft to stop.')
 if(s.stage==='release')return t('扭矩合格。工具正在退出。','Torque accepted. Retracting the driver.')
 if(s.power&&hitWindow(s))return t('菱形已进框，现在停机！','Diamond in band. Stop now!')
 if(s.power&&predictStop(s)>boltPass(s).high)return t('预计过量，等待离合保护。','Over limit. The clutch will release.')
 if(s.power)return t('菱形预报停机后的扭矩。进入蓝框时按空格。','The diamond predicts final torque. Stop inside the band.')
 if(s.reason==='low'&&s.retries)return t('扭矩偏低。再点一次启动，短按补拧。','Below target. Start again for a short pull.')
 return t('按空格启动。菱形进蓝框时再按一次停机。','Space to start. Tap again when the diamond enters the band.')
}
function offset(s,t,manual){
 const labels=[t('左移','Left'),t('上移','Up'),t('下移','Down'),t('右移','Right')]
 return `<div class="etAim"><div class="etGrid ${readyBolt(s)?'ok':''}"><i style="left:${50+s.x*4.84}%;top:${50-s.y*5.23}%"></i>${manual?'<div id="boltTouch"></div>':''}</div>
   <div class="etRead"><div class="rvPair"><b>X ${sign(s.x*3)}</b><b>Y ${sign(s.y*3)}</b> mm</div>
   ${manual?'<div class="etPad">'+['left','up','down','right'].map((k,i)=>btn('boltCmd:'+k,'←↑↓→'[i],'','aria-label="'+labels[i]+'"')).join('')+'</div>':'<small>Δ / 3 mm</small>'}</div></div>`
}
function measure(s,t){
 const p=boltPass(s),limit=p.high+Math.max(1.52,p.target*.14)
 const pct=x=>100*bound((x-s.base)/(limit-s.base))
 const final=predictStop(s)
 return `<div class="etMeter ${hitWindow(s)?'ok':final>p.high?'bad':''}">
   <div class="rvPair">${t('实测','Live')} <b>${f(s.torque,2)}</b><span>◇ ${f(final,2)} N·m</span></div>
   <div class="etBar"><i style="width:${pct(s.torque)}%"></i><b style="left:${pct(p.low)}%;width:${pct(p.high)-pct(p.low)}%"></b><em style="left:${pct(final)}%"></em></div>
   <div class="rvPair"><small>${f(s.heat,0)} °C</small><b>${f(p.low,2)} – ${f(p.high,2)} N·m</b></div></div>`
}
function finish(p,k,t){
 const s=k.task,best=p.bolts[s.mode]
 return `<div class="rvResult"><div>${k.tape?k.localRun?t('本次回放','Run replay'):t('最佳回放','Best run'):t('扭矩复核通过','Torque verified')}　${stars(s.mark)}</div>
   <b>${s.logs.map(a=>f(a.torque,2)).join(' · ')} N·m</b>
   <div>${t('用时 / 最佳','Time / best')} <b>${f(s.tick/60,2)} / ${f((best?.tick||s.tick)/60,2)} s</b></div>
   <div>${t('补拧 / 失误','Top-ups / faults')} <b>${s.retries} / ${s.errors}</b></div></div>
   <div class="gcHint">${k.until&&k.tape?t('仅供回看。任务进度和剩余电量保持不变。','Replay only. Mission time and charge are unchanged.'):k.until?t('锁扣复核完成。返回查看站内状态。','Latch verified. Return to check station telemetry.'):s.auto?t('已用辅助。试试手动控制工具。','Assisted run. Try the driver manually.'):s.mark===3?t('作业合格。带着检修记录去检查冷板。','Locks verified. Inspect the cold plate next.'):t('限时内零失误、最多补拧一次可获三星。','For three stars beat par with no faults and up to one top-up.')}</div>
   <div class="gcActions">${ib('boltRetry','reset',t('重试','Retry'))}
    ${k.tape?btn('boltExit',t('退出回放','End replay')):btn('boltTape',ico('play')+t('回放','Replay'))}${k.until?k.tape?'':btn('boltNext',t('继续','Continue')+ico('arrow'),'primary'):btn('boltNext',t('下一单','Next job')+ico('arrow'),'primary')}</div>
   ${k.until?'':btn('dispatchRack:0',t('检修冷板','Inspect cold plate')+ico('arrow'),'rvOnward')}`
}
export function boltUI(p,k,t){
 const s=k.task,j=boltJobs[s.mode],eye=suitCamera(k,p.reduce)
 const manual=!s.auto&&!k.tape,ready=readyBolt(s),stop=s.power&&hitWindow(s)
 const head=`<div class="gcHeading">${ib('hoistBack','back',t('返回','Back'))}<h2>${k.until?t('锁扣','Latch')+' 03B':names(t)[s.mode]}</h2>
   ${k.until&&!k.tape?fieldClock(k.until,s.reason==='dawn'?windowSec:s.tick/60,t):`<span>${k.until?'REC · 03B':'EVA / '+pad(s.mode+1)}</span>`}${btn('hoistEyes',ico('camera')+'<small>'+pad(eye+1)+'</small>','gcCam','aria-label="'+t('机位和工单','Views and jobs')+'"')}</div>`
 const shelf=k.menu?`<div class="gcLiveMenu">
     <div class="gcShelf"><span>${k.until?'MOTE-07 · 03B':'EVA · 03'}</span>${ib('hoistEyes','close',t('关闭','Close'))}</div>
     <div class="gcMenu">${[t('跟拍','Auto'),...(k.until?toolNames:evaNames).map(row=>t(...row))].map((v,i)=>btn('boltEye:'+i,v,i===k.eye?'active':'')).join('')}</div>
     <div class="gcJobs">${k.until?'':boltTasks(p,t)}${p.bolts[s.mode]&&!k.tape?btn('boltTape',ico('play')+t('最佳回放','Best run')):''}</div>
   </div>`:''
 const progress=`<div class="rvTime"><span>${k.tape?t('回放','Replay'):s.auto?t('辅助','Auto'):boltPass(s).row?t('上排','Upper'):t('下排','Lower')}　${s.i+1}/${j.passes.length}</span><b>${f(s.tick/60)} <small>· ${t('参考','par')} ${j.time} s</small></b></div>`
 const aiming=s.stage==='aim'
 const label=aiming?t('套紧','Seat'):s.stage==='coast'?t('余转','Coast'):s.stage==='release'?t('退出','Retract'):s.stage==='seat'?t('咬合','Seating'):s.stage==='slip'?t('回退','Back off'):s.power?t('停机','Stop'):s.retries&&s.reason==='low'?t('补拧','Top up'):t('启动','Start')
 const trigger=manual?btn('boltCmd:toggle',label,'primary '+(stop?'etNow':''),(!aiming&&s.stage!=='drive'||aiming&&!ready?'disabled ':'')+'title="Space"'):''
 const pause=s.go?t('暂停','Pause'):t('继续','Resume')
 const controls=s.stage==='expired'&&!k.tape?
   `<div class="gcActions">${btn('boltRetry',ico('reset')+t('重试','Retry'),'primary','title="R"')}</div>`:
   `<div class="gcActions">${ib('boltRetry','reset',t('重试','Retry'))}
   ${btn('hoistRate',k.rate===1?'1×':'⅓×','gcRate','title="F"')}
   ${k.tape?btn('boltExit',t('退出回放','End replay')):btn('boltCmd:auto',t('辅助','Assist'),' ',s.auto?'disabled':'title="G"')}
   ${s.events.length||k.tape?ib('boltPlay',s.go?'pause':'play',pause):''}
   ${trigger}</div>`
 const note=s.reason==='dawn'?t('已到日出，锁扣未复核。重试本工单。','Dawn reached. Latch unverified. Retry this job.'):s.stage==='expired'?hint(s,t):!s.go&&(s.events.length||k.tape)?t('已暂停。点播放键或按回车继续。','Paused. Resume with ▶ or Enter.'):k.tape?k.until?t('回看中，不计入任务。按回车退出。','Replay only. No mission credit. Enter to exit.'):t('正在回放最佳记录。按回车退出。','Playing the best run. Press Enter to exit.'):s.auto?t('辅助控制中。模型按相同的扭矩和惯性规则运行。','Assisted control follows the same torque and run-on limits.'):hint(s,t)
 const body=progress+(aiming?offset(s,t,manual):measure(s,t))+`<div class="gcHint ${stop||s.stage==='slip'?'urgent':''}">${note}</div>`+controls
 return `<section class="gcScope gcLive rvPilot evaPilot">${sight(k,s,eye)}
 <aside class="gcBoard">${head}${shelf}${s.mark?finish(p,k,t):body}</aside></section>`
}
