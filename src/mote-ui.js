import {btn,ib,ico,stars,pad} from './glyph.js'
import {approachGuide,lastStage,pilots,actionTime,targets,portTurns,serviceTimes} from './mote.js'
import {mimoState} from './mimo-pose.js'

const disabled=on=>on?'disabled':''
const press=on=>'aria-pressed="'+on+'"'
const number=n=>Math.abs(n).toFixed(2)
const value=n=>(Math.abs(n)<.005?'':n>0?'+':'−')+number(n)
const title=s=>'title="'+s+'" aria-label="'+s+'"'
import {fieldClock} from './until-ui.js'
export function moteUI(p,u,t){
 const jobs=()=>[t('供电触点','Power contact'),t('冷却阀位','Coolant valve'),t('时钟接口','Clock interface')]
 const phase=a=>{
   const k=mimoState(a)
   return ({
     stowed:t('收拢待命','Stowed'),
     ready:t('可捕获','Ready to capture'),
     flight:a.brake?t('制动','Braking'):t('滑行','Coasting'),brake:t('捕获制动','Braking'),
     align:a.action<1.06?t('对准检修口','Aligning'):t('靠近扶手','Approaching rails'),
     anchor:t('扣住扶手','Securing rails'),grip:t('夹紧方榫','Closing jaws'),
     operate:t('已锁定 · 转动中','Locked · Turning'),test:t('检验止位','Checking stop'),
     return:t('已核验 · 撤离中','Verified · Backing out'),incomplete:t('未通过检验','Check failed'),
     timeout:t('超时 · 未完成','Time up · Incomplete'),complete:t('三处巡检完成','Inspection complete')
   })[k.status]
 }
 const angle=v=>(v<0?'−':'+')+Math.abs(v*180/Math.PI).toFixed(1)+'°'
 const tally=a=>a.count+' / '+targets.length+' '+t('已检','checked')
 const process=a=>{
   const k=mimoState(a)
   const steps=[t('靠近','Approach'),t('固定','Secure'),t('旋转','Turn'),t('复核','Check'),t('回位','Return')]
   const current=a.stage==='capture'||a.action<serviceTimes.seat?0:a.proof===0?1:a.proof===1?2:a.action<serviceTimes.clear?3:4
   return `<div class="mimoCycle" data-step="${k.status}">
    <div class="mimoStep">${steps.map((name,i)=>`<span class="${i===current?'now':i<current?'through':''}" ${i===current?'aria-current="step"':''}>${name}</span>`).join('')}</div>
    <div class="moteProgress" role="progressbar" aria-label="${t('本口作业时间','Port cycle time')}" aria-valuemin="0" aria-valuemax="${actionTime}" aria-valuenow="${a.action.toFixed(2)}"><i style="width:${Math.min(100,a.action*100/actionTime)}%"></i></div>
    <div class="mimoRead"><span>${a.action.toFixed(2)} / ${actionTime} s</span><b>${angle(a.rotation)} / ${angle(portTurns[k.i])}</b><span>${tally(a)}</span></div>
   </div>`
 }
 const mode=i=>i?t('专家','Expert'):t('标准','Standard')
 function help(){return [
   t('标准模式按 G 辅助接近，随时可用方向键接管。它只安排脉冲和制动，捕获仍需你操作。专家模式全程手动。','In Standard, G plots the burns and brakes for you. Override with an arrow. Press R yourself to capture. Expert is manual.'),
   t('沿右舷飞到 02、04 和 06 号检修口。按 ← → 沿桁架移动，↑ ↓ 调高度。每次点按改变速度，松开键后继续漂移。','Reach ports 02, 04 and 06. Left and right move along the truss. Up and down change altitude. Each tap changes velocity. You keep drifting when released.'),
   t('两个数字是现在制动还差多远。箭头指向目标。接近零时不要再加速。若速度过高，用反向点按或按空格制动。','The arrows show how far your predicted stopping point is from the target. Avoid accelerating near zero. Tap the opposite direction or press Space to brake.'),
   t('双轴变绿时按 R 捕获。米墨先制动，用下臂抱住扶手，再用上臂夹紧方榫。完成转动、复核和回位后才计一次。B 慢放，F 精调，V 切镜，P 暂停。','Press R when both axes turn green. MIMO brakes, anchors and grips the drive. Credit follows the turn, check and return. B slows time, F trims, V switches views and P pauses.'),
   t('检修结束后按 J 回放本次航迹，在出舱页按 J 看本难度的最佳航迹。按 1、2、3 直达闭锁点，空格播放，左右键微调，B 切换慢速和逐帧步进，Z 倒放，H 隐藏控件。','After a run press J to review it, or J before launch to see your best in this mode. Use 1, 2 and 3 for the clamps, Space to play, arrows to step, B for slow motion and 24 fps steps, Z to reverse, H to hide controls.'),
   t('完成三处巡检得一星，用时与 Δv 各有一颗奖励星。Δv 只统计飞行和制动。检修口通过不改变全站供电或散热。','Inspect all three for one star. Time and delta-v each award another. Only travel and braking use delta-v here. A local inspection does not restore station power or cooling.')
 ]}
 const back=()=>btn('endPatrol',ico('back')+'<span>'+(u.until?t('任务','Mission'):t('日出','Dawn'))+'</span>','moteGhost moteBack',title(u.until?t('任务','Mission'):t('日出','Dawn')))
 const slow=a=>btn('pilot:slow',a.slow?'0.4×':'1.0×','moteRate '+(a.slow?'on':''),press(a.slow)+' '+title(t('慢速辅助','Slow motion')))
 const intro=(a,ended)=>{
   const win=a.stage==='success',modeNow=pilots[a.mode]
   const result=phase(a)
   const heading=ended?result:t('米墨　MIMO','MIMO')
   const switchView=a.deck?t('翼尖机位','Wingtip view'):t('舷侧机位','Deck view')
   const last=ended&&a.tape!==null,available=last||!!p.traces[a.mode]
   const review=last?t('本次回放','Replay run'):t('最佳回放','Play best')
   const job=ended?`<span class="moteMarks">${stars(a.stars)}<span>${a.count} / 3　${a.elapsed.toFixed(1)} s　Δv ${a.spent.toFixed(2)} m/s</span></span>`:`<span>${t('舱外巡检　/　02 · 04 · 06','PORT INSPECTION　/　02 · 04 · 06')}</span>`
   const aim=ended?`<span class="moteScores"><i class="${a.elapsed<=modeNow.seconds*.815&&win?'good':''}">★ ≤ ${(modeNow.seconds*.815).toFixed(1)} s</i><i class="${a.spent<=modeNow.fuel&&win?'good':''}">★ Δv ≤ ${modeNow.fuel} m/s</i></span>`:''
   return `<section class="moteUI brief">
   <div class="moteTop"><div class="moteBrand"><small>MOTE-07　/　${ended?t('巡检记录','FLIGHT LOG'):t('地影 35','UMBRA 35')}</small><h2>${heading}</h2>${job}${fieldClock(u.until,a.elapsed,t)}</div>
     <div class="moteTools">
       ${available?btn(last?'flightLog:last':'flightLog:best',ico('film')+'<span>'+review+'</span>','moteGhost recEntry',title(review)+' '+disabled(!u.ready)):''}
       ${btn('pilot:deck',ico('camera')+'<span>'+switchView+'</span>','moteGhost moteView',title(switchView))}
       ${back()}
     </div>
   </div>
   <div class="motePanel moteBrief">
     <div class="moteManual"><b>${ended?win?t('三处已检 · 本地记录','All three ports checked'):t('当前接口未计入','Current port not counted'):t('先飞到 02 号供电触点','Fly to power port 02')}</b>
       ${aim||'<span>'+(a.mode?t('专家档全手动。方向键点火，松开后滑行。双轴变绿时按 R 捕获。','Expert is manual. Tap arrows to thrust. Coast and brake. Capture on two greens.'):t('点「辅助接近」或按 G。也可以点箭头手动飞行。双轴变绿后点捕获或按 R。','Tap Guide or press G. Arrows fly manually. Tap Capture or press R on two greens.'))+'</span>'}
     </div>
     <div class="moteLaunch">${[0,1].map(i=>btn('patrol:'+i,mode(i)+'<small>'+pilots[i].seconds+' s'+(p.patrols[i]?' · '+p.patrols[i]+'★':'')+'</small>','moteChoice '+(a.mode===i?'on':''),press(a.mode===i))).join('')}
     ${slow(a)}${win&&u.until?.verified?btn('endPatrol',t('继续','Continue')+ico('next'),'primary'):btn(ended?'retryPatrol':'pilot:launch',(ended?t('再飞一次','Retry'):t('出舱','Launch'))+ico('next'),'primary',disabled(!u.ready))}</div>
   </div>
   </section>`
 }
 function transport(r){
   const a=r.sample,{duration,captures}=r.log
   const label=r.best?t('最佳航迹','Best flight'):t('本次航迹','Flight replay')
   const views=[t('跟随','Follow'),t('自动','Auto'),t('检修','Close')]
   const sec=r.position.toFixed(2)
   const go=(idx,i=targets[idx].bay)=>{
     const cut=captures[idx],valid=cut&&cut.contact<=duration
     const hint=t('跳到闭锁 ','Go to clamp ')+pad(i)
     return btn('rec:'+idx,pad(i),'moteGhost recTarget'+(valid&&Math.abs(cut.contact-r.position)<.32?' on':''),title(hint)+' '+disabled(!valid))
   }
   const name=t('回放时间','Replay time')
   const pulse=phase(a)
   const grip=captures.filter(c=>c.contact<=duration).map(c=>'<i style="left:'+c.contact/duration*100+'%"></i>').join('')
   return `<section class="moteUI moteReview">
    <div class="moteTop">
      <div class="moteBrand"><small>MIMO　/　REC</small><b>${label}　·　${mode(a.mode)}</b>
        <span>${pulse}　·　${tally(a)}</span></div>
      <div class="moteTools">
        ${btn('rec:eye',ico('camera')+views[r.eye],'moteGhost recEye',title(t('回放机位','Replay camera')))}
        ${ib('rec:clean','full',t('隐藏控件','Hide controls'))}
        ${ib('rec:back','back',t('结束回放','Close replay'))}
      </div>
    </div>
    <div class="motePanel recPanel">
     <div class="recTime"><time>${sec}</time>
      <div class="recTrack">${grip}<input type="range" id="recClock" style="--pct:${100*r.position/duration}%" min="0" max="${Math.ceil(duration*1000)}" step="1" value="${Math.round(r.position*1000)}" aria-label="${name}" aria-valuetext="${sec} s"></div>
      <time>${duration.toFixed(2)}</time></div>
     <div class="moteTools">
       ${ib('rec:reverse','play',r.reverse?t('正放','Play forward'):t('倒放','Play in reverse'),'recReverse '+(r.reverse?'on':''))}
       ${ib('rec:play',r.play?'pause':(r.reverse?r.position<=0:r.position>=duration)?'reset':'play',r.play?t('暂停回放','Pause replay'):t('播放航迹','Play flight'))}
       ${btn('rec:slow',r.slow?'0.4×':'1.0×','moteRate '+(r.slow?'on':''),press(r.slow)+' '+title(t('回放慢速','Slow replay')))}
       ${ib('rec:left','back',r.slow?t('上一帧','Previous frame'):t('后退一秒','Back a second'))}
       ${ib('rec:right','next',r.slow?t('下一帧','Next frame'):t('前进一秒','Forward a second'))}
       <span class="recKeys">${t('闭锁点','Clamp')}</span>${go(0)}${go(1)}${go(2)}
     </div>
    </div>
   </section>`
 }
 function render(){
   const a=u.dawn.patrol
   if(!a)return ''
   if(u.dawn.review)return transport(u.dawn.review)
   const ended=lastStage(a)
   if(a.stage==='brief'||ended)return intro(a,ended)
   const {target,limits,es,eh,ready,fast,within}=approachGuide(a)
   const busy=a.stage!=='flight'
   const recent=a.completedAt!==null&&a.elapsed-a.completedAt<2.21
   const remain=limits.seconds-a.elapsed
   const sec=remain.toFixed(1)
   const axis=(vertical,error,v,corridor,limit)=>{
     const on=Math.abs(error)<=corridor+1e-8&&Math.abs(v)<=limit+1e-8
     const less=vertical?'down':'left',more=vertical?'up':'right'
     const arrow=key=>({up:'↑',down:'↓',left:'←',right:'→'})[key]
     const axis=vertical?t('高度','VERT'):t('纵向','RAIL')
     const button=key=>btn('pilot:'+key,arrow(key),'motePulse',(title(axis+' '+arrow(key)))+' '+disabled(!a.go||busy))
     const direction=on?'✓':arrow(error>=0?more:less)
     return `<div class="moteAxis ${on?'ready':''}">${button(less)}<div><small>${axis}　${value(v)} m/s</small>
       <strong>${direction} ${number(error)} <small>m</small></strong></div>${button(more)}</div>`
   }
   const service=phase(a)
   const prompt=!a.go?(busy?t('暂停 · ','Paused · ')+service:t('已暂停','Paused')):busy?service:ready?t('按 R 捕获','Ready to capture · R'):a.brake?t('制动中','Braking'):
    a.guardH||a.guardS?t('边界制动','Safety brake'):a.guide?t('辅助接近中','Guiding to port'):fast?t('过快，反向减速','Too fast · Reverse'):recent?t('上一个接口通过','Port checked'):within?t('对准','Aligned'):t('刹停误差','Stopping error')
   const assist=!busy&&!a.mode?btn('pilot:guide',a.guide?t('接管','Manual'):t('辅助接近','Guide')+'<kbd>G</kbd>','mimoGuide '+(a.guide?'on':''),disabled(!a.go||ready&&!a.guide)+' '+title(a.guide?t('手动接管','Manual control'):t('辅助接近','Guide to port'))):''
   const status=`<div class="moteInstruction">${assist}<b class="${ready?'good':fast?'hot':''}">${prompt}</b><span>${busy?t('作业中 · 未计数','Pending credit'):('<i>±'+limits.window.toFixed(2)+' / '+limits.vertical.toFixed(2)+' m　</i>Δv '+a.spent.toFixed(1)+' / '+limits.fuel)}</span></div>`
   const controls=busy?process(a):
     `<div class="moteControls">
       ${axis(false,es,a.vs,limits.window,limits.speed)}${axis(true,eh,a.vh,limits.vertical,limits.lift)}
       <div class="moteSwitches">
       ${btn('pilot:fine',t('精调','Fine')+(a.fine?' ⅓':''),'secondary '+(a.fine?'on':''),press(!!a.fine))}
       ${btn('pilot:brake',t('制动','Brake'),'secondary',disabled(!a.go||a.brake||!a.vs&&!a.vh))}
       ${btn('pilot:grip',t('捕获','Capture')+ico('lock'),'primary',disabled(!ready||!a.go))}
       </div>
     </div>`
   return `<section class="moteUI ${busy?'busy':''}">
   <div class="moteTop"><div class="moteBrand"><small>MIMO　/　${tally(a)}</small>
      <b>${pad(target.bay)}　${jobs()[a.count]}</b>
      <div class="moteTimer ${remain<13?'bad':''}">${sec} s <i style="--time:${Math.max(0,remain/limits.seconds)*100}%"></i></div>${fieldClock(u.until,a.elapsed,t)}
   </div>
   <div class="moteTools">
    ${slow(a)}${ib('pilot:eye',a.eye===2?'focus':a.eye===1?'camera':'orbit',t('切换机位','Cycle camera'))}
    ${ib('pilot:play',a.go?'pause':'play',a.go?t('暂停巡检','Pause inspection'):t('继续巡检','Resume inspection'))}${back()}
   </div></div>
   <div class="motePanel">${status}${controls}</div>
   </section>`
 }
 return {render,help}
}
