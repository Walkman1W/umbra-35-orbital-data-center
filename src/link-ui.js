import {btn,ico,ib,stars,pad,signed} from './glyph.js'
import {modes,ceiling,chainMedals,dense,standard,free,left,isActive,status,rating,error,frameSeconds,finished,Hz,marginNeed,burstSeconds} from './downlink.js'
import {passes,compass,contact} from './passes.js'
import {finderDelta,field} from './link-optics.js'
import {marks} from './survey.js'
import {rad,bound} from './flight.js'

const time=v=>pad(Math.floor(v/60))+':'+pad(Math.floor(v%60))
const pct=(x,y)=>(y?Math.min(100,x/y*100):0).toFixed(2)+'%'
const turns=['slew','wait','mask','rx','full','fade','past','end']
const words=[['转镜','Slewing'],['已锁定','Ready'],['视场外','Below mask'],['接收中','Receiving'],['已收齐','Complete'],['衰减','Signal loss'],['已过境','Past slot'],['窗口关闭','Ended']]
const idle=s=>s.tick===0&&!s.rx
export const sectorTitle=(c,i,t)=>{
 const group=c.manifest.tiles[i]
 if(!group?.length)return t('补充观测','Auxiliary')
 const title=t(...marks[group[0]].slice(2))
 return group.length>1?title+' +'+(group.length-1):title
}
const pushed=on=>'aria-pressed="'+Boolean(on)+'"'
const blocked=off=>off?'disabled':''
export function linkUI(p,u,t){
 const help=()=>[
  t('每行是一颗鸢号的可用时段，竖线是当前时间。点一行转向，点开始过境。镜架自动追踪，等信号锁定后接收。每行都要收到最低块数，总数还要达标。','Each row is one Kite pass. The moving line marks now. Choose a row and start. The mount slews, locks and receives. Meet every minimum and the total target.'),
  t('金色可快传，每三秒两块。蓝色请稳传，每三秒一块。红色是衰减，适合开补偿或换站。切换码率从下一帧生效，转镜或断线会损失正在接收的一帧。','Gold supports fast mode at two tiles per three seconds. Blue supports safe mode at one tile. Red means fading. Boost or switch. Rate changes start next frame. A lost link or new target drops an unfinished frame.'),
  t('只在时段内、锁定后才能补偿，增益 6.5 dB。装备电池可再用一次，冷却舱延长六秒，光通信舱增加 1.4 dB。气象与功率是教学设定。','Boost requires a locked target in its slot. Gain is 6.5 dB. A battery adds one use, cooling adds six seconds and optical hardware adds 1.4 dB. Signal conditions are fictional.'),
  t('1 到 4 换站，D 换速率，A 补偿。空格开始或暂停，F 改仿真速度，左方向键回退十秒。V 切换寻星镜，锁定后显示稳像放大画面。L 查看批次，C 跟随，Esc 返回。','1–4 select. D changes coding. A boosts. Space starts or pauses. F changes time scale. Left rewinds ten seconds. V toggles the finder with stabilised magnification on lock. L opens the manifest log. C follows the mount. Esc returns.')
 ]
 const label=type=>t(...words[turns.indexOf(type)])
 function advise(c,q){
    const {s}=c
    const task=modes[s.mode]
    if(c.confirm)return t('再按一次重置即可放弃本轮。','Confirm reset to discard this run.')
    if(c.relive)return t('正在回放记录，码率与转镜跟随原操作。','Recorded commands control this replay.')
    if(idle(s)&&s.channel===dense)return t('点开始过境。每站收够最低块数，再争取高分。','Start the pass. Meet each minimum.')
    if(idle(s))return t('先选快传，再开始。每站先达到标注的最低块数。','Choose fast and start. Meet each minimum.')
    if(q.type==='full'||q.type==='past'){
      const need=s.tiles.findIndex((v,i)=>v<task.base[i]&&i!==s.id&&passes[s.mode][i].close>q.now)
      if(need>=0)return t('下一站建议 ','Next priority ')+passes[s.mode][need].id+' · '+sectorTitle(c,need,t)
      if(s.total<task.goals[0]||!rating(s).covered)return t('有缺口，回退十秒再尝试。','Rewind ten seconds to cover the missing data.')
      return t('最低任务已完成，可切换到其他站补传。','Base report ready. Try other passes for extra tiles.')
    }
    if(q.type==='slew')return t('正在转镜。锁定后自动开始接收。','Slewing. Reception starts automatically on lock.')
    if(q.type==='wait')return t('已提前锁定，等待时段开启。','Locked early. Waiting for the slot.')
    if(q.type==='mask')return t('目标不在可用视场内，检查其他时段。','Outside the usable sky. Check the other passes.')
    if(q.db<0)return t('链路衰减。补偿信号或提前换站。','Weak link. Boost or switch early.')
    if(q.db<6&&s.channel===dense)return t('快传余量不足，请改稳传或补偿。','Not enough margin. Choose safe or boost.')
    if(s.coding!==s.channel)return t('收到本帧后自动切换码率。','Changing rates at the next frame.')
    if(s.channel===standard&&q.db>=6)return t('当前可快传，每帧多收一块。','Fast mode can deliver an extra tile per frame.')
    if(s.tiles[s.id]>=task.base[s.id])return t('基础数据已齐。可继续补传，留意下一站。','Minimum reached. Collect more or move ahead.')
    return t('整帧收完才计分。换站会舍弃未完成帧。','Only full frames count. Switching drops the partial frame.')
 }
 function scope(c,q){
   if(!c.finder||finished(c.s))return ''
   const {s}=c
   const delta=finderDelta(s,q)
   const az=compass(s.az)
   const arrow=Math.atan2(delta.v,delta.u)/rad
   const tint=bound((q.loss-2)/20)
   return `<div class="rxFrost" style="--fog:${tint.toFixed(3)}">
      <div class="rxOptic ${s.lock?'locked':''}">
        <i class="rxBezel"></i>
        <i class="rxLines"></i>
        <b>${passes[s.mode][s.id].id}　·　${s.lock?t('稳像','TRACK'):t('寻星','SEEK')}</b>
        <small>${s.lock?Math.round(field*1e6)+' µrad':'46°'}　/　${Math.round(q.range)} km</small>
        ${s.lock?'':`<i class="rxArrow ${delta.edge?'edge':''}" style="left:${(50+50*delta.u).toFixed(3)}%;top:${(50+50*delta.v).toFixed(3)}%;transform:translate(-50%,-50%) rotate(${arrow.toFixed(1)}deg)"></i>`}
        <span class="rxReading">AZ　${az.toFixed(1)}°　　 EL　${(s.alt/rad).toFixed(1)}°</span>
      </div>
    </div>`
 }
 function deck(c,q){
   const {s}=c,task=modes[s.mode],out=rating(s),best=p.links[s.mode].best,end=finished(s)
   const kit={laser:'+1.4 dB',cell:'+1 '+t('次','boost'),cool:'+6 s'}[s.kit]
   const list=passes[s.mode].map((o,i)=>{
      const count=s.tiles[i],cap=ceiling(s)[i],target=task.base[i],covered=count>=target,done=count===cap,sel=i===s.id
      const margin=contact(o,q.now,s.noon)
      const stamp=!cap?t('空仓','Empty'):done?t('收齐','Full'):q.now>=o.close?t('结束','Past'):q.now<o.open?'+'+Math.ceil(o.open-q.now)+' s':Math.ceil(o.close-q.now)+' s'
      const open=q.now>=o.open&&q.now<o.close
      const status=done?'done':open?'live':''
      const bands=c.bands[i].map(b=>`<i class="rxBand tier${b.grade}" style="left:${pct(b.start,s.seconds)};width:${pct(b.end-b.start,s.seconds)}"></i>`).join('')
      const liveText=margin.margin>=6?t('快','Fast'):margin.margin>=0?t('稳','Safe'):t('弱','Low')
      const tally=`<span class="rxTally ${covered?'ok':''}">${covered?ico('check'):`<em>≥${target}</em>`}${count} / ${cap}</span>`
      const name=sectorTitle(c,i,t)
      return btn('rxChoose:'+i,`<span class="rxStation"><b>${o.id}</b><span>${name}</span>${tally}<small>${stamp}</small></span>
        <span class="rxBar"><i style="width:${pct(count,cap)}"></i><b style="left:${pct(target,cap)}"></b></span>
        <span class="rxBandChart">${bands}<span style="width:${pct(s.tick,s.end)}"></span></span>`,
        'rxRow '+status+(sel?' sel':''),`${pushed(sel)} ${blocked(c.relive||end)} aria-label="${o.id} ${name} · ${count} / ${cap} · ≥${target} · ${open?liveText:stamp}"`)
   }).join('')
   const r=left(s),boost=isActive(s),delay=s.tick<s.cool
   const during=Math.ceil(((boost?s.until:s.cool)-s.tick)/Hz)
   const station=passes[s.mode][s.id]
   const run=c.play?t('暂停','Pause'):s.tick?t('继续','Resume'):t('开始过境','Start pass')
   const retry=c.confirm?t('确认重置','Confirm reset'):t('重置','Reset')
   const tier=task.goals.join(' / ')
   const supply=ceiling(s).reduce((x,y)=>x+y,0)
   const stats=`<div class="rxScore"><b>${s.total} <small>/ ${supply}</small></b>${stars(out.stars)}
      <span>${t('目标','Goals')}　${tier}</span></div>`
   const mission=`<div class="rxOrder"><b>${t(...task.name)}</b>
      <div>${modes.map((m,i)=>btn('rxMode:'+i,pad(i+1),i===s.mode?'on':'',`aria-label="${t(...m.name)}" ${pushed(i===s.mode)}`)).join('')}</div></div>`
   const info=`<div class="rxWord"><span>${s.relay?t('接力已送达 ','Relayed ')+supply+' / '+out.possible:t('每站达标后，按总块数计星','Meet each minimum. Stars follow total tiles.')}</span>
      ${kit?`<b>${kit}</b>`:''}</div>`
   const summary=`<div class="rxLegend"><span class="rxGold">${t('快传','Fast')}</span><span class="rxBlue">${t('稳传','Safe')}</span>
      <span class="rxRed">${t('衰减','Fade')}</span><b>${time(q.now)} / ${time(s.seconds)}</b></div>`
   const message=chainMedals(s)?t('三段交付　','Full route　')+chainMedals(s)+' / 3':out.stars?(out.total===out.possible?t('整幅接收','Complete image'):t('数据已交付','Report delivered')):t('数据有缺口','Incomplete report')
   const control=end?`<div class="rxEnd"><h3>${message}</h3>
       <p>${s.relay?.survey?t('测绘 ','Tide ')+s.survey.score+' → '+t('接力 ','Sent ')+s.relay.total+' → '+t('接收 ','Echo ')+s.total:out.stars?t('已接收 ','Recovered ')+s.total+t(' 块，未完成帧 ',' tiles. Partial frames ')+s.lost:
       !out.covered?t('未达标　','Below minimum　')+s.tiles.flatMap((v,i)=>v<task.base[i]?[passes[s.mode][i].id]:[]).join(' · '):
       t('距离交付还差 ','Still needed ')+(task.goals[0]-s.total)+t(' 块',' tiles')}</p>
       <div>${btn('rxBack',ico('undo')+'10 s','secondary')}${btn('rxRedo',ico('play')+t('回放','Replay'),'secondary')}${btn('rxSave',ico('save')+t('存回执','Receipt'),'secondary')}</div>
       <div>${btn('rxReset',ico('reset')+t('再来一次','Retry'),out.stars?'secondary':'primary')}
        ${out.stars&&!s.relay&&modes[s.mode+1]?btn('rxNext',t('下一窗口','Next pass')+ico('next'),'primary'):btn('rxExit',t('返回','Back'),'secondary')}</div>
     </div>`:`<div class="rxFeed">
       <div class="rxReadingRow"><b>${station.id}　${label(q.type)}</b>
       <span>${q.type==='slew'?t('偏差 ','Error ')+(error(s.az,s.alt,q)/rad).toFixed(1)+'°':
        q.sky?signed(q.db-marginNeed(s))+' dB':t('不可见','Not visible')}</span></div>
       <div class="rxFrame"><i style="width:${pct(s.rx,Hz*frameSeconds)}"></i></div>
       <div class="rxCoding">
        ${[standard,dense].map((v,i)=>btn('rxChannel:'+v,(i?t('快传','Fast'):t('稳传','Safe'))+'<small>×'+(i+1)+'</small>',v===s.channel?'on':'',pushed(v===s.channel)+' '+blocked(c.relive))).join('')}
        ${btn('rxPulse',boost||delay&&r?t(boost?'补偿中':'冷却',boost?'Boost':'Cool')+'　'+during+'s':t('补偿','Boost')+'　×'+r,boost?'boost':'',`${blocked(!free(s)||!q.gate||c.relive)} title="${t('锁定后使用','After lock')}　+6.5 dB / ${burstSeconds(s.kit)} s"`)}
       </div>
       <div class="rxPlay">${btn('rxRun',ico(c.play?'pause':'play')+run,'primary')}
         ${btn('rxRate',c.rate+'×','rxRate',`aria-label="${t('时间倍率','Time scale')} ${c.rate}×"`)}
         ${btn('rxBack',ico('undo')+'10s','rxUndo',`${blocked(!s.tick)} aria-label="${t('回退十秒','Rewind ten seconds')}"`)}
         ${c.relive?ib('rxLeaveBest','close',t('结束回放','Stop replay')):ib('rxReset',c.confirm?'check':'reset',retry,c.confirm?'ask':'')}
       </div>
     </div>`
   return `<aside class="rxDeck ${end?'ended':''}">${mission}${stats}${info}${summary}<div class="rxChannels">${list}</div>${control}</aside>`
 }
 function render(c){
    const {s}=c,q=status(s),end=finished(s)
    const back=c.origin?t('接力','Relay'):c.survey?t('测绘','Survey'):t('回声站','Echo')
    const manifest=s.relay?.survey?'TIDE → TANGENT':s.relay?'TANGENT':c.manifest.marks.length?t('测绘演练','Survey drill'):t('演练数据','Training')
    const signal=`<div class="rxSignal">
      <span>AZ　${compass(s.az).toFixed(1)}°</span>
      <span>EL　${(s.alt/rad).toFixed(1)}°</span>
      <span>${Math.round(q.range)} km</span>
      <span>${(q.range/299.792458).toFixed(2)} ms</span></div>`
    const controls=`<div class="rxView">
       ${btn('rxExit',ico('back')+back,'rxExit')}
       ${end?'':btn('rxFinder',ico(c.finder?'gear':'focus')+(c.finder?t('转台','Mount'):t('寻星镜','Finder')),'',pushed(c.finder))}
       ${c.free?ib('rxFollow','reset',t('跟随','Follow')):''}
       ${!c.relive?btn('manifests',ico('sheet')+t('批次','Runs'),'rxFiles'):end?btn('rxLeaveBest',ico('back')+t('返回本局','My run')):''}
       ${!c.relive&&p.links[s.mode].best?btn('rxBest',ico('play')+t('最佳','Best'),'rxBest'):''}
      </div>`
    return `<section class="rxStage${c.finder?' finder':''}${c.relive?' replay':''}" aria-label="${t('回传窗口','Last downlink')}">
      ${scope(c,q)}
      <header>${controls}<small>ECHO　 /　 ${modes[s.mode].id}　·　${c.relive?t('回放','REPLAY'):manifest}</small></header>
      <footer>${c.finder?'':signal}
      <p>${end?(c.relive?t('回放结束','Replay complete'):t('下传结束','End of pass')):advise(c,q)}</p></footer>
      ${deck(c,q)}
    </section>`
 }
 return {render,help}
}
