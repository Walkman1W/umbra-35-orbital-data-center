import {jobs,marks,used,passEnd,Hz,frameAt,delivery,span,shutter,batch} from './survey.js'
import {nextDelivery,kitOnBoard} from './survey-actions.js'
import {btn,ib,ico,pad,stars} from './glyph.js'
import {bound,rad} from './flight.js'
const pct=(n,d=1)=>Math.min(100,Math.max(0,n/d*100)).toFixed(3)+'%'
const secs=tick=>(tick/Hz).toFixed(1)
const label=(on)=>'aria-pressed="'+!!on+'"'
const inactive=v=>v?'disabled':''
const power=(n)=>Number(n/Hz).toFixed(1)
const fieldTitle='TIDE  /  OPTICAL'
export function surveyUI(p,u,t){
 const dn=u.dawn
 const title=id=>t(marks[id][2],marks[id][3])
 const quality=v=>v?t('精拍','Fine'):t('快拍','Quick')
 const hardware=(kit)=>({
    laser:t('光链路 · 收件 +2 s','Laser · cut-off +2 s'),
    cell:t('电池 · 加速 +4 s','Cell · turbo +4 s'),
    cool:t('冷却 · 加速 +3 s','Cooling · turbo +3 s')
 })[kit]||t('基础设备','Base kit')
 const help=()=>[
    t('使用潮汐相机拍摄虚构的澜湾。每个圆点只能拍一次。点选地图或按数字键，查看目标的无云时段。用 F 切换拍摄方式，空格执行。云台自动转向并等待云隙，拍完一张就暂停。','Photograph fictional Lan Bay with the Tide camera. Select sites on the plate or by number. F switches exposure. Space executes one shot, including slew, settling and any wait for clear sky. Each site can be taken once.'),
    t('快拍 1.8 秒，产生 4 GB，记 1 分。精拍 3.6 秒，产生 8 GB，记 2 分。最多缓存 12 GB。每秒处理 1 GB，B 开启双倍处理，有数据时才消耗加速时间。云台转动期间也会处理。','Quick takes 1.8 s for 4 GB and 1 point. Fine takes 3.6 s for 8 GB and 2 points. The 12 GB queue drains at 1 GB/s. B uses limited 2× processing while data is available, including during camera movement.'),
    t('拍完按 X 处理到过境结束。完整处理的图块才计分，三星还要覆盖所有目标。Z 撤销，E 跳到本单末尾，T 改速度，V 换镜头，L 放大地图，H 隐藏界面。可从第 5 关查看回传图。','X processes to the end of the pass. Only completed tiles count. Three medals require full coverage too. Z undoes, E skips to the end of a command, T changes speed, V cycles cameras, L enlarges the map, H hides controls. Mission 05 can open your best map.')
 ]
 function map(c,f,job,log){
    const {pending,s,options,id}=c
    const {point}=f
    const dots=job.rows.map(([i,open,close])=>{
       const [x,y]=marks[i]
       const o=options.find(a=>a.id===i)
       const active=c.large?c.loupe===i:i===id&&(!pending||!pending.finish)&&!s.ended
       const done=log.done.has(i)
       const buffered=used(s,i)
       const lost=s.ended&&!done
       const closed=!buffered&&!o?.options[0].ok
       const style=done?'got':lost||closed?'miss':buffered?'hold':active?'mark':''
       const name=(i+1)+' '+title(i)
       return btn('surveySelect:'+i,`<b>${done?'✓':i+1}</b><em>${title(i)}</em>`,
          'tPin '+style+(active&&c.large?' inspect':''),`style="left:${pct(x)};top:${pct(y)}" aria-label="${name}" title="${name} · ${open}–${close} s" ${label(active)} ${inactive(!!pending)}`)
    }).join('')
    const on=point&&point.u>=0&&point.u<=1&&point.v>=0&&point.v<=1
    const rays=s.ended?'':`<i class="tReticle ${f.integrating?'open':''}" style="left:${pct(bound(point?.u??0,.011,.989))};top:${pct(bound(point?.v??0,.018,.982))};opacity:${on?1:.5}"></i>`
    const stamps=s.records.map(q=>{
       const [x,y]=marks[q.id]
       const ready=log.done.has(q.id)
       const status=ready?q.detail?'hi':'lo':s.ended?'lost':'wait'
       return `<span class="tPatch ${status}" style="--x:${pct(x)};--y:${pct(y)};left:${pct(x)};top:${pct(y)}"></span>`
    }).join('')
    const lines=`<svg class="tGrid" viewBox="0 0 160 90" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 22.5H160 M0 45H160 M0 67.5H160 M40 0V90 M80 0V90 M120 0V90"/>
      <path d="M3 4H13 M3 4V7 M13 4V7 M80 0V2 M80 88V90 M0 45H2 M158 45H160" class="scale"/></svg>`
    const focus=c.loupe>=0?c.loupe:id>=0?id:job.rows[0][0]
    const [uu,vv]=marks[focus]
    const cursor=job.rows.find(row=>row[0]===focus)
    const snap=s.records.find(q=>q.id===focus)
    const measured=log.done.has(focus)
    const data=snap?(measured?quality(snap.detail)+'  ·  '+snap.raw/Hz+' GB':s.ended?t('逾时','Late'):t('处理中','Processing')):s.ended?t('缺拍','Missed'):t('云隙','Window')+' '+cursor[1]+'–'+cursor[2]+' s'
    const detail=c.large?`<div class="tStudy">
        <div class="tFine ${s.ended&&!measured?'inactive':measured&&!snap.detail?'monochrome':''}" style="--cx:${pct((uu-.125)/.75)};--cy:${pct((vv-.125)/.75)}">
          <i></i><small>${s.ended&&measured?'RX  /  '+(snap.detail?'FINE':'QUICK'):'REF  /  SIM'}   4×</small>
        </div>
        <div class="tFineBar">${ib('surveyStep:-1','prev',t('上一个目标','Previous target'))}
          <b>${pad(focus+1)}　${title(focus)}</b> <span>${data}</span>
          ${ib('surveyStep:1','next',t('下一个目标','Next target'))}
        </div>
    </div>`:''
    const titleMap=t('澜湾 · 模拟','LAN BAY · SIM')
    return `<div class="tChart ${s.ended?'receipt':''}">
      <div class="tPlate">${stamps}${lines}${dots}${rays}
        <span class="tScale">4 km</span>
        <span class="tCoord">${titleMap}</span>
        ${ib('surveyLarge',c.large?'exit':'full',c.large?t('还原地图','Reduce map'):t('放大地图','Enlarge map'),'tMagnify')}
      </div>
      ${detail}${c.large?`<div class="tWideStrip"><b>${s.ended?log.done.size+' / '+job.rows.length:titleMap}</b>
         ${s.ended?stars(log.stars):pending?status(c,f):t('选定后返回面板拍摄','Select, return to shoot')} ${btn('surveyLarge',ico('exit')+t('返回面板','Back'),'secondary')}</div>`:''}
    </div>`
 }
 function status(c,f){
   const q=c.pending
   if(!q)return t('点选目标','Choose a site')
   if(!c.play)return t('已暂停','Paused')
   if(q.finish)return f.buffer?t('正在处理','Processing'):t('传回地面','Returning data')
   if(c.now<q.acquired)return t('云台追踪','Tracking')
   if(c.now<q.open)return t('等待云隙','Waiting for sky')
   if(c.now<q.expose)return t('等待缓存','Buffer hold')
   return t('曝光中','Exposing')+' '+Math.floor(f.fraction*100)+'%'
 }
 function timeBar(c,f,end){
   const plan=c.pending||c.plan
   const zone=plan&&!plan.finish?`<i class="tOpen" style="left:${pct(plan.open,end)};width:${pct(plan.close-plan.open,end)}"></i>`:''
   const active=plan&&!plan.finish&&plan.ok?`<i class="tShot" style="left:${pct(plan.expose,end)};width:${pct(plan.complete-plan.expose,end)}"></i>`:''
   const stamps=c.s.records.map(q=>`<i class="tPast" style="left:${pct(q.expose,end)};width:${pct(q.time-q.expose,end)}"></i>`).join('')
   return `<div class="tTime">
       <div>${zone}${active}${stamps}<i class="tTick" style="left:${pct(f.clock,end)}"></i></div>
       <b>${secs(f.clock)} <span>/ ${end/Hz} s</span></b>
     </div>`
 }
 function actions(c,f,job,log,send){
    const {s,detail,plan,pending,source}=c
    const live=pending||plan
    const finish=pending?.finish||!pending&&c.options.every(item=>!item.options[0].ok)
    const no=!pending&&!plan?.ok&&!finish
    const alt=c.options.find(a=>a.id===c.id)?.options[0]?.ok&&detail
    const inFlight=!!pending
    const titleSite=finish?t('汇总图块','Close pass'):pad(c.id+1)+'　'+title(c.id)
    const focus=finish?t('截止可得 ','Projected ')+send.score+' '+t('分','pts'):(live.open/Hz)+'–'+(live.close/Hz)+' s'
    const pendingLabel=status(c,f)
    const stamp=inFlight?pendingLabel:finish?s.records.length===send.done.size?t('可全部处理','All tiles ready by cut-off'):t('缓存未清','Queue will overflow'):
       plan?.ok?t('拍完于 ','Ends ')+secs(plan.complete)+' s':alt?t('改用快拍','Switch to Quick'):
       plan?.reason==='cache'?t('缓存不足','Buffer full'):t('错过云隙','Window missed')
    const labelNow=finish?t('交付','Deliver'):t('拍摄','Shoot')
    const start=inFlight?c.play?t('暂停','Pause'):t('继续','Resume'):labelNow
    const options=[0,1].map(i=>btn('surveyDetail:'+i,
       `<b>${quality(i)}</b><small>${shutter[i]/Hz} s · ${batch[i]/Hz} GB</small>`,
       'tQuality '+(i===detail?'on':''),label(i===detail)+' '+inactive(inFlight||finish))).join('')
    const boost=btn('surveyBoost',`<b>${c.quick?'2×':'1×'} ${t('处理','CPU')}</b><small>${power(f.burst)} s</small>`,'tQuality boost '+(c.quick?'on':''),label(c.quick)+' '+inactive(inFlight||!s.burst))
    const action=btn('surveyPlay',ico(inFlight?c.play?'pause':'play':finish?'laser':'camera')+start,'primary tAct',inactive(no||!u.ready))
    const exit=btn('surveySend',t('交付','Deliver')+' · '+send.score,'secondary tSend',inactive(!s.records.length||finish))
    const skip=btn('surveySkip',t('跳至本单末尾','Skip order')+ico('next'),'secondary tSend')
    const undo=btn('surveyBack',ico('undo')+(source?t('退出回放','Stop replay'):t('撤销','Undo')),'secondary',inactive(!inFlight&&!s.records.length))
    return `<div class="tStation"><b>${titleSite}</b><span>${focus}</span><em class="${no?'bad':''}">${stamp}</em></div>
       ${timeBar(c,f,passEnd(s.mode,s.kit))}
       <div class="tChoice">${options}${boost}</div>
       <div class="tStats">
        <span>${t('缓存','Buffer')} <b>${power(f.buffer)}</b> / 12 GB</span>
        <i><i class="${f.quick?'turbo':''}" style="width:${pct(f.buffer,span)}"></i></i>
        <span>${t('处理完毕','Ready')} <b>${log.score}</b> ${t('分','pts')}</span>
       </div>
       <div class="tActRow">${undo}${inFlight?skip:finish?'':exit}${action}</div>`
 }
 function result(c,job,log){
    const tiles=c.s.records.map(q=>{
       const ready=log.done.has(q.id)
       return `<span class="${ready?'':'late'}">${pad(q.id+1)} ${title(q.id)} <b>${ready?'+'+(q.detail+1):'×'}</b></span>`
    }).join('')
    const message=log.stars===3?t('全区覆盖','Full coverage'):log.stars?t('影像已归档','Images received'):t('缺少有效图块','More data needed')
    const note=log.done.size<c.s.records.length?t('× 超过截止时间，未计分。提前拍摄，或节省缓存。','× Late tiles score zero. Shoot earlier or take smaller frames.'):
      log.stars<3?t('覆盖全部目标并取得 '+job.goals[2]+' 分可获三星。','Reach all sites and score '+job.goals[2]+' for three.'):
       t('图块可在第五关的飞行报告中调阅。','Review your best map in the Mission 05 report.')
    const rank=stars(log.stars)
    return `<section class="tResult">
       <div class="tStation"><b>${message}</b>${rank}<em>${log.score} / ${log.possible} ${t('分','pts')}</em></div>
       <div>${tiles}</div>
       <p>${note}${log.stars?btn('surveyRelay',t('星间接力','Crosslink')+ico('next'),'rxFromSurvey')+btn('surveyLink',t('地面接收','Downlink')+ico('next'),'rxFromSurvey'):''}</p>
       <div class="tActRow">${btn('surveyBack',ico('undo')+(c.source?t('返回','Return'):t('撤销','Undo')),'secondary')}
       ${btn('surveyReplay',ico('play')+t('回放','Replay'),'secondary')}
       ${btn('surveySave',ico('save')+t('保存地图','Save map'),'primary')}</div>
    </section>`
 }
 function render(){
    const c=dn.survey
    if(c.clean)return ''
    const {s,source,pending}=c
    const f=frameAt(s,pending,c.now),job=jobs[s.mode]
    const log=delivery(s,f.buffer)
    const send=nextDelivery(c)
    const kit=s.kit
    const best=p.surveys[s.mode].best
    const ready=s.ended?log.done.size:s.records.length
    const name=source?t('回放','Replay'):s.ended?t('过境结束','Pass complete'):t('河口测绘','Coast survey')
    const list=jobs.map(({name},i)=>btn('surveyMode:'+i,t(...name),i===s.mode?'on':'',label(i===s.mode)+' '+inactive(!!pending))).join('')
    const st=job.goals.join(' / ')
    const reminder=s.ended?hardware(kit):pending?status(c,f):s.records.length?t('点选下一个目标','Pick the next site'):t('点选目标，等无云时拍摄','Pick a site to time a shot')
    const payload=kit!==kitOnBoard(p)?t('重置可换装','Reset to change kit'):hardware(kit)
    const readout=`<section class="tTag">
      <small>${fieldTitle}　 <i>${job.id}</i></small>
      <h2>${name}</h2>
      <div><b>AZ</b> ${(f.az/rad).toFixed(1)}°　<b>OFF</b> ${(f.tilt/rad).toFixed(1)}°</div>
      <div><b>RNG</b> ${f.point?.range.toFixed(1)??'—'} km</div>
      <span>${reminder}</span>
    </section>`
    const route=dn.returnTo==='live'?t('返回第五关','Mission 05'):t('退出','Exit')
    const statusLine=`<div class="tHeading"><b>${name}　<em>${ready} / ${job.rows.length}</em></b>
      <div>${ico('trophy')} ${st}</div>
      ${ib('surveyTip','info',t('操作提示','Hints'))}</div>`
    const playMenu=`<div class="tMenu">
     ${btn('surveyExit',ico('back')+route)}
     ${ib('surveyEye','camera',t('切换机位','Camera'))}
     ${ib('surveyClean','focus',t('隐藏界面','Hide controls'))}
     ${btn('surveySpeed',c.rate+'×','tRate')}
     ${!pending&&best?btn('surveyBest',ico('play')+t('最佳','Best')):''}
     ${btn('surveyReset',ico('reset')+(c.confirm?t('确认','Confirm'):t('重置','Reset')),c.confirm?'bad':'')}
     </div>`
    const hints=`<section class="tTips"><b>${hardware(kit)}</b>
     <p>${t('时间条的青色段是云隙，橙色段是预计曝光。正在处理的图块标为橙色。','On the bar, teal marks the clear interval. Amber marks the exposure. Amber sites are still processing.')}</p>
     ${help().map(text=>'<p>'+text+'</p>').join('')}${btn('surveyTip',t('知道了','Got it'),'secondary')}</section>`
    return `<div class="tideUI ${c.large?'big':''} ${pending?'running':''}">${readout}<section class="tDesk">
      ${statusLine}
      <div class="tTabs">${list}</div>
      ${map(c,f,job,log)}
      ${s.ended?result(c,job,log):actions(c,f,job,log,send)}
      <div class="tSub"><span>${payload}</span><span>${s.ended?job.id:t('快拍 1 分，精拍 2 分','Quick +1 · Fine +2')}</span></div>
      ${playMenu}
      ${c.tip?hints:''}
    </section></div>`
 }
 return {render,help}
}
