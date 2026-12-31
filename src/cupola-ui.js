import {btn,ib,ico,pad} from './glyph.js'
import {cupolaCuts,cupolaEye} from './cupola-shot.js'
export const skiffHelp=t=>[
 t('观测舱 · 日出值班席','Cupola · Dawn watch'),
 t('三块屏依次显示应急电路、过境时刻和洪水图下传。点屏幕凑近看，再点一次退回驾驶席。拖动环绕，滚轮或双指改变船距。仪表读数来自动力系统的演示指令。','The pilot sees the reserve bus, the pass and the flood map. Click a display to lean in or back. Drag to orbit. Scroll or pinch to change range. The instruments run a demonstration of the same restart.'),
 t('C 看八镜短片。空格只走时。F 慢放，J 控制遮光帘，1–8 选机位，H 隐藏，P 摄影。按 E 接管复电，L 进入极限。作业中按 V 切换舱内和舱外。','C plays eight shots. Space advances time. F slows, J shades, 1–8 select a camera, H hides controls, P opens photo mode. Use E to take over, L for Expert and V to swap inside and outside during the drill.')
]
export function skiffUI(k,t){
 const i=cupolaEye(k)
 const f=Math.round(k.frame)
 const label=t(...cupolaCuts[i])
 const camera=t('选择机位','Select view')
 const shade=k.shade===1?t('放下','Down'):k.shade===2?t('收起','Up'):t('自动','Auto')
 const time=((k.frame-1)/24).toFixed(1)
 const slider=`<input id="kiteClock" aria-label="${t('观测舱时刻','Cupola time')}" type="range" min="1" max="720" step="1" value="${f}" style="--cp-rail:${100*(f-1)/719}%">`
 const menu=k.menu?`<div class="cpAngles" role="group" aria-label="${camera}">${cupolaCuts.map((row,j)=>btn('kiteView:'+j,`<b>${pad(j+1)}</b>${t(...row)}`,i===j?'active':'',`aria-pressed="${i===j}"`)).join('')}${btn('blackStart:1',ico('power')+t('极限复电','Expert restart'),'cpExpert')}</div>`:''
 return `<section class="cpRail" aria-label="${t('观测舱','Cupola')}">
    ${menu}
    ${btn('kiteExit',ico('back')+`<span>${t('日出','Dawn')}</span>`,'cpExit',`aria-label="${t('离开观测舱','Leave cupola')}" title="K"`)}
    ${btn('kiteFilm',ico(k.rail?'close':'film')+`<span>${k.rail?t('接管','Manual'):t('运镜','Film')}</span>`,k.rail?'cpFilm on':'cpFilm',`aria-label="${k.rail?t('停止运镜','End film'):t('驾驶席短片','Pilot film')}" title="C"`)}
    ${ib('kitePlay',k.play?'pause':'play',k.play?t('暂停','Pause'):t('走时','Run clock'),'cpPlay')}
    <output>${time}<span> s</span></output>
    ${slider}
    ${btn('kiteRate',k.rate===1?'1×':'¼×','cpRate',`aria-label="${t('切换慢放','Slow motion')}" title="F"`)}
    ${btn('kiteShade',ico('solar')+`<span>${shade}</span>`,'cpShade',`aria-label="${t('遮光帘','Filter')} · ${shade}" title="J"`)}
    ${btn('kiteAngle',ico('camera')+`<span>${label}</span>`,'cpAngle',`aria-label="${camera} · ${label}" aria-expanded="${!!k.menu}" title="B"`)}
    ${btn('blackStart:0',ico('power')+t('接管复电','Restart'),'cpTake',`title="E"`)}
 </section>`
}
