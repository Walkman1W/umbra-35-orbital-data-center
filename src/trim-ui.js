import {btn,ib,ico,pad,stars} from './glyph.js'
import {hz,envelope,pose,plans,stopped,stopError,hold,idle,stepSize,fineStep,command,limit,catchGap} from './trim.js'
import {assistance} from './trim-actions.js'
import {bound} from './flight.js'

export const trimHelp=t=>[
 t('绿色是可以停稳的区域。菱形是按下「消漂」后的预测停点。菱形进圈时点消漂，余距标记进入绿色带时点制动。','The diamond predicts your stop. Null drift when it enters the green circle. Brake when the distance marker reaches the green band.'),
 t('W A S D 或方向键改变横移速度。每点一次改变 4.5 厘米／秒，Z 切到 0.9 厘米／秒。松手会继续漂，X 消除当前喷组的漂移，B 控制前进速度。','Tap WASD or arrows to change transverse speed by 4.5 cm/s. Z selects 0.9 cm/s. Let go to coast. X nulls drift for one bank. B toggles final braking.'),
 t('第二、三项需要分别调前后两端。Q 切换喷组。前后相差越大，船体越倾斜。过度点火会耗尽推进剂或触发过热保护。','In runs 02 and 03, use Q to switch banks. Keep both ends aligned. Excess firing drains your reserve or overheats the valves.'),
 t('空格暂停和继续，暂停时可以预置速度。V 换视角，T 回退五秒，F 切自动慢放，G 回看最佳。三星要求停点精确、低速靠泊、留有余量且在标定时间内到达。','Space pauses or resumes. Set rates while paused. V changes views, T rewinds 5 s, F toggles slow assist, G plays your best. For three stars, centre both ends and dock gently within par, with propellant and heat to spare.')
]
const hotkey=(key,text)=>'<kbd>'+key+'</kbd>'+text
const on=value=>' aria-pressed="'+!!value+'"'
const off=value=>value?' disabled':''
const label=value=>' aria-label="'+value+'" title="'+value+'"'
const fix=v=>v.toFixed(2)
const sign=v=>(v<-.0001?'−':v>.0001?'+':'')+(100*Math.abs(v)).toFixed(1)
const place=(t,b)=>b?t('船尾','Aft'):t('船头','Bow')
const tags=[['全船','Profile'],['尾追','Chase'],['导航镜','Boresight'],['锁扣','Latch']]
const reason={
 hot:['喷阀过热。减少反复修正，滑行时让喷阀冷却。','Valve overheat. Coast to cool down between burns.'],
 empty:['推进剂耗尽。减少反向修正，接近绿带再制动。','Reserve spent. Limit reversals and brake inside the green band.'],
 limit:['超出交会走廊。先消漂，再小幅修正。','Outside the lane. Null drift first, then use small pulses.'],
 cone:['未对准入口。让前后停点都进入中心圈。','Outside the entry cone. Centre both stops.'],
 speed:['接触过快。余距标记进入绿带就制动。','Too fast. Brake as the range marker enters green.'],
 offset:['接口偏离。让两个停点更靠近中心。','Seal off-centre. Bring both stops closer to centre.'],
 tilt:['船身倾斜。分别调整前后两端。','Too much tilt. Trim the bow and stern separately.'],
 drift:['接触时仍在漂移。两端都需要消漂。','Drift at contact. Null both banks before arrival.'],
 time:['接近超时。过早制动会错过窗口。','Time expired. Avoid early braking.']
}
function instruction(c,t){
 const {s,bank}=c,m=s.mode,b=s.belts[bank],other=s.belts[1-bank],band=envelope(s)
 if(c.confirm)return t('再按一次重置，或点其他按钮取消。','Reset again to confirm. Any other control cancels.')
 if(c.rewound)return t('已回退。调整速度后继续。','Rewound. Adjust your rates, then resume.')
 if(s.tape.length===limit)return t('指令已满，回退五秒重新规划。','Log full. Rewind 5 s to change the approach.')
 if(c.replay)return t('最佳记录回放 · 拖动时间轴查看每次点火。','Best flight · Scrub to inspect each pulse.')
 if(!s.ticks&&!c.play&&m!==2)return m?t('先看船头。开始后，菱形进圈就消漂。','Watch the bow. Start, then null as the diamond enters green.'):t('点开始。菱形进入绿圈时，点「消漂」。','Start, then null drift when the diamond reaches green.')
 if(!s.brake&&s.gap<band.lower)return t('立即制动，接触速度可能过高。','Brake now. Contact may be too fast.')
 if(!s.brake&&band.window)return t('余距进入绿带，现在制动。','Range in green. Brake now.')
 if(s.brake&&s.ticks/hz+band.time>plans[m].seconds&&s.gap>band.lower+.8)return t('制动过早，再点一次加速。','Early brake. Tap Boost to regain speed.')
 if(!hold(b)&&stopError(b)<=.034)return t('现在消漂，让船停在圈内。','Null now to stay inside the circle.')
 if(s.mode&&!hold(other)&&stopError(other)<.065&&stopError(b)>.07)return t('切到','Switch to ')+place(t,1-bank)+t('，准备消漂。',' and prepare to null.')
 if(hold(b)&&!idle(b))return t('消漂中。观察停点。','Nulling. Watch the predicted stop.')
 if(idle(b)&&stopError(b)<.034){
   if(m&&(!idle(other)||stopError(other)>.034))return t('这一端已停稳。切到','Centred. Switch to ')+place(t,1-bank)+t('。','.')
   if(!s.brake)return t('横移已稳，等余距标记进入绿带再制动。','Steady. Wait for the green band, then brake.')
   return t('保持滑行，等待捕获。','Coast into capture.')
 }
 if(!s.ticks&&m===2&&bank===0&&b.tx>=.089&&b.ty<-.04)return t('速度已设置。点开始，菱形进圈时消漂。','Rates set. Start and null when the diamond reaches green.')
 if(m===2&&!s.ticks&&bank===0&&!c.fine){
   if(b.tx<.089)return b.tx<.04?t('先点右两次，向下一次，再开始。','Tap right twice, down once, then start.'):t('再点一次向右。','Tap right once more.')
   if(b.ty>-.04)return t('点一次向下，再开始。','Tap down once, then start.')
 }
 if(idle(b)||hold(b)){
   if(stopError(b)<.116&&!c.fine)return t('切到微调，朝中心轻点一次。','Choose Fine, then pulse towards centre.')
   if(m===2&&!bank&&!s.ticks)return t('先点右两次，向下一次，再开始。','Tap right twice, down once, then start.')
   if(m===2&&bank&&stopError(b)>.24&&!c.fine)return t('船尾点左两次，向上一次。','Aft · Tap left twice and up once.')
   const x=Math.abs(b.x)>Math.abs(b.y)
   const arrow=x?b.x>0?'←':'→':b.y>0?'↓':'↑'
   return t('用方向键向中心修正 ','Pulse towards centre ')+arrow
 }
 const dot=b.x*b.tx+b.y*b.ty
 if(dot>=0&&stopError(b)>.04)return t('正在远离。先消漂，再反向修正。','Moving away. Null before reversing.')
 const miss=Math.abs(b.x*b.ty-b.y*b.tx)/Math.max(.0001,Math.hypot(b.tx,b.ty))
 if(miss>.044){
    if(m===2&&bank&&!c.fine&&b.tx>-.089&&b.x>.18)return t('再点一次向左，再向上一次。','Tap left once more, then up.')
    const arrow=Math.abs(b.tx)>Math.abs(b.ty)?b.y-b.ty*b.x/b.tx>0?'↓':'↑':b.x-b.tx*b.y/b.ty>0?'←':'→'
    return t('修正轨迹 ','Correct course ')+arrow+t('，让虚线穿过中心。',' through centre.')
 }
 return c.play?t('滑行中。菱形进入绿圈时消漂。','Coast. Null when the diamond reaches green.'):t('点继续，菱形进圈时消漂。','Resume. Null inside the green circle.')
}
// A fixed, compressive radial scale. Re-scaling to the current error
// would pin the moving diamond to the rim until the last few centimetres.
export function radar(x,y){
 const d=Math.hypot(x,y),scale=27.6*Math.asinh(d/.142)
 const r=(scale<=57?scale:65-8*Math.exp((57-scale)/8))/Math.max(1e-12,d)
 return [80+x*r,80-y*r]
}
const point=(x,y)=>radar(x,y).map(n=>n.toFixed(2))
function scope(c,t){
 const {s,bank}=c,b=s.belts[bank]
 const [x,y]=stopped(b)
 const [a,h]=point(b.x,b.y),[d,v]=point(x,y)
 const scale=(radar(.034,0)[0]-80).toFixed(2)
 const name=t('消漂后离中心 ','Stop error ')+(stopError(b)*100).toFixed(1)+' cm'
 const far=s.belts[1-bank]
 const [ox,oy]=point(far.x,far.y)
 const path=b.tx||b.ty?Array.from({length:19},(_,i)=>point(b.x+b.tx*i/2,b.y+b.ty*i/2).join(' ')).join('L'):''
 const dots=path?`<path d="M${path}" fill="none" stroke="#f6bd88" stroke-dasharray="2 3" opacity=".9"/>`:''
 return `<div class="trScope">
  <svg viewBox="0 0 160 160" role="img" aria-label="${name}">
    <defs><clipPath id="trLimit"><circle cx="80" cy="80" r="72"/></clipPath></defs>
    <circle cx="80" cy="80" r="72" fill="#040e1d" stroke="#6e94ac88"/>
    <g fill="none" stroke="#6a849c59">
      <path d="M8 80h144M80 8v144M29 29l102 102M29 131L131 29"/>
      ${[.1,.25,.5].map(n=>`<circle cx="80" cy="80" r="${(radar(n,0)[0]-80).toFixed(2)}"/>`).join('')}
      ${Array.from({length:32},(_,i)=>`<path d="M80 8v${i%4?2:6}" transform="rotate(${11.25*i} 80 80)"/>`).join('')}
    </g>
    <g clip-path="url(#trLimit)">
      ${dots}
      <circle cx="80" cy="80" r="${scale}" stroke="#74f7c9" fill="#27f3ad2f"/>
      ${s.mode?`<circle cx="${ox}" cy="${oy}" r="3.7" stroke="#94acc4" fill="#536b86" opacity=".79"/>`:''}
      <path d="M${a} ${h}L${d} ${v}" stroke="#7fe8ff" stroke-width="2"/>
      <circle cx="${a}" cy="${h}" r="3.2" fill="#dceefe"/>
      <path d="M${d} ${v}m0 -6.5 6.5 6.5-6.5 6.5-6.5-6.5Z" fill="#2e2423a6" stroke="${stopError(b)<.034?'#77ffcf':'#ffc084'}" stroke-width="2.4"/>
    </g>
  </svg>
  <small>${t('停点','STOP')}　${(stopError(b)*100).toFixed(1)} cm</small>
 </div>`
}
function padControl(c,t){
 const {s,bank}=c,b=s.belts[bank],watch=!!c.replay
 const fire=(n,key,k,name,active=false)=>{
   const opts=off(watch)+label(name+' · '+key)
   return btn('trimPulse:'+n,ico(k),'trAxis pulse'+n+(active?' lit':''),opts)
 }
 return `<div class="trStick">
  <div>${fire(2,'W','up',t('向上脉冲','Pulse up'),b.dy>0)}
    ${fire(-1,'A','back',t('向左脉冲','Pulse left'),b.dx<0)}
    ${btn('trimPulse:0',t('消漂','Null'),'trZero'+(!hold(b)&&stopError(b)<.034?' go':''),off(watch)+label(t('消漂','Null drift')+' · X'))}
    ${fire(1,'D','arrow',t('向右脉冲','Pulse right'),b.dx>0)}
    ${fire(-2,'S','down',t('向下脉冲','Pulse down'),b.dy<0)}
  </div>
  <small title="${t('设定横移速度','Requested transverse speed')}">${sign(b.tx)} / ${sign(b.ty)} cm/s</small>
 </div>`
}
function range(s,t){
 const band=envelope(s),u=command(s)
 const x=d=>100*bound((d-catchGap)/(plans[s.mode].gap-catchGap))
 const left=x(band.lower),width=x(band.upper)-left
 const late=!s.brake&&s.gap<band.lower
 return `<div class="trRange">
    <div><span>${t('余距','Range')}</span> <b>${fix(u.gap)}</b> m</div>
    <div><span>${t('接近','Closing')}</span> <b>${fix(s.contact?0:s.v)}</b> m/s</div>
    <div><span>${t('剩余','Left')}</span> <b>${Math.max(0,plans[s.mode].seconds-(s.contact||s.ticks)/hz).toFixed(1)}</b> s</div>
    <div class="trGauge${late?' late':''}" title="${t('制动区间','Brake band')} ${fix(band.lower)}–${fix(band.upper)} m">
     <i style="width:${left}%"></i><em style="left:${left}%;width:${width}%"></em><u style="left:${x(s.gap)}%"></u>
    </div>
 </div>`
}
function outcome(c,best,t){
 const {s,replay}=c,p=pose(s)
 const won=s.end==='ok'
 const reasons=s.end==='ok'?'':t(...reason[s.end])
 const mark=won&&c.sample?t('引导完成','Guided'):won?s.stars===3?t('精密捕获','Precision capture'):t('已靠泊','Moored'):t('接近中止','Approach halted')
 const message=won?s.stars===3?t('两端归中，接口压紧。','Both banks centred. Seal secured.'):
    s.contact/hz>plans[s.mode].par?t('试着再晚一点制动，争取在标定时间内抵达。','Try braking later to arrive within par.'):
    s.peak>=.86||s.gas<.117?t('少做反向修正，留出推进剂和温度余量。','Reduce reversals to save gas and heat margin.'):
    t('让两个停点再接近中心一些，低速进入。','Trim both stops closer to centre and approach slowly.'):reasons
 return `<div class="trResult${won?' won':''}" role="status">
   <div><h2>${mark}</h2>${won?stars(c.sample?1:s.stars):''}</div>
   <p>${message}</p>
   <div class="trRecord">
     <span>${t('接触偏差','Offset')} <b>${(100*p.offset).toFixed(1)} cm</b></span>
     <span>${t('倾角','Tilt')} <b>${p.angle.toFixed(2)}°</b></span>
     <span>${t('用时','Time')} <b>${((s.contact||s.ticks)/hz).toFixed(2)} s</b></span>
   </div>
   <div class="trFoot">
     ${c.far&&won?t('已锁定','Hard dock'):replay?t('回放结束','Replay complete'):c.record?t('个人最佳','Personal best'):best?t('最佳偏差 ','Best offset ')+(best.offset*100).toFixed(1)+' cm':t('修正后重试','Adjust and retry')}
     ${best&&!replay?btn('trimBest',ico('film')+t('最佳回放','Replay best'),''):''}
   </div>
   ${replay?'':`<div class="trAgain">${btn('trimReset',ico('reset')+t('重飞','Restart'))}
     ${btn('trimRewind',ico('undo')+t('退 5 秒','Back 5 s'),'trUndo'+(won?'':' trGold'))}
     ${won?c.far?btn('farNext',t('交接','Handover')+ico('next'),'trGold'):s.mode===2?btn('level:1',t('第二关','Chapter 2')+ico('next'),'trGold'):btn('trimMode:'+(s.mode+1),t('下一项','Next')+ico('next'),'trGold'):''}
   </div>`}
 </div>`
}
function playback(c,t){
 const d=c.replay.ticks,n=c.s.ticks
 return `<div class="trReplay">
  ${ib('trimPlay',c.play?'pause':'play',c.play?t('暂停','Pause'):t('播放','Play'))}
  <input type="range" min="0" max="${d}" step="1" id="trimClock" value="${n}" aria-label="${t('手飞回放','Pilot timeline')}" style="--pct:${100*n/d}%">
  <small>${(n/hz).toFixed(1)} s</small>
  ${btn('trimExit',t('退出回放','Exit replay'))}
 </div>`
}
function controls(c,t){
 const {s,bank,replay,fine}=c,m=s.mode,slow=c.assist&&assistance(s)
 const ready=!s.brake&&envelope(s).window,play=c.play?t('暂停','Pause'):s.ticks?t('继续','Resume'):t('开始','Start')
 const ok=stopError(s.belts[bank])<.034
 const signal=s.contact?command(s):null
 const note=signal?t('捕获环回拉 ','Retracting ')+Math.round(690*signal.pull)+' / 690 mm · '+t('锁钩 ','Lock ')+Math.round(signal.lock*100)+'%':instruction(c,t)
 const titles=s.belts.map((b,i)=>btn('trimBank:'+i,`<i class="${idle(b)&&stopError(b)<.034?'good':''}"></i>${place(t,i)}`,i===bank?'sel':'',on(i===bank)+off(!!replay||s.contact)))
 return `<div class="trSelect">
    ${m?titles.join(''):`<span>${t('前后联动','Linked banks')}</span>`}
    ${btn('trimFine',t('微调','Fine')+' <b>'+(fine?'0.9':'4.5')+'</b> cm/s',fine?'sel':'',on(fine)+off(!!replay||s.contact)+' title="Z"')}
 </div>
 <div class="trDash${s.contact?' locked':''}">
   ${scope(c,t)}
   ${padControl(c,t)}
 </div>
 <div class="trHint${ready||!s.contact&&ok&&!hold(s.belts[bank])?' go':''}">${note}</div>
 ${replay?'':`<div class="trDo">
    ${btn('trimPlay',ico(c.play?'pause':'play')+play+((slow&&c.play)?' ⅓×':''),!c.play?'trGold':'','title="Space"')}
    ${btn('trimPulse:8',hotkey('B',s.brake?t('再加速','Boost'):t('制动','Brake')),ready?'go':s.brake?'sel':'',off(s.contact)+on(s.brake))}
    ${btn('trimRewind',ico('undo')+'5 s','',label(t('回退五秒','Rewind 5 seconds')+' · T')+off(!s.ticks))}
 </div>`}
 `
}
export function trimUI(p,k,t){
 const c=k.trim,{s,replay,camera}=c,m=s.mode,plan=plans[m],best=c.far?null:p.trim[m].best
 const heat=Math.max(...s.belts.map(b=>b.heat)),pitch=pose(s).angle
 const now=c.free?t('跟随','Track'):t(...tags[camera])
 const to=c.origin?.limen?t('昼门','Limen'):t('燕鸥','Tern')
 return `<div class="trStage">
  <header class="trTop">
    ${btn('trimExit',ico('back')+(c.far?t('航程','Route'):replay?t('返回','Back'):to),'trBack','title="K"')}
    <div class="trName"><small>TRIM　/　${pad(m+1)}</small><h2>${t(...plan.name)}</h2></div>
    <div class="trTabs">${c.far?btn('farGuide',c.sample?t('引导中','AUTO'):t('引导','Guide'),c.sample?'sel':'',label(t('从头自动执行本步','Guide this step from start')+' · G')):plans.map((r,i)=>btn('trimMode:'+i,pad(i+1),m===i?'sel':'',label(t(...r.name))+on(m===i)+off(replay))).join('')}</div>
  </header>
  <div class="trTools">
    ${btn('trimCamera',ico('camera')+now,'',label(t('切换机位','Change camera')+' · V'))}
    ${btn('trimAssist',ico('rotate')+t('慢放','Slow'),c.assist?'sel':'',on(c.assist)+label(t('自动慢放','Slow assist')+' · F'))}
    ${best&&!replay?ib('trimBest','film',t('最佳回放','Replay best')+' · G'):''}
    ${replay?'':ib('trimReset','reset',t('重置','Reset')+' · R',c.confirm?'warn':'')}
  </div>
  ${!c.free&&camera===2?'<span class="trGlass" aria-hidden="true"><i></i><b></b><em></em></span>':''}
  <section class="trConsole" aria-label="${t('手飞控制','Pilot controls')}">
   <div class="trCaption"><span>TERN 35　 /　${replay?'REPLAY':'RCS'}</span><span>${t('目标','PAR')} ${plan.par} s</span></div>
   ${range(s,t)}
   <div class="trStats">
     <span>Δv　<b>${fix(s.gas)}</b> m/s</span>
     <span>${t('倾角','Tilt')} <b>${pitch.toFixed(2)}°</b></span>
     <span class="${heat>.81?'warn':''}">${t('阀热','Heat')} <b>${Math.round(100*heat)}%</b></span>
   </div>
   ${s.end?outcome(c,best,t):controls(c,t)}
   ${replay?playback(c,t):''}
  </section>
  <div class="trKey">${hotkey('WASD',t('横移','Pulse'))} ${hotkey('X',t('消漂','Null'))} ${m?hotkey('Q',t('切换','Bank')):''} ${hotkey('Z',t('微调','Fine'))} ${hotkey('Space',t('暂停','Pause'))}</div>
 </div>`
}
