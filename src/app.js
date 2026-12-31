import {mountScene} from './scene.js'
import {predict,sample} from './physics.js'
const $=id=>document.getElementById(id)
const art=__ART__
const imageSrc=file=>window.orbitAssets?.[file]||'./art/'+file
const titles=[['日出过境','First light'],['夜面巡航','Night pass'],['热控旋转接头','Radiator joint'],['算力舱更换','Compute cartridge'],['构型探索','Silhouette studies'],['入轨展开','Deployment'],['在轨检修','Servicing arm'],['轨道集群','Constellation'],['散热翼选型','Radiator studies'],['光通信终端','Optical link']]
let english=false,view='home',focus='overview',mode='day',clock=0,playing=false,last=0,index=0,modal='',scene=null,flat=false
let plan={load:100,wings:12,panels:12}
const t=(zh,en)=>english?en:zh
const fixed=(x)=>Number(x).toFixed(1)
const icon=(name)=>`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${{
 art:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9" r="2"/><path d="M3 17l5-4 4 3 5-6 4 4"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 16v-5m0-3h.01"/>',
 reset:'<path d="M4 4v6h6M4 10a8.5 8.5 0 1 1 2 8"/>',
 plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',
 arrow:'<path d="M3 12h17m-7-7 7 7-7 7"/>',back:'<path d="M21 12H4m7 7-7-7 7-7"/>',
 close:'<path d="M5 5l14 14M5 19 19 5"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
 night:'<path d="M21 14A9 9 0 0 1 10 3a9.25 9.25 0 1 0 11 11Z"/>',
 orbit:'<circle cx="12" cy="12" r="7"/><ellipse cx="12" cy="12" rx="12" ry="4" transform="rotate(-30 12 12)"/>',
 play:'<path d="M6 4v16l14-8z" fill="currentColor"/>',pause:'<path d="M8 5v14M16 5v14" stroke-width="4"/>'
}[name]}</svg>`
const btn=(action,label,cls='',extra='')=>`<button data-act="${action}" class="${cls}" ${extra}>${label}</button>`
const ib=(action,name,label)=>btn(action,icon(name),'icon',`aria-label="${label}" title="${label}"`)
const badge=`<svg class="brand" viewBox="0 0 48 48" fill="none"><circle cx="24" cy="24" r="16" stroke="#f7f5f0" stroke-width="2.5"/><path d="M23 8a16 16 0 0 0 0 32C13 33 13 16 23 8" fill="#fff"/><ellipse cx="24" cy="24" rx="25" ry="7.2" transform="rotate(-30 24 24)" stroke="#fa914f" stroke-width="2"/><circle cx="41" cy="12" r="2.7" fill="#ff985c"/></svg>`
const labels=()=>({overview:t('全站','Station'),solar:t('太阳翼','Solar'),thermal:t('散热翼','Thermal'),compute:t('算力舱','Compute')})
const read=()=>({view,load:view==='home'?100:plan.load,focus,failed:view!=='home'&&plan.wings===12,panels:view==='home'?12:plan.panels,day:view==='run'?sample(plan,clock).day:mode==='day'?1:0})
const close=()=>{modal='';$('modal').close()}
function nav(){
 $('nav').innerHTML=btn('home',badge+'<span>UMBRA <b>35</b></span>','wordmark','aria-label="'+t('返回首页','Home')+'"')+
 `<div class="right">${btn('art',icon('art')+'<span>'+t('概念图集','Concepts')+'</span>','ghost','aria-label="'+t('概念图集','Concepts')+'"')}${ib('about','info',t('模拟说明','Briefing'))}<i></i>${btn('lang',english?'中文':'EN','lang')}</div>`
 document.documentElement.lang=english?'en':'zh-CN'
}
function tools(){
 $('modeltools').innerHTML=flat?`<span class="flatLabel">${t('静态概念图 · WebGL 2 不可用','Concept still · WebGL 2 unavailable')}</span>`:
 `<div class="toolrow">${view==='run'?'':ib('light',mode==='day'?'night':'sun',mode==='day'?t('预览地影','Eclipse preview'):t('返回日照','Sunlight'))}${ib('zoomin','plus',t('放大','Zoom in'))}${ib('zoomout','minus',t('缩小','Zoom out'))}${ib('reset','reset',t('重置视角','Reset view'))}</div>`
}
function homepage(){
 $('content').innerHTML=`<section class="intro">
 <div class="eyebrow"><i></i>LOW EARTH ORBIT &nbsp; / &nbsp; 01</div>
 <h1>UMBRA<span>35</span></h1>
 <h2>${t('地影 35 · 轨道数据中心','Orbital data center')}</h2>
 <p>${t('两片太阳翼失效。你能让计算站在 35 分钟的地影中持续运行，直到下一次日出吗？','Two solar wings are offline. Can you keep the station computing through 35 minutes in Earth’s shadow?')}</p>
 <div class="row">${btn('start',t('接管计算站','Take command')+icon('arrow'),'primary')}${btn('tour',icon('orbit')+t('自由观察','Explore 3D'),'ghost outlined')}</div>
 </section>`
 $('foot').innerHTML=`<div class="stats">${[[t('计算载荷','IT LOAD'),'100','kW'],[t('轨道周期','ORBIT'),'90','min'],[t('地影时长','ECLIPSE'),'35','min']].map(([l,n,u])=>`<div><small>${l}</small><b>${n}</b> <em>${u}</em></div>`).join('')}</div><div class="mark">${t('拖动旋转  /  滚轮缩放','DRAG TO ORBIT  /  SCROLL TO ZOOM')}<br>© FLYNN GUO &nbsp; · &nbsp; CONCEPT SIMULATION</div>`
}
const sectionTabs=()=>Object.entries(labels()).map(([id,label])=>btn('focus-'+id,label,id===focus?'isOn':'',`aria-pressed="${focus===id}"`)).join('')
function tour(){
 const data={
  overview:[t('无人轨道计算站','The orbital computer'),t('沿主桁架布置计算舱，蓝翼负责发电，白翼把废热辐射到太空。可直接点选模型中的组件。','Compute modules line the spine. Blue wings collect light. White ones radiate heat. Select a component to inspect it.')],
  solar:[t('发电与储能','Solar power'),t('每片翼在模型中提供 16.38 kW。日照的 55 分钟里，还要为随后的地影存够电。','Each deployed wing yields 16.38 kW in sunlight. The 55 sunlit minutes must also finance the next eclipse.')],
  thermal:[t('热量的出口','Heat rejection'),t('冷板把芯片热量传给循环液，再由散热翼发出红外辐射。双面受热和相互遮挡在此简化。','Cold plates move heat into a fluid loop. The radiators emit infrared energy. The two-sided view factors are simplified.')],
  compute:[t('模块化算力舱','Compute modules'),t('独立计算模块处理在轨数据。青色光点示意信号从主干通向光通信终端，实际链路不可见。','Self-contained modules process orbital data. Animated paths illustrate signals to the optical terminal. Actual links are invisible.')]
 }[focus]
 $('content').innerHTML=`<div class="topBack">${btn('home',icon('back')+t('首页','Home'),'ghost')}</div><div class="infoStrip"><small>${t('模型导览','STATION TOUR')} &nbsp; / &nbsp; ${mode==='day'?t('日照','DAY'):t('地影','UMBRA')}</small><h2>${data[0]}</h2><p>${data[1]}</p></div>`
 $('foot').innerHTML=`<div class="tabs">${sectionTabs()}</div>${btn('start',t('执行任务','Start mission')+icon('arrow'),'primary')}`
}
const sign=n=>(n>0?'+':'')+fixed(n)
function assess(){
 const e=predict(plan),gap=e.end-e.reserve
 let msg=e.tasks<135?t('计算任务不足。提高 IT 功率，达到 135 kWh 的计算用能目标。','Too little work. Increase IT power to reach 135 kWh of compute energy.'):
  gap<0?t(`预计日出时还差 ${fixed(-gap)} kWh。日照发电还要补回夜间用电，试着降低 IT 功率。`,`Short by ${fixed(-gap)} kWh at dawn. Sunlight must fund the night too. Reduce IT power.`):
  e.margin<0?t('排热不足。恢复散热回路，或再降低 IT 功率。','Excess heat. Restore the radiator loop or reduce IT load.'):
  t('可以出发。三个条件均已满足，验证一圈后还剩多少电。','Ready. Run one orbit to verify your reserve at dawn.')
 return {e,gap,msg}
}
function gauges(){
 const {e,gap,msg}=assess()
 $('feedback').innerHTML=`<div class="meters">${[[t('日出电量','Dawn charge'),fixed(e.end)+' / 52 kWh',gap>=0],[t('散热余量','Heat margin'),sign(e.margin)+' kW',e.margin>=0],[t('计算用能','IT energy'),fixed(e.tasks)+' / 135 kWh',e.tasks>=135]].map(([l,v,y])=>`<div class="meter ${y?'good':'bad'}"><span>${l}</span><strong>${v}</strong><b>${y?'✓':'!'}</b></div>`).join('')}</div>
 <div class="advice ${e.success?'good':'bad'}">${msg}</div>
 ${btn('run',icon('play')+(e.success?t('验证一圈','Fly one orbit'):t('预演风险','Preview risk')),'primary fill')}`
 $('watts').textContent=plan.load+' kW'
 $('limit').textContent=fixed(e.demand)+' kW'
 $('load').style.setProperty('--pct',(plan.load-70)/30*100+'%')
}
function design(){
 $('content').innerHTML=`<div class="topBack">${btn('home',icon('back')+t('首页','Home'),'ghost')}</div>
 <section class="console"><div class="eyebrow">01 &nbsp;/&nbsp; ${t('储能挑战','ENERGY CHALLENGE')}</div><h2>${t('撑到下次日出','Until sunrise')}</h2>
 <p>${t('两片太阳翼已停用。调节计算功率，在完成任务的同时保住 52 kWh 电量。','Two wings failed. Complete the compute task and retain 52 kWh at the next sunrise.')}</p>
 <div class="settings"><div class="demand"><label for="load">${t('IT 功率','IT power')}</label><b id="watts"></b></div>
 <input id="load" type="range" min="70" max="100" step="5" value="${plan.load}">
 <div class="scale"><span>70</span><span>${t('总用电','Bus load')} <span id="limit"></span></span><span>100</span></div>
 <div class="checkline">${t('有效散热板','Radiator panels')}<div>${[8,10,12].map(n=>btn('panels-'+n,n,plan.panels===n?'isOn':'',`aria-pressed="${plan.panels===n}"`)).join('')}</div></div></div>
 <div id="feedback" aria-live="polite"></div></section>`
 $('foot').innerHTML=`<div class="inspect"><small>${t('点选设备检查','INSPECT')} &nbsp; / &nbsp; 12 OF 14 &nbsp; · &nbsp; 196.6 kW</small><div class="tabs">${sectionTabs()}</div></div>`
 gauges()
}
function batteryCurve(){
 const pt=n=>[n*4,67-(sample(plan,n).battery-40)*.62]
 const points=Array.from({length:91},(_,n)=>pt(n).join(',')).join(' ')
 const end=predict(plan).end
 return `<div id="curve"><div class="scale"><span>${t('电量预测','Stored energy')} · kWh</span><span>${t('保护线','Reserve')} 52</span></div>
 <svg viewBox="0 0 360 74" preserveAspectRatio="none" width="100%" role="img" aria-label="${t('充电与放电预测曲线','Charge and discharge forecast')}">
 <defs><linearGradient id="phaseInk"><stop stop-color="#ffad71" offset="61.1%"/><stop stop-color="#9cc6ff" offset="61.1%"/></linearGradient></defs>
 <rect x="220" width="140" height="74" fill="#3a64ae" opacity=".12"/>
 <polygon points="0,74 ${points} 360,74" fill="url(#phaseInk)" opacity=".12"/>
 <path d="M0 59.56H360" stroke="#e4b99b" stroke-dasharray="4 4" opacity=".7"/>
 <polyline points="${points}" fill="none" stroke="url(#phaseInk)" stroke-width="2.3"/>
 <circle cx="360" cy="${pt(90)[1]}" r="3" fill="${end<52?'#ff7656':'#83e7d1'}"/>
 <g id="cursor"><line y1="0" y2="74" stroke="#fff" opacity=".27"/><circle id="charge" r="4" fill="white"/></g>
 </svg></div>`
}
function run(){
 $('content').innerHTML=`<div class="topBack">${btn('back',icon('back')+t('调整方案','Adjust'),'ghost')}</div>
 <section class="console sim"><div class="eyebrow" id="phase"></div><h2 id="time"></h2>
 <div id="moment"></div>
 <div class="timeline">${batteryCurve()}<input type="range" id="scrub" aria-label="${t('轨道分钟','Orbit minute')}" min="0" max="90" step=".1" value="0">
 <div class="scale"><span>00</span><span>55</span><span>90</span></div></div>
 <div class="row">${btn('play','','ghost outlined','id="play"')}${btn('night',t('跳至地影','To eclipse'),'ghost outlined')}${btn('finish',t('结果','Result')+icon('arrow'),'ghost')}</div>
 <div id="result" role="status"></div></section>`
 $('foot').innerHTML=''
 orbitUI()
}
function orbitUI(){
 const s=sample(plan,clock),e=predict(plan)
 $('phase').textContent=s.arrival?t('下一次日出','SUNRISE'):s.day?t('日照段','SUNLIT'):t('地影段','IN SHADOW')
 $('time').innerHTML=String(Math.floor(clock)).padStart(2,'0')+':'+String(Math.floor((clock%1)*60)).padStart(2,'0')+' <em>/ 90:00</em>'
 $('moment').innerHTML=[[t('发电功率','Solar'),s.solar,'kW'],[t('总负载','Bus load'),e.demand,'kW'],[t('剩余电量','Battery'),s.battery,'kWh'],[t('计划计算用能','IT energy'),s.processed,'kWh']].map(([a,b,u],i)=>`<div class="meter ${i===2&&b<52?'bad':''}"><span>${a}</span><strong>${fixed(b)} ${u}</strong></div>`).join('')
 $('scrub').value=clock
 $('cursor').setAttribute('transform',`translate(${clock*4} 0)`)
 $('charge').setAttribute('cy',67-(s.battery-40)*.62)
 document.querySelector('.sim').classList.toggle('finished',!!s.arrival)
 $('play').innerHTML=playing?icon('pause')+t('暂停','Pause'):icon('play')+(s.arrival?t('重播','Replay'):t('继续','Play'))
 if(s.arrival){
 $('result').innerHTML=`<div class="verdict ${e.success?'good':'bad'}"><b>${e.success?t('任务完成 · 成功过境','Orbit complete'):t('未通过 · 风险预演','Forecast failed')}</b><p>${e.success?t(`日出时电量高于保护线 ${fixed(e.end-52)} kWh。你为计算站赢得了下一圈。`,`${fixed(e.end-52)} kWh above reserve at sunrise. The station can fly again.`):assess().msg}</p></div>${btn('back',t('优化方案','Refine'),'ghost outlined')} ${btn(e.success?'tour':'start',e.success?t('探索计算站','Explore 3D'):t('重置任务','Restart'),'primary')}`
 }else $('result').innerHTML=`<p class="reason">${s.battery<52?t('已低于电池保护线。余下数据为假设继续运行的预测。','Below reserve. Remaining values are projections.'):s.day?t('55 分钟日照，发电余量用于充电。','55 minutes of sunlight to power the station and charge.'):t('太阳翼不再发电，电池接管全部负载。','Zero solar generation. The battery carries the full load.')}</p>`
}
function draw(aim=true){
 document.body.dataset.view=view
 nav();tools()
 ;({home:homepage,tour,design,run})[view]()
 if(aim)scene?.aim()
}
function show(which){
 modal=which
 const n=Number(art[index]?.slice(0,2))-1
 $('modal').innerHTML=`<div class="modalHead"><small>${which==='art'?t('概念设计档案','CONCEPT ART')+' &nbsp; / &nbsp; '+String(index+1).padStart(2,'0')+' — '+art.length:t('任务说明','MISSION BRIEF')}</small>${ib('close','close',t('关闭','Close'))}</div>`+(which==='art'?
 `<div class="picture"><img src="${imageSrc(art[index])}" alt="${titles[n][+english]}"></div><div class="pager">${ib('prev','back',t('上一张','Previous'))}<span>${titles[n][+english]}<small>${t('AI 概念图 · 非实时画面','AI CONCEPT · NOT GAMEPLAY')}</small></span>${ib('next','arrow',t('下一张','Next'))}</div>
 <div class="artnav">${art.map((file,i)=>btn('pick-'+i,String(i+1).padStart(2,'0'),i===index?'isOn':'',`aria-label="${titles[Number(file.slice(0,2))-1][+english]}" title="${titles[Number(file.slice(0,2))-1][+english]}"`)).join('')}</div>`:
 `<article><h2>${t('为什么白天有余电，晚上仍会失电？','A surplus by day. A shortfall at night?')}</h2>
 <p>${t('14 片太阳翼中有两片故障。每片在日照下提供 16.38 kW，入影后输出为零。日照 55 分钟，地影 35 分钟。这是一种示例轨道。','Two of 14 wings fail. Each makes 16.38 kW in the sun, zero in shadow. This example orbit has 55 minutes of sunlight and 35 minutes of eclipse.')}</p>
 <p>${t('130 kWh 电池从 52 kWh 开始充电。充、放电效率各 95%。IT 之外还有 20 kW 辅助用电。用一圈内至少 135 kWh 的 IT 用能代表任务量，性能与用能在此按比例换算。','The 130 kWh battery starts at its 52 kWh reserve. Charge and discharge efficiency are each 95%. Auxiliaries draw 20 kW. The mission needs 135 kWh of IT energy, a linear proxy for work.')}</p>
 <p>${t('每块双面辐射板按 300 K 估算可净排热约 12.5 kW。散热预算含 10 kW 裕量。未建模热惯性、姿态遮挡和辐射损伤。','Each two-sided panel rejects about 12.5 kW at 300 K. A 10 kW allowance covers thermal overhead. Thermal inertia, occlusion and radiation damage are omitted.')}</p>
 <p>${t('独立原创教学模拟，不代表 NASA 或 SpaceX 的真实工程。','Independent educational simulation. Not a NASA or SpaceX design.')}</p><small>FLYNN GUO &nbsp; / &nbsp; EARTH IMAGERY · NASA WORLDVIEW / GIBS</small>
 <p><a target="_blank" rel="noopener" href="https://ntrs.nasa.gov/citations/20050192330">NASA · Orbit</a>　<a target="_blank" rel="noopener" href="https://www.nasa.gov/smallsat-institute/sst-soa/thermal-control/">NASA · Thermal</a></p></article>`)
 if(!$('modal').open)$('modal').showModal()
}
function target(id){
 if(view==='run')return
 if(view==='home'){view='tour';plan={load:100,wings:14,panels:12}}
 focus=id;draw()
}
function act(action){
 if(!action)return
 if(action.startsWith('pick-')){index=Number(action.slice(5));return show('art')}
 if(action.startsWith('focus-'))return target(action.slice(6))
 if(action.startsWith('panels-')){plan.panels=+action.slice(7);return target('thermal')}
 switch(action){
  case 'home':view='home';focus='overview';mode='day';playing=false;break
  case 'tour':view='tour';focus='overview';mode='day';plan={load:100,wings:14,panels:12};playing=false;break
  case 'start':view='design';playing=false;focus='overview';mode='day';plan={load:100,wings:12,panels:12};break
  case 'back':view='design';playing=false;mode='day';focus='overview';break
  case 'lang':english=!english;return draw(false)
  case 'light':mode=mode==='day'?'night':'day';tools();if(view==='tour')tour();return
  case 'zoomin':return scene?.zoom(.8)
  case 'zoomout':return scene?.zoom(1.25)
  case 'reset':focus='overview';break
  case 'run':clock=0;playing=true;last=performance.now();view='run';focus='overview';break
  case 'play':if(clock>=90)clock=0;playing=!playing;last=performance.now();return orbitUI()
  case 'finish':clock=90;playing=false;return orbitUI()
  case 'night':clock=55;playing=false;return orbitUI()
  case 'about':case 'art':return show(action)
  case 'next':case 'prev':index=(index+(action==='next'?1:-1)+art.length)%art.length;return show('art')
  case 'close':return close()
 }
 draw()
}
document.addEventListener('click',e=>act(e.target.closest('button')?.dataset.act))
document.addEventListener('input',e=>{
 if(e.target.id==='load'){plan.load=+e.target.value;gauges()}
 if(e.target.id==='scrub'){playing=false;clock=+e.target.value;orbitUI()}
})
$('modal').addEventListener('close',()=>{modal=''})
document.addEventListener('keydown',e=>{
 if(modal==='art'&&['ArrowLeft','ArrowRight'].includes(e.key))act(e.key==='ArrowLeft'?'prev':'next')
 else if(!modal&&e.key==='Escape'&&view!=='home')act('home')
})
try{scene=mountScene($('space'),read,target)}catch(error){console.error(error);flat=true;document.body.classList.add('flat')}
draw(false)
$('splash').remove()
let refresh=0
function tick(now){
 requestAnimationFrame(tick)
 if(document.hidden||modal){last=now;return}
 if(playing&&view==='run'){
   clock=Math.min(90,clock+Math.max(0,now-last)*.005)
   if(clock>=90)playing=false
   if(now-refresh>100||clock>=90){orbitUI();refresh=now}
 }
 last=now
 scene?.render(now)
}
requestAnimationFrame(tick)
