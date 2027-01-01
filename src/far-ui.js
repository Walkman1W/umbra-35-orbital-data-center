import {ico,btn,ib,pad,stars,formatTime} from './glyph.js'
import {latched} from './far-pilot.js'
import {bound,flightData,aligned,sites,separation} from './flight.js'
import {predictStop,seated,suggestion} from './seating.js'
import {trimHelp,trimUI} from './trim-ui.js'
import {primeHelp,primeUI} from './prime-ui.js'
import {gantryUI,gantryHelp} from './gantry-ui.js'
import {nodeHelp} from './seed-console.js'
import {voyages,gear,names,packs,targets,shifts,marks,simulate,spans} from './far-power.js'
import {sequence,waypoints} from './far-route.js'
import {farReady} from './far-actions.js'
import {eyeCount,pointTime} from './far-shots.js'

const off=x=>x?'disabled':''
const selected=(on,cls='')=>(on?'sel ':'')+cls
const press=b=>' aria-pressed="'+!!b+'"'
const help=s=>' title="'+s+'" aria-label="'+s+'"'
const name=(t,r)=>t(...waypoints[sequence.indexOf(r.stage)])
const fix=(x,d=1)=>x.toFixed(d).replace('-','−')
const option=(cmd,label,hit=false,cl='',disabled=false,tip='')=>btn(cmd,label,selected(hit,cl),press(hit)+off(disabled)+(tip?help(tip):''))
const meter=(pct,cl='')=>`<i class="fsMeter ${cl}"><i style="width:${100*bound(pct)}%"></i></i>`
const metric=(label,v,u='',warn=false)=>`<span class="${warn?'warn':''}">${label}<strong>${v}<small>${u?' '+u:''}</small></strong></span>`
const row=(...s)=>`<div class="fsRead">${s.join('')}</div>`
const msg=(s,cl='')=>`<div class="fsPrompt ${cl}">${s}</div>`
const command=(id,label,disabled=false,end='next')=>btn(id,label+(end?ico(end):''),'fsPrimary',off(disabled))
const step=(t,r)=>command('farNext',t(...waypoints[sequence.indexOf(r.stage)+1]))
const stack=(...ui)=>`<div class="fsStack">${ui.join('')}</div>`
const bar=(...ui)=>`<div class="fsBar">${ui.join('')}</div>`
const guide=(t,auto=false)=>btn('farGuide',auto?'AUTO':t('引导','Guide'),'fsAux',help(t('自动协助本步，计一星','Guide this step for one star')+' · G'))
const tag=(n,s,txt)=>`<div class="fsTag"><b>${n}</b>${s}<em>${txt}</em></div>`
const subtitle=s=>`<h2>${s}</h2>`
const piece=(r,t)=>r.m===1?t('储能舱','Cell bay'):t('计算舱','Compute')
const role=(pack,t)=>[t('充电调节器','Charge control'),t('回流泵组','Return pump'),t('光电转接器','Optical I/O')][pack]
const parts=t=>[t('太阳翼','Solar'),t('散热翼','Cooling'),t('跨接线','Jumper')]
const icons=['solar','thermal','link']
const failure=(m,t)=>[t('35 分钟地影。将河口水线送至 C。','Cover 35 min of eclipse. Route the delta survey to C.'),
   t('第 55–70 分钟，02 号散热支路隔离。目标 E。','Fin pair 02 is offline at 55–70 min. Reach site E.'),
   t('04 号太阳翼在 25–55 分钟离线。02 号散热翼在 55–70 分钟离线。','Array 04 offline at 25–55 min. Fin 02 offline at 55–70 min.')][m]
const card=(t,r,tail='')=>tag(pad(sequence.indexOf(r.stage))+' / 11',voyages[r.m].id,tail)+subtitle(name(t,r))

