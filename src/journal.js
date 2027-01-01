// One index for the whole flight. Scores are read directly from the
// campaign, accepted designs and replayed logs, never saved a second time.
import {btn,ib,ico,pad,stars} from './glyph.js'
import {blueprints} from './flight.js'
import {contracts,balance,sumMass} from './berth.js'
import {routes,threshold} from './dispatch.js'
import {starsFor,replayCold,contracts as service} from './cold.js'
import {plans as primePlans} from './prime.js'
import {plans as trimPlans} from './trim.js'
import {plans as checks} from './zero.js'
import {relayNames} from './crosslink.js'
import {steps as relaySteps} from './cross-track.js'
import {modes as windows} from './downlink.js'
import {endTime} from './passes.js'
import {jobs as mapTasks} from './survey.js'
import {assignments} from './blanket.js'
import {period,thermalJobs} from './thermostat.js'
import {pilots} from './mote.js'
import {startModes} from './blackstart.js'
import {handoff} from './handoff.js'

export const groupNames=t=>[t('主线任务','Flight'),t('日出作业','Service'),t('船坞建造','Build'),t('运营值守','Dispatch')]
export const berthNames=t=>[t('潮汐预报','Tide watch'),t('山火监测','Fire watch'),t('高密度推理','Dense inference'),t('双路失效','Two outages')]
export const dispatchNames=t=>[t('沿岸急报','Tidal watch'),t('极夜航路','Polar night'),t('越洋接力','Ocean relay')]
export const serviceNames=t=>[t('沿岸制图','Coast'),t('风暴接力','Storm'),t('三层轮修','Reserve')]
export const tabRoutes=['#missions','#service','#build','#dispatch']
export const inLog=h=>tabRoutes.indexOf(h)
export function indexOfWork(p,t,{title,brief,glyphs,jobs}){
 const story=title(),desc=brief(),names=jobs()
 const hulls=berthNames(t),fleet=dispatchNames(t),cold=serviceNames(t)
 const groups=groupNames(t).map((name,i)=>({name,serial:['FLIGHT','FIRST LIGHT','YARD','NETWORK'][i],rows:[]}))
 const tab=(page,group,art,key,icon,name,metric,description,awards,more={})=>{
   groups[page].rows.push({group,art,key,icon,name,metric,description,awards,...more})
 }
 const normal=t('标准','Standard'),hard=t('极限','Expert')
 const sub=(base,i)=>base+' · '+(i?hard:normal)
 const storyIDs=['AURORA','CONTACT','ARRAYS','CARGO','UMBRA','RELAY']
 const more=[t('节流与分离','Throttle and separation'),t('姿控与接触','Approach and capture'),t('追日与散热','Tracking and heat'),t('机械臂与载荷','Arm and payload'),t('供电与下传','Power and downlink'),t('补给与链路','Supply and routing')]
 story.forEach((name,i)=>{
   const active=p.active&&i===p.cursor
   tab(0,storyIDs[i],['launch','contact','solar','grapple','orbit17S','fleet'][i],'level:'+i,glyphs[i],name,
     more[i],desc[i],p.marks[i],{active})
 })
 startModes.forEach(({target},i)=>tab(1,'BOOT',['firstRay','halfSun'][i],'dispatchBoot:'+i,'power',sub(t('日出复电','Dark start'),i),
    '30 s · '+target+' kJ',t('在第一线阳光到来前启动冷却和翼面。算完洪水图，给下传留出三秒。','Prime the pumps and deploy the wings. Process the flood map and leave three seconds for delivery.'),p.restarts[i]))
 for(const i of [0,1]){
   const h=handoff(i)
   tab(1,'OPTICS',['network','copper'][i],'dispatchBeam:'+i,'laser',sub(t('双镜接力','Optical relay'),i),
    h.total+' × '+h.duration+' s',t('两台光终端轮流追踪移动信标。捕获稳定后，在绿色窗口内交接。','Alternate two optical terminals. Track each beacon and hand over within the green window.'),p.handoffs[i])
 }
 pilots.forEach(({seconds,fuel},i)=>tab(1,'MOTE',['mote','deck'][i],'dispatchMote:'+i,'arm',sub(t('米墨巡检','MIMO inspection'),i),
   seconds+' s · '+fuel+' m/s',t('驾驶米墨飞到右舷的 02、04 和 06 号接口。固定、转动并复核，回位后计数。','Brake early at ports 02, 04 and 06. MIMO must anchor, turn, check and return for credit.'),p.patrols[i],
   {note:p.traces[i]?t('可回放','Replay'):''}))
 service.forEach(({par,foil},i)=>{
    const log=p.service[i],running=log.play.length>0&&replayCold(i,log.play).phase!=='done'
    tab(1,'CORE 03',['rack','chips','side'][i],'dispatchRack:'+i,'chip',cold[i],t('带载检修','Service')+' · '+par+t(' 步',' moves'),
      t('保持全部任务在线。依次清空 '+foil.map(n=>pad(n+1)).join('、')+' 层，找出热阻超限的冷板。','Keep every job online. Evacuate '+foil.map(n=>pad(n+1)).join(' → ')+' and inspect the cold plates.'),
      log.best?starsFor(replayCold(i,log.best)):0,{active:running})
 })
 thermalJobs.forEach(({lo,hi},i)=>{
   const log=p.loops[i]
   tab(1,'THERMAL',['regulator','fluid'][i],'dispatchLoop:'+i,'thermal',sub(t('热控联调','Coolant loop'),i),
      '90 min · '+lo+'–'+hi+' °C',i?t('两块散热板将离线。观察温度预测，提前调节阀门，让算力舱平稳渡过地影。','Two panels will drop out. Read ahead and regulate the valve to keep the core stable through eclipse.'):
        t('负载将多次变化。点击拨盘，调节冷却液流量，让核心在温区内保持至少 79% 的时间。','Use the dial to track changes in power. Keep the core within its target band for at least 79% of the orbit.'),
      log?.stars??0,{note:log?(100*log.good/period).toFixed(1)+'%':''})
 })
 assignments.forEach(({deadline,cap},i)=>{
   const log=p.sails[i]
   tab(1,'PV 01 / 02',['sail','windings'][i],'dispatchSail:'+i,'solar',sub(t('卷轴制动','Roll-out'),i),
      '18.2 m · '+deadline+' s',t('释放卷起的光伏毯。提前制动，保护橙色标记的连接片。末速不高于 '+cap+' m/s。','Release the rolled blanket. Brake early at the amber joints. Lock at or below '+cap+' m/s.'),
      log?.stars??0,{note:log?log.time.toFixed(1)+' s':''})
 })
 mapTasks.forEach(({name,rows,seconds},i)=>{
   const {draft,best}=p.surveys[i]
   tab(1,'TIDE / 35',['imager','delta','optic'][i],'dispatchSurvey:'+i,'camera',t(...name),
      rows.length+t(' 个目标',' targets')+' · '+seconds+' s',t('从短暂的云隙中拼出澜湾地图。先转向，等目标露出，选择快拍或精拍。离开前处理完的图块才计分。','Map Lan Bay through gaps in the clouds. Choose a target, wait for a clear view and select a short or fine exposure. Finish processing before the pass ends.'),
      best?.stars??0,{note:best?best.score+' / '+(2*rows.length):'',active:!!draft})
 })
 primePlans.forEach(({name,seconds,limit},i)=>{
    const {draft,best}=p.prime[i]
    tab(1,'PRIME / 07',['detent','dual','prime'][i],'dispatchPrime:'+i,'rotate',t('带载检修 · ','Service · ')+t(...name),
       limit+' °C · '+seconds+' s',
       t('回收冷却液，复位卡锁，恢复管压。把停点扣在绿带中间。调节计算负载，避免支路过热。','Recover the coolant, reseat the couplings and restore pressure. Stop in the middle of each green band. Vary compute load to avoid a thermal trip.'),
       best?.stars??0,{note:best?best.time.toFixed(2)+' s':'',active:!!draft})
 })
 trimPlans.forEach(({name,seconds,tank},i)=>{
    const {draft,best}=p.trim[i]
    tab(1,'TRIM / 35',['tern','boresight','brake'][i],'dispatchTrim:'+i,'focus',t('手飞 · ','Pilot · ')+t(...name),
       tank.toFixed(2)+' m/s · '+seconds+' s',
       t('手动控制燕鸥号。预测点进入中心圈时消漂，余距进入绿色区间时制动。可回退五秒重试。','Pilot Tern. Null the drift when the predicted stop reaches centre. Brake inside the green distance band. Rewind five seconds to retry.'),
       best?.stars??0,{note:best?(best.offset*100).toFixed(1)+' cm':'',active:!!draft})
 })
 checks.forEach(({name,indices,seconds,band},i)=>{
    const {draft,best}=p.zero[i]
    tab(1,'VERNIER',['vernier','reader','rollers'][i],'dispatchZero:'+i,'rotate',t(...name),
       '±'+band+t(' 格',' div')+' · '+seconds+' s',
       t('按顺序捕捉 '+indices.length+' 个轴承刻度。青线进入橙框时制动，停车后微调。留意制动负荷。','Capture '+indices.length+' bearing positions. Brake when cyan enters orange. Jog at rest and watch brake heat.'),
       best?.stars??0,{note:best?best.time.toFixed(1)+' s':'',active:!!draft})
 })
 contracts.forEach((c,i)=>{
   const record=p.berth.best[i]
   tab(2,'DRY DOCK',['shipyard','tug','custom','thermal'][i],'berth:'+i,'yard',hulls[i],
    c.kw*c.need+' kW · ≤ '+c.max+' t',t('在七个舱位间分配电力、冷却与算力。验收时不能有任何一处接口超载。','Build a seven-bay station. Keep every power and cooling joint within limits through its proving orbit.')+
      (i===3?t('04 号光伏和 02 号散热器失效。',' PV 04 and radiator 02 are out.'):''),
    record?balance(i,record).stars:0,{note:record?sumMass(record)+' t':''})
 })
 blueprints.forEach(([,work,heat,storage,mass],i)=>tab(2,'FREE BUILD',['airlock','compute','afterglow','collar','wide'][i],'dispatchBuild:'+i,'station',names[i],
    t('自由建造','Free build')+' · '+mass+' t',t('调整翼面数量和三件设备。交付至少 '+work+' kWh 计算用能，留下 '+heat+' kW 排热和 '+storage+' kWh 电量。','Fit three slots and size both wings. Deliver '+work+' kWh of IT work. Keep '+heat+' kW of cooling and '+storage+' kWh in reserve.'),
    null,{cert:p.yard.finished.includes(i)}))
 contracts.forEach((c,i)=>{
    const watch=p.watches[i],log=watch?.best,unlocked=!!(p.berth.best[i]||watch)
    const progress=watch?.orders.length??0
    tab(3,'FIRST SHIFT',['pass0bay55','pass1rail12','pass2overview73','pass3bay55'][i],'dispatchShift:'+i,'orbit',hulls[i],
     t('首班值守','First shift')+' · '+(unlocked?progress+' / 6':t('先造站','Build first')),
     unlocked?t('使用验收过的设计，连续调度三圈。白昼储能，地影任务可获得额外分数。','Dispatch your commissioned design for three orbits. Store power in daylight. Night operations earn a premium.'):
        t('先完成同名船坞委托。点击进入建造，验收后可直接接班。','Commission this hull in the shipyard first. Select to build and then start the first shift.'),
     log?.stars??0,{active:progress>0&&progress<6,locked:!unlocked,note:log?log.rate.toFixed(1)+'%':''})
 })
 routes.forEach((r,i)=>{
    const s=p.shifts[i],best=p.best[i]
    tab(3,'FLEET',['orbits','fleet2','fleet8'][i],'campaign:'+i,'link',fleet[i],
      t('星座','Fleet')+' · '+r.turns+t(' 圈',' orbits'),
      t('调度三个观测区，在 '+r.turns+' 圈内交付 '+threshold(i)+' / '+r.requests+' 批。达到 '+threshold(i,2)+' 批得三星。','Balance three sectors. Deliver '+threshold(i)+' / '+r.requests+' batches in '+r.turns+' orbits. Deliver '+threshold(i,2)+' for three stars.'),
      [0,1,2].filter(n=>best>=threshold(i,n)).length,{active:!!s&&s.turn<r.turns,note:best?String(best):''})
 })
 windows.forEach(({name,base},i)=>{
    const {draft,best}=p.links[i]
    tab(3,'ECHO / 01',['receiver','telemetry','nightshift'][i],'dispatchLink:'+i,'laser',t(...name),
      base.length+t(' 颗卫星',' passes')+' · '+endTime(i)+' s',
      t('控制山顶望远镜接收轨道数据。提前转向，在云隙中快传，衰减时切回稳传或短时补偿。','Slew a summit telescope between passes. Go fast under clear skies, then code for reliability or boost during a fade.'),
      best?.stars??0,{note:best?best.total+t(' 块',' tiles'):'',active:!!draft})
 })
 relayNames.forEach((name,i)=>{
    const {draft,best}=p.relays[i],chain=p.links[i].chain
    const medal=chain?Math.min(chain.stars,chain.survey.stars,chain.relay.stars):0
    tab(3,'TANGENT',['crosslink','intercept','azimuth'][i],'dispatchRelay:'+i,'laser',t(...name),
      relaySteps[i]+t(' 段',' slots')+' × 12 s',
      t('用两座转台在轨分发图块。先选发送目标，再让备用镜对准下一颗中继星。达到库存要求后交给回声站。','Send tiles from the orbital platform. Aim the spare telescope at the next relay and take the completed manifest to Echo.'),
      best?.stars??0,{note:medal?t('三段 ','Chain ')+medal+'/3':best?best.total+t(' 块',' tiles'):'',active:!!draft})
 })
 for(const group of groups)group.done=group.rows.filter(a=>a.cert||a.awards>0).length
 const rows=groups.flatMap(g=>g.rows)
 return {groups,done:groups.reduce((v,g)=>v+g.done,0),total:rows.length,stars:rows.reduce((v,r)=>v+(r.awards||0),0),max:rows.filter(r=>r.awards!==null).length*3}
}

