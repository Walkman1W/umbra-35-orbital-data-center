import {btn,ib,ico,number as num,signed,stars} from './glyph.js'
import {bus,actions,bootRates,transmitTime} from './blackstart.js'
import {bound} from './flight.js'
export function restartView(p,u,t){
  const tip=(s,b)=>{
    if(!s.seconds&&!s.go&&s.motors.every(m=>m<0))return t('只剩应急电源。接通两翼和泵，在 30 秒内算完并下传洪水图。','On reserve power. Bring both arrays and the pump online, then compute and send the flood map in 30 s.')
    if(!s.go&&s.motors.some(m=>m===0))return t('已排入启动序列。按播放键开始计时。','Starts queued. Press play to run the clock.')
    if(b.complete&&s.sending)return t('激光终端正在下传。保持电源稳定。','Laser link active. Keep the bus powered.')
    if(b.dt<b.earliest)return t('下传窗口已来不及，点击重试调整启动时刻。','Insufficient time for downlink. Retry with an earlier start.')
    if(!s.sending&&!s.queued&&s.work>=b.target*.7)return t('下传已就绪。立即预约，计算完成后自动发射。','Queue the laser now. It will transmit as soon as the map is ready.')
    if(!b.ready){
      if(s.motors[1]===-1||s.motors[2]===-1)return t('接通左、右两侧太阳翼，等待日出。','Arm the port and starboard arrays for sunrise.')
      if(s.motors[0]===-1)return s.mode&&s.seconds<9?t('开泵要用电。等倒数到 7 秒，再启动冷却。','The pump draws power. Start cooling at T − 7 s.'):t('接通冷却泵。建立循环需要 3 秒。','Start the coolant pump. It takes 3 s to prime.')
      return t('正在接通。可以随时暂停，再给设备下指令。','Powering up. Pause at any time to issue commands.')
    }
    if(s.buffer>b.limit*.58&&s.power>26)return t('热量正在累积。切回 24 kW，让冷却追上负载。','Heat is building. Set 24 kW to let the loop recover.')
    if(s.energy<6&&b.net<-7)return t('电量告急，立即降载，等太阳升高。','Low reserve. Shed load until the Sun rises.')
    if(s.queued)return t('已预约下传，保持运算，留出 3 秒发射。','Downlink queued. Keep computing and leave 3 s for the link.')
    if(!s.power){
      if(s.seconds<12.8)return t('回路就绪，快进到第一缕阳光。暂缓启动算力。','Circuits ready. Skip to first light. Keep compute idle for now.')
      if(b.fraction<.45)return t('日面露出约一半时启动 24 kW。现在开机可能耗尽储备。','Start at 24 kW near half Sun. Starting now may drain the reserve.')
      if(b.dt<transmitTime+(b.target-s.work)/24)return t('窗口很短，先用 36 kW，热量接近上限时降载。','Use a 36 kW burst, then throttle back before overheating.')
      return t('现在启动 24 kW。处理到 70% 时可预约下传。','Run at 24 kW now. Queue the link at 70% progress.')
    }
    if(b.dt<transmitTime+(b.target-s.work)/s.power)return t('当前功率赶不上窗口，短时升至 36 kW。','Increase to 36 kW briefly to meet the deadline.')
    return t('计算中。处理到 70% 时可预约下传。','Computing. Queue downlink at 70% to dispatch on completion.')
  }
  const m=(label,x,rate,css='')=>`<div class="busGauge ${css}"><div>${label}<b>${x}</b></div><i><u style="width:${100*bound(rate)}%"></u></i></div>`
  const stage=(name,label,on,disabled=false,detail='',active='')=>btn('boot:'+name,
    `<span>${label}</span>${detail?' <small>'+detail+'</small>':''}`,'loadSwitch '+(on?'lit ':'')+active,disabled?'disabled':'')
  function render(){
    const s=u.dawn.run,b=bus(s)
    const lit=Math.round(b.fraction*100)
    const progress=s.work/b.target
    const phase=`T ${b.clock<0?'−':'+'} ${num(Math.abs(b.clock))} s`
    const tail=b.dt
    const message=tip(s,b)
    const level=t('复电演练','Restart drill'),hard=t('极限复电','Expert restart')
    const head=`<div class="busHead">
      <div>${btn('endBoot',ico('back')+(u.dawn.skiff?t('观测舱','Cupola'):t('轨道日出','Orbital dawn')),'toSun')}<i></i><span>${s.mode?hard:level}</span><strong class="busTier">${s.mode?t('极限','Expert'):t('演练','Drill')}</strong>
      ${u.dawn.skiff?ib('bootDeck','camera',u.dawn.outside?t('返回舱内','Return inside'):t('舱外视角','Exterior view')):stars(p.restarts[s.mode])}</div>
      <div class="busClock"><em>◐ ${lit}%</em><span>${phase}</span><b>${num(tail)} s</b></div>
      </div>`
    const panel=`<div class="busGauges">
      ${m(t('应急','Reserve'),num(s.energy)+' Wh',s.energy/b.reserve,s.energy<7?'alarm':'')}
      ${m(t('净功率','Net'),signed(b.net)+' kW',b.available/36,b.net<0?'outflow':'')}
      ${m(t('积热','Heat'),Math.round(s.buffer/b.limit*100)+'%',s.buffer/b.limit,s.buffer/b.limit>.7?'alarm':'outflow')}
      ${m(t('运算','Map'),Math.floor(progress*100)+'%',progress)}
      ${m(t('下传','Send'),Math.floor(s.tx*100/transmitTime)+'%',s.tx/transmitTime)}
      </div>`
    if(s.result){
      const good=s.result==='ok'
      const title=good?t('洪水图已送达','Map delivered'):s.result==='hot'?t('冷却回路过热','Loop overheated'):s.result==='empty'?t('应急电源耗尽','Reserve depleted'):t('错过下传窗口','Link window missed')
      const detail=good?t(`用时 ${num(s.seconds)} 秒，剩余 ${num(s.energy)} Wh，峰值积热 ${num(s.peak)} kJ。`,`${num(s.seconds)} s · ${num(s.energy)} Wh left · ${num(s.peak)} kJ peak heat.`):s.result==='empty'?t('延后开泵，在日面露出一半后再上算力。','Start the pump later and wait for half Sun before computing.'):s.result==='hot'?t('冷却回路只能带走 26 kW。用 36 kW 冲刺后切回 24 kW。','The loop rejects 26 kW. Use 36 kW in bursts and drop to 24 kW.'):t('最后 3 秒必须留给下传。运算到 70% 就可预约。','Leave 3 s for the link. Queue the transmission at 70%.')
      return `<section class="busUI complete">${head}${panel}
        <div class="busResult"><div><h3>${title} ${good?stars(s.stars):''}</h3><p>${detail}</p></div>
          <div>${btn('blackStart:'+s.mode,ico('reset')+t('再试一次','Retry'),'secondary')}
          ${btn('blackStart:'+(1-s.mode),s.mode?level:hard,'secondary')}
          ${btn('dawnMission',(u.dawn.returnTo===5?t('部署星座','Build fleet'):t('校准翼面','Align wings'))+ico('next'),'primary')}</div>
        </div></section>`
    }
    const names=[t('冷却泵','Pump'),t('左翼','Port'),t('右翼','Stbd')]
    const motors=actions.map((k,i)=>{
      const v=s.motors[i]
      const detail=v<0?['Q','W','E'][i]:v<1?Math.round(100*v)+'%':i?Math.round(b.pv[i-1])+' kW':'ON'
      return stage(k,names[i],v===1,v>=0,detail)
    }).join('')
    const before=s.seconds<.01&&!s.go
    const active=before?t('开始','Start'):s.go?t('暂停','Hold'):t('继续','Run')
    return `<section class="busUI">${head}${panel}
      <div class="busTip"><span>${message}</span>
      ${before?btn('blackStart:'+(1-s.mode),s.mode?t('切回标准','Standard'):t('挑战极限','Expert'),'busOption'):s.seconds<12.8&&b.ready&&!s.power?btn('boot:skip',t('快进至初光','To first light')+ico('next'),'busOption'):''}</div>
      <div class="busKeys">
        <div class="busSequence">${motors}</div>
        <div class="busPower">${bootRates.map(v=>stage(v,v||t('停','Off'),v===s.power,!b.ready||b.complete)).join('')} <small>kW</small></div>
        <div class="busLink">${stage('tx',s.sending?t('传输中','Sending'):s.queued?t('已预约','Queued'):b.complete?t('下传','Send'):t('预约下传','Queue TX'),s.queued||s.sending,s.queued||s.sending||progress<.7,progress<.7?'70%':'R')}</div>
        <div class="busStart">
          ${ib('blackStart:'+s.mode,'reset',t('重试复电','Restart drill'))}
          ${btn('boot:slow',s.rate+'×','busSpeed')}
          ${btn('boot:clock',ico(s.go?'pause':'play')+active,'primary')}</div>
      </div></section>`
  }
  const help=()=>[
    t('在日出前后 30 秒内复电、处理洪水图并下传。应急电容与主电池隔离。日面露出后两翼才发电，每侧变换器最高 18 kW。','Restore power, process the flood map and send it in 30 s. The emergency capacitor is separate from the main battery. Each array converter supplies up to 18 kW as the Sun clears Earth.'),
    t('Q 开泵，W、E 接通两翼。水泵建立循环需 3 秒，之后可排走 26 kW。数字键 1–4 切换停机、12、24、36 kW，积热到极限会停机。','Q starts the pump. W and E arm each array. Priming takes 3 s and enables 26 kW cooling. Use 1–4 for idle, 12, 24 and 36 kW. Excess heat triggers a shutdown.'),
    t('R 在运算达到 70% 后预约下传，发射耗时 3 秒。空格暂停，暂停时也能下指令。余电达到 52% 加一星，在 28.6 秒内完成且积热不超过 75% 再加一星。极限模式限时加星线为 28.3 秒。','R queues a 3 s transmission at 70% progress. Space pauses for planning. Earn one extra star for 52% reserve and another for finishing within 28.6 s with peak heat at or below 75%. Expert time target is 28.3 s.')]
  return {render,help}
}
