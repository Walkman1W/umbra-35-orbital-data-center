import {btn,ib,ico,formatTime,number as n,signed,measured} from './glyph.js'
import {bound,geometry,telemetry,verdict,open,close,duration,orbitState} from './flight.js'
import {deploymentTimes,machinery,sunriseForecast,steadyLoads,recoveryGuide,gates,introDuration,recoveryDuration} from './until.js'
import {serviceSample,cue} from './until-scene.js'
import {guideSlots} from './until-guides.js'

const pressed=b=>'aria-pressed="'+!!b+'"'
const action=(id,text,icon='arrow',off=false)=>btn('us:'+id,'<span>'+text+'</span>'+ico(icon),'primary usMain',off?'disabled':'')
const on=b=>b?'usGood':'usLow'
const mono=(label,v,ok=true)=>`<div><span>${label}</span><strong class="${on(ok)}">${v}</strong></div>`
const fields=(...rows)=>'<div class="usFields">'+rows.join('')+'</div>'
const clock=s=>formatTime(Math.max(0,Math.round(s*60))/60+1e-8)
const percent=x=>Math.min(100,Math.floor(x*100+1e-6))+'%'
const heatNote=(t,leg)=>leg===0?
  t('首段积热超限。回到 00:00，多接散热板或降低功率。','Heat limit crossed before the valve trip. Rewind to 00:00 and open more panels.'):
  leg!=null?t('积热超限。检查 '+clock(leg)+' 的散热板和功率。','Heat limit crossed. Check panels and load at '+clock(leg)+'.'):
  t('积热超限。接通更多散热板或降低功率。','Heat limit crossed. Open more panels or reduce demand.')
const bad=(t,guide)=>[t('电池曾低于 52 kWh。地影段少开几台机柜。','Below 52 kWh. Cut IT power in shadow.'),
  heatNote(t,guide?.thermal),
  t('计算用能未到 135 kWh。在白昼多算一些。','Less than 135 kWh of compute. Run more racks in daylight.'),
  t('下传未完成。第 72 分钟开启下传。','Contact missed. Enable downlink at minute 72.')]
export const untilHelp=t=>[
 t('2068 年，澜湾。无人计算站只有一个备用舱位。先展开光伏翼和散热翼，选一件设备，再为接下来的 90 分钟分配算力。','Lan Bay, 2068. Deploy both wings and choose a single spare for an uncrewed compute station. Then schedule one 90-minute orbit.'),
 t('电池始终至少 52 kWh，峰值积热低于 2 kWh，计算用能至少 135 kWh。第 72 至 86 分钟之间必须完成下传。预测默认使用当前功率、散热和一次下传。','Keep at least 52 kWh in reserve. Peak heat must stay below 2 kWh. Compute at least 135 kWh and transmit between minutes 72 and 86. Forecasts hold current settings and include one transmission until you decline it.'),
 t('青色功率带表示保持当前散热设置并按预测下传，持续运行到日出可达标的恒定功率。每次暂停都会重算。没有青色带时，可以调整散热、链路或回退。','The teal interval shows which constant loads would pass at sunrise with these panels and the forecast downlink. It updates at each hold. If absent, revisit cooling, transmission or an earlier leg.'),
 t('第 35 分钟检查冷却阀。第 55 分钟进入地影。最后四分钟，驾驶米墨依次检查 02、04、06 号接口，再复核 03B 锁扣。重试只回到该段起点。','Check the valve at minute 35. Shadow starts at 55. In the last four minutes, fly MIMO to 02, 04 and 06. Verify latch 03B with the torque tool. Retry from a checkpoint.'),
 t('空格执行或暂停，方向键调功率，T 切换链路。可拖动旋转、滚轮缩放。按 V 复位视角。米墨待命时，面屏上方的分段灯条显示站内电量。','Space runs or pauses. Arrows change power. T toggles the link. Drag or zoom to inspect, V resets the view. MIMO’s visor segments show station charge on standby.')]
