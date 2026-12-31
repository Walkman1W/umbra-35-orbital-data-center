import {btn,ib,ico,stars,pad} from './glyph.js'
import {rad} from './flight.js'
import {steps,periodTicks,beam} from './cross-track.js'
import {modes,payloadRank} from './payload.js'
import {passes} from './passes.js'
import {rateCard} from './relay-actions.js'
import {done,canPulse,reserve,relayNames,relayRating,relayFrame,windowAt,extract} from './crosslink.js'

const off=q=>q?'disabled':''
const held=q=>'aria-pressed="'+Boolean(q)+'"'
const degree=a=>(a/rad).toFixed(1)+'°'
const sum=a=>a.reduce((v,x)=>v+x,0)
const headName=i=>'AB'[i]
const pc=n=>Math.min(100,Math.max(0,n*100)).toFixed(2)+'%'
export function transferHelp(t){
 return [
  t('每次分配 12 秒。点一颗星让主镜发送，点右栏选另一颗星让备用镜预瞄。下一段切到已瞄准的星就能省下转向和锁定时间。每颗星都要达到最低库存，再按总数评星。','Choose a transmitting Kite and a different standby target for each 12-second slot. Select the staged Kite next to save slew and lock time. Meet every minimum, then earn stars for total tiles.'),
  t('长条是开放时段，断开的部分不能发送。地缘遮挡会缩短时段。橙色数字是预计送达量。强发消耗一次储能，标准设备需要间隔一段才能再用。未完成的图块不能跨段。','The solid parts of a bar are reserved time. The limb can shorten a window. Orange numbers forecast arrivals. A burst spends one charge and usually requires one slot to cool. Incomplete tiles expire at the cut.'),
  t('1–4 选发送目标，Shift 加数字预瞄。X 交换主副镜，A 强发，空格执行或暂停，E 快进，F 换速，Z 撤销，V 换镜头，H 隐藏控制。每段结算时自动保存，L 查看批次。','Use 1–4 to transmit and Shift + number to pre-aim. X swaps heads. A arms a burst, Space starts or pauses, E skips, F changes speed, Z undoes, V cycles cameras and H hides the panel. Autosave runs at slot boundaries. L opens the manifest log.'),
  t('从测绘进入时，只有已处理的影像能编码成图块。再进入回声站，每颗星只能下传自己收到的数量。三段交付星级取三个环节中的最低值。','From a real survey, only processed strips become tiles. Echo can receive only what each satellite holds. A three-stage delivery earns the lowest rating of its stages.')
 ]
}
export function relayUI(p,k,t){
 const c=k.relay,{s,plan,pending,elapsed}=c
 const m=s.mode,starsData=relayRating(s),final=done(s)
 const tracks=passes[m],task=modes[m],entry=p.relays[m]
 const stepsN=steps[m],n=final?s.slot:Math.min(stepsN,s.slot+1)
 const at=relayFrame(s,pending,elapsed)
 const sent=starsData.total+at.added
 const live=at.added?payloadRank(m,s.tiles.map((v,j)=>j===plan.id?v+at.added:v)):starsData
 const selected=plan?.id??(s.orders.length?extract(s.orders.at(-1)).id:0)
 const active=plan?.head??0
 const slot=plan?beam(m,selected,at.time,active):null
 const no=pending||c.relive||final
 const targetText=tracks[selected].id
 const motion=final?t('传输结束','Link closed'):!pending?t('待命','Stand by'):!c.play?t('已暂停','Paused'):
  elapsed<plan.lock?t('转向锁定','Acquiring'):at.flow?t('传输中','Sending'):plan.need===at.added?t('已收齐','Full'):elapsed<plan.start?t('等待时窗','Waiting'):t('已过窗','Closed')
 const rows=tracks.map((o,id)=>{
    const chosen=!!plan&&id===selected,staged=!!plan&&id===plan.standby
    const value=chosen?plan:!final&&rateCard(s,id,undefined,plan.boost)
    const num=s.tiles[id]+(chosen?at.added:0),fulfilled=num>=task.base[id],filled=num===s.cap[id]
    const tip=t('至少 ','Min ')+task.base[id]
    const count=final?fulfilled?ico('check'):'−'+(task.base[id]-num):filled?t('收齐','Full'):
      value.band.blocked?t('遮挡','Limb'):value.band.close===0?'—':'+'+value.added
    const detail=filled||final||value.band.blocked?'':value.band.close===0?t('未开放','Closed'):
       value.band.trimmed?t('地缘','Limb'):value.air.toFixed(1)+'s'
    const bands=[]
    for(let j=0;j<stepsN;j++){
       const gate=windowAt(m,j,0,id),was=j<s.slot
       const log=was?extract(s.orders[j]):null
       const pct=pc((gate.b-gate.a)/12)
       const edge=gate.trimmed&&!gate.blocked&&gate.a>gate.open?`<s style="left:${pc(gate.open/12)};width:${pc((gate.a-gate.open)/12)}"></s>`:''
       bands.push(`<i class="${j===s.slot&&!final?'here ':''}${was?'was ':''}${log?.id===id?'sent ':''}${gate.blocked?'limb':''}">${edge}<u style="left:${pc(gate.a/12)};width:${pct}"></u></i>`)
    }
    const aim=t('发送至 ','Send to ')+o.id
    const stage=t('预瞄 ','Pre-aim ')+o.id
    const row=btn('relayTarget:'+id,`<span class="tgCall"><small>${id+1}</small> ${o.id}</span>
       <span class="tgCount ${fulfilled?'met':''}">${num}<small>/${s.cap[id]}</small><em>≥${task.base[id]}</em></span>
       <span class="tgAdd ${filled||!value?.added?'mute':''}">${count}<small>${detail}</small></span>
       <span class="tgSlots" aria-hidden="true">${bands.join('')}</span>`,
       'tgTx',`${off(no)} ${held(chosen)} aria-label="${aim} · ${num} / ${s.cap[id]} · ${tip}${value?' · +'+value.added:''}"`)
    const spare=btn('relaySpare:'+id,staged?ico('focus'):chosen?ico('laser'):'○','tgPre',`${off(no||chosen)} ${held(staged)} title="${stage}" aria-label="${stage}"`)
    return `<div class="tgChoice${chosen?' chosen':''}${staged?' staged':''}${final&&!fulfilled?' below':''}">${row}${final?'':spare}</div>`
 }).join('')
 const chip=done(s)&&starsData.stars?t('下一步到回声站接收','Next, receive at Echo'):
     c.relive?t('指令回放','Recorded orders'):s.survey?t('实战测绘 ','Survey ')+s.survey.score+t(' 分',' pts'):t('演练数据','Training data')
 const source=!pending&&!c.relive?btn('manifests',ico('sheet')+t('批次','Runs'),'tgSub'):''
 const back=c.survey?t('测绘','Survey'):c.origin?.zero?t('校准','Zero'):c.origin?.vernier?t('回转环','Bearing'):c.origin?.ground?t('回声站','Echo'):c.origin?.group?t('编队','Fleet'):c.origin&&!c.origin.tangent?t('鸢号','Kite'):t('转台','Optics')
 const head=`<header class="tgTools">
  ${btn('relayExit',ico('back')+back,'')}
  ${btn('relayCamera',ico('camera')+[t('双镜','Both'),t('镜 A','Head A'),t('镜 B','Head B')][c.camera],'',`title="${t('换机位','Camera')} · V"`)}
  ${c.relive?btn('relayStop',ico('close')+t('停止回放','End replay'),'tgReplay'):!pending&&entry.best?btn('relayBest',ico('play')+t('最佳','Best')):''}
  ${source}
 </header>`
 const current=final?t('已用','Used'):t('时隙','Slot')
 const leg=`<div class="tgStrip">
    <div class="tgChapter"><span>TANGENT　/　${pad(m+1)}　·　${chip}</span>
    <b>${t(...relayNames[m])}</b></div>
    <div class="tgModes">${modes.map((_,i)=>btn('relayMode:'+i,pad(i+1),i===m?'on':'',`${held(i===m)} ${off(pending||c.relive)} aria-label="${t(...relayNames[i])}"`)).join('')}</div>
  </div>
  <div class="tgScore"><b>${sent}<small> / ${sum(s.cap)}</small></b>${stars(live.stars)}
    <span>${current}　${pad(n)} / ${pad(stepsN)}</span></div>
  <div class="tgTicks"><u aria-hidden="true" style="left:${pc(sum(s.cap)/starsData.possible)}"></u><b style="width:${pc(sent/starsData.possible)}"></b>${task.goals.map(x=>`<i style="left:${pc(x/starsData.possible)}"><small>${x}</small></i>`).join('')}</div>`
 const aimText=plan?headName(plan.head)+' → '+targetText:''
 const preText=plan?headName(1-plan.head)+' → '+tracks[plan.standby].id:''
 const status=final?'':`<div class="tgSignals">
    <span><b>${aimText}</b>　${pending?motion:t('发送','Send')}</span>
    <span>${t('预瞄','Pre-aim')}　<b>${preText}</b></span></div>`
 let note=''
 if(!final){
    const over=plan.band.blocked
    note=pending?t('已传 ','Sent ')+at.added+' / '+plan.added+'　·　'+motion:
     !plan.need?t('该星已满，可先为下一段预瞄。','Already full. Look ahead to the next slot.'):
     over?t('光路太低，暂时不能发。','Path below limb clearance.'):
     !plan.band.close?t('本段未开放，换星或等待。','No reservation. Change target or wait.'):
     !plan.added?t('来不及锁定，换镜或预瞄。','No full tile. Switch or pre-aim.'):
     (plan.band.trimmed&&plan.band.a>plan.lock?t('出遮挡 ','Clear in ')+plan.band.a.toFixed(1)+' s':
       plan.lock?t('锁定 ','Lock ')+plan.lock.toFixed(1)+' s':t('已锁定','Locked'))+'　·　'+t('可传 ','Air ')+plan.air.toFixed(1)+' s'
 }
 const text=final?starsData.stars?t('达到各星最低库存。回声站最多能接收 ','Each pass is stocked. Echo can collect up to ')+sent+t(' 块。',' tiles.'):
      !starsData.covered?t('未达最低库存　','Below minimum　')+tracks.flatMap((v,i)=>s.tiles[i]<task.base[i]?[v.id]:[]).join(' · '):t('还差 ','Need ')+(task.goals[0]-sent)+t(' 块。',' more tiles.'):
      !s.slot&&!pending?t('左栏选发送目标，右栏预瞄下一颗。','Choose a target. Pre-aim the next Kite on the right.'):
      plan?.band.blocked?t('光路距地表不足 80 km。备用镜可先转向它。','Less than 80 km of limb clearance. Stage it with the spare.'):
      plan?.band.trimmed&&plan.band.close&&elapsed<plan.band.a?t('光路还需 ','Clear in ')+(plan.band.a-elapsed).toFixed(1)+t(' 秒越过地缘。可用时段 ',' s. Open ')+(plan.band.b-plan.band.a).toFixed(1)+' s':
      pending?t('镜架和时钟同步运行，当前时隙结束后保存。','The slot saves as the clock reaches the cut.'):
      t('短条表示部分时段可传。预瞄可省去下次转向。','Short bars mean partial slots. Pre-aim to save slew time.')
 const stage=final?`<div class="tgEnd">
     <p>${text}</p>
     <div>${btn('relayReview',ico('play')+t('回放','Replay'))}
     ${c.relive&&!starsData.stars?btn('relayStop',ico('back')+t('返回本局','My run'),'prime'):starsData.stars?btn('relayReceive',t('交给回声站','Receive at Echo')+ico('next'),'prime'):btn('relayUndo',ico('undo')+t('撤回一段','Undo slot'),'prime')}</div>
     <div>${c.relive?starsData.stars?btn('relayStop',t('返回本局','My run')):'':btn('relayReset',ico('reset')+t('再来一次','Retry'))}
     ${!c.relive&&starsData.stars?btn('relayUndo',ico('undo')+t('撤回一段','Undo slot')):!c.relive?btn('relaySurvey',t('测绘','Survey')):''}</div>
   </div>`:`<div class="tgDecision">
     <div class="tgDrives">${btn('relayFlip',ico('rotate')+t('换镜','Swap')+'　'+headName(c.head),'',off(no))}
      ${btn('relayBoost',ico('power')+(s.hot?t('冷却','Cooling'):t('强发','Burst'))+'　×'+reserve(s),'tgBoost',held(c.boost)+' '+off(no||!canPulse(s)))}</div>
     <div class="tgTimer"><strong>${note}</strong><b>${(periodTicks-elapsed).toFixed(1)} s</b></div>
     <div class="tgTime"><i style="left:${pc(plan.start/12)};width:${pc(plan.air/12)}"></i><b style="width:${pc(elapsed/12)}"></b></div>
     <div class="tgCommit">
       ${btn('relayGo',ico(c.play?'pause':'play')+(pending?c.play?t('暂停','Pause'):t('继续','Resume'):plan.added?t('执行 ','Send ')+'+'+plan.added:t('等待一段','Wait')),'prime')}
       ${btn('relayRate',c.rate+'×','tgSpeed',`aria-label="${t('时间倍率','Time scale')} ${c.rate}×"`)}
       ${pending?btn('relaySkip',t('快进','Skip')+ico('next'),'tgJump'):btn('relayUndo',ico('undo'),'tgUndo ib',`aria-label="${t('撤回','Undo')}" title="${t('撤回','Undo')}" ${off(!s.slot||c.relive)}`)}
       ${pending?'':ib('relayReset',c.confirm?'check':'reset',c.confirm?t('确认重置','Confirm reset'):t('重置','Reset'),c.confirm?'ask':'')}
     </div></div>`
 const legInfo=plan?`<div class="tgTelemetry">
   <h3>${targetText}　<small>${motion}</small></h3>
   <div>${Math.round(slot.range).toLocaleString('en-US')} km　　 ${(slot.delay*1000).toFixed(2)} ms</div>
   <span>${headName(active)}　AZ　${degree(at.heads[active].yaw)}　　 EL　${degree(-at.heads[active].pitch)}</span></div>`:
   `<div class="tgTelemetry"><h3>${sent} <small>${t('块送达','tiles relayed')}</small></h3></div>`
 return `<section class="tgStage${final?' final':''}${pending?' active':''}${c.relive?' replay':''}">
   ${head}${legInfo}<p class="tgTip">${text}</p>
   <aside class="tgDeck">${leg}${status}
    <div class="tgHead"><span>${t('目标','Target')}</span><span>${t('库存 / 最低','Held / Min')}</span><span>${final?t('结果','Result'):t('本段','Yield')}</span>
    ${final?'':`<span>${t('预瞄','Stage')}</span>`}</div>
    <div class="tgList">${rows}</div>
    ${stage}
   </aside></section>`
}