function home(p,f,t){
 const i=p.far.selected,v=voyages[i],last=p.far.best[i],log=p.far.drafts[i]
 const done=p.far.best.filter(Boolean).length
 return `<div class="fsTitle"><small>FAR SHORE　/　${pad(done)} · 03</small><h2>${t('远岸计划','Far Shore')}</h2></div>`+
   msg(t('带着一船备件起飞，为轨道计算站装上最后一舱，再把首份观测数据送过地影。','Fly the final cargo, commission a station and relay its first survey through eclipse.'))+
   `<div class="fsList">${voyages.map((a,j)=>{
       const b=p.far.best[j],d=p.far.drafts[j]
       return option('farShip:'+j,`<b>${pad(j+1)}</b><span>${t(...a.name)}<small>U　/　${sites[a.port][0]}　·　${a.order} kWh</small></span>${d?'<em>'+name(t,d)+'</em>':b?stars(b.summary.mark):ico('next')}`,i===j)
   }).join('')}</div>`+
   msg(failure(i,t),'fsMission')+
   bar(last?btn('farBest',ico('trophy')+t('记录','Log')):'',log?ib('farRestart','reset',t('重启本航程','Restart voyage')):'',
      command('farResume',log?t('继续','Resume')+' · '+name(t,log):last?t('再飞一次','Refly'):t('选择备件','Load cargo'),false))
}
function manifest(r,t){
 const v=voyages[r.m]
 return card(t,r,piece(r,t)+'　'+pad(v.source+1))+
   msg(failure(r.m,t))+
   `<div class="fsList fsKits">${packs.map((p,i)=>option('farPack:'+i,
      `${ico(icons[i])}<span>${t(...names[i])}<small>${role(i,t)}</small></span><em>${p.map((n,j)=>ico(icons[j])+n).join(' ')}</em>`,i===r.pack)).join('')}</div>`+
   msg([t('多一对太阳翼，白天能更快充满电池。','An extra array pair helps fill the cells before dusk.'),
      t('多一对散热翼，可减缓短时热量积累。','A spare fin pair gives more thermal margin.'),
      t('多两条跨接线，每条加强相邻舱的输电和回流。','Two extra jumpers reinforce adjacent power and coolant lines.')][r.pack],'fsMission')+
   bar(command('farNext',t('送往发射台','To launch pad')))
}
function ascent(f,t){
 const {s,r}=f,q=flightData(s),done=s.stage===4
 const key=s.go&&!f.run?t('继续','Resume'):s.stage===3?t('关机','Cut off'):s.hold?[t('分离助推器','Boosters'),t('一二级分离','Separate'),t('抛整流罩','Jettison')][s.stage]:
    !s.go?t('点火','Ignite'):f.run?t('暂停','Pause'):t('继续','Resume')
 const hint=s.miss?s.miss==='stress'?t('动压超限。第 4 秒把推力调到 70%。','Max Q exceeded. Set 70% thrust at T+04.'):
    t('入轨速度超出允许范围。目标 7.67 km/s。','Missed the speed window. Target 7.67 km/s.'):
    done?t('轨道速度稳定，可以接近计算站。','Orbit confirmed. Approach the station.'):
    s.auto?t('引导运行中。可随时暂停检查。','Guidance engaged. Pause to inspect.'):
    s.stage===3?t('进入绿色速度窗时关机，越接近 7.67 越好。','Cut off in the green zone near 7.67 km/s.'):
    s.hold?t('分离已就绪。按空格或点亮起的按钮。','Release ready. Press Space or the lit button.'):
    s.stage===0?t('第 4 秒减至 70%，第 10 秒恢复满推。','Reduce to 70% at T+04. Return to full at T+10.'):
    t('保持 100% 推力，等待分离窗口。','Hold 100% and wait for the next separation.')
 return card(t,r,'T '+(s.time<0?'−':'+')+Math.abs(s.time).toFixed(1)+' s')+
    row(metric(t('高度','Altitude'),fix(q.alt,0),'km'),metric(t('速度','Velocity'),fix(q.speed,2),'km/s',s.miss==='speed'),metric(t('动压','Max Q'),fix(q.q),'kPa',q.q>32))+
    (s.stage>=3?`<div class="fsScale"><em>7.45</em><b>7.67</b><em>7.89</em></div><div class="fsSpeed"><i style="left:${100*bound((q.speed-7.12)/1.1)}%"></i></div>`:
      `<div class="fsLine">${t('结构应力','Stress')}<b>${fix(s.stress,0)} %</b></div>`+meter(s.stress/100,s.stress>42?'bad':''))+
    stack(...[70,85,100].map(x=>option('farBurn:'+x,x+'%',s.throttle===x,'',s.stage>=2||s.auto||s.miss)))+
    msg(hint,s.miss?'warn':q.good||done?'good':'')+
    bar(done?'':guide(t,s.auto),s.miss?command('farReset',t('重新点火','Try again'),false,'reset'):
      done?step(t,r):command(s.auto?'farPause':'farBurn:go',s.auto?f.run?t('暂停','Pause'):t('继续','Resume'):key,false,s.go&&s.stage!==3&&f.run?'pause':'play'))
}
function choose(f,t){
 const {r}=f,v=voyages[r.m]
 return card(t,r,piece(r,t))+
   msg(t('把'+piece(r,t)+'从 '+pad(v.source+1)+' 号位转到空舱。距离影响门架行程，落点决定哪条母线最吃紧。','Transfer from bay '+pad(v.source+1)+'. Distance changes travel time. Placement changes peak bus load.'))+
   `<div class="fsList">${targets(r.m).map(i=>option('farBay:'+i,`<b>${pad(i+1)}</b><span>${pad(v.source+1)} → ${pad(i+1)}</span><em>${7*Math.abs(i-v.source)} m</em>${ico(r.bay===i?'check':'next')}`,r.bay===i)).join('')}</div>`+
   bar(command('farNext',t('接管门架','Take the crane')))
}
function hand(f,t){
 const {r,s:a}=f,q=a.slide,ready=latched(a)
 const aim=aligned(a),set=q&&seated(q)
 const a0=card(t,r,role(r.pack,t))
 let body=''
 if(!q){
    const unit=(k,tag,v,u,l,h)=>`<div>${btn('farGrip:'+k+'-',l+' −','',off(a.auto)+help(tag+' −'))}<span>${tag}<strong class="${v?'':'good'}">${fix(v,u==='°'?0:1)} ${u}</strong></span>${btn('farGrip:'+k+'+','+ '+h,'',off(a.auto)+help(tag+' +'))}</div>`
    body=`<div class="fsAxes">${unit('x','X',a.x,'m','A','D')}${unit('z','Z',a.z,'m','W','S')}${unit('r','θ',a.yaw,'°','Q','E')}</div>`+
       msg(aim?t('已对准。切入腕部镜头后开始下放。','Centered. Switch to the wrist camera.'):t('用左右两侧按钮把 X、Z 和转角都调至零。','Use the pairs of controls to zero X, Z and roll.'),aim?'good':'')
 }else{
    const mark=predictStop(q,a.item),hint=suggestion(q,a.item)
    body=row(metric(t('间隙','Gap'),fix(q.gap*1000,1),'mm'),metric(t('预测停止','Stop'),fix(mark*1000,1),'mm',mark<.013),metric(t('速度','Rate'),fix(q.v*1000,0),'mm/s'))+
       `<div class="fsLine">${t('捕获范围','Capture')}<b>13 – 27 mm</b></div>`+
       meter(a.locked?a.action:1-q.gap/2.525)+
       stack(...[2,1,0,3].map(j=>option('farGrip:'+j,[t('停车','Stop'),t('微动','Creep'),t('下放','Lower'),t('回抬','Lift')][j],q.gear===j,j===hint?'hint':'',a.auto||a.locked||q.guard&&j!==3)))+
       msg(ready?t('锁爪闭合，机械臂已脱开。','Clamps seated. Wrist released.'):
         a.locked?t('正在转移载荷。','Transferring load.'):q.guard?t('保护停车。先回抬至 33 mm 以上。','Interlock. Lift past 33 mm.'):
         set?t('已停稳，可以锁定。','Stopped in range. Latch now.'):
         hint===3?t('过低，先回抬再停车。','Too low. Lift, then stop.'):
         hint===2?t('点下放，预测停止值接近 250 mm 时切微动。','Lower. Creep as the stop forecast nears 250 mm.'):
         t('预测停止值进入 13–27 mm 时停车。','Stop when the forecast is 13–27 mm.'),set||ready?'good':q.guard?'warn':'')
 }
 return a0+body+bar(ready||a.locked?'':guide(t,a.auto),q&&!a.auto&&!a.locked&&q.go?ib('farPause',f.run?'pause':'play',t('暂停或继续','Pause or resume')):'',
   ready?step(t,r):a.auto||a.locked?command('farPause',f.run?t('暂停','Pause'):t('继续','Resume'),false,f.run?'pause':'play'):
     command('farGrip:grip',a.locked?t('锁定中','Latching'):q?t('锁定','Latch'):t('切到腕部','Wrist view'),q?!set||a.locked:!aim,'arm'))
}
function rig(f,t){
 const {r,cursor:i,base,stock,win}=f,plan=r.plan,job=voyages[r.m],q=f.advice
 const title=t('可排算力','Potential')
 const bays=plan.map((v,j)=>option('farSlot:'+j,`<b>${pad(j+1)}</b><small>${['—','IT','DC'][v&3]}</small><i>${gear.map((bit,l)=>'<i class="'+(v&bit?(base[j]&bit?'fixed':'added'):'')+'"></i>').join('')}</i>`,j===i,'',false,t('舱位 ','Bay ')+pad(j+1))).join('')
 const controls=gear.map((bit,j)=>{
     const own=!!(plan[i]&bit),fixed=!!(base[i]&bit),illegal=j>0&&i===6
     const label=illegal?'—':fixed?ico('lock'):own?ico('minus'):ico('plus')
     return option('farPart:'+j,`<b>${ico(icons[j])}${parts(t)[j]}</b><span>${stock[j]} / ${packs[r.pack][j]} ${label}</span>`,own&&!fixed,'',fixed||illegal||!stock[j]&&!own)
 }).join('')
 const tip=win.ok?t('已找到可行排班。可继续优化或进行复压。','Feasible dispatch. Refine it or reprime.'):
    q?t((q.remove?'拆下':'安装')+pad(q.i+1)+' 号位的'+parts(t)[q.j]+'。亮点是本次加装件。',(q.remove?'Remove ':'Fit ')+parts(t)[q.j].toLowerCase()+' at '+pad(q.i+1)+'. Lit dots are yours.'):''
 return card(t,r,title+' '+Math.max(0,win.work).toFixed(1)+' / '+job.order+' kWh')+
    `<div class="fsBays">${bays}</div><div class="fsParts">${controls}</div>`+
    msg(tip,win.ok?'good':'')+
    bar(btn('farUndo',ico('undo')+t('撤回','Undo'),'',off(!f.history.length)),
       win.ok?f.advanceWhenLocked?command('farNext',t('锁定中','Latching'),true,'lock'):step(t,r):command('farGuide',t('按提示装配','Apply hint'),false,'arm'))
}
const dutyHint=(f,t)=>{
 const {r,cursor:i,model,grid:g}=f,trip=model.first
 if(f.run)return t('运行中。第 55 分钟进入地影。','Eclipse begins at minute 55.')
 if(r.minute===90)return t('首圈完成。可以放行星种了。','Pass complete. Release the node.')
 if(r.minute>0)return t('时钟已暂停。继续运行或重置本圈。','Paused. Resume or reset this orbit.')
 if(!trip)return t('预测通过。启动一整圈，检查电池与热余量。','Forecast passed. Start the orbit and watch the reserves.')
 const k=trip.i,m=pad(trip.link+1),n=pad(trip.link+2)
 const label=t(...shifts[k])+' · '+formatTime(trip.at)+'  '
 const error={
    thermal:t('蓄热器满，降低这段或前段负载。','Thermal store full. Lower this block or the prior one.'),
    reserve:t('触及电量红线，减少地影任务。','Low reserve. Shift work to daylight.'),
    quota:t('计算量不足，增加白天负载。','Quota short. Increase daylight duty.'),
    wire:t(m+'–'+n+' 母线过载。调整该段负载。','Power overload '+m+'–'+n+'. Adjust this block.'),
    pipe:t(m+'–'+n+' 热管过载。降低负载。','Heat overload '+m+'–'+n+'. Reduce load.')
 }
 return label+error[trip.kind]
}
function scheduleUI(f,t){
 const {r,cursor:i,model,grid:g,run}=f,live=run||r.minute>0,ok=r.minute>=90
 const q=live?simulate(g,r.levels,r.minute):model
 const x=live?q.rows.at(-1):q.rows[i],job=g.job
 const bars=r.levels.map((v,j)=>option('farPhase:'+j,`<span>${t(...shifts[j])}</span><strong>${v*20}%</strong><i style="--l:${v*20}%"></i><small>${marks[j]}–${marks[j+1]}</small>`,i===j,(j>=2?'night ':'')+(model.first?.i===j?'err':''),live)).join('')
 const control=live?
   `<div class="fsProgress">${meter(r.minute/90)}<span>${formatTime(r.minute)} / 90:00</span>${option('farSpeed',f.fast?'720×':'180×',!!f.fast,'',ok)}</div>`:
   stack(...[0,1,2,3,4,5].map(n=>option('farDuty:'+n,n*20+'%',n===r.levels[i])))
 return card(t,r,(live?t('已计算','Done'):t('计算量','Work'))+' '+fix(q.work)+' / '+job.order+' kWh')+
    `<div class="fsBlocks">${bars}</div>`+control+
    row(metric(t('电量','Cell'),fix(x.energy),'kWh',x.energy<g.min-1e-7),metric(t('积热','Heat'),fix(x.heat),'kWh',x.heat>job.storage+1e-7),metric(t('母线','Bus'),fix(100*x.peak,0),'%',x.peak>1+1e-7))+
    msg(dutyHint(f,t),model.first?'warn':run?'':'good')+
    bar(ok?'':ib('farRewire','yard',t('返回装配','Rewire')),live?'':guide(t),ok?step(t,r):
       command('farRun',run?t('暂停','Pause'):r.minute?t('继续','Resume'):t('运行 90 分钟','Run orbit'),!model.ok,run?'pause':'play'))
}
function routeUI(f,t){
 const {r,net,pick}=f
 const code=i=>sites[i][0]
 const full=!net.win&&!net.next.length
 return card(t,r,t('目标 ','Target ')+code(net.goal))+
   `<div class="fsPath">${r.path.map(i=>'<b>'+code(i)+'</b>').join(ico('next'))}</div>`+
   row(metric(t('角距','Span'),fix(net.sweep),'°'),metric(t('余跳','Hops left'),net.left),metric(t('短路径','Best'),net.ideal))+
   (!full&&!net.win?stack(...net.next.map(i=>option('farPeer:'+i,code(i)+' '+fix(separation(i,net.last))+'°',i===pick))):'')+
   msg(net.win?t('激光链路建立。发送首份观测数据。','Optical link ready. Send the first survey.'):full?t('没有剩余路径，请撤回上一跳。','Out of hops. Undo one link.'):
    t('从 '+code(net.last)+' 选择下一跳。金色虚线预览，青色实线已连通。','Choose a relay from '+code(net.last)+'. Dashed gold previews the next hop.'),net.win?'good':full?'warn':'')+
   bar(ib('farUndo','undo',t('撤回','Undo'),''),net.win?'':guide(t),
       net.win?command('farNext',t('回传数据','Transmit'),false,'laser'):
       command('farHop',full?t('不可达','No route'):t('连接 ','Link ')+code(pick),full,'link'))
}
function arrival(f,t){
 const {r}=f,q=r.summary
 return `<div class="fsTitle"><small>FIRST RETURN　/　${voyages[r.m].id}</small><h2>${t(...voyages[r.m].name)}</h2></div>`+
    `<div class="fsLine fsAward">${stars(q.mark)}<strong>${q.score} / 27</strong><b>${r.path.map(i=>sites[i][0]).join(' → ')}</b></div>`+
    row(metric(t('完成计算','Compute'),fix(q.work),'kWh'),metric(t('电量盈余','Spare'),fix(q.buffer),'kWh'),metric(t('母线峰值','Peak'),fix(q.peak*100,0),'%'))+
    msg(t('首份观测数据已传回。机组记录已保存。','First survey received. Flight log saved.'),'good')+
    bar(btn('farDownload',ico('save')+t('纪念票','Flight card')),r.m<2?command('farFollowing',t('下一航程','Next voyage')):command('farNext',t('航程总览','All voyages')))
}

