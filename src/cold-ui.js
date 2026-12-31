import {serviceNames} from './journal.js'
import {ico,ib,btn,stars,pad} from './glyph.js'
import {contracts,rows,problem,powerUse,cost,starsFor,canSend,readings,replayCold,inlet,tolerance,limit,cut,probe} from './cold.js'

const keys='QWERTYUI',ids='ABCD'
const label=t=>'aria-label="'+t+'" title="'+t+'"'
const toggle=b=>'aria-pressed="'+Boolean(b)+'"'
const off=v=>v?'disabled':''
const strip=n=>'<span class="chxLoad">'+rows.map(i=>'<i class="'+(n>i?'charged':'')+'"></i>').join('')+'</span>'
const rack=b=>pad(b+1)
export function coldUI(p,u,t){
 const programs=()=>[t('制图','Map'),t('测速','Speed'),t('雷达','Radar'),t('云图','Cloud'),t('航迹','Track'),t('助航','Nav'),t('影像','Image'),t('授时','Time')]
 const titles=()=>serviceNames(t)
 const help=()=>[
   t('在轨道日出里选择算力舱，进入带载检修。目标抽屉以橙色标出。每层可临时运行四格工作。点一项任务，再点兼容且有空间的层号，也可以点模型上的抽屉。','At orbital dawn select Compute, then Live service. Clear the orange drawer. Each row can hold four units temporarily. Pick a job, then select a compatible destination by number or by tapping the drawer.'),
   t('数字是任务占用格数。任务不可拆分。选中任务后，蓝色表示可以接收，锁定的层无法运行这项任务。没空位时先迁移别的任务。','A job takes the indicated number of sites and must remain whole. Lit destinations can receive it. Locked rows are incompatible. If necessary move a different job to make space.'),
   t('清空目标层后断电，再隔离液路和拉出抽屉。比较上次测试的温升与功率。入口 24 °C，温升超过功率的四倍就检查对应盖板。复位后关合并通电。','Cut power to the empty drawer. Isolate coolant and extend it. Check the logged temperature rise above 24 °C. Select the plate where the rise exceeds four times the power in kW. Reseat it, close it and power up.'),
   t('全部修好后，每层留出一格。迁移与误判各计一步。达到目标得三星，多三步以内得两星。进度自动保存。提示不会扣分。','Leave one spare site on every drawer. Each move or incorrect diagnosis costs one step. Match the target for three stars, or finish within three extra steps for two. Progress saves locally. Hints are free.'),
   t('Q 到 I 选择任务，1–4 选择层或盖板，空格执行，B 提示，Z 撤销，X 重做，V 换镜头，H 隐藏界面。动画期间按回车跳过。','Q to I select a job, 1–4 select a drawer or plate, Space acts, B hints, Z undoes, X redoes, V changes view, H hides controls. Enter skips a motion.')
 ]
 function tools(c){
   const work=c.stage==='work',busy=!!c.motion
   const tiny=(k,icon,text,disabled='',cls='')=>btn(k,ico(icon),'ib '+cls,label(text)+' '+off(disabled))
   return `<div class="chxTools">
    ${work?tiny('coldUndo','undo',t('撤销一步','Undo action'),busy||!p.service[c.mode].play.length)+tiny('coldRedo','undo',t('重做一步','Redo action'),busy||!c.redo.length,'flipIcon'):''}
    ${tiny('coldEye','camera',t('机柜机位','Cabinet view'),busy)}
    ${tiny('coldClean','full',t('隐藏控件','Hide controls'))}
    ${tiny(c.stage==='brief'?'coldExit':'coldHome','back',c.stage==='brief'?t('回到日出','Return to dawn'):t('回到工单','Leave job'),busy)}
   </div>`
 }
 const summary=(c,m,v)=>{
   const done=c.stage==='done',s=c.state
   const saved=v.best?starsFor(replayCold(c.mode,v.best)):0
   const resume=v.play.length>0&&replayCold(c.mode,v.play)?.phase!=='done'
   const contractsUI=contracts.map((m,i)=>{
     const best=p.service[i].best
     const ribbon=best?stars(starsFor(replayCold(i,best))):'<i><span>'+m.foil.length+t(' 层',' rows')+' · </span>'+m.par+t(' 步',' moves')+'</i>'
     return btn('coldMode:'+i,'<b>'+titles()[i]+'</b>'+ribbon,'chxContract '+(c.mode===i?'on':''),toggle(c.mode===i))
   }).join('')
   if(done)return `<div class="chxPanel chxEnd"><div><b>${t('全部任务在线','All jobs online')}　${stars(starsFor(s))}</b><p>${s.moves} ${t('次迁移','moves')}　${s.misses} ${t('次误判','errors')}　${t('最佳','Best')} ${saved}★</p></div>
      <div>${btn('coldAgain',t('重玩','Retry'),'secondary')}${btn('coldNext',t('下一单','Next job')+ico('next'),'primary')}${btn('coldExit',t('日出','Dawn'),'chxButton')}</div></div>`
   return `<div class="chxPanel chxIntro">
      <div class="chxLead"><b>${t('修复算力板，保持任务在线','Keep the jobs running')}</b>
       <p>${t('迁出任务，隔离故障层，检查四块冷板。','Move jobs off the faulted drawer. Isolate it and inspect all four plates.')}</p></div>
      <div class="chxModes">${contractsUI}</div>
      <div class="chxLaunch">${btn('coldPull',c.preview?t('合上预览','Retract'):t('打开预览','Extend'),'chxButton')}
        ${btn('coldStart',(resume?t('继续检修','Resume'):v.play.length?t('查看结算','Result'):t('开始检修','Begin'))+ico('next'),'primary',off(!u.ready))}</div>
   </div>`
 }
 function jobInterface(c,m){
    const s=c.state,loads=powerUse(s),b=problem(s),j=c.job
    const names=programs(),hint=c.tip?.command
    const muted=j<0?null:s.home[j]
    const clear=b>=0&&!loads[b]
    const route=b<0?t('每层留一格','One spare per row'):t('清空 ','Empty ')+rack(b)
    let note=clear?t('空载，允许切断电源','Drawer clear. Cut power.'):j>=0?t('选蓝色层号接收','Select a blue destination'):t('点任务，再点层号','Select job, then row')
    if(c.warning==='capacity')note=t('剩余空间不足','Too little space')
    if(c.warning==='profile')note=t('此层与任务不兼容','Incompatible row')
    if(c.warning==='blocked')note=t('请选择另一层','Pick a different row')
    if(c.warning==='steps')note=t('记录已满，请撤销','Undo to free log space')
    if(hint<cut)note=names[hint>>2]+' → '+rack(hint&3)
    const norm=rows.map(i=>{
      const jobs=s.home.flatMap((r,k)=>r===i?[k]:[])
      const blocked=j>=0?canSend(s,j,i):''
      const eligible=j>=0&&!blocked
      const short=blocked==='capacity'?t('已满','Full'):blocked==='profile'?t('不兼容','Locked'):eligible?t('接收','Move'):muted===i?t('原位','Here'):loads[i]+' / 4'
      const select=t('第 ','Row ')+rack(i)+t(' 层','')
      const name=i===b?'fault':eligible?'to':''
      const tag=`<b>${rack(i)}</b>${strip(loads[i])}<small>${short}</small>`
      const target=btn('coldRow:'+i,tag,'chxRow '+(eligible?'lit ':'')+(hint<cut&&(hint&3)===i?'advice':''),label(select)+' '+off(j>=0&&!eligible))
      const cards=jobs.map(k=>{
         const title=names[k]+' · '+m.w[k]
         const key=`<kbd>${keys[k]}</kbd>${names[k]} <b>${m.w[k]}</b>`
         return btn('coldJob:'+k,key,'chxJob '+(j===k?'select':''),label(title)+' '+toggle(j===k))
      }).join('')
      return `<div class="chxBank ${name}">${target}<div>${cards||'<span>'+t('空载','Idle')+'</span>'}</div></div>`
    }).join('')
    return `<div class="chxPanel chxWork">
      <div class="chxGoal"><b>${route}</b><span>${note}</span>
       ${clear?btn('coldAct',ico('power')+t('断电','Cut power'),'primary'):btn('coldHint',t('提示','Hint'),'chxButton')}</div>
      <div class="chxBanks">${norm}</div>
    </div>`
 }
 function serviceMenu(c){
   const s=c.state
   if(c.motion){
     const m=c.motion
     const forward=m.event==='open'?!m.back:m.event==='close'?m.back:null
     const doing=forward==null?t('压合导热面','Reseating plate'):forward?m.f<.36?t('隔离液路','Isolating loop'):t('抽出导轨','Extending'):
       m.f<.64?t('收回导轨','Retracting'):t('接通液路','Priming circuit')
     return `<div class="chxPanel chxMotion"><b>${doing}</b><div><i style="width:${(100*m.f).toFixed(2)}%"></i></div>${btn('coldSkip',t('跳过','Skip'),'chxButton')}</div>`
   }
   if(s.phase==='open'){
     const values=readings(s)
     const error=c.warning.startsWith('probe')?+c.warning.at(-1):-1
     const guide=c.tip?ids[c.tip.command-probe]+' · '+values[c.tip.command-probe].ratio+' K/kW':error<0?t('选出热阻超限的冷板','Find the high resistance'):ids[error]+' · '+values[error].ratio+t(' 正常',' normal')
     const cards=values.map(({power,temp,ratio},i)=>btn('coldProbe:'+i,
        `<b>${ids[i]}</b><span>${temp} °C　${power} kW</span><i>${(s.bad>>i)&1?ratio+' ✓':c.tip?.command===probe+i?ratio:'·'}</i>`,
        'chxReading '+(c.tip?.command===probe+i?'advice':''),label(t('冷板 ','Plate ')+ids[i])+' '+off(s.bad&(1<<i)))).join('')
     return `<div class="chxPanel chxRead">
       <div class="chxGoal"><b>${guide}</b><span>${t('断电前记录','Test log')}</span>${btn('coldHint',t('提示','Hint'),'chxButton')}</div>
       <div class="chxData"><div><b>${t('热阻','Resistance')} &gt; ${tolerance} K/kW</b><small>${t('温度','Temp')} − ${inlet} °C</small><i>${t('功率','Power')} (kW)</i></div><div class="chxMatrix">${cards}</div></div>
     </div>`
   }
   const [text,op]={
     off:[t('电源已断开，准备关闭冷却支路。','Power off. Close the coolant branch.'),t('隔离并抽出','Isolate & slide')],
     fixed:[ids[s.probe]+' · '+t('冷板压合完成。','Plate reseated.'),t('收回并锁紧','Close & latch')],
     closed:[t('锁柄复位，冷却支路已接通。','Lever locked. Coolant ready.'),t('上电自检','Power test')]
   }[s.phase]
   return `<div class="chxPanel chxAction"><span>${text}</span>${btn('coldAct',op+ico('next'),'primary')}</div>`
 }
 function render(){
   const c=u.dawn.cold,m=contracts[c.mode],work=c.stage==='work',s=c.state
   const title=work?titles()[c.mode]:c.stage==='done'?t('恢复运行','Back online'):t('带载检修','Live service')
   const line=work?`<span>${Math.min(s.step+1,m.foil.length)} / ${m.foil.length}　${cost(s)} ${t('步','steps')}　·　${t('目标','Par')} ${m.par}</span>`:
     `<span>${t('液冷算力柜','LIQUID COOLED')}　/　03</span>`
   return `<section class="chxUI ${work?'active':''}">
     <div class="chxHeader"><div class="chxTitle"><small>CORE　/　03</small><h2>${title}</h2>${line}</div>${tools(c)}</div>
     ${c.motion?serviceMenu(c):!work?summary(c,m,p.service[c.mode]):s.phase==='online'?jobInterface(c,m):serviceMenu(c)}
   </section>`
 }
 return {render,help}
}
