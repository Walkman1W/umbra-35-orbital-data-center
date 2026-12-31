import {btn,ib,ico,stars,pad} from './glyph.js'
import {approachGuide,lastStage,pilots,actionTime,targets} from './mote.js'

const disabled=on=>on?'disabled':''
const press=on=>'aria-pressed="'+on+'"'
const number=n=>Math.abs(n).toFixed(2)
const value=n=>(Math.abs(n)<.005?'':n>0?'+':'−')+number(n)
const title=s=>'title="'+s+'" aria-label="'+s+'"'
export function moteUI(p,u,t){
 const jobs=()=>[t('复位太阳翼','Reset array'),t('接通热控泵','Start pump'),t('同步光钟','Sync clock')]
 const mode=i=>i?t('精密','Expert'):t('标准','Standard')
 function help(){return [
   t('沿右舷飞到 02、04 和 06 号检修口。按 ← → 沿桁架移动，↑ ↓ 调高度。每次点按改变速度，松开键后继续漂移。','Reach ports 02, 04 and 06. Left and right move along the truss. Up and down change altitude. Each tap changes velocity. You keep drifting when released.'),
   t('两个数字是现在制动还差多远。箭头指向目标。接近零时不要再加速。若速度过高，用反向点按或按空格制动。','The arrows show how far your predicted stopping point is from the target. Avoid accelerating near zero. Tap the opposite direction or press Space to brake.'),
   t('两轴变绿时按 R 捕获。接管系统会先制动，再对准、闭锁、检修和撤离。可用慢速观察。按 F 精调，V 切换镜头，P 暂停。','When both axes turn green, press R to capture. The controller brakes, aligns, latches, repairs and releases. Use slow motion, F for fine control, V to switch cameras or P to pause.'),
   t('检修结束后按 J 回放本次航迹，在出舱页按 J 看本难度的最佳航迹。按 1、2、3 直达闭锁点，空格播放，左右键微调，B 切换慢速和逐帧步进，Z 倒放，H 隐藏控件。','After a run press J to review it, or J before launch to see your best in this mode. Use 1, 2 and 3 for the clamps, Space to play, arrows to step, B for slow motion and 24 fps steps, Z to reverse, H to hide controls.'),
   t('完成三处检修得一星。用时与速度增量各有一颗奖励星。Δv 只统计玩家控制的飞行和制动，最后的对接由独立系统完成。','Repair all three for one star. Time and delta-v each award another. Only piloted travel and braking count toward delta-v. The docking system manages final approach.')
 ]}
 const back=()=>btn('endPatrol',ico('back')+t('日出','Dawn'),'moteGhost')
 const slow=a=>btn('pilot:slow',a.slow?'0.4×':'1.0×','moteRate '+(a.slow?'on':''),press(a.slow)+' '+title(t('慢速辅助','Slow motion')))
 const intro=(a,ended)=>{
   const win=a.stage==='success',modeNow=pilots[a.mode]
   const result=win?t('三处修复','Repairs complete'):t('错过窗口','Window closed')
   const heading=ended?result:t('萤火检修艇','Mote')
   const last=ended&&a.tape!==null,available=last||!!p.traces[a.mode]
   const review=last?t('本次回放','Replay run'):t('最佳回放','Play best')
   const job=ended?`<span class="moteMarks">${stars(a.stars)}<span>${a.count} / 3　${a.elapsed.toFixed(1)} s　Δv ${a.spent.toFixed(2)} m/s</span></span>`:`<span>${t('舷外检修　/　三个接口','EVA REPAIR　/　THREE PORTS')}</span>`
   const aim=ended?`<span class="moteScores"><i class="${a.elapsed<=modeNow.seconds*.815&&win?'good':''}">★ ≤ ${(modeNow.seconds*.815).toFixed(1)} s</i><i class="${a.spent<=modeNow.fuel&&win?'good':''}">★ Δv ≤ ${modeNow.fuel} m/s</i></span>`:''
   return `<section class="moteUI brief">
   <div class="moteTop"><div class="moteBrand"><small>MOTE　/　35</small><h2>${heading}</h2>${job}</div>
     <div class="moteTools">
       ${available?btn(last?'flightLog:last':'flightLog:best',ico('film')+'<span>'+review+'</span>','moteGhost recEntry',title(review)+' '+disabled(!u.ready)):''}
       ${ib('pilot:deck','camera',a.deck?t('翼尖机位','Wingtip view'):t('舷侧机位','Deck view'))}
       ${back()}
     </div>
   </div>
   <div class="motePanel moteBrief">
     <div class="moteManual"><b>${ended?mode(a.mode):t('让两个刹停误差都变绿','Match both stopping guides')}</b>
       ${aim||'<span>'+t('点按方向键加减速，松开后继续滑行。两轴对准后点「捕获」。','Tap arrows to change speed. You will drift. Capture when both axes turn green.')+'</span>'}
     </div>
     <div class="moteLaunch">${[0,1].map(i=>btn('patrol:'+i,mode(i)+'<small>'+pilots[i].seconds+' s'+(p.patrols[i]?' · '+p.patrols[i]+'★':'')+'</small>','moteChoice '+(a.mode===i?'on':''),press(a.mode===i))).join('')}
     ${slow(a)}${btn(ended?'retryPatrol':'pilot:launch',(ended?t('再飞一次','Retry'):t('出舱','Launch'))+ico('next'),'primary',disabled(!u.ready))}</div>
   </div>
   </section>`
 }
 function transport(r){
   const a=r.sample,{duration,captures}=r.log
   const label=r.best?t('最佳航迹','Best flight'):t('本次航迹','Flight replay')
   const views=[t('跟随','Follow'),t('自动','Auto'),t('检修','Close')]
   const sec=r.position.toFixed(2)
   const go=(idx,i=targets[idx].bay)=>{
     const cut=captures[idx],valid=cut&&cut.contact<=duration
     const hint=t('跳到闭锁 ','Go to clamp ')+pad(i)
     return btn('rec:'+idx,pad(i),'moteGhost recTarget'+(valid&&Math.abs(cut.contact-r.position)<.32?' on':''),title(hint)+' '+disabled(!valid))
   }
   const name=t('回放时间','Replay time')
   const pulse=a.stage==='service'?a.grip>.999?t('闭锁','Latched'):a.action<3.64?t('对准','Align'):t('撤离','Release'):
     a.stage==='capture'||a.brake?t('制动','Brake'):lastStage(a)?t('结束','End'):t('滑行','Coast')
   const grip=captures.filter(c=>c.contact<=duration).map(c=>'<i style="left:'+c.contact/duration*100+'%"></i>').join('')
   return `<section class="moteUI moteReview">
    <div class="moteTop">
      <div class="moteBrand"><small>MOTE　/　REC</small><b>${label}　·　${mode(a.mode)}</b>
        <span>${pulse}　Δv ${a.spent.toFixed(2)} m/s</span></div>
      <div class="moteTools">
        ${btn('rec:eye',ico('camera')+views[r.eye],'moteGhost recEye',title(t('回放机位','Replay camera')))}
        ${ib('rec:clean','full',t('隐藏控件','Hide controls'))}
        ${ib('rec:back','back',t('结束回放','Close replay'))}
      </div>
    </div>
    <div class="motePanel recPanel">
     <div class="recTime"><time>${sec}</time>
      <div class="recTrack">${grip}<input type="range" id="recClock" style="--pct:${100*r.position/duration}%" min="0" max="${Math.ceil(duration*1000)}" step="1" value="${Math.round(r.position*1000)}" aria-label="${name}" aria-valuetext="${sec} s"></div>
      <time>${duration.toFixed(2)}</time></div>
     <div class="moteTools">
       ${ib('rec:reverse','play',r.reverse?t('正放','Play forward'):t('倒放','Play in reverse'),'recReverse '+(r.reverse?'on':''))}
       ${ib('rec:play',r.play?'pause':(r.reverse?r.position<=0:r.position>=duration)?'reset':'play',r.play?t('暂停回放','Pause replay'):t('播放航迹','Play flight'))}
       ${btn('rec:slow',r.slow?'0.4×':'1.0×','moteRate '+(r.slow?'on':''),press(r.slow)+' '+title(t('回放慢速','Slow replay')))}
       ${ib('rec:left','back',r.slow?t('上一帧','Previous frame'):t('后退一秒','Back a second'))}
       ${ib('rec:right','next',r.slow?t('下一帧','Next frame'):t('前进一秒','Forward a second'))}
       <span class="recKeys">${t('闭锁点','Clamp')}</span>${go(0)}${go(1)}${go(2)}
     </div>
    </div>
   </section>`
 }
 function render(){
   const a=u.dawn.patrol
   if(!a)return ''
   if(u.dawn.review)return transport(u.dawn.review)
   const ended=lastStage(a)
   if(a.stage==='brief'||ended)return intro(a,ended)
   const {target,limits,es,eh,ready,fast,within}=approachGuide(a)
   const busy=a.stage!=='flight'
   const lock=a.stage==='service'
   const remain=limits.seconds-a.elapsed
   const sec=remain.toFixed(1)
   const axis=(vertical,error,v,corridor,limit)=>{
     const on=Math.abs(error)<=corridor+1e-8&&Math.abs(v)<=limit+1e-8
     const less=vertical?'down':'left',more=vertical?'up':'right'
     const arrow=key=>({up:'↑',down:'↓',left:'←',right:'→'})[key]
     const axis=vertical?t('高度','VERT'):t('纵向','RAIL')
     const button=key=>btn('pilot:'+key,arrow(key),'motePulse',(title(axis+' '+arrow(key)))+' '+disabled(!a.go||busy))
     const direction=on?'✓':arrow(error>=0?more:less)
     return `<div class="moteAxis ${on?'ready':''}">${button(less)}<div><small>${axis}　${value(v)} m/s</small>
       <strong>${direction} ${number(error)} <small>m</small></strong></div>${button(more)}</div>`
   }
   const service=lock?a.action<1.06?t('微调姿态','Aligning'):a.action<3?t('接近接口','Approaching'):a.action<3.64?t('夹爪闭合','Latching'):a.action<4.43?t('连接成功','Connected'):t('退出接口','Backing out'):t('捕获制动','Braking')
   const prompt=!a.go?t('已暂停','Paused'):busy?service:ready?t('已进入捕获窗口','Ready to capture'):a.brake?t('制动中','Braking'):
    a.guardH||a.guardS?t('边界制动','Safety brake'):fast?t('速度过高，反向点按减速','Too fast. Tap in reverse.'):within?t('对准','Aligned'):t('刹停误差','Stopping error')
   const status=`<div class="moteInstruction"><b class="${ready?'good':fast?'hot':''}">${prompt}</b><span>${busy?'':('±'+limits.window.toFixed(2)+' / '+limits.vertical.toFixed(2)+' m　')}Δv ${a.spent.toFixed(1)} / ${limits.fuel}</span></div>`
   const controls=busy?`<div class="moteProgress"><i style="width:${Math.min(100,a.action*100/actionTime)}%"></i></div>`:
     `<div class="moteControls">
       ${axis(false,es,a.vs,limits.window,limits.speed)}${axis(true,eh,a.vh,limits.vertical,limits.lift)}
       <div class="moteSwitches">
       ${btn('pilot:fine',t('精调','Fine')+(a.fine?' ⅓':''),'secondary '+(a.fine?'on':''),press(!!a.fine))}
       ${btn('pilot:brake',t('制动','Brake'),'secondary',disabled(!a.go||a.brake||!a.vs&&!a.vh))}
       ${btn('pilot:grip',t('捕获','Capture')+ico('lock'),'primary',disabled(!ready||!a.go))}
       </div>
     </div>`
   return `<section class="moteUI ${busy?'busy':''}">
   <div class="moteTop"><div class="moteBrand"><small>MOTE　/　${pad(a.count+1)}　·　03</small>
      <b>${pad(target.bay)}　${jobs()[a.count]}</b>
      <div class="moteTimer ${remain<13?'bad':''}">${sec} s <i style="--time:${Math.max(0,remain/limits.seconds)*100}%"></i></div>
   </div>
   <div class="moteTools">
    ${slow(a)}${ib('pilot:eye',a.eye===2?'focus':a.eye===1?'camera':'orbit',t('切换机位','Cycle camera'))}
    ${ib('pilot:play',a.go?'pause':'play',a.go?t('暂停检修','Pause repair'):t('继续检修','Resume repair'))}${back()}
   </div></div>
   <div class="motePanel">${status}${controls}</div>
   </section>`
 }
 return {render,help}
}