function radio(t,r,line,speaker=t('地面调度','GROUND'),extra=''){
  if(!line||r.book.quiet)return ''
  return `<div class="usRadio ${extra}"><b><i></i>${speaker}</b><span>${line}</span></div>`
}
// Both ends of the radio exchange refer to the same fictional estuary.
// Only a successful orbit with a verified sortie and tool log gets a receipt.
function estuary(t,r){
 const receipt=r.stage==='light'
 if(r.book.quiet||receipt&&(!r.book.arrived||!r.driver||!r.flight||!verdict(r.live).win))return ''
 const line=receipt?t('东岸 · 救援队出发','EAST BANK  /  DISPATCHED'):t('东岸 · 水位上涨','EAST BANK  /  FLOOD WATCH')
 return `<figure class="usSignal ${receipt?'received':''}">
    <div><b>${t('澜湾','LAN BAY')}</b><span>${receipt?t('已收图','RECEIVED'):t('请求更新','UPDATE REQUEST')}</span></div>
    <svg viewBox="0 0 320 148" role="img" aria-label="${line}">
      <path class="grid" d="M80 0v148M160 0v148M240 0v148 M0 37h320M0 74h320M0 111h320"/>
      <path class="zone" d="M226 14L199 37 191 63 162 68 150 86 167 97 197 81 219 80 232 65 254 54 249 35Z"/>
      <path class="course" d="M273 19L253 22 242 31 240 42 225 47 220 63 207 66 193 74 181 82"/>
      <circle cx="181" cy="82" r="10"/><circle class="center" cx="181" cy="82" r="3"/>
      <path d="M7 21V7H21M299 7H313V21M7 127V141H21M299 141H313V127"/>
    </svg>
    <figcaption>${line}</figcaption>
  </figure>`
}
function movie(t,r){
 const opening=r.stage==='opening'
 const i=opening?cue(r.time):r.time<4.5?0:1
 const text=opening?[
    t('米墨，澜湾涨水了。救援队需要一张新地图。','MIMO, the river is rising. Lan Bay rescue needs a new map.'),
    t('收到。我在站外，能看到整条河。','Copy. I can see the whole river from here.'),
    t('先展开计算站。我们只有一圈时间。','Bring the station online. We have one orbit.')]:
   [t('澜湾确认收图。东岸的队伍已经动身。','Lan Bay confirms receipt. The east bank team is moving.'),
    t('我还在。太阳出来了。','Still here. The Sun’s up.')]
 const rate=r.time/(opening?introDuration:recoveryDuration)
 return `<section class="usScene usMovie">
    <div class="usCineId"><small>${opening?'2068　/　LAN BAY':'U–35　/　90:00'}</small>
      <strong>${opening?t('直到日出','Until Sunrise'):t('又见日出','First light')}</strong></div>
    ${i===0?estuary(t,r):''}<div class="usSub" aria-live="polite">${radio(t,r,text[i],i===1?t('米墨','MIMO'):t('地面调度','GROUND'))}</div>
    <div class="usCut">${ib('us:pause',r.go?'pause':'play',r.go?t('暂停','Pause'):t('继续','Resume'))}
       ${btn('us:skip',(opening?t('跳过','Skip'):t('查看记录','Report'))+ico('arrow'))}</div>
    <div class="usTrack"><i style="width:${percent(rate)}"></i></div></section>`
}
const spec=t=>({laser:[t('光终端','Optical link'),t('下传 5 → 2 分钟','Send in 2 min vs 5')],
 cell:[t('电池组','Battery'),t('起始储能 +9 kWh','+9 kWh at start')],
 cool:[t('循环泵','Pump'),t('排热能力 +18 kW','+18 kW cooling')]})
const extra=t=>({laser:t('传得更快，缩短链路耗电时间。','A shorter burst saves energy and heat.'),
 cell:t('撑过长夜，仍要盯紧冷却回路。','Carry charge into shadow. Watch the cooling loop.'),
 cool:t('阀门跳闸后仍可排热，留意电量。','Keep cooling after a trip. Watch the reserve.')})
