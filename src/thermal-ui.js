import {cooling,thermalJobs,advise,estimate,period,thermalStars,stability} from './thermostat.js'
import {pad,btn,ico,ib,stars} from './glyph.js'

const n=v=>v.toFixed(1)
const percent=v=>(v*100).toFixed(1)+'%'
const clock=m=>pad(Math.floor(m))+':'+pad(Math.round((m%1)*60))
const attr=v=>'aria-pressed="'+!!v+'"'
function trace(s,prediction,when){
 const {rows,lo,hi}=thermalJobs[s.mode]
 const x=v=>v*4,y=v=>69-Math.min(56,Math.max(0,(v-15)*2))
 const pt=(m,c)=>n(x(m))+','+n(y(c))
 const run=s.history.map(([c],i)=>pt(i,c))
 const tip=pt(s.clock/30,s.core)
 run.push(tip)
 let path=''
 for(const [i,row] of rows.entries()){
   const next=rows[i+1]?.[0]??90
   path+=(i?'V':'M0,')+n(99-row[1]*.23)+'H'+n(x(next))
 }
 const forecast=pt(when,prediction)
 return `<svg viewBox="0 0 360 103" preserveAspectRatio="none" aria-hidden="true">
    <rect x="220" width="140" height="103" fill="#677fc2" opacity=".108"/>
    <rect y="${y(hi)}" width="360" height="${y(lo)-y(hi)}" fill="#4fe2c4" opacity=".145"/>
    <path stroke="#67cebb" opacity=".42" stroke-dasharray="2 3" d="M0,${y(hi)}H360 M0,${y(lo)}H360"/>
    <path d="M0,70H360 M220,0V103" stroke="#afcaef" stroke-opacity=".3" fill="none"/>
    <path d="${path}V103H0Z" fill="#83b3f1" opacity=".15"/><path d="${path}" stroke="#91bbfb" stroke-width="1.4" fill="none"/>
    <path d="M${n(x(s.clock/30))},0V103" stroke="#d7edff" opacity=".66"/>
    <polyline stroke="#ffc492" stroke-width="2.6" stroke-linejoin="round" fill="none" points="${run.join(' ')}"/>
    <polyline stroke="#fff1d9" stroke-width="2" stroke-dasharray="3 2" fill="none" points="${tip} ${forecast}"/>
    <circle r="3.7" cx="${n(x(s.clock/30))}" cy="${n(y(s.core))}" fill="#ffb67f"/>
    <circle r="3" cx="${n(x(when))}" cy="${n(y(prediction))}" fill="#fff4de"/>
 </svg>`
}
export function thermalUI(p,u,t){
 const help=()=>[
   t('这圈只考热控。橙线是核心温度，虚线是保持当前档位的预测，蓝线是计算负载。绿色温区内累计达到 79%、90%、97% 可获一至三星。第 55 分钟进入地影。','This orbit tests cooling only. Amber shows core temperature, dashes project the current command and blue shows IT load. Stay in the green band for 79%, 90% or 97% of the orbit to earn one, two or three stars. Eclipse begins at minute 55.'),
   t('点击模型上的刻度，或按 0–6、左右键调流量。每档行程用时 10 秒。升档能加快热交换，泵也更耗电。负载骤降前先减流量，避免过冷。0 档仍有旁通流量。','Tap a dial mark or use 0–6 or the arrow keys. The valve takes ten simulated seconds per step. Higher flow moves more heat and uses more pump power. Reduce it before demand drops. A bypass stays open at zero.'),
   t('空格启停，B 预报建议，F 倍速。X 前进五分钟，Z 回退五分钟并暂停。V 切换镜头，Q 显示流向，H 隐藏界面。结算后可回放，按 A 接管。R 重试。','Space runs or pauses. B shows advice and F changes speed. X advances five minutes. Z rewinds five minutes and pauses. V changes camera, Q shows flow and H hides the display. Replay at the end and press A to take control. R retries.'),
   t('红接头送热液到翼根，蓝接头将冷液送回主干。极限任务中有两块散热板临时隔离，剩余翼面会偏转 4°。热交换取决于核心与散热器温差，辐射功率取决于绝对温度的四次方。','The red supply runs to the wing and the blue return feeds the main line. In Expert, two panels are isolated temporarily and the rest turn by four degrees. Heat transfer depends on the difference between core and radiator temperatures. Radiant power varies with the fourth power of absolute temperature.')
 ]
 function render(){
   const c=u.dawn.thermo,s=c.s,f=cooling(s)
   const {mode,clock:k,core}=s
   const spec=thermalJobs[mode],best=p.loops[mode],done=c.finished,review=!!c.replay
   const start=!review&&!c.play&&k===0
   const when=Math.min(90,f.minute+5)
   const predicted=estimate(s)
   const bad=v=>v<spec.lo||v>spec.hi
   const tip=c.coach?advise(s):null
   const delta=predicted-core
   const stable=percent(stability(s))
   const label=[t('调节阀','Valve'),t('管路','Pipes'),t('全站','Orbit'),t('转轴','Joint')]
   const title=t('热控联调','Coolant loop')
   const alarm=bad(core)?'urgent':bad(predicted)?'caution':''
   const field=(a,b,cls='')=>`<div class="${cls}"><small>${a}</small><strong>${b}</strong></div>`
   const bestButton=best?btn('loopRecord',ico('film')+t('最佳','Best')+' '+percent(best.good/period),'loopBest'):''
   const active=review?t('回放','Replay'):c.play?t('运行','Live'):t('暂停','Paused')
   const next=f.next?pad(f.next[0])+':00　'+f.next[1]+' kW':t('90:00 日出','90:00 Dawn')
   const dials=Array.from({length:7},(_,i)=>btn('loopLevel:'+i,String(i),i===s.set?'chosen':'',
      attr(i===s.set)+' aria-label="'+t('流量 '+i+' 档','Flow '+i)+'"'+(review?' disabled':''))).join('')
   const reminder=s.set===s.valve?review?t('操作回放','Replay'):c.eye?t('调节流量','Set flow'):t('点击表盘调流量','Tap a dial mark'):t('阀门行程','Turning')+' '+n(s.valve)+' → '+s.set
   const hint=tip?t('建议 '+tip.choice+' 档 · ','Try '+tip.choice+' · ')+n(tip.value)+' °C':
     start?t('保持在绿区 ≥ 79%','Stay in band ≥ 79%'):
     core>spec.hi?t('过热 · 提高流量','Hot · raise flow'):core<spec.lo?t('过冷 · 降低流量','Cold · reduce flow'):
       bad(predicted)?(delta>0?t('预计过热 · 升档','Heating · raise flow'):t('预计过冷 · 降档','Cooling · lower flow')):
       t('当前在温区内','Inside band')
   const controls=done?`<div class="loopScore">
         <div>${stars(thermalStars(s))}<b>${stable}</b><span>${thermalStars(s)?t('联调完成','Pass'):t('未达 79%','Below 79%')}</span></div>
         <p>${t('核心温度','Core')}　${n(s.low)}–${n(s.high)} °C · ${s.changes.length}${t(' 次调节',' moves')}</p>
         <p>${t('泵耗电','Pump')}　${n(s.pump/3600)} kWh · ${t('排热','Out')} ${n(s.rejected/3600)} kWh</p></div>
         <div class="loopButtons">${btn('loopReplay',ico('play')+t('回放','Replay'))}${btn('loopReset',t('重试','Retry'))}${btn('loopNext',t('换工况','Switch'),'primary')}</div>`:
     `<div class="loopValve"><span>${reminder}</span> <b>${hint}</b></div>
     <div class="loopLevels">${dials}</div>
     <div class="loopButtons">
       ${btn('loopPlay',ico(c.play?'pause':'play')+(c.play?t('暂停','Pause'):k?t('继续','Play'):t('启动','Start')),'primary',u.ready?'':'disabled')}
       ${btn('loopBack','−5′','','aria-label="'+t('回退五分钟','Rewind five minutes')+'"'+(k?'':' disabled'))}
       ${btn('loopStep','+5′','','aria-label="'+t('推进五分钟','Advance five minutes')+'"')}
       ${btn('loopRate',c.rate+'×','', 'title="'+t('切换时间倍率','Change speed')+'"')}
       ${review?btn('loopTake',t('接管','Take')):btn('loopHint',t('建议','Hint'),c.coach?'coach':'',attr(c.coach))}
     </div>`
   const steps=day=>day?t('日照','Sun'):t('地影','Shade')
   return `<section class="loopUI ${alarm} ${done?'loopSummary':''}">
     <div class="loopTools">
       ${btn('loopExit',ico('back')+t('返回日出','Dawn'))}
       ${btn('loopEye',ico('camera')+'0'+(c.eye+1)+'　'+label[c.eye],'','title="'+t('切换机位 V','Camera V')+'"')}
       ${c.eye===1?btn('loopTrace',t('流向','Flow'),c.trace?'coach':'',attr(c.trace)):''}
       ${ib('loopClean','focus',t('隐藏界面','Hide controls'))}
     </div>
     <div class="loopPanel">
       <div class="loopHead"><h2>${title}</h2>${start?`<div>${[t('标准','Normal'),t('极限','Expert')].map((v,i)=>btn('loopMode:'+i,v,i===mode?'coach':'',attr(i===mode))).join('')}</div>`:
         `<span>${mode?t('极限','Expert'):t('标准','Normal')}　/　${done?t('总结','Debrief'):active}</span>${ib('loopReset','reset',t('重新开始','Retry'))}`}</div>
       <div class="loopBar"><span>${ico(f.sun?'solar':'moon')} ${steps(f.sun)}　${clock(f.minute)} / 90:00</span>
         ${start&&best?bestButton:`<b>${t('合格','In band')}　${k?percent(s.good/k):'—'}</b>`}</div>
       <div class="loopTemps">
       ${field(t('核心','Core')+'　°C',n(core),'loopCore')}
       ${field(done?t('峰值　°C','Peak　°C'):'+'+Math.ceil(when-f.minute)+' min　°C',n(done?s.high:predicted),'loopForecast')}
       ${field(t('散热器','Radiator')+'　°C',n(s.radiator))}
       </div>
       <div class="loopBand"><span>${spec.lo}–${spec.hi} °C</span><span>${t('算力负载','IT load')} ${f.row[1]} kW</span><span>${done?t('任务结束','Complete'):t('下一段','Next')+' '+next}</span></div>
       <div class="loopTrace">${trace(s,predicted,when)}</div>
       <div class="loopStats">
        ${field(t('有效翼面','Panels'),f.row[2]+' / 12',f.row[2]<12?'offline':'')}
        ${field(t('核心产热','Input'),n(f.demand)+' kW')}
        ${field(t('带走热量','Transfer'),n(f.watts)+' kW')}
        ${field(t('净排热','Net out'),n(f.emission-f.absorbed)+' kW')}
       </div>
       ${controls}
       <div class="loopFoot"><span>${mode?t('31–62 分 · 隔离两块翼面','31–62 min · two panels out'):t('55 分 · 进入地影','55 min · Eclipse')}</span><span>◆ 79 / 90 / 97%</span></div>
     </div>
   </section>`
 }
 return {render,help}
}
