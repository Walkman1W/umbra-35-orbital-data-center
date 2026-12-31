import {span,rollState,assignments,gauge,advice} from './blanket.js'
import {btn,ib,ico,stars} from './glyph.js'
const check=v=>'aria-pressed="'+!!v+'"'
const fmt=(n,len=2)=>n.toFixed(len)
const width=v=>fmt(100*v/span)+'%'
export function arrayUI(p,u,t){
 const help=()=>[
  t('两根复合材料支撑杆从卷轴释放时恢复截面，推动太阳翼展开。你负责调节磁制动，保护柔性电连接。预览时拖动长度条，查看银色端盖、橙色转盘、铜绕组和卷层。白线每转一圈，放出的长度会随卷径变化。','Two flattened composite booms uncoil and recover their shape, driving deployment. Regulate the brake to protect flexible joints. Drag the preview to see the rotating index, copper coils and shrinking roll. Each turn releases less material as the roll shrinks.'),
  t('空格启动或暂停。0 档自由释放，1–4 档逐渐加大制动。橙段前约 0.6 米开始减速，离开后解除制动。最后 0.6 米切到 4 档。速度超出橙色区域标记的限值会增加损伤，损伤超过 100%、超时或末速太高均需重试。','Space starts or pauses. Gear 0 releases the brake. Gears 1–4 apply increasing resistance. Slow down about 0.6 m before an amber strip. Release after it clears. Use 4 for the last 0.6 m. Finish before timeout, below the end speed and within 100% wear.'),
  t('V 换镜头，H 收起界面，F 四分之一速，B 显示建议。X 前进半秒并暂停，Z 回退四秒。R 回到长度预览。回放时按 A 接管。此处只对第一对太阳翼做工厂试验，配电读数是已展开面积的日照额定功率。','V switches camera. H hides the HUD. F selects quarter speed. B shows advice. X advances half a second and pauses. Z rewinds four seconds. R resets to preview. A takes control of a replay. The displayed rating is the exposed area of the first pair at design illumination.'),
  t('标准限时 50 秒，极限 46 秒。损伤 ≤ 45.2% 且分别在 45 / 44 秒内完成得两星，损伤 ≤ 15.4% 且在 41 / 40 秒内完成得三星。成绩优先比较星数，其次比较时间。','Normal allows 50 seconds and Expert 46. Finish in 45 / 44 seconds with up to 45.2% wear for two stars. Aim for 41 / 40 seconds and ≤ 15.4% wear for three. Ranking considers stars first, then time.')
 ]
 function render(){
   const c=u.dawn.sail,a=c.a
   const {eye,preview,source}=c
   const best=p.sails[a.mode],spec=assignments[a.mode]
   const g=gauge(a),view=preview?rollState(c.length):g
   const {s,turns,radius}=view
   const state=[t('展开','Tracking'),t('制动器','Brake'),t('边梁','Boom'),t('全站','Orbit')]
   const record=best?btn('sailBest',ico('film')+t('最佳','Best')+' '+fmt(best.time,1)+' s','sailBest'):''
   const level=source?t('回放','Replay'):a.go?t('释放','Live'):t('暂停','Paused')
   const metrics=(title,value,unit,cls='')=>`<div class="sailMetric ${cls}"><small>${title}</small><b>${value}</b> ${unit}</div>`
   const modes=[t('标准','Normal'),t('极限','Expert')]
   const wear=100*a.loss/.84
   const uiName=t('太阳翼展开','Solar release')
   const tape=`<div class="sailMeasure">
       <i class="sailTick" style="width:${width(s)}"></i>
       ${spec.limits.map(([x,y,v])=>`<span class="sailZone" style="left:${width(x)};width:${width(y-x)}"><b>${fmt(v)}</b></span>`).join('')}
       <i class="sailZone sailEnd" style="right:0;width:${width(.6)}"><b>${fmt(spec.cap,spec.cap===.163?3:2)}</b></i>
       <i class="sailPlane" style="left:${width(s)}"></i>
       ${preview?`<input type="range" min="0" max="1820" value="${Math.round(s*100)}" id="sailLength" aria-label="${t('预览展开长度','Preview extension')}">`:''}
     </div>`
   const hud=`<div class="sailStrip">
     ${metrics(t('展开长度','Payout'),fmt(s),'m')}
     ${preview?metrics(t('卷径','Diameter'),Math.round(radius*2000),'mm'):metrics(t('速度','Speed'),fmt(a.v,3),'m/s',a.v>g.limit?'warning':'')}
     ${preview?metrics(t('旋转圈数','Revolutions'),fmt(turns),''):metrics(t('损伤','Wear'),fmt(wear,1),'%',wear>45?'warning':'')}
     ${preview?metrics(t('双翼额定','Pair rating'),fmt(view.f*32.76,1),'kW'):metrics(t('剩余时间','Time left'),fmt(Math.max(0,spec.deadline-a.time),1),'s')}
     </div>`
   const target=g.target
   const need=target?target[2]:spec.cap
   const remaining=target?g.inZone?target[1]-s:target[0]-s:span-s
   const cue=g.inZone?t('限速还剩','Zone left'):target?t('距限速段','Next zone'):t('距锁止','To lock')
   const action=c.tip?t('建议 '+advice(a)+' 档','Try '+advice(a)):t('制动','Brake')
   const controls=`<div class="sailActive">
     <span class="sailNow ${a.v>g.limit?'warning':''}">${cue} ${fmt(remaining)} m　≤ ${fmt(need,need===.163?3:2)} m/s</span>
     <span class="sailRp">${fmt(g.omega*30/Math.PI,1)} rpm　${fmt(g.power,1)} W</span>
   </div>
   <div class="sailCockpit">
    <div class="sailGear"><span>${action}</span>${[0,1,2,3,4].map(k=>btn('sailGear:'+k,k,k===a.lever?'chosen':'',check(a.lever===k)+' aria-label="'+t('制动 '+k+' 档','Brake '+k)+'"'+(source?' disabled':''))).join('')}</div>
    <div class="sailBar">
      ${btn('sailPlay',ico(a.go?'pause':'play'), 'primary','aria-label="'+(a.go?t('暂停','Pause'):t('继续','Resume'))+'"')}
      ${btn('sailBack','−4 s','','title="'+t('回退四秒','Rewind four seconds')+'"')}
      ${btn('sailStep','+0.5 s','', 'title="'+t('推进半秒','Advance half a second')+'"')}
      ${btn('sailSlow',c.slow?'¼×':'1×',c.slow?'chosen':'',check(c.slow))}
      ${source?btn('sailTake',t('接管','Take')):btn('sailTip',t('建议','Hint'),c.tip?'chosen':'',check(c.tip))}
    </div>
   </div>`
   const intro=`<div class="sailInvite"><p>${t('拖动行程尺预览。启动后在橙段前减速，末段用 4 档锁止。','Drag to preview. Brake before amber zones. Finish on 4.')}</p>
      <div>${record}${btn('sailPlay',ico('play')+t('启动','Start')+'　'+spec.deadline+' s','primary',u.ready?'':'disabled')}</div></div>`
   const reason={fast:t('末速过高 · 提前用 4 档','Too fast · brake earlier'),late:t('超时 · 在区间外松刹车','Timeout · coast outside zones'),
      strain:t('连接片受损 · 提前减速','Overload · slow down sooner'),pass:t('卷轴已锁止','Locked')}[a.notice]||''
   const result=`<div class="sailResult">
     <div>${stars(a.stars)}<b>${reason}</b><span>${fmt(a.time)} s　·　${fmt(a.braking,1)} J</span></div>
     <div>${btn('sailBack','−4 s')}${btn('sailReplay',ico('film')+t('回放','Replay'))}${btn('sailReset',t('重试','Retry'))}${btn('sailNext',t('换工况','Switch'),'primary')}</div>
   </div>`
   return `<section class="sailUI">
     <div class="sailTools">
       ${btn('sailExit',ico('back')+t('日出','Dawn'))}
       ${btn('sailEye',ico('camera')+'0'+(eye+1)+'　'+state[eye],'','title="'+t('切换机位 V','Camera V')+'"')}
       ${ib('sailClean','focus',t('隐藏界面','Hide controls'))}
     </div>
     <div class="sailBox ${a.notice?'sailOver':''}">
       <div class="sailRow">
         <div class="sailTitle">
           <small>PV　 /　01 + 02</small>
           <h2>${uiName}</h2>
           ${preview?`<div>${modes.map((v,j)=>btn('sailMode:'+j,v,j===a.mode?'chosen':'',check(j===a.mode))).join('')}</div>`:
             `<span>${modes[a.mode]}　/　${a.notice?fmt(a.time,1)+' s':level}${ib('sailReset','reset',t('重新开始','Restart'))}</span>`}
         </div>
         ${hud}
       </div>
       ${tape}
       ${preview?intro:a.notice?result:controls}
     </div>
   </section>`
 }
 return {render,help}
}