function setup(t,r){
 const gear=r.stage==='payload'
 if(gear){
   const q=orbitState(r.mod,machinery(2))
   return {title:t('最后一个舱位','One bay left'),line:t('计算舱已就位。你想带哪件备用设备？','Compute is seated. Which spare should we take?'),
     kicker:'01　/　U–35',desc:t('只能装一件','Fit one system'),
     content:`<div class="usGear">${['laser','cell','cool'].map(k=>btn('usGear:'+k,
      ico(k==='cool'?'thermal':k)+'<b>'+spec(t)[k][0]+'</b><span>'+spec(t)[k][1]+'</span>',r.mod===k?'on':'',pressed(r.mod===k))).join('')}</div>
      <p>${extra(t)[r.mod]}</p>${fields(mono(t('起始电量','Starting charge'),n(q.battery)+' kWh'),mono(t('链路时长','Contact needed'),duration(q.mod)+' min'))}`,
     controls:action('start',t('接通母线','Power up'),'power')}
 }
 const first=r.stage==='array',k=bound(r.time/deploymentTimes[r.stage])
 const a=machinery(r.book.switched,k),g=geometry(a)
 return {title:first?t('展开太阳翼','Deploy solar wings'):t('打开散热回路','Open the heat loop'),
   kicker:'01　/　U–35',
   line:first?t('我是米墨，编号 07。先让太阳翼给母线供电。','MIMO here. I’ll need power on the bus before the racks can start.'):
     t('真空里没有风。把热量送到朝向深空的辐射板。','No air out here. Route the heat to radiators facing deep space.'),
   desc:first?t('光伏阵列 · 7 对','Solar array · 7 pairs'):t('散热翼 · 12 块','Radiators · 12 panels'),
   content:`<div class="usAssembly"><b>${ico(first?'solar':'thermal')}${percent(k)}</b><span>${first?'PV–01 / 14':'RAD–01 / 12'}</span></div>
    <div class="usFill"><i style="width:${percent(k)}"></i></div>
    ${fields(mono(t('日照发电','Array power'),n(g.p)+' kW',g.p>=227),
      mono(t('排热能力','Rejection'),n(g.cooling)+' kW',g.cooling>=140))}
    <p>${first?t('对准太阳，发电至少 227 kW。','Track the Sun for at least 227 kW.'):t('每组锁定后接通。需要至少 140 kW。','Each bank connects on latch. Reach 140 kW.')}</p>`,
   controls:action('motor',r.go?t('电机运转中','Deploying…'):first?t('展开 14 片太阳翼','Unfurl 14 wings'):t('展开 12 块散热板','Unfold 12 panels'),first?'solar':'thermal',r.go)}
}

