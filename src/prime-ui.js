import {btn,ib,ico,pad,stars} from './glyph.js'
import {hz,plans,duties,mark,gauge,available,inside,zone,margin,urgent,assist} from './prime.js'
import {bound} from './flight.js'

export const primeHelp=t=>[
 t('按 E 开始回收。压差归零后点端盖转动卡锁。白线是当前行程，菱形是考虑惯性后的停点。菱形进入绿色带时再点一次。错过了就等它折返。','Press E to drain. At zero pressure, tap a cap to move. White marks the actual position. The diamond predicts the stop after braking. Tap again inside the green zone. Missed it? Wait for the return pass.'),
 t('A 操作橙色回液锁，D 操作蓝色供液锁。两锁可同时工作。端盖全部回座后按 W 复压，停点进绿带时再按 W 停泵。保压 1.4 秒即可重启。','A controls the orange return. D controls the blue supply. Both may run together. Once seated press W to fill, then W in the green band to stop. Hold for 1.4 seconds to restart.'),
 t('带载检修只靠旁路散热。1、2、3 分别切到 38%、68%、100% 负载。降载能争取时间，代价是少做一部分计算。损失时间按满载等效秒计。','A bypass cools this branch. Keys 1, 2, 3 select 38%, 68%, 100% duty. Reduce load to save heat at the cost of compute time. Loss is measured in full-load seconds.'),
 t('E 跟随当前步骤。空格暂停或继续，F 自动慢放，V 换机位，H 隐藏面板，T 回退五秒，G 回看最佳记录。三星要求一次命中每个目标，停靠近绿带中心且不超过时间与损失预算。','E follows the next action. Space pauses or resumes. F toggles slow assist. V changes view, H hides controls, T rewinds 5 s, G plays your best. To earn three stars, centre each stop on the first try within both time and loss budgets.')
]
const key=(k,s)=>'<kbd>'+k+'</kbd>'+s
const on=b=>' aria-pressed="'+!!b+'"'
const off=b=>b?' disabled':''
const label=s=>' aria-label="'+s+'" title="'+s+'"'
const tags=[['双锁','Pair'],['回液','Return'],['供液','Supply'],['全景','Sunrise']]
const names=[['回液','Return'],['供液','Supply']]
const pct=x=>100*bound(x)+'%'
const fix=x=>x.toFixed(1)
function line(x,forecast,target,width,limit=1){
 const a=pct((target-width)/limit),b=pct((target+width)/limit)
 return `<span class="pmLine" aria-hidden="true"><i style="left:${a};right:calc(100% - ${b})"></i><em style="width:${pct(x/limit)}"></em><b style="left:${pct(forecast/limit)}"></b></span>`
}
function cue(c,t){
 const {s,replay,play,confirm,rewound}=c
 if(confirm)return t('再按一次重置，放弃本次进度。','Reset again to discard this run.')
 if(!play&&s.phase!=='ready')return (rewound?t('已回退。','Rewound. '):'')+t('已暂停，点继续恢复。','Paused. Press resume.')
 const plan=plans[s.mode]
 if(s.tape.length>=128)return t('指令已满，回退 5 秒或重试。','Command log full. Rewind or retry.')
 if(s.phase==='ready')return s.mode===2?t('先降载，复压时再争取算力。','Reduce load early. Restore it on refill.'):t('先回收冷却液，压差归零后解锁。','Drain first. The locks open at zero pressure.')
 if(urgent(s)&&margin(s)<3.45)return t('即将过热！切至 38% 负载。','Heat trip imminent! Select 38%.')
 switch(s.phase){
  case 'drain':return t('正在回收。稍后点亮起的卡锁。','Draining. Tap the lit coupling at zero.')
  case 'proof':return t('保压检漏中，维持安全温度。','Testing seals. Keep the branch cool.')
  case 'wait':return s.relief&&s.p>1.09?t('已旁通。反向调压后停在绿带。','Relief open. Reverse and stop in green.'):
    s.p?t('没有对准，点调压再试一次。','Off target. Trim pressure and try again.'):t('密封就绪。启动复压，准备停泵。','Sealed. Start refill and get ready to stop.')
  case 'transfer':return zone(s)?t('现在停泵','Stop pump now'):t('菱形进入绿带时停泵。','Stop the pump when the diamond is in green.')
  case 'brake':return t('泵正在减速。','Pump slowing.')
  default:{
    const k=s.locks.findIndex(l=>l.phase==='turn'&&inside(l,plan))
    if(k>=0)return t('现在扣住'+(k?'蓝锁':'橙锁'),k?'Catch blue now':'Catch orange now')
    if(s.locks.some(l=>l.phase==='turn'))return t('菱形进入绿带时，再点一次卡锁。','Tap again when the diamond enters green.')
    if(s.locks.some(l=>l.phase==='recover'))return t('锁未扣实。再点一次，等待绿带。','Missed. Restart and catch inside green.')
    if(s.locks.some(l=>l.phase==='armed'))return t('点卡锁转动，菱形进绿带时扣住。','Tap a latch. Catch in the green band.')
    return t('正在回座，等待密封。','Returning to seat. Waiting for seal.')
  }
 }
}
function row(c,t,i){
 const {s,replay}=c,l=s.locks[i],job=plans[s.mode]
 const okay=l.phase==='turn'&&inside(l,job)
 const word=l.phase==='clear'?t('密封','Sealed'):l.phase==='turn'?t('扣住','Catch'):l.phase==='armed'?t('转动','Turn'):
   l.phase==='recover'?t('重试','Retry'):l.phase==='brake'?t('减速','Brake'):l.phase==='hold'?t('锁定','Held'):t('回座','Seat')
 return `<div class="pmRow pm${i}${okay?' target':''}">
  <span>${t(...names[i])}</span>
  ${l.target?line(l.x,mark(l),l.target,job.width):'<span class="pmStandby">'+t('保持密封','HOLD')+'</span>'}
  ${btn('primeCmd:'+(1+i),key(i?'D':'A',word),okay?'go':l.phase==='turn'?'sel':'',off(replay||!available(s,i+1))+label(t(...names[i])+' · '+word))}
 </div>`
}
function valve(c,t){
 const {s,replay}=c,j=plans[s.mode],hit=s.phase==='transfer'&&zone(s)
 const word=s.phase==='ready'?t('回收','Drain'):s.phase==='drain'?t('回收中','Drain'):s.phase==='service'?t('隔离','Isolated'):
    s.phase==='wait'?s.p?t('调压','Trim'):t('复压','Fill'):s.phase==='proof'?t('保压','Test'):t('停泵','Stop')
 return `<div class="pmRow pmValve${hit?' target':''}">
   <span>${fix(100*s.p)}<small> kPa</small></span>
   ${line(s.p,gauge(s),j.pressure,j.tol,1.1)}
   ${btn('primeCmd:0',key('W',word),hit?'go':['ready','wait'].includes(s.phase)?'trGold':'',off(replay||!available(s,0))+label(word))}
 </div>`
}
function controls(c,t){
 const {s,replay}=c,j=plans[s.mode],slow=c.assist&&assist(s)
 return `<div class="pmStack">
  ${valve(c,t)}
  ${row(c,t,0)}
  ${row(c,t,1)}
 </div>
 <div class="pmTip${c.confirm?' warn':''}"><span>${cue(c,t)}</span>${slow?'<b>⅓×</b>':''}</div>
 <div class="pmLoad"><span>${t('负载','Load')}</span>${duties.map((v,i)=>btn('primeCmd:'+(i+3),key(i+1,Math.round(v*100)+'%'),s.duty===i?'sel':'',on(s.duty===i)+off(replay||s.duty!==i&&!available(s,i+3)))).join('')}</div>
 ${replay?'':`<div class="pmFoot">
    <span class="${s.lost>j.lost?'warn':''}">${t('损失','Loss')} <b>${s.lost.toFixed(1)}</b> / ${j.lost} s</span>
    ${btn('primeRewind',ico('undo')+'5 s','',label(t('回退五秒','Rewind 5 seconds')+' · T')+off(!s.ticks&&!s.tape.length))}
    ${btn('primePlay',ico(c.play?'pause':'play')+(c.play?t('暂停','Pause'):s.phase==='ready'?t('开始','Start'):t('继续','Resume')),'','title="Space"')}
 </div>`}`
}
function result(c,t,best){
 const {s,replay}=c,won=s.end==='ok',j=plans[s.mode]
 const main=won&&c.sample?t('引导完成','Guided'):won?t('冷却恢复','Back online'):s.end==='hot'?t('过温停机','Thermal trip'):t('超出时限','Time expired')
 const why=!won?s.end==='hot'?t('改用 38% 负载，降低升温速度。','Use 38% load to slow heating.'):t('两把锁可同时转动。','Both locks can turn together.'):
   s.stars===3?t('所有停点准确，一次通过。','Every stop on target.'):
   s.errors||s.relief?t('一次扣准每把锁，避免溢流。','Catch on the first try. Avoid relief.'):
   s.lost>j.lost?t('提前恢复满载，损失控制在 '+j.lost+' s 内。','Restore full load earlier. Aim for ≤ '+j.lost+' s loss.'):
   s.ticks>j.par*hz?t('压缩到 '+j.par+' 秒以内，试试并行检修。','Try working in parallel to finish in '+j.par+' s.'):
   t('尽量停在绿带中心。','Stop closer to the centre of the bands.')
 return `<div class="pmEnd">
   <div><strong>${main}</strong>${stars(c.sample&&won?1:s.stars)}</div>
   <p>${why}</p>
   <div><span>${t('峰值','Peak')} <b>${fix(s.peak)} °C</b></span><span>${t('损失','Loss')} <b>${s.lost.toFixed(2)} s</b></span></div>
   <div><span>${t('用时','Time')} <b>${(s.ticks/hz).toFixed(2)} s</b></span><span>${c.record?t('新纪录','New best'):best?t('最佳','Best')+' '+best.time.toFixed(2)+' s':''}</span></div>
   ${replay?'':`<div class="pmAgain">
     ${btn('primeReset',ico('reset')+t('重试','Retry'))}
     ${won?(c.far?btn('farNext',t('交接','Handover')+ico('next'),'trGold'):s.mode<2?btn('primeMode:'+(s.mode+1),t('下一项','Next')+ico('next'),'trGold'):btn('primeExit',t('返回护环','Panel 07')+ico('next'),'trGold')):btn('primeRewind',ico('undo')+t('回退 5 秒','Rewind 5 s'),'trGold')}
   </div>`}
 </div>`
}
function playback(c,t){
 const d=c.replay.ticks,n=c.s.ticks
 return `<div class="trReplay">
  ${ib('primePlay',c.play?'pause':'play',c.play?t('暂停','Pause'):t('播放','Play'))}
  <input type="range" min="0" max="${d}" step="1" id="primeClock" value="${n}" aria-label="${t('检修回放','Service timeline')}" style="--pct:${100*n/d}%">
  <small>${(n/hz).toFixed(1)} s</small>
  ${btn('primeExit',t('退出回放','Exit replay'))}
 </div>`
}
function targets(c,t){
 const {s}=c
 if(c.camera||c.free||s.end||c.replay)return ''
 return s.locks.map((l,i)=>{
    const ready=available(s,i+1),ok=ready&&l.phase==='turn'&&inside(l,plans[s.mode])
    return `<div id="pmLatch${i}" class="pmTag pm${i}${ready?' show':''}">${btn('primeCmd:'+(i+1),i?'D':'A',ok?'go':'',off(!ready)+label(t('操作端盖','Operate cap')+' '+t(...names[i])))}</div>`
 }).join('')
}
export function primeUI(p,k,t){
 const c=k.prime,{s,replay,camera}=c,m=s.mode,j=plans[m],best=c.far?null:p.prime[m].best
 const now=c.free?t('跟随','Track'):t(...tags[camera])
 return `<div class="trStage pmStage">
  <header class="trTop">
    ${btn('primeExit',ico('back')+(c.far?t('航程','Route'):replay?t('返回','Back'):t('护环','Panel')),'trBack','title="K"')}
    <div class="trName"><small>PRIME　/　${pad(m+1)}</small><h2>${t(...j.name)}</h2></div>
    <div class="trTabs">${c.far?btn('farGuide',c.sample?t('引导中','AUTO'):t('引导','Guide'),c.sample?'sel':'',label(t('从头自动执行本步','Guide this step from start')+' · G')):plans.map((r,i)=>btn('primeMode:'+i,pad(i+1),m===i?'sel':'',label(t(...r.name))+on(m===i)+off(replay))).join('')}</div>
  </header>
  <div class="trTools">
    ${btn('primeCamera',ico('camera')+now,'',label(t('切换机位','Change camera')+' · V'))}
    ${btn('primeAssist',ico('rotate')+t('慢放','Slow'),c.assist?'sel':'',on(c.assist)+label(t('自动慢放','Slow assist')+' · F'))}
    ${best&&!replay?ib('primeBest','film',t('最佳回放','Replay best')+' · G'):''}
    ${replay?'':ib('primeReset','reset',t('重置','Reset')+' · R',c.confirm?'warn':'')}
  </div>
  ${targets(c,t)}
  <section class="trConsole" aria-label="${t('带载检修','Service controls')}">
   <div class="trCaption"><span>${replay?'REPLAY':'PALISADE'}　/　07</span><span>${t('目标','PAR')} ${j.par} s</span></div>
   <div class="pmVitals">
     <span class="${urgent(s)?'warn':''}">${ico('thermal')}<b>${fix(s.heat)}</b> / ${j.limit} °C</span>
     <span>${t('剩余','Left')} <b>${fix(j.seconds-s.ticks/hz)}</b> s</span>
   </div>
   <div class="pmHeat"><i style="width:${pct((s.heat-34)/(j.limit-34))}"></i></div>
   ${s.end?result(c,t,best):controls(c,t)}
   ${replay?playback(c,t):''}
  </section>
  <div class="trKey">${key('E',t('跟随步骤','Next action'))} ${key('1 2 3',t('调负载','Load'))} ${key('Space',t('暂停','Pause'))} ${key('V',t('机位','View'))}</div>
 </div>`
}