export const farClean=f=>!!(f?.borrow?.clean()??f?.clean)
function decision(f,t){
 if(!f.question)return ''
 const label={restart:t('重启这次航程？','Restart this voyage?'),reset:t('重做这一步？','Restart this step?'),
   guide:t('从头引导这一步？','Guide from the start?'),return:t('重新布置翼面？','Return to rigging?')}[f.question]
 const sub={restart:t('将替换本航程的在途进度。已交付的记录保留。','Replaces this draft. Delivered flight records stay.'),
   reset:t('其余完成的步骤保持不变。','Earlier checkpoints stay.'),
   guide:t('将替换当前操作记录。这一步计一星。','Replaces the current commands. Earn one star for this step.'),
   return:t('保留当前设备，但需要重新复压和运行。','The hardware stays. Repeat pressure and orbit tests.')}[f.question]
 return `<div class="fsDim"><section role="alertdialog" aria-modal="true" aria-label="${label}" class="fsAsk"><h2>${label}</h2>${msg(sub)}${bar(btn('farCancel',t('取消','Cancel')),command('farConfirm',t('确认','Confirm')))}</section></div>`
}
export function farLabels(f,p,t){
 if(f?.r?.stage!=='link'||f.clean||f.question)return ''
 const {r,net,pick}=f
 return sites.map(([code],i)=>{
    const visit=net.next.includes(i)
    return btn('farPeer:'+i,(i===net.goal?'◇ ':'')+code,'buoy fsNode '+(i===net.goal?'target ':'')+
       (r.path.includes(i)?'built ':visit?'possible ':'')+(i===pick?'sel':''),
       'id="site'+i+'" aria-label="'+t('轨道节点 ','Orbital node ')+code+'" '+off(!visit))
 }).join('')
}
export function farHeader(p,f,t){
 const r=f.r,m=r?.m??p.far.selected,stage=r?.stage
 const later=['crane','seed'].includes(stage)
 if(f.question)return ''
 if(farClean(f))return ib('farHud','full',t('恢复控制台','Restore controls'),'fsRestore')
 if(f.borrow&&!later)return ''
 const small=!!r
 const controls=(later?'':ib('farBack','back',r?t('保存并返回','Save and return'):t('主菜单','Home')))+
   (later?'<small>FAR SHORE / '+pad(sequence.indexOf(stage))+'</small>':btn('farBack',`<small>${small?'FS '+pad(m+1):'UMBRA 35'}</small><b>${small?t(...voyages[m].name):t('远岸计划','Far Shore')}</b>`,'fsBread'))+
   (stage==='arrival'||!stage?'':`<i class="fsSteps">${sequence.slice(1).map((k,i)=>'<i class="'+(stage===k?'now':sequence.indexOf(stage)>i+1?'past':'')+'"></i>').join('')}</i>`)
 const options=(later||stage==='link'?'':btn('farEye',ico('camera')+'<span>'+(f.follow?'0'+(f.eye+1):t('自由','Free'))+'</span>','fsView',help(t('切换镜头','Camera')+' · V')))+
   (stage&&!later&&!['manifest','bay','arrival'].includes(stage)?ib('farReset','reset',t('重置当前步骤','Reset step')+' · R'):'')+
   ib('farHud','focus',t('隐藏界面','Hide UI')+' · H')+ib('sound',p.audio?'sound':'mute',t('声音','Sound'),'fsAudio')+
   (later?'':btn('lang',p.lang==='zh'?'EN':'中文','fsLang'))+ib('pause','pause',t('暂停','Pause'))
 return `<div class="fsNav ${later?'narrow':''}"><div>${controls}</div><div>${options}</div></div>`
}
export function farUI(p,u,t){
 const f=u.fr,{r}=f,stage=r?.stage
 if(farClean(f))return decision(f,t)
 if(f.borrow){
    const d=f.tool,k=d.dawn.kite
    const view=stage==='trim'?trimUI(p,k,t):stage==='prime'?primeUI(p,k,t):gantryUI(p,d,t)
    return view+decision(f,t)
 }
 const body=!r?home(p,f,t):stage==='manifest'?manifest(r,t):stage==='burn'?ascent(f,t):stage==='bay'?choose(f,t):
    stage==='wrist'?hand(f,t):stage==='rig'?rig(f,t):stage==='orbit'?scheduleUI(f,t):stage==='link'?routeUI(f,t):arrival(f,t)
 const caption=!stage?'LOW EARTH ORBIT':stage==='orbit'?pointTime(f)<55||pointTime(f)===90?'SUNLIT ARC':'UMBRA　/　BATTERY':
   stage==='arrival'?'FIRST LIGHT':stage==='burn'?'LIFT VEHICLE':stage==='wrist'?'MANIPULATOR':stage==='link'?'OPTICAL NETWORK':'FAR SHORE　/　ASSEMBLY'
 const icon=stage==='link'?'link':stage==='wrist'?'arm':stage==='burn'?'launch':stage==='orbit'&&pointTime(f)>=55?'moon':'orbit'
 return `<div class="fsGate"><section class="fsBoard fs-${stage||'index'}" aria-label="${t('远岸计划','Far Shore')}">${body}</section>
  <div class="fsCap">${ico(icon)}<span>${caption}</span><i></i></div></div>${decision(f,t)}`
}
export function farHelp(f,t){
 const stage=f?.r?.stage
 const specific={trim:trimHelp,prime:primeHelp,seed:nodeHelp,crane:gantryHelp}[stage]
 if(specific)return specific(t)
 const help={
   burn:t('空格点火，1 / 2 / 3 对应 70%、85%、100%。分离时按空格，速度接近 7.67 km/s 时再次按空格关机。P 暂停。','Space ignites, separates and cuts off near 7.67 km/s. 1 / 2 / 3 set 70%, 85% or 100%. P pauses.'),
   wrist:t('A D 移动 X，W S 移动 Z，Q E 旋转。对准后按回车。W 下放，A 微动，S 停车，D 回抬。预测间隙进入 13–27 mm 时停车，按回车锁定。','A D move X, W S move Z, Q E rotate. Enter for final approach. W lowers, A creeps, S stops, D retracts. Stop at a projected 13–27 mm. Enter latches.'),
   rig:t('1–7 选舱。Q W E 安装或拆下太阳翼、散热翼和跨接。跨接提高本舱通往下一舱的输电与散热能力。灰色锁是已安装件，不能移动。Z 撤回。','1–7 select a bay. Q W E toggle array, radiator or jumper. Each jumper reinforces the link to the next bay. Factory gear is locked. Z undoes.'),
   orbit:t('左右选时段，上下调负载。保持电量不低于 '+(f?.grid?.min||0)+' kWh，积热不超过 '+(f?.grid?.job?.storage||0)+' kWh，母线不超过 100%。空格运行，F 加快。','Left and right select blocks. Up and down change load. Stay above '+(f?.grid?.min||0)+' kWh, under '+(f?.grid?.job?.storage||0)+' kWh stored heat and below 100% bus utilization. Space starts. F speeds up.'),
   link:t('角距 36° 以内且视线不穿过地球时才能连线。点击亮起的字母选下一跳，回车连接。Z 回退。','Clear Earth and stay within 36°. Click a lit letter, then press Enter. Z undoes a hop.')
 }
 return [help[stage]||t('每次送货从发射台出发，经过组装、复压与 90 分钟首圈运行，最后部署一颗小型节点。三条航线分别存档。','Launch, assemble, restore cooling and complete a 90 minute orbit before deploying one satellite. Each voyage saves independently.'),
   t('回车进入下一步。G 启用当前步骤引导，记一星。手动完成最多三星。V 换镜头，H 隐藏仪表，K 保存并返回。','Enter advances. G guides one step for one star. Manual work earns up to three. V changes cameras, H hides instruments, K saves and leaves.')]
}