function plot(t,s,fc){
  const y=v=>(54-48*v/130).toFixed(2),x=v=>v*3.6
  const i=Math.floor(s.time),cursor=x(s.time)
  const head=s.trace.slice(0,i+1).map((v,j)=>x(j)+','+y(v))
  const tail=fc.trace.slice(i+1).map((v,j)=>x(j+1+i)+','+y(v))
  const pt=cursor+','+y(s.battery)
  return `<div class="usPlot" aria-label="${t('储能曲线，虚线是预测','Stored energy. Dashed forecast.')}">
   <svg viewBox="0 0 324 58" preserveAspectRatio="none">
    <rect width="198" height="56" fill="#ffa6520c"/><rect x="198" width="126" height="56" fill="#518deb1c"/>
    <rect x="259.2" width="50.4" height="56" fill="#6aded115"/>
    <path d="M0 ${y(52)}H324" stroke="#fc996a" stroke-dasharray="3 3" opacity=".67"/>
    <path d="M198 0v56M259.2 0v56M309.6 0v56" stroke="#89b2d655"/>
    <polyline points="${head.join(' ')} ${pt}" fill="none" stroke="#e5f6ff" stroke-width="2"/>
    <polyline points="${pt} ${tail.join(' ')}" fill="none" stroke="${fc.low>=52-1e-6?'#82ead8':'#ff9661'}" stroke-width="1.7" stroke-dasharray="4 3"/>
    <circle cx="${cursor}" cy="${y(s.battery)}" r="3" fill="#fff"/></svg>
    <div><span>0</span><span>${t('入影','Shadow')} 55</span><span>72–86</span><span>90</span></div>
  </div>`
}
function advice(t,s,a,fc,zone,r){
  const flags=verdict(fc).flags
  if(s.high>=2-1e-9)return heatNote(t,recoveryGuide(r)?.thermal)
  if(s.time>=close&&!flags[3])return bad(t)[3]
  if(s.low<52-1e-6)return t('电量已跌破 52 kWh。回退到入影前，减少耗电。','Reserve already breached. Rewind and reduce demand in shadow.')
  if(s.work+(90-s.time)*100/60<135-1e-6)return t('即使满载也算不完。回退到白昼，提高 IT 功率。','Even 100 kW falls short. Rewind and process more in daylight.')
  if(s.time===open&&!s.sending&&!s.tx)return t('澜湾地面站上线。开启下传，传输时增加 18 kW。','Lan Bay in view. Enable downlink. Allow 18 kW while sending.')
  if(!zone&&s.panels<12)return t('当前没有能达标的恒定功率。接通更多散热板，再检查预测。','No steady load fits. Open more panels and recheck the forecast.')
  if(!zone)return t('当前功率范围无法持续到日出。回退并调整之前的负载。','No steady load meets all three targets. Rewind and rebalance the previous leg.')
  if(!flags[1])return t('预计积热过高。接通更多散热板或降低功率。','Heat will build up. Open more panels or cut power.')
  if(!flags[0])return t('预计储能不足。降低 IT 功率，保住 52 kWh。','Short on power. Reduce IT to keep 52 kWh in reserve.')
  if(!flags[2])return t('预计计算量不足。提高 IT 功率。','More compute needed. Increase IT power.')
  if(a.link)return t('链路已供电。确认发出，持续传到最后一包。','Link armed. Keep power on through the last packet.')
  if(s.time>=open&&s.tx>=duration(s.mod))return t('数据包已发出，等候接收回执。','All packets sent. Awaiting acknowledgement.')
  if(s.time>=55)return t('没有日照。电池承担计算与散热负载。','No sunlight. The battery carries compute and cooling.')
  if(s.time>=35&&s.panels<=10)return t('有散热板已隔离。目前的热缓冲够用。','Panels isolated. The thermal buffer can cover this plan.')
  return t('当前计划可行。留意冷却回路和下传窗口。','On track. Watch the cooling loop and the link window.')
}
const remaining=v=>clock(Math.ceil(v*60-1e-8)/60)
const countdown=(t,s)=>s.time<55?t('距入影 ','Shadow in ')+remaining(55-s.time):t('距日出 ','Dawn in ')+remaining(90-s.time)
function operations(t,r){
 const s=r.live,a=telemetry(s),fc=sunriseForecast(s),proof=verdict(fc)
 const i=s.step,live=!!r.pending,canSend=s.time===open&&!live
 const title=[t('两片翼离线','Two wings offline'),s.panels===12?t('冷却阀已打开','Valve reopened'):t('冷却阀跳闸','Valve tripped'),t('进入地影','Into shadow'),t('下传窗口','Ground contact'),t('最后四分钟','Four minutes left')][i]
 const line=[t('还剩 12 片。现在多算一点，入影后就能少用些电。','Twelve wings left. Process more in daylight so we can ease off in shadow.'),
   s.panels===12?t('12 块散热板都已接通。复核排热余量，再进入地影。','All twelve panels connected. Check the thermal margin before shadow.'):
   s.panels===8?t('已隔离四块板。留意积热，或接回两组。','Four panels isolated. Watch the heat or reconnect both pairs.'):
     t('冷却回路隔离了 11、12 号板。可以从舱内重新接通。','Panels 11 and 12 isolated. Reconnect them from the console.'),
   t('最后一束光。电池接手了。17 分钟后能联系上澜湾。','Last glint. On battery now. Seventeen minutes to Lan Bay contact.'),
   t('信号稳定。第 86 分钟就会失去联系。','Signal steady. We lose contact at minute 86.'),
   proof.win?t('失联前传完了。天亮前还得检查三处接口。','Last packet sent. Three ports to inspect before sunlight.'):
      t('这一圈有风险。检查预测，或继续查看实测结果。','We’re outside limits. Check the forecast or run to dawn.')][i]
 const next=[t('运行到 35 分钟','Run to minute 35'),t('运行到入影','Run to shadow'),t('运行到下传窗口','Run to contact'),
   s.sending?t('发送并运行','Send & run'):t('开启下传','Enable downlink'),
   proof.win?t('确认巡检计划','Plan inspection'):t('查看运行结果','Run to dawn')][i]
 const chips=[[t('日出电量','Dawn'),fc.battery,52,proof.flags[0]],[t('峰值积热','Peak heat'),fc.high,2,proof.flags[1]],[t('计算用能','Compute'),fc.work,135,proof.flags[2]]]
 const tag=live?a.link?t('下传中','Sending'):a.day?t('日照运行','In sunlight'):t('地影运行','In shadow'):title
 const zone=live?null:steadyLoads(s)
 const steady=zone?(zone.min===zone.max?String(zone.min):zone.min+'–'+zone.max)+' kW':''
 const help=canSend&&!s.sending?t('等待开启','Link off'):t('暂无恒定功率解','No steady load')
 const band=zone?`<i aria-hidden="true" style="left:${(zone.min-60)*2.5}%;width:${(zone.max-zone.min)*2.5}%"></i>`:''
 const minus=btn('usIt:'+Math.max(60,s.load-4),'−','','aria-label="'+t('降低功率','Less IT power')+'"')
 const plus=btn('usIt:'+Math.min(100,s.load+4),'+','','aria-label="'+t('增加功率','More IT power')+'"')
 const it=`<div class="usInput"><label for="usIT">IT <b>${s.load} kW</b></label>${minus}<div class="usRange"><input type="range" id="usIT" min="60" max="100" step="1" value="${s.load}" aria-describedby="usLoadHint" style="--pct:${(s.load-60)*2.5}%"><div class="usBand">${band}</div></div>${plus}</div>`
 const fins=`<div class="usBanks"><span>${t('散热板','Panels')}</span>${[8,10,12].map(k=>btn('usFin:'+k,k,k===s.panels?'on':'',pressed(k===s.panels))).join('')}
   ${canSend?s.sending?btn('us:send',ico('laser')+t('已开启','Armed'),'on',pressed(true)):btn('us:run',t('跳过下传','Skip link')):
     '<i class="'+on(a.margin>=0)+'">'+signed(a.margin)+' kW</i>'}</div>`
 const process=live?`<div class="usProcess">${fields(mono(t('实际负荷','Demand'),n(a.bus)+' kW'),mono(t('实际积热','Heat'),n(s.hot)+' kWh',s.hot<2),mono(t('下传','Sent'),percent(s.tx/duration(s.mod))))}</div>`:it+fins
 const note=live?(a.link?t('传输中 · 额外负载 18 kW','Link active · 18 kW extra'):t('下一次暂停 ','Next hold ')+clock(gates[i+1])):advice(t,s,a,fc,zone,r)
 return {title:tag,kicker:(i<2?'02':'03')+'　/　'+spec(t)[s.mod][0],line:live?'':line,
    desc:`<span>${clock(s.time)}　${ico(a.day?'solar':'moon')} ${n(a.solar)} kW</span><span>${ico('cell')} ${n(s.battery)} kWh</span>`,
    content:plot(t,s,fc)+`<div class="usUnit">${t('预测 · kWh','FORECAST · kWh')}<i>${countdown(t,s)}</i></div>`+
      fields(...chips.map(([label,qty,limit,pass],j)=>mono(label+'<small>'+(j===1?' &lt; ':' ≥ ')+limit+'</small>',measured(qty,limit),pass)))+
      (live?'':`<div id="usLoadHint" class="usBandNote ${zone?'':'noZone'}"><span>${zone?t('恒定功率 · 可行区间','Steady load to dawn'):t('恒定功率','Steady load')}</span><b>${steady||help}</b></div>`)+
      process+`<p class="usAdvice ${proof.win||live?'':'usLow'}">${note}</p>`,
    controls:ib(i===0&&!live?'us:refit':'us:back','undo',i===0&&!live?t('重选设备','Change spare'):t('回退一段','Rewind leg'))+
      btn('us:speed',r.rate+'×','usRate','aria-label="'+t('时间倍率','Time scale')+' '+r.rate+'×"')+
      action(live?'pause':canSend&&!s.sending?'send':'run',live?r.go?t('暂停','Pause'):t('继续','Resume'):next,live&&r.go?'pause':'play')}
}

