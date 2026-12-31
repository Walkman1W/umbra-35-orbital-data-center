import {btn,ico} from './glyph.js'
import {bound} from './flight.js'
import {seatHeight,stroke,seated,inRange,suggestion,predictStop,masses,rateGrade,manipulator} from './seating.js'
const pressed=b=>'aria-pressed="'+!!b+'"'
const mm=(value,decimal=false)=>(1000*value).toFixed(decimal?1:0)
export function wristName(eye,t){
  return [t('自由','Free'),t('抓盘','Grapple'),t('导轨','Rail'),t('转轴','Bearing'),t('俯视','Overhead'),t('侧视','Broadside')][eye||0]
}
export function viewSwitch(eye,t){
 return btn('armEye',ico('camera')+'<b>'+wristName(eye,t)+'</b><kbd>V</kbd>','armCycle','aria-label="'+t('切换机械臂机位，当前','Cycle arm cameras, current ')+wristName(eye,t)+'"')
}
export function logMessage(landed,t){
 const last=landed?.at(-1)
 if(!last)return ''
 return t('精密落座　偏差 ','Soft seat　error ')+mm(Math.abs(seatHeight-last.gap),true)+' mm　'+['','◆','◆◆','◆◆◆'][rateGrade(last)]
}
export function releaseUI(q,t){
 const {u,release,lock,lift,opening}=manipulator(q)
 const steps=[t('下放','Lower'),t('锁止','Latch'),t('松爪','Open'),t('抬腕','Lift')]
 const index=u<.499?0:u<.64?1:u<.813?2:3
 const info=[t('保持腕部归零，沿导轨下行。','Zero roll. Travelling along the rails.'),
    t('四枚锁块内移，固定载荷。','Four pawls slide in to secure the load.'),
    t('锁块已就位。两枚夹指离开盘沿。','Locked. Both fingers clear the lip.'),
    t('抓盘已脱离，抬起机械腕。','Grapple clear. Raising the wrist.')][index]
 return `<div class="wristSequence"><div class="wristStrip">${steps.map((v,i)=>`<span class="${i===index?'active':i<index?'past':''}">${v}</span>`).join('')}</div>
   <p>${info}</p><div class="seatRead"><span>${t('锁块行程','Pawl travel')} <b>${mm(.12*lock)} mm</b></span>
   <span>${t('夹指开角','Jaw angle')} <b>${(opening*.371*180/Math.PI).toFixed(1)}°</b></span></div>
   <div class="seatRead"><span>${t('撤离高度','Retreat')} <b>${(lift*1.75).toFixed(2)} m</b></span>
   <span>${release===1?'✓ ':''}${Math.round(u*100)}%</span></div>
   <div class="seatStrip"><i style="width:${u*100}%"></i></div></div>`
}
export function slideUI(op,t){
 const s=op.slide
 const ready=seated(s),coast=predictStop(s,op.item)
 const scale=s.gap<=.167?.20:stroke
 const foreshorten=v=>bound(1-v/scale)*100
 const small=scale<1
 const title=t('目标 13–27 mm','Target 13–27 mm')
 const gears=[t('制停','Brake'),t('微降','Fine'),t('快降','Fast'),t('回升','Raise')]
 const cmd=suggestion(s,op.item)
 const alert=s.guard||s.notice==='raise'||s.notice==='hold'||s.notice==='miss'
 const text=ready?t('已停在绿色窗口，锁块可以接管。','Stopped in the green band. Engage the locks.'):
   s.guard?t('触发保护。用回升退出到 33 mm 以上。','Guard tripped. Raise past 33 mm to reset.'):
   s.notice==='hold'?t('先按制停，等载荷静止。','Brake first and let the load stop.'):
   s.notice==='miss'||s.gap<.013?t('超出窗口。用回升或微降调整。','Outside the band. Raise or fine lower.'):
   s.v<0?t('间隙增大中，注意预计停距。','Rising. Watch the predicted gap.'):
   coast>.39?t('快降接近。预计停距剩 300 mm 时切微降。','Use Fast. Switch to Fine near a 300 mm stop gap.'):
   t('微降接近 20 mm 时制停。可切慢速。','Brake in Fine near 20 mm. Use slow time to trim.')
 return `<section class="softSeat">
  <div class="seatRead"><span>${title}</span><span>${masses[op.item]} kg</span></div>
  <div class="seatFigures">
    <span>${t('间隙','Gap')}<b class="${inRange(s)?'good':''}">${mm(s.gap,small)}<small> mm</small></b></span>
    <span>${t('预计停距','Stop gap')}<b class="${coast<=0?'bad':Math.abs(coast-seatHeight)<.007?'good':''}">${mm(coast,small)}<small> mm</small></b></span>
    <span>${t('下行速度','Descent')}<b>${mm(s.v)}<small> mm/s</small></b></span>
  </div>
  <div class="seatTrack"><span style="left:${foreshorten(.027)}%;width:${1.4/scale}%"></span>
    <i style="left:${foreshorten(s.gap)}%"></i><b style="left:${foreshorten(coast)}%"></b>
  </div>
  <div class="seatScale"><span>${mm(scale)}</span><span>${small?t('末段放大','Fine scale'):t('下放行程','Travel')} · mm</span><span>0</span></div>
  <div class="seatNote ${alert?'bad':ready?'good':''}">${text}</div>
  <div class="seatGears">${gears.map((gear,i)=>btn('seatDrive:'+i,`<small>${i}</small>${gear}`,(s.gear===i?'chosen ':'')+(s.help&&cmd===i?'suggested':''),pressed(s.gear===i))).join('')}</div>
  <div class="seatActions">${btn('seatRun',ico(s.go?'pause':'play'),'ib','aria-label="'+(s.go?t('暂停','Pause'):t('继续','Resume'))+'"'+(!s.go&&s.v===0&&s.gear===0?' disabled':''))}
  ${btn('seatSlow','¼×',s.slow?'selected':'',pressed(s.slow))}
  ${btn('seatStep','+0.25 s','',s.v===0&&s.gear===0?'disabled':'')}
  ${btn('seatHelp',t('建议','Guide'),s.help?'selected':'',pressed(s.help))}</div>
  <div class="seatFinish">${btn('seatExit',t('返回对位','Align'),'seatBack')}
  ${btn('seatLatch',ico('check')+t('接合锁块','Engage locks'),'primary',ready?'':'disabled')}</div>
 </section>`
}
