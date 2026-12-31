import {btn,ib,ico,pad,number as fmt,signed,stars,formatTime} from './glyph.js'
import {timetable,watchCount,shiftRate,starsAt,sameHull} from './watch.js'
import {day} from './berth.js'
const bay=i=>pad(i+1)
const edge=i=>bay(i)+'–'+bay(i+1)
const disable=n=>n?'disabled':''
const aria=s=>'title="'+s+'" aria-label="'+s+'"'
const percent=r=>(Math.floor(r*10+1e-6)/10).toFixed(1)+'%'
const ratio=x=>Math.min(100,Math.max(0,x*100))
export function watchUI(p,u,t,row){
 const b=p.berth,s=u.build
 const book=()=>p.watches[b.mode]
 const time=a=>t('第 '+bay(Math.floor(a.step/2))+' 圈','ORBIT '+bay(Math.floor(a.step/2)))+'　'+(a.sunny?t('日照','SUN'):t('地影','DARK'))
 function notice(a){
   return [
    t('白昼预充','Charge for eclipse'),
    t('首批夜间推理','Priority inference'),
    t('光伏降额 38%','PV output −38%'),
    t('散热回路 '+bay(a.isolated)+' 隔离','Cooling '+bay(a.isolated)+' offline'),
    t('接口 '+edge(a.stressed)+' 降额','Bus '+edge(a.stressed)+' limited'),
    t('01 舱下传 +8 kW','Downlink 01 · +8 kW')
   ][a.step]
 }
 const note=a=>[
  t('为第一段地影充电。电池接近满电后会限制光伏输出。','Charge storage. The controller curtails power as batteries fill.'),
  t('夜间任务按 1.5 倍计分。下圈光伏降额，给电池留点余量。','Night work is worth 1.5×. Preserve charge for a solar derate next pass.'),
  t('姿态受限，阵列输出降至 62%。白天少算一点，把电留给夜间。','An attitude constraint limits arrays to 62%. Spare energy for night jobs.'),
  t('一对散热板离线。先调低附近的算力舱，再检查跨舱热流。','One radiator pair is offline. Throttle a nearby rack and check the loop.'),
  t('最繁忙的日照电缆限至 52%，跨接线仍可用。下传还需要 8 kW。','The busiest daylight feeder falls to 52%. Its bypass stays up. Reserve 8 kW for downlink.'),
  t('最后一段地影。首端发射机也要供电和散热。','A transmitter at the forward end adds power and heat during this final night.')
 ][a.step]
 function summary(a,m,margin){
   if(a.issue==='solar')return t('光伏不足，降低计算功率。','PV shortfall. Lower compute power.')
   if(a.issue==='thermal')return t('排热不足 '+fmt(a.heat-a.cooling)+' kW，调低一座或多座算力舱。','Short by '+fmt(a.heat-a.cooling)+' kW of cooling. Throttle one or more racks.')
   if(a.issue==='reserve')return t('差 '+fmt(a.shortfall)+' kWh。降档，或撤回上一段为夜间留电。','Need '+fmt(a.shortfall)+' kWh. Throttle down or undo the previous order.')
   if(a.issue==='link'){
     const link=a.links[a.limitAt],heat=link.kind==='heat',limit=heat?link.thermal:link.power
     const flow=heat?link.loop:link.dc
     const side=(flow>0)===heat?bay(a.limitAt):bay(a.limitAt+1)
     return edge(a.limitAt)+(heat?t(' 热流 ',' heat '):t(' 供电 ',' DC '))+fmt(Math.abs(flow))+' / '+fmt(limit)+' kW'+t('。优先调低 '+side+' 侧。','. Ease the '+side+' side first.')
   }
   if(a.sunny){
     const enough=margin>=m.it-1e-6
     return t('按电量估算，下一段地影最多可分配 ','Storage can supply up to ')+fmt(Math.max(0,Math.min(m.it,margin)))+' kW'+
       (enough?t(' 给计算。',' IT tonight.'):t(' 给计算。可先降低日间负载。',' IT tonight. Reduce daytime loads for more.'))
   }
   return a.step===1?t('下圈光伏降额 38%。留出电量可减轻下一班压力。','Solar output falls 38% next orbit. Keep some energy in reserve.'):a.it>=m.it-1e-6?t('已满载，无需升档。夜间任务按 1.5 倍计分。','Full power. Night work earns 1.5×.'):t('夜间任务按 1.5 倍计分。检查余量后可尝试升档。','Night tasks earn 1.5×. Try increasing power if margins permit.')
 }
 const head=(state,metric=state.rate)=>`<div class="shiftHead">
   ${btn('bayBrief','<small>FIRST SHIFT　/　'+bay(b.mode)+'</small><b>'+t('首班值守','First shift')+ico('info')+'</b>','bayChange')}
   <span><small>${t('交付率','SERVICE')}　★ 65%</small><b>${percent(metric)}</b></span></div>`
 const timeline=(w,a)=>`<div class="shiftTime">${Array.from({length:watchCount},(_,i)=>{
   const status=i===a?.step?'on':i<w.state.step?'sent':''
   return '<span class="'+status+'">'+ico(i%2?'moon':'solar')+' '+bay(i)+'</span>'
 }).join('')}</div>`
 const event=a=>`<div class="shiftEvent"><b>${notice(a)}</b><span>${a.duration} min　×${a.weight}</span></div>`
 const diagnostics=(a,m,energy=a.end)=>`<div class="bayRead shiftRead">
    ${row(a===s.watch?.action?t('余电 / 保护线','Charge / reserve'):t('段末 / 保护线','End / reserve'),fmt(energy)+' / '+m.reserve+' kWh',energy>=m.reserve-1e-6)}
    ${row(t('负载 / 排热余量','IT / heat margin'),fmt(a.it)+' / '+signed(a.cooling-a.heat)+' kW',a.cooling>=a.heat-1e-6)}
    ${btn('bayPanel','<span>'+ico('link')+t('接口检查','Inspect')+'</span><span>'+edge(a.limitAt)+'　'+Math.round(a.worst*100)+'% '+ico('next')+'</span>','shiftJoint '+(a.worst>1.0000001?'bad':''))}
  </div>`
 const controls=(m,w)=>`<div class="shiftRows">${w.slots.map((slot,j)=>{
    const level=book().draft[j]
    const selected=slot===b.selected
    const name=t('算力舱 ','Compute ')+bay(slot)
    return `<div class="shiftRow ${selected?'selected':''}">
    ${btn('bayFocus:'+slot,ico('ai')+bay(slot),'rackLabel',aria(name)+' aria-pressed="'+selected+'"')}
    ${[0,1,2,3,4].map(n=>btn('bayLoad:'+(j*5+n),n*25+'<small>%</small>',n===level?'engaged':'',aria(name+' · '+n*25+'% · '+fmt(n*m.c.kw/4)+' kW')+' aria-pressed="'+(n===level)+'"')).join('')}</div>`
  }).join('')}</div>`
 const back=()=>btn('bayStopShift',ico('back')+t('船坞','Dock'),'secondary')
 const undo=w=>btn('bayBackstep',ico('undo'),'secondary',aria(t('撤回上一段','Undo last order'))+' '+disable(!w.state.step))
 function panel(m){
   const w=s.watch,state=w.state
   const a=w.action??state.ahead
   if(!a){
     const best=book().best
     const hint=state.stars===3?t('六段任务全部完成。首班记录已保存。','All six orders delivered. Your duty log is saved.'):
       t('可撤回指令，或调整舱位与跨接线后再试。','Rewind a command, reposition a rack or try a bypass.')
     return head(state)+timeline(w)+`<div class="bayAward">${stars(state.stars)} <b>${state.stars?t('交班完成','Shift complete'):t('交付率不足','Service below target')}</b></div>
       <div class="bayRead">${row(t('计算耗电','IT energy'),fmt(state.work)+' kWh')}${row(t('电池结余','Remaining'),fmt(state.energy)+' kWh')}
         ${row(t('委托最佳','Job record'),percent(best?.rate??0),true)}</div>
       <div class="bayTip">${hint}</div>
       <div class="bayPair">${btn('bayBrief',ico('sheet')+t('值守记录','Duty log'),'secondary')}${btn('bayFilm',ico('film')+t('本站日出','Sunrise'),'primary')}</div>
       <div class="bayControls shiftBottom">${back()}${undo(w)}${btn('bayRetryShift',t('再次值守','Retry')+ico('reset'),'secondary')}</div>`
   }
   if(w.action){
     const f=w.part,e=a.start+(a.end-a.start)*f
     return head(state,state.rate-shiftRate(m,a.service)*(1-f))+timeline(w,a)+event(a)+
       `<div class="bayTrial"><span>${ico(a.sunny?'solar':'moon')}${time(a)}</span><strong>${formatTime((a.sunny?0:day)+f*a.duration)}</strong>
       <div><i style="width:${ratio(f)}%"></i></div><small>${a.orders.map((x,i)=>bay(w.slots[i])+' · '+x*25+'%').join('　　 ')}</small></div>
       ${diagnostics(a,m,e)}
       <div class="bayTip">${note(a)}</div>
       <div class="bayPair">${btn('bayHold',ico(w.play?'pause':'play')+(w.play?t('暂停','Pause'):t('继续','Resume')),'secondary')}${btn('baySkip',t('跳过演示','Skip')+ico('next'),'secondary')}</div>`
   }
   return head(state)+timeline(w,a)+event(a)+controls(m,w)+diagnostics(a,m)+
     `<div class="bayTip shiftTip ${a.valid?'':'bad'}" role="status" aria-live="polite">${summary(a,m,state.margin)}</div>
      <div class="bayControls shiftBottom">${back()}${undo(w)}${btn('bayRun',t('执行 ','Send ')+'+'+percent(shiftRate(m,a.service))+ico('next'),'primary',disable(!a.valid))}</div>`
 }

 const headings=()=>({bayBrief:t('值守手册','Duty log'),bayCircuits:t('本段管线','Active joints'),baySwitch:t('更换值守站','Change station')})
 const launch=m=>{
    const old=book()
    if(!sameHull(old?.design,m.design))return t('首班值守','First shift')
    if(old.orders.length===watchCount)return t('交班记录','Duty results')
    return old.orders.length?t('继续值守','Resume duty'):t('首班值守','First shift')
 }
 const canPlay=m=>m.valid&&(sameHull(book()?.design,m.design)||sameHull(b.best[b.mode],m.design))
 const help=()=>t('首班值守持续三圈。每段单独调节各舱算力，保护电池和管线。地影任务按 1.5 倍计分。按 B 查看预报，方向键调档，空格执行，Z 撤回，Enter 跳过演示。','Operate for three orbits. Set each rack independently and protect the reserve. Night work earns 1.5×. B opens forecasts. Arrows set power. Space sends an order. Z rewinds. Enter skips playback.')
 function modal(key,m){
   const w=s.watch
   if(key==='baySwitch')return `<p>${t('这份委托还有未完成的值守记录。换站会重开这一班，保留历史最佳。','This job has a shift in progress. Changing stations starts a new shift and keeps your best result.')}</p>
     <div class="bayPair">${btn('close',t('取消','Cancel'),'secondary')}${btn('bayReplace',t('换站值守','Change station'),'primary')}</div>`
   if(!w)return ''
   const state=w.state,a=w.action??state.ahead
   if(key==='bayBrief'){
     return `<div class="shiftLog">
       <p>${help()}</p>
       <div class="shiftTargets">${starsAt.map((x,i)=>'<span>'+'★'.repeat(i+1)+' '+x+'%</span>').join('')}</div>
       ${Array.from({length:watchCount},(_,i)=>{
         const e=timetable(m,i),r=state.log[i]
         return '<div class="shiftEntry '+(i===a?.step?'now':'')+'"><b>'+ico(e.sunny?'solar':'moon')+bay(i)+' · '+notice(e)+'<em>'+(r?'+'+percent(shiftRate(m,r.service)):e.duration+' min')+'</em></b><small>'+
           (r?w.slots.map((s,k)=>bay(s)+' / '+r.orders[k]*25+'%').join('　')+'　→ '+fmt(r.end)+' kWh':note(e))+'</small></div>'
       }).join('')}
       <p>${t('交付率按加权计算耗电占满载的比例计分。电池承接整轨验收时的日出余量，昼夜充放电效率各为 95%。流向图上，绿色短灯每格代表 25% 负载。','Service is weighted IT energy as a share of full load. Storage carries over from the commissioning dawn. Charge and discharge are each 95% efficient. Green segments on the rack show 25% steps.')}</p>
       ${btn('close',t('返回值守','Return')+ico('next'),'primary')}</div>`
   }
   if(key!=='bayCircuits'||!a)return ''
   const number=(n,lim)=>'<span class="'+(Math.abs(n)>lim+1e-6?'bad':'')+'">'+signed(n)+'</span>'
   return `<div class="bayInspect">${event(a)}
     <div class="bayRead">${row(t('初始 / 预计','Start / end'),fmt(a.start)+' / '+fmt(a.end)+' kWh',a.end>=m.reserve-1e-6)}
       ${row(t('光伏上限 / 用电','PV limit / load'),fmt(a.production)+' / '+fmt(a.demand)+' kW')}
       ${a.sunny?row(t('充电指令 / 上限','Charge / possible'),fmt(a.charge)+' / '+fmt(a.dcMax)+' kW')+row(t('线路允许充电','Feasible DC charge'),a.lower>a.upper+1e-7||a.links.some(e=>Math.abs(e.dc)>e.power+1e-6)?t('不可行','Unavailable'):fmt(a.lower)+' – '+fmt(Math.max(0,a.upper))+' kW',a.lower<=a.upper+1e-7&&!a.links.some(e=>Math.abs(e.dc)>e.power+1e-6)):row(t('夜间放电','Night supply'),fmt(a.demand)+' kW')}
       ${row(t('发热 / 散热','Heat / cooling'),fmt(a.heat)+' / '+fmt(a.cooling)+' kW',a.heat<=a.cooling+1e-6)}</div>
     <div class="bayInspectRow headings"><b>kW</b><b>${t('电力','DC')}</b><b>${t('限值','Limit')}</b><b>${t('热流','Heat')}</b><b>${t('限值','Limit')}</b></div>
     ${a.links.map((e,i)=>`<div class="bayInspectRow"><b>${edge(i)}</b>${number(e.dc,e.power)}<span>${fmt(e.power)}</span>${number(e.loop,e.thermal)}<span>${fmt(e.thermal)}</span></div>`).join('')}
     <p>${t('正值流向 07，负值流向 01。日间充电功率受六段电缆共同限制。','Positive flows toward 07. Negative flows toward 01. All six DC joints constrain charging.')}</p>
     <div class="bayPair">${btn('bayLines',ico('link')+(s.showLines?t('隐藏流向','Hide flow'):t('显示流向','Show flow')),'secondary')}${btn('close',t('返回值守','Return')+ico('check'),'primary')}</div></div>`
 }
 return {panel,headings,modal,launch,canPlay,help}
}