export function fieldClock(r,seconds,t){
 if(!r)return ''
 const live=serviceSample(r,seconds)
 return `<span class="usWatch">${ico('solar')}<small>${t('距日出','Dawn in')}</small> ${remaining(90-live.time)} <em>· ${n(live.battery)} kWh</em></span>`
}
function field(t,r){
 const s=r.live,f=r.flight,q=r.driver,first=r.stage==='inspect',lock=r.stage==='lock'
 const left=Math.max(0,90-s.time)
 return {title:first?t('巡检三处接口','Inspect three ports'):lock?t('复核下排锁扣','Verify latch 03B'):t('等待第一束光','Wait for first light'),
  kicker:(first?'04':lock?'05':'06')+'　/　'+countdown(t,s),
  line:first?t('日照恢复前，检查供电、冷却和时钟接口。我面屏上方的灯条显示站内电量。','Check power, coolant and clock before sunrise. The bars on my visor show station charge.'):
     lock?t('三个接口通过。03B 还缺一条扭矩记录，日照升温前拧紧锁扣。','Ports clear. We’re missing the torque reading on 03B. Secure it before the bay warms up.'):
     t('三处接口和锁扣已复核。发电还要等太阳出来。','Three ports and the latch checked. We still need sunlight for power.'),
  desc:first?t('米墨 · 舱外作业','MIMO · FIELD OPS'):lock?'EVA　/　03B':'U–35　/　'+clock(Math.floor(s.time*60+1e-8)/60),
  content:fields(mono(t('供电 · 02','Power · 02'),f?'✓':'—',!!f),mono(t('冷却 · 04','Coolant · 04'),f?'✓':'—',!!f),mono(t('时钟 · 06','Clock · 06'),f?'✓':'—',!!f))+
    (first?`<p>${t('标准档可辅助接近（G），专家档手动飞行。双轴变绿时捕获（R），等工具回位再出发。','Standard offers Guide (G). Expert is manual. Capture (R) on two greens. Wait for retraction before moving on.')}</p>`:
     lock?`<p>${t('目标 8.4 ± 1.14 N·m。方向键归零，依次套紧、启动，菱形进框时停机。预报已计余转。','Aim for 8.4 ± 1.14 N·m. Zero both axes. Seat and start. Cut power when the diamond enters the band. It includes run-on.')}</p>`:
     fields(mono(t('巡检用时','Inspection'),n(f.elapsed)+' s'),mono(t('复核扭矩','03B torque'),q.torque.toFixed(2)+' N·m')))+
    fields(mono(t('剩余时间','Remaining'),remaining(left)),mono(t('站内储能','Charge'),n(s.battery)+' kWh'),mono(t('发电','Solar'),n(telemetry(s).solar)+' kW')),
  controls:first?ib('us:back','undo',t('修改计划','Change plan'))+action('patrol',t('接管米墨','Pilot MIMO'),'play'):
      lock?action('wrench',t('接管工具','Take the tool'),'play'):
       action(r.pending?'pause':'homeward',r.pending?r.go?t('暂停','Pause'):t('继续','Resume'):t('运行到日出','Run to sunrise'),r.pending&&r.go?'pause':'solar')}
}
function report(t,r){
 const s=r.live,a=telemetry(s),f=r.flight,b=r.driver,flags=verdict(s).flags
 const win=r.stage==='report',tx=percent(s.tx/duration(s.mod))
 const guide=win?null:recoveryGuide(r)
 const errs=bad(t,guide).filter((v,i)=>!flags[i])
 const range=guide&&(guide.min===guide.max?guide.min:guide.min+'–'+guide.max)+' kW'
 const recap=guide?t('回到 '+clock(guide.minute)+'，保持 12 块板在线，试试 '+range+'。','From '+clock(guide.minute)+', keep all 12 panels online and try '+range+'.'):errs[0]
 const revisit=guide&&guide.index<4
 return {title:win?t('澜湾已收图','Map delivered'):t('本圈未达标','Orbit incomplete'),
    line:win?t('太阳翼重新发电了。米墨，下一圈见。','The wings are generating again. See you next orbit, MIMO.') :recap,
    kicker:'06　/　90:00',
    desc:win?t('飞行记录 · 第 1 圈','ORBIT 01 · FLIGHT LOG'):t('复盘 · 第 1 圈','ORBIT 01 · REVIEW'),
    content:plot(t,s,s)+fields(mono(t('发电','Solar'),n(a.solar)+' kW'),mono(t('排热余量','Cooling'),signed(a.margin)+' kW',a.margin>=0),mono(t('已下传','Sent'),tx,flags[3]))+
      fields(mono(t('最低电量','Min charge'),measured(s.low,52)+' kWh',flags[0]),mono(t('峰值积热','Peak heat'),measured(s.high,2)+' kWh',flags[1]),mono(t('计算用能','Compute'),measured(s.work,135)+' kWh',flags[2]))+
      (win?fields(mono(t('日出储能','Dawn'),n(s.battery)+' kWh'),mono(t('巡检','Ports'),f.count+'/3'),mono('03B',b.torque.toFixed(2)+' N·m')):
       `<p class="usLow">${errs.join(' ')}</p>`),
    controls:win?ib('us:reset','reset',t('再一圈','New run'))+btn('opsList',t('星座运营','Fleet'))+btn('sunrise',t('探索','Explore'))+btn('postcard',ico('camera')+t('飞行卡','Flight card'),'primary usMain'):
      btn('us:refit',t('重选设备','Refit'))+(revisit?
        ib('us:back','undo',t('回退一段','Rewind leg'))+action('revisit',t('回到 ','Revisit ')+clock(guide.minute),'undo'):
        action('back',t('回退一段','Rewind leg'),'undo'))}
}
function guideText(s,t){
 const items=guideSlots(s.step,s.panels)
 if(!items.length)return ''
 const pins=items.map(i=>{
   const on=s.step===1&&i<s.panels
   const id=(s.step?'RAD':'PV')+' '+String(i+1).padStart(2,'0')
   return `<span>${id}<b>${on?t('在线','ON'):t('离线','OFF')}</b></span>`
 })
 return `<div class="usPins" aria-hidden="true">${pins.join('')}</div>`
}
export function storyPanel(r,t){
 const movieMode=r.stage==='opening'||r.stage==='light'
 if(movieMode&&!r.confirm)return movie(t,r)
 const orbit=r.stage==='orbit'
 const data=r.confirm?{kicker:'U–35　/　MOTE–07',title:t('重新起航？','Start again?'),desc:t('确认重置','RESTART'),
    content:`<p>${t('仅重置《直到日出》当前进度，保留经典战役和各项最佳记录。','Reset this Until Sunrise run. Classic missions and personal bests stay saved.')}</p>`,
    controls:btn('us:cancel',t('取消','Cancel'))+action('reset',t('重开','Restart'),'reset')}:
    !r.live?setup(t,r):orbit?operations(t,r):['report','loss'].includes(r.stage)?report(t,r):field(t,r)
 const left=`<div class="usHeading"><small>${data.kicker}</small><h2>${data.title}</h2></div>`
 const name=['array','fin','inspect','return'].includes(r.stage)||orbit&&r.live.step===2?t('米墨','MIMO'):t('地面调度','GROUND')
 return `<section class="usScene usState-${r.stage}">${orbit&&!r.confirm&&!r.pending?guideText(r.live,t):''}<div class="usLead">${left}
    ${radio(t,r,data.line,name)}</div>
    <aside class="usConsole"><div class="usDesc">${data.desc}</div>
      ${data.content}<div class="usButtons">${data.controls}</div></aside></section>`
}