const imgSrc=name=>window.orbitAssets?.['journal/'+name]||'./journal/'+name+'.jpg'
export function missionDesk(p,u,t,shared){
 let cache=null
 const covers=(index)=>{
   const group=cache?.groups[u.logPage]
   const r=group?.rows[index]
   if(!r)return ''
   return `<figure><img alt="" draggable="false" src="${imgSrc(r.art)}">
     <figcaption>${r.group}　/　${pad(index+1)}</figcaption></figure>
     <div class="logBrief"><h2>${r.name}</h2><p>${r.description}</p></div>`
 }
 function render(){
   cache=indexOfWork(p,t,shared)
   const {groups,stars:count,max,done,total}=cache,page=u.logPage,group=groups[page]
   const best=group.rows.findIndex(r=>r.active)
   const index=best!==-1?best:Math.max(0,group.rows.findIndex(r=>!r.cert&&!r.awards&&!r.locked))
   const links=[
     [['preview','film',t('任务预演','Preview')+'　01:15'],['lab','lab',t('经典挑战','Classic')]],
     [['sunrise','solar',t('轨道日出','Orbital dawn')],['logFilm','film',t('电影运镜','Play film')]],
     [['berth','yard',t('轨道船坞','Shipyard')],['yard','station',t('自由建造','Free build')]],
     [['opsList','link',t('星座运营','Fleet operations')],['berth','yard',t('轨道船坞','Shipyard')]]
   ][page]
   const nav=groups.map((g,n)=>btn('logPage:'+n,`<span>${g.name}</span><small>${pad(g.done)} / ${pad(g.rows.length)}</small>`,
     n===page?'current':'',`aria-pressed="${n===page}"`)).join('')
   const records=group.rows.map((r,i)=>{
      const awarded=r.awards!==null?stars(r.awards):ico(r.cert?'check':'station')
      const status=r.locked?t('未解锁','Locked'):r.awards!==null?t(r.awards+' / 3 星',r.awards+' of 3 stars'):r.cert?t('已验收','Certified'):t('待验收','Not certified')
      const note=r.active?t('继续','Resume'):r.note||''
      return btn(r.key,`<small class="logNo">${pad(i+1)}</small>${ico(r.icon)}<span class="logName"><b>${r.name}</b><small>${r.metric}</small></span>
        <em class="logNote">${note}</em><span class="logGrade">${r.locked?ico('lock'):awarded}</span>${ico('next')}`,
        'logRecord'+(i===index?' viewing':''),`data-row="${i}" aria-label="${r.name} · ${r.metric}${note?' · '+note:''} · ${status}"`)
   }).join('')
   return `<section class="ledger">
     <div class="logNav" role="group" aria-label="${t('任务分组','Categories')}">${nav}${ib('close','close',t('关闭','Close'),'logClose')}</div>
     <div class="logSpread">
       <div class="logPaper"><div class="logCover" id="logCover" data-row="${index}">${covers(index)}</div>
         <div class="logLinks">${links.map(([action,icon,text])=>btn(action,ico(icon)+text,'',u.ready?'':'disabled')).join('')}</div>
       </div>
       <div class="logList" id="logList">${records}</div>
     </div>
     <div class="logProgress">
       <span>${ico('check')} ${t('已完成','Completed')} <b>${pad(done)} / ${total}</b></span>
       <div><i style="width:${done/total*100}%"></i></div>
       <span>${ico('trophy')} ${t('勋章','Medals')} <b>${pad(count)} / ${max}</b></span>
     </div>
   </section>`
 }
 return {render,covers,summary:other=>indexOfWork(other,t,shared)}
}
