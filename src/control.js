import {dispatchNames} from './journal.js'
import {btn,ib,ico,pad,number as num,stars} from './glyph.js'
import {routes,incident,plan,price,threshold,zones,sectors,starsEarned,stationSpec,budgetAt,availableRelays,sameKit} from './dispatch.js'
import {sites,designStats} from './flight.js'

export function operations(p,u,t,w){
 const {primary,small,hint,metric,multi,names,jobs}=w
 const titles=()=>dispatchNames(t)
 const summary=()=>[
   t('洪水正在向下游推进。每圈处理新图块，及时传回临岸城市。','An advancing flood puts coastal cities at risk. Process each new pass before the images go stale.'),
   t('极地船队进入浮冰区。多条中继会停机，提前铺设备份路径。','Ice closes around a polar convoy. Add backup paths before the optical links go dark.'),
   t('风暴迫使航班改道。东区急需图块，同时三处机组轮流限电。','Air corridors close ahead of a storm. Eastern demand surges as three stations lose power in turn.')
 ]
 const sectorNames=()=>[t('北区','North'),t('南区','South'),t('东区','East')]
 const allKits=()=>({...names(),'':t('标准机组','Stock')})
 const designName=k=>typeof k==='object'?jobs()[k.contract]:allKits()[k]
 const details=()=>({
    solar:t('发电提高 25.2 kW','Solar +25.2 kW'),
    cell:t('电池扩容 36 kWh，带电 32 kWh','Capacity +36 kWh with 32 kWh onboard'),
    cool:t('排热提高 32 kW','Heat rejection +32 kW'),
    ai:t('新增 20 kW 算力和 18 kWh 储能','IT +20 kW and storage +18 kWh')
 })
 const active=()=>p.shifts[u.mode]
 const next=(ev)=>{
   if(!ev)return t('最后一圈，积压图块将失效','Final pass. Clear the backlog.')
   const k=sectors[ev.key]
   return ({clear:t('日照正常，链路畅通','Clear skies · all links up'),
     dim:t('全网发电降低 22%','Solar yield −22% across all sectors'),
     break:t(`${ev.key} 光链路中断`,`${ev.key} cross-link offline`),
     heat:t(`${k} 区隔离四块散热板`,`${k} loses four radiators`),
     shade:t(`${k} 区发电降低 44%`,`${k} solar yield −44%`),
     ground:t('地面接收上限 10 块','Ground station limited to 10 tiles')})[ev.type]
 }
 const enable=value=>value?'':'disabled'
 const action=(go,icon,title,copy,tag='',enabled=true,cls='')=>btn(go,ico(icon)+`<span>${title}<small>${copy}</small></span>`+tag,'choice '+cls,enable(enabled))
 const cost=n=>`<em>−${n}</em>`
 const chips=(s)=>`<span class="supply">${ico('yard')}${s.supply} ${t('补给','SUPPLY')}</span>`
 function campaigns(){
   return `<div class="pref"><p>${p.archive?t('新值班任务将沿用你最后一次上线的星座。','New shifts use your last activated constellation.'):t('使用七站训练网。完成第六关后，新任务会沿用你建造的星座。','Train on seven stations. Finish Mission 06 to use your own network on new shifts.')}</p>
     <div class="chapterList">${routes.map((m,i)=>{
       const s=p.shifts[i],rec=p.best[i]
       const label=s&&s.turn<m.turns?t(`续玩 ${pad(s.turn+1)} / ${pad(m.turns)}`,`Resume ${pad(s.turn+1)} / ${pad(m.turns)}`):t(`${m.turns} 圈`,`${m.turns} orbits`)
       const record=rec?t(`　最佳 ${rec}`,`　Best ${rec}`):''
       return btn('campaign:'+i,`<em>${pad(i+1)}</em><span>${titles()[i]}<small>${label} · ${t('目标','Target')} ${threshold(i)} / ${m.requests}${record}</small></span>${stars([0,1,2].filter(j=>rec>=threshold(i,j)).length)}${ico('next')}`,'choice')
     }).join('')}</div></div>`
 }
 function briefing(){
    const mode=u.pickMode,record=p.shifts[mode],m=routes[mode]
    const live=record&&record.turn<m.turns
    return `<div class="pref">
     <div><small class="hot">DISPATCH　/　${pad(mode+1)}</small><h2>${titles()[mode]}</h2></div>
     <p>${summary()[mode]}</p>
     <div class="read">${metric(t('轨道圈数','Orbits'),m.turns+' × 90 min')}${metric(t('目标图块','Delivery target'),threshold(mode)+' / '+m.requests)}
      ${metric(t('三星目标','Three stars'),threshold(mode,2))}</div>
     <p>${t('按 ＋ 和 − 分配三区算力，或先试均衡调度。图块只保留两圈。点地球上的空节点建中继，点 C、E、H 改装计算站。','Set tile counts with + and −, or try Balance. Tiles last two orbits. Select an empty node to add a relay or C, E and H to refit a station.')}</p>
     ${primary(live?'resumeOps':'newOps',live?t('继续值班','Resume shift'):t('开始值班','Begin shift'),'link')}
     <div class="linear">${btn('opsList',ico('back')+t('任务列表','Scenarios'),'linkBtn')}${live?btn('confirmOps',t('重新开始','Restart'),'linkBtn'):''}</div></div>`
 }
 function labels(){
   const s=active()
   if(!s||u.station!==-1)return ''
   const available=availableRelays(s).map(v=>v.i)
   const ev=incident(s)
   return sites.map(([code,,,,zone],i)=>{
     const back=zone>0&&s.queue[zone-1]>0
     const selected=available.includes(i)
     const text=zone?code+' '+s.orders[zone-1]:selected?'+ '+code:code
     const role=zone?t('改装计算站','Refit station'):selected?t('建造中继','Deploy relay'):t('查看链路','Inspect relay')
     const cls=(back?' urgent':'')+(ev?.edge.includes(i)?' trouble':'')
     return btn('opsNode:'+i,text,`buoy ${zone?'target':''} ${s.grid.built.includes(i)?'built':selected?'possible':''}${cls}`,`id="site${i}" aria-label="${role} ${code}" ${enable(!u.transfer)}`)
   }).join('')
 }
 function station(){
   const s=active(),i=u.station
   const k=s.kits[i],spec=stationSpec(s,i)
   const b=budgetAt(s,i,s.orders[i])
   return `<div class="contract">${small('STATION　/　'+sectors[i])}${chips(s)}</div>
    <h2>${sectorNames()[i]} · ${designName(k)}</h2>
    <div class="read">
    ${metric(t('本圈发电','Solar yield'),num(b.sun)+' kW')}
    ${metric(t('可用排热','Heat rejection'),num(b.rejected)+' kW')}
    ${metric(t('计算功率上限','IT limit'),spec.cpu+' kW')}
    ${metric(t('储能','Battery'),num(s.energy[i])+' / '+spec.cap+' kWh')}</div>
    <div class="kitList opsKits">${['solar','cool','cell','ai'].map(type=>action('refit:'+type,type,names()[type],details()[type],type===k?ico('check'):cost(price(type)),type!==k&&s.supply>=price(type),type===k?'on':'')).join('')}</div>
    ${hint(t('一次安装一种增配。更换时旧设备不退补给。','Choose one retrofit. Replaced equipment is not refunded.'))}
    <div class="linear">${ib('certified','yard',t('派遣已验收的计算站','Transfer a certified station'),'secondary')}${primary('returnGrid',t('返回星座','Back to network'),'map')}</div>`
 }
 function allocation(){
   const s=active(),a=plan(s)
   if(!a)return result()
   const turn=pad(s.turn+1)+' / '+pad(routes[s.mode].turns)
   const issue=!a.valid?a.path.requested>a.path.terminal?t('地面接收已满，减少本圈图块。','Ground limit. Reduce the total.'):
     t(`链路少 ${a.path.requested-a.path.delivered} 块容量。加中继或点均衡。`,`Short by ${a.path.requested-a.path.delivered}. Add a relay or tap Balance.`):
     a.lost?t(`本圈将过期 ${a.lost} 块。优先处理橙色积压。`,`${a.lost} will expire. Prioritize amber queues.`):
     s.turn===0?t('调整三区图块数。点区域改装，点地球上的 ＋ 建造中继。','Schedule tiles. Tap a sector to refit or + on Earth to add a relay.'):
     t('下圈 · ','Next · ')+next(incident(s,s.turn+1))
   return `<div class="contract">${btn('log',t('第 ','ORBIT ')+turn+t(' 圈','')+ico('next'),'linkBtn')}${chips(s)}</div>
    <div class="dispatchHead"><h2>${titles()[s.mode]}</h2><strong>${s.sent} <i>/ ${threshold(s.mode)}</i></strong></div>
    <div class="dispatchBar"><b style="width:${Math.min(100,s.sent/threshold(s.mode)*100)}%"></b><i style="width:${Math.min(100,(s.sent+a.moved)/threshold(s.mode)*100)}%"></i></div>
    ${btn('log',ico(a.ev.type==='break'?'laser':a.ev.type==='heat'?'thermal':a.ev.type==='clear'?'solar':'moon')+`<span>${next(a.ev)}</span>`+ico('next'),'forecast '+(a.ev.type!=='clear'?'hot':''))}
    <div class="sectorRows">
    ${zones.map((v,i)=>{
      const qty=s.orders[i],low=qty===a.allowed[i]&&qty<a.need[i]
      const why=low?budgetAt(s,i,qty+1).reason:''
      const text=why?{heat:t('散热受限','Heat limit'),power:t('储能受限','Power limit'),cpu:t('算力受限','CPU limit')}[why]:
        t('日出 ','Dawn ')+Math.floor(a.local[i].dawn)+' kWh'
      const left=btn('opsNode:'+v,`<i>${sectors[i]}</i><span>${sectorNames()[i]}${s.queue[i]?` <em>+${s.queue[i]}</em>`:''}<small class="${low?'hot':''}">${text}</small></span>`,'sectorTag',`aria-label="${t('改装','Refit')} ${sectors[i]}"`)
      const control=(direction,icon,label,on)=>btn(direction+':'+i,ico(icon),'ib',`aria-label="${label} ${sectors[i]}" ${enable(on&&!u.transfer)}`)
      return `<div class="sector ${s.queue[i]?'pending':''}">${left}${control('less','minus',t('减少','Less'),qty>0)}<div class="quota ${a.path.missing[i]?'bad':''}">${qty}<small>/ ${a.need[i]}</small></div>${control('more','plus',t('增加','More'),qty<a.allowed[i])}</div>`
    }).join('')}</div>
    <div class="linear flowLine">${btn('relays',ico('link')+t('中继站','Relays')+ico('next'),'linkBtn')}<span class="${a.valid?'good':'bad'}">${t('下传','Transmit')} ${a.moved} / ${a.path.requested} ${t('块','tiles')}</span></div>
    ${hint(issue,!a.valid||a.lost?'hot':'')}
    <div class="linear">${btn('balance',ico('gear')+t('均衡','Balance'),'secondary',enable(!u.transfer))}
    ${primary('runOps',u.transfer?t('传输中','Relaying'):a.last?t('结束值班','Finish shift'):t('下一圈','Run orbit'),'arrow',!a.valid||!!u.transfer)}</div>`
 }
 function relayMenu(){
   const s=active(),list=availableRelays(s)
   const path=plan(s)?.path
   return `<div class="pref">
    <div class="linear">${small(t('可用补给','AVAILABLE'))}${chips(s)}</div>
    <p>${t('部署中继能绕开断链。扩容可提高全网单条链路的传输上限。','Deploy a relay to route around outages. Boost the optical network to increase each link’s capacity.')}</p>
    <div class="kitList">${list.map(({i,name,cost:n,edges})=>action('addRelay:'+i,'link',t('部署中继 ','Deploy relay ')+name,t('连接 ','Connects ')+edges.map(j=>sites[j][0]).join(' · '),cost(n),s.supply>=n,u.relay===i?'on':'')).join('')}
    ${action('optical','laser',t('光链路扩容','Optical upgrade'),t(`每条 ${path?.rate||7} 块 / 圈`,`${path?.rate||7} tiles per link per orbit`)+(s.optical?'':'　+2'),s.optical?ico('check'):cost(6),!s.optical&&s.supply>=6)}
    </div><div class="linear">${btn('log',t('查看流量','Route loads'),'linkBtn')}${primary('close',t('返回星座','Back to network'),'map')}</div></div>`
 }
 function certified(){
   const s=active()
   return `<div class="pref">
    <div class="linear">${small('REPLACEMENT　/　'+sectors[u.station])}${chips(s)}</div>
    <p>${t('以自由建造中通过验收的整站替换当前设备。沿用该站的太阳翼、排热、算力与电池上限，保留当前电量。','Replace this station with a certified Free Build design. Import its arrays, cooling, CPU and battery limits, keeping the current charge.')}</p>
    ${p.yard.finished.map(j=>{
      const design={...p.yard.history[j],contract:j},d=designStats(design)
      const n=price(design),installed=sameKit(s.kits[u.station],design)
      return action('transferKit:'+j,'yard',jobs()[j],`${num(d.solar)} kW PV · ${d.max} kW IT · ${d.cap} kWh`,installed?'<em>'+t('使用中','Installed')+'</em>':cost(n),!installed&&s.supply>=n,installed?'on':'')
    }).join('')||hint(t('还没有验收方案。可随时返回自由建造完成合同。','No certified designs yet. Deliver a Free Build contract to import it.'))}
    ${btn('yard',ico('yard')+t('前往自由建造','Go to Free Build'),'secondary')}</div>`
 }
 function ledger(){
   const s=active(),a=plan(s)
   if(!a)return result()
   const data=a.path.flows.map(({from,to,n,cap})=>`<span class="${!cap?'bad':n===cap?'hot':n?'good':''}">${sites[from][0]} → ${sites[to][0]}<b>${cap?n+'/'+cap:t('断开','Off')}</b></span>`).join('')
   return `<div class="pref"><h2>${titles()[s.mode]}</h2>
      <div class="read">${metric(t('已交付 / 目标','Delivered / goal'),s.sent+' / '+threshold(s.mode))}
      ${metric(t('两星 / 三星','Two / three stars'),threshold(s.mode,1)+' / '+threshold(s.mode,2))}
      ${metric(t('已过期','Expired'),s.expired)}${metric(t('本圈补给','This orbit'),'+'+a.income)}</div>
      <div class="opsEvents">${[0,1,2].filter(i=>incident(s,s.turn+i)).map(i=>{
        const e=incident(s,s.turn+i)
        return `<div><em>${pad(s.turn+i+1)}</em><span>${next(e)}</span><small>${e.fresh.join(' / ')}</small></div>`
      }).join('')}</div>
      ${small(t('后三列为 C、E、H 新增图块','NEW TILES　/　C　E　H'))}
      <div class="flowGrid">${data}</div>
      <div class="linear">${btn('relays',ico('link')+t('增建中继','Relays'),'secondary')}${primary('close',t('返回','Back'),'arrow')}</div></div>`
 }
 function result(){
   const s=active(),rank=starsEarned(s)
   return `<div class="report">
   <div class="award ${rank?'good':'bad'}">${ico(rank?'trophy':'reset')}</div>
   <h2>${rank?t('全部班次结束','Shift complete'):t('交付未达标','Target missed')}</h2>${stars(rank)}
   <p>${titles()[s.mode]}　·　${s.turn} ${t('圈','orbits')}　·　${s.grid.built.length} ${t('座站','stations')}</p>
   <div class="read">${metric(t('交付 / 目标','Delivered / target'),s.sent+' / '+threshold(s.mode),rank>0)}
   ${metric(t('失效图块','Expired tiles'),s.expired)}
   ${metric(t('个人最佳','Best'),p.best[s.mode])}</div>
   <div class="sparklog">${s.history.map(({orders,lost})=>{
     const n=orders.reduce((a,b)=>a+b,0)
     return `<span title="${n} + ${lost}"><b style="height:${n/23*100}%"></b><i style="height:${lost/23*100}%"></i></span>`
   }).join('')}</div>
   ${small(t('每圈交付量 · 橙色为失效图块','DELIVERED BY ORBIT · AMBER = EXPIRED'))}
   ${primary('opsList',t('选择任务','Scenarios'),'map')}
   <div class="linear">${btn('newOps',t('再次挑战','Play again'),'linkBtn')}${btn('home',t('返回主菜单','Main menu'),'linkBtn')}</div></div>`
 }
 function guide(){
   return [t('每个观测区独立供电。＋ / − 调整本圈处理量，每块占 20 kW 算力。均衡会优先照顾上圈积压，也会避开断开的链路。','Each sector runs on its own battery. Set tiles with + / −. Each tile uses 20 kW. Balance prioritizes old work and avoids broken links.'),
    t('分母含积压。橙色 + 数字是上圈剩余图块，本圈结束就会失效。最后一圈所有剩余图块都会过期。','Denominators include backlog. Amber + counts expire after this orbit. All unsent tiles expire at shift end.'),
    t('改装 C、E、H 提高单站能力。计划会留足 52 kWh 日出储能。点空节点建造中继，绕开拥堵。每圈增加 1 补给，交付 12 块再加 1。','Refit C, E or H. Each keeps 52 kWh at dawn. New relays bypass congestion. Gain 1 supply per orbit and another for 12 deliveries.'),
    t('点击圈数看接下来两圈的事件和规划链路。值班独立存档，重玩战役不会抹掉当前排班。','Tap the orbit count for the next two events and planned routes. Each scenario saves separately from the main campaign.')]
 }
 function modal(id){
   return ({opsList:campaigns,briefing,relays:relayMenu,log:ledger,certified,confirmOps:()=>`<div class="pref"><p>${t('从第一圈重新开始这个班次，保留最高纪录和其他班次。','Restart this shift from orbit 1. Keep records and other scenarios.')}</p><div class="linear">${btn('close',t('取消','Cancel'),'secondary')}${primary('newOps',t('重新开始','Restart'),'reset')}</div></div>`})[id]?.()
 }
 const headings=()=>({opsList:t('星座运营','Fleet operations'),briefing:t('值班简报','Shift briefing'),relays:t('中继与扩容','Relays & capacity'),log:t('调度记录','Dispatch log'),certified:t('派遣整站','Transfer station'),confirmOps:t('重新开始值班','Restart shift')})
 return {labels,modal,guide,headings,body:()=>u.station>=0?station():allocation()}
}
