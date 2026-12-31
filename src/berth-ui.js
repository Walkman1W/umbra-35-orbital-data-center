import {watchUI} from './watch-ui.js'
import {berthNames} from './journal.js'
import {btn,ib,ico,pad,number as fmt,signed,stars,formatTime} from './glyph.js'
import {balance,PV,RAD,CPU,CELL,BRIDGE,contracts,meters,moduleAt,sumMass,nCool} from './berth.js'
const disable=x=>x?'disabled':''
const press=x=>'aria-pressed="'+!!x+'"'
const aria=x=>'aria-label="'+x+'" title="'+x+'"'
const mark=(text,hint=0)=>'<span class="'+(hint>0?'good':hint<0?'bad':'')+'">'+text+'</span>'
export function berthUI(p,u,t){
  const b=p.berth,s=u.build
  const names=()=>berthNames(t)
  const plan=()=>b.drafts[b.mode]
  const profile=()=>balance(b.mode,plan())
  const bay=i=>pad(i+1)
  const label=v=>[t('空舱位','Vacant'),t('算力舱','Compute'),t('储能舱','Storage')][moduleAt(v)]
  const piece=v=>moduleAt(v)===CPU?'ai':moduleAt(v)===CELL?'cell':'plus'
  const linkName=i=>bay(i)+'–'+bay(i+1)
  const reasonName=k=>({day:t('日照供电','day bus'),night:t('夜间供电','night bus'),heat:t('热流','thermal')})[k]
  const line=(i,m,kind=m.links[i].kind)=>{
    const e=m.links[i]
    const amount=kind==='day'?e.daylight:kind==='night'?e.umbra:e.loop
    return linkName(i)+' '+reasonName(kind)+' '+fmt(Math.abs(amount))+' / '+(kind==='heat'?e.thermal:e.power)+' kW'
  }
  const pill=(icon,n,target)=>`<span class="${n>=target?'ready':''}">${ico(icon)} ${n}<small>/${target}</small></span>`
  const status=m=>`<div class="baySummary">${pill('ai',m.cpus,m.c.need)}${pill('cell',m.cells,m.need.battery)}${pill('solar',m.panels,m.need.pv)}${pill('thermal',m.radiators,m.need.fin)}</div>`
  const toolbar=(action,icon,title,disabled=false)=>btn(action,ico(icon),'bayKey',aria(title)+' '+disable(disabled))
  function station(m){
    const ch=m.design
    return `<div class="baySlots">${ch.map((v,i)=>{
      const here=b.selected===i
      const marks=`<i class="${!(v&PV)?'':i===m.c.pv?'fault':'pv'}"></i><i class="${!(v&RAD)?'':i===m.c.fin?'fault':'fin'}"></i>`
      const badge=m.links[i]
      const kind=badge?.over?'alarm':badge?.boost?'jump':''
      const id='bayFocus:'+i
      const acc=t('舱位 ','Bay ')+bay(i)+' '+label(v)+(v&PV?t('，有太阳翼',', arrays'):'')+(v&RAD?t('，有散热板',', radiators'):'')
      return btn(id,'<small>'+bay(i)+'</small>'+ico(piece(v))+'<div>'+marks+'</div>','baySlot '+(here?'chosen ':'')+'cat'+moduleAt(v)+' '+kind,aria(acc)+' '+press(here))
    }).join('')}</div>`
  }
  function advice(m){
    if(s.cargo>=0)return t('选目标位置。两座舱会交换，原位的翼面保持不动。','Choose a destination. Only the modules swap. Arrays stay attached.')
    if(m.reasons.includes('mass'))return t('质量超出上限。拆除多余部件，或调整舱位来减少加固。','Over mass. Remove spares or move modules to use fewer jumpers.')
    if(b.mode===3&&(m.eq.some((v,i)=>i===m.c.pv&&(m.design[i]&PV)||i===m.c.fin&&(m.design[i]&RAD))))
      return t('04 太阳翼和 02 散热板断开。拆下失效件，在其他位置安装。','PV 04 and cooling 02 are isolated. Relocate those parts.')
    if(u.focus==='tug'&&!moduleAt(plan()[b.selected]))return t('当前是空舱位。选择有设备的舱位，即可查看拖船。','This berth is empty. Select an occupied bay for the tug camera.')
    const problem=m.reasons[0]
    if(problem==='link')return line(m.limitAt,m)+t('。调整舱位，或加固这段管线。','. Move a module or reinforce this joint.')
    if(problem==='cpu')return t('增加算力舱。把电池分散在它们之间，可减轻夜间供电压力。','Add compute. Alternate with batteries to ease night loads.')
    if(problem==='battery')return t('储能不足。选择空舱位，安装储能舱。','Select an empty bay and add storage for the eclipse.')
    if(problem==='pv')return t('日照段产能不足。点选没有黄点的舱位，装一对太阳翼。','Add an array pair to a bay without a gold marker.')
    if(problem==='fin')return t('安装散热板，优先靠近算力舱。07 尾端须留出光链路空间。','Fit radiators near compute. Bay 07 is clear for the optical link.')
    return t('所有管线通过预检。可以进行 90 分钟整轨试运行。','All joints pass. Commission the station over one full orbit.')
  }
  const title=(m,editing=true)=>`<div class="bayTitle">
    ${editing?btn('bayList','<small>DRY DOCK　/　'+bay(b.mode)+'</small><strong>'+names()[b.mode]+ico('next')+'</strong>','bayChange'):`<div class="bayChange"><small>DRY DOCK　/　${bay(b.mode)}</small><strong>${names()[b.mode]}</strong></div>`}
    <span>${mark(m.mass+' / '+m.c.max+' t',m.mass>m.c.max?-1:0)}<small>★★★ ≤ ${m.c.par} t</small></span>
  </div>`
  const row=(name,value,pass)=>`<div class="bayLine"><span>${name}</span>${mark(value,pass===undefined?0:pass?1:-1)}</div>`
  const shift=watchUI(p,u,t,row)
  const stats=m=>`<div class="bayRead">
    ${row(t('计算负载','IT power'),m.it+' / '+m.c.kw*m.c.need+' kW',m.cpus>=m.c.need)}
    ${row(t('发电 / 所需','PV / Required'),fmt(m.solar)+' / '+fmt(m.solarNeed)+' kW',m.panels>=m.need.pv)}
    ${row(t('排热 / 所需','Cooling / Required'),fmt(m.cooling)+' / '+fmt(m.heat)+' kW',m.radiators>=m.need.fin)}
    ${row(t('日出 / 保护线','Dawn / Reserve'),fmt(m.dawn)+' / '+m.reserve+' kWh',m.raw>=m.reserve-1e-7)}
    ${row(t('日照充电功率','Charging power'),fmt(m.charge)+' kW')}
  </div>`
  function panel(){
    const m=profile(),chosen=b.selected,v=m.design[chosen]
    if(s.film){
      return `<div class="bayCinema">${ib('bayPlay',s.play?'pause':'play',s.play?t('暂停','Pause'):t('播放','Play'))}<b>${formatTime(s.clock/60)} / 00:30</b>${ib('bayTrack',s.tracking?'orbit':'film',s.tracking?t('接管镜头','Take camera'):t('继续运镜','Track flight'))}${btn('bayExit',t('返回船坞','Return')+ico('close'),'exitPhoto')}</div>`
    }
    if(s.watch)return shift.panel(m)
    if(s.trial)return trial(m)
    const moving=s.cargo>=0,c=m.c
    const option=(id,k,name,info,cost,selected,off=false)=>btn('bayPart:'+id,
      ico(k)+'<span><b>'+name+'</b><small>'+info+'</small></span><em>'+(selected?'−':'+')+cost+'t</em>',
      'bayOption '+(selected?'fitted':''),press(selected)+' '+disable(moving||off))
    const items=[
       option('cpu','ai',t('算力舱','Compute'),c.kw+' kW',4,moduleAt(v)===CPU),
       option('battery','cell',t('储能舱','Storage'),'40 kWh',3,moduleAt(v)===CELL),
       option('pv','solar',t('太阳翼','PV pair'),chosen===c.pv?t('线路断开','Isolated'):'32.76 kW',2,v&PV),
       option('fin','thermal',t('散热板','Radiators'),chosen===6?t('光端净空','No mount'):chosen===c.fin?t('线路断开','Isolated'):fmt(nCool)+' kW',2,v&RAD,chosen===6)
    ]
    const allowed=!m.reasons.some(k=>k!=='link')
    const undo=s.undo[b.mode],redo=s.redo[b.mode]
    return `${title(m)}
      ${status(m)}
      ${station(m)}
      <div class="bayEditHead"><b>${t('舱位','BAY')} ${bay(chosen)}　${label(v)}</b>
        ${toolbar('bayUndo','undo',t('撤销','Undo'),!undo.length||moving)}
        ${toolbar('bayRedo','next',t('重做','Redo'),!redo.length||moving)}
        ${toolbar('bayReset','reset',t('图纸与重置','Blueprints'),moving)}</div>
      <div class="bayGrid">${items.join('')}</div>
      <div class="bayPair">
       ${btn('bayMove',ico('arm')+(moving?t('取消搬运','Cancel'):t('移动舱体','Move pod')),'baySecondary '+(moving?'hot':''),disable(!moving&&!moduleAt(v)))}
       ${btn('bayPart:bridge',ico('link')+(chosen===6?t('末端','End'):linkName(chosen)+' '+(v&BRIDGE?t('拆除','−1t'):t('加固','+1t'))),'baySecondary '+(v&BRIDGE?'reinforced':''),disable(chosen===6||moving)+' '+press(v&BRIDGE))}
      </div>
      <div role="status" aria-live="polite" class="bayTip ${moving?'moving':m.valid?'good':allowed?'bad':''}">${!moving&&shift.canPlay(m)?btn('bayShift',ico('orbit')+shift.launch(m)+ico('next'),'shiftShortcut'):advice(m)}</div>
      <div class="bayControls">
       ${btn('bayPanel',ico('sheet')+t('管线','Links'),'secondary')}
       ${btn('bayTest',t('整轨试运行','Orbit test')+ico('play'),'primary',disable(moving||!allowed))}</div>`
  }
  function trial(m){
    const r=s.trial,a=meters(m,r.minute)
    const bad=r.done&&r.trip>=0
    const energy=a.energy,progress=r.minute/90
    const loads=m.links.map(e=>Math.max(Math.abs(e.loop)/e.thermal,Math.abs(a.day?e.daylight:e.umbra)/e.power))
    const worst=Math.max(...loads)
    const limit=loads.indexOf(worst)
    const result=r.done?bad?t('保护跳闸','Relay tripped'):t('整轨验收通过','Station accepted'):a.day?t('正在充电','Charging'):t('电池供电','On batteries')
    return `${title(m,false)}
      <div class="bayTrial ${bad?'fault':''}"><span>${ico(bad?'link':r.done?'trophy':a.day?'solar':'moon')}${result}</span>
       <strong>${formatTime(r.minute)}</strong>
       <div><i style="width:${progress*100}%"></i></div>
       <small>T + 00　　　55 / ${t('入影','UMBRA')}　　　90 / ${t('日出','DAWN')}</small>
      </div>
      ${r.done?bad?`<div class="bayTip bad">${line(r.trip,m,r.tripKind)}<br>${t('回到建设界面，加固这段管线或交换舱位。','Reinforce this joint or swap the neighbouring modules.')}</div>`:`<div class="bayAward">${stars(m.stars)} <small>${m.mass} t　/　${fmt(a.done)} kWh IT</small></div>`:''}
      <div class="bayRead">
        ${row(t('电池电量','Battery'),fmt(energy)+' / '+m.cap+' kWh',energy>=m.reserve-1e-6)}
        ${row(t('发电 / 用电','Solar / Load'),fmt(a.solar)+' / '+fmt(m.demand)+' kW')}
        ${row(t('热余量','Heat margin'),'+'+fmt(m.cooling-m.heat)+' kW',true)}
        ${row(t('已完成计算','IT energy'),fmt(a.done)+' / '+fmt(m.work)+' kWh')}
        ${row(t('最忙接口','Busiest joint'),linkName(limit)+'　'+Math.round(worst*100)+'%',worst<=1+.00001)}
      </div>
      ${r.done&&!bad?'<div class="bayPair">'+btn('bayFilm',ico('film')+t('看本站日出','Watch your sunrise'),'secondary')+btn('bayShift',ico('orbit')+shift.launch(m),'primary')+'</div>':''}
      ${!r.done?`<div class="bayPair">${btn('bayPlay',ico(r.play?'pause':'play')+(r.play?t('暂停','Pause'):t('继续','Resume')),'secondary')}${btn('baySpeed',r.rate+' '+t('分钟 / 秒','min / s'),'secondary')}</div>`:''}
      <div class="bayControls">
      ${btn('bayEdit',ico('back')+t('改装','Edit'),'secondary')}
      ${r.done&&!bad?btn('bayNext',t('下一委托','Next job')+ico('next'),'primary'):btn('bayPanel',t('查看管线','View links')+ico('next'),'secondary')}</div>`
  }
  const headings=()=>({...shift.headings(),bayList:t('建造委托','Shipyard contracts'),bayPanel:t('管线检查','Joint inspection'),bayReset:t('装配图纸','Blueprints')})
  function modal(key){
    if(key==='baySwitch'||key==='bayBrief'||key==='bayCircuits')return shift.modal(key,profile())
    if(key==='bayList')return `<div class="kitList">${contracts.map((c,i)=>{
      const extra=i===3?t('　04 无光伏，02 无散热',' · PV 04, RAD 02 out'):''
      const best=b.best[i]
      return btn('bayMode:'+i,`<em>${bay(i)}</em><span>${names()[i]}<small>${c.kw*c.need} kW · ≤ ${c.max} t${extra}</small></span>${best?stars(balance(i,best).stars):ico('next')}`,'choice '+(b.mode===i?'on':''))
    }).join('')}</div><p>${t('四份草图独立保存。每次验收都会保留最轻的合格版本。','Each draft is saved separately. Your lightest accepted plan is retained.')}</p>${btn('yard',ico('yard')+t('自由建造','Free build')+ico('next'),'choice')}`
    if(key==='bayReset'){
      const best=b.best[b.mode],duty=p.watches[b.mode]
      return `<p>${t('替换当前草图。可以用撤销返回。','Replace the draft. Undo restores it.')}</p><div class="pref">
        ${duty?btn('bayRestore:shift',ico('orbit')+t('值守图纸','Shift plan')+' · '+duty.orders.length+' / 6','choice'):''}
        ${duty?.best?btn('bayRestore:record',ico('ai')+t('最高交付率','Best service')+' · '+fmt(duty.best.rate)+'%','choice'):''}
        ${best?btn('bayRestore:best',ico('trophy')+t('最佳图纸','Best plan')+' · '+sumMass(best)+' t','choice'):''}
        ${btn('bayRestore:initial',ico('reset')+t('恢复初始配置','Initial plan'),'choice')}
        ${btn('bayRestore:clear',ico('station')+t('只留桁架','Bare truss'),'choice')}
      </div>`
    }
    if(key!=='bayPanel')return ''
    const m=profile()
    const word=(v,cap)=>mark(signed(v),Math.abs(v)>cap+1e-7?-1:0)
    const free=!s.trial&&s.cargo<0
    return `<div class="bayInspect">
      ${stats(m)}
      <div class="bayInspectRow headings"><b>kW</b><b>${t('日照','Sun')}</b><b>${t('地影','Dark')}</b><b>${t('热流','Heat')}</b><b>${t('加固','Jumper')}</b></div>
      ${m.links.map((e,i)=>`<div class="bayInspectRow"><b>${linkName(i)}</b>${word(e.daylight,e.power)}${word(e.umbra,e.power)}${word(e.loop,e.thermal)}
      ${btn('bayJumper:'+i,e.boost?'−1 t':'+1 t','bayBridge '+(e.boost?'active':''),aria(linkName(i)+' '+(e.boost?t('拆除加固','Remove jumper'):t('加固','Fit jumper')))+' '+disable(!free))}</div>`).join('')}
      <p>${t('正值流向 07，负值流向 01。每段功率上限','Positive runs toward 07. Negative runs toward 01. Each joint carries')} ${m.c.bus} kW${t('，排热上限',' DC and ')} ${m.c.heat} kW${t('。加固增加 40 kW 供电和 32 kW 热流容量。','. A bypass adds 40 kW DC and 32 kW thermal.')}</p>
      <div class="bayPair">${btn('bayLines',ico('link')+(s.showLines?t('隐藏流向','Hide flow'):t('显示流向','Show flow')),'secondary')}${btn('close',m.mass+' / '+m.c.max+' t '+ico('check'),'primary')}</div></div>`
  }
  function tools(){
    if(s.film)return ''
    return `<div class="rail">${ib('bayView:overview','orbit',t('全景','Overview'))}${ib('bayView:bay','focus',t('舱位近景','Bay detail'),u.focus==='bay'?'on':'')}${!s.trial?ib('bayView:tug','arm',t('拖船特写','Tug camera'),u.focus==='tug'?'on':''):p.reduce?'':ib('bayFrame','map',s.ground?t('保持站体稳定','Follow station'):t('保持地平线稳定','Track Earth'),s.ground?'on':'')}${ib('bayView:rail','station',t('俯视','Top view'),u.focus==='rail'?'on':'')}${ib('bayLines','link',t('管线流向','Flows'),s.showLines?'on':'')}${ib('photo','camera',t('摄影模式','Photo mode'))}</div>`
  }
  function foot(){
    if(s.watch&&!s.film)return '<span class="keynote dockHint">'+t('↑ ↓ 选舱　← → 调档　空格 执行　B 预报　Z 撤回','↑ ↓ RACK　← → LOAD　SPACE SEND　B FORECAST　Z REWIND')+'</span>'
    return s.film?'':`<span class="keynote dockHint">${s.showLines?t('蓝 · 电力　　橙 · 热流　　红 · 超载','BLUE · POWER　　AMBER · HEAT　　RED · OVERLOAD'):t('1–7 选舱位　 V 近景　 G 拖船　 X 搬运　 Z 撤销','1–7 SELECT　 V DETAIL　 G TUG　 X MOVE　 Z UNDO')}</span>`
  }
  const help=()=>[
    t('点模型或按 1–7 选舱位。上方四个数字代表算力舱、储能舱、太阳翼对和散热板对的安装数与最低需求。设备可以装在不同位置。','Click a bay or use keys 1–7. The four counters show fitted and required compute, storage, PV pairs and radiator pairs.'),
    t('Q、W 选择算力舱或储能舱。E、R 独立安装翼面。再点一次可拆除。07 需留出光链路净空。按 G 跟拍拖船。按 X 搬运，选择另一位置交换。Z 撤销，Y 重做。','Use Q or W for compute or storage. E and R toggle arrays and radiators. Bay 07 reserves space for optics. G tracks the tug. X swaps pods. Z undoes and Y redoes.'),
    t('按 L 观察电力与热量方向。试运行时按 G 切换跟随地平线或站体。配电和冷却采用均分策略。电池容量 40 kWh，保护线 18 kWh。日照过剩时限制充电电流，将补能分摊到 55 分钟。','L shows flow. During a test, G swaps between Earth and station tracking. Sources and radiators share load equally. Each 40 kWh battery protects 18 kWh. Charging is spread across the 55 sunlit minutes.'),
    t('每座算力舱消耗铭牌功率，整站另需 14 kW 电力与 4 kW 排热余量。试运行须撑过 35 分钟地影。红色表示超载，T 加固所选舱位往后的接口。','Plan for 14 kW of hotel power and another 4 kW of heat. Survive a 35-minute eclipse. Red marks overload. T reinforces the next joint.'),
    t('验收成功可播放这座站专属的日出镜头。越接近最低质量，星级越高。第四份委托中，04 光伏与 02 散热回路失效。','Pass commissioning to watch your own sunrise. Less mass earns more stars. In job 04 the PV circuit at 04 and radiators at 02 are isolated.'),
    shift.help()
  ]
  function labels(){return s.film||s.trial?'':'<span class="bayPreviewTip">'+advice(profile())+'</span>'}
  return {panel,foot,tools,headings,modal,help,labels}
}
