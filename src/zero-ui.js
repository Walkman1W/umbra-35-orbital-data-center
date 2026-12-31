import {btn,ib,ico,pad,stars} from './glyph.js'
import {plans,hz,forecast,worst,canJog,canLock,target,error,residual} from './zero.js'
import {slowZone} from './zero-actions.js'
import {bound} from './flight.js'

export const zeroHelp=t=>[
 t('选正转或反转。橙框是目标，青线是现在制动会停的位置。青线进入橙框时按空格制动。松手后电机仍会转。','Pick a drive direction. The orange band is your target. The cyan needle predicts where you will stop. Brake with Space as the needle enters the band. The motor stays on after you let go.'),
 t('停稳后用 Z / X 向两侧微调，每次四分之一格。停在容差带内稍等，系统会自动记录。每格约 0.176°。','Use Z / X to jog by a quarter division after stopping. Hold still inside the tolerance band to register. Each line is about 0.176°.'),
 t('A / D 控制方向，Q 切低档，F 切辅助慢速，P 暂停。高速制动容易过热，先选低档。V 换机位，B 回看最佳，H 隐藏界面。','A / D change direction. Q toggles low gear, F toggles slow assist, P pauses. Start in low gear to keep the brake cool. V changes camera, B replays your best and H hides controls.')
]
const signed=(x,n=2)=>(x<-.5*10**-n?'−':x>.5*10**-n?'+':'')+Math.abs(x).toFixed(n)
const active=b=>'aria-pressed="'+!!b+'"'
function note(c,t){
 const s=c.s,p=plans[s.mode],b=p.band,dx=error(s),stop=residual(s)
 if(c.confirm)return t('再按一次重置。其他指令取消。','Reset again to confirm. Any other control cancels.')
 if(s.end)return ''
 if(c.replay)return t('正在回放最佳校准','Reviewing your best run')
 if(!c.play&&s.ticks>0)return t('已暂停 · 点继续或给出指令','Paused · Resume or issue a command')
 if(s.jog)return t('微调中 · ¼ 格','Moving a quarter division')
 if(canLock(s))return t('保持不动，正在确认…','Hold still to confirm…')
 if(!s.go&&s.v)return t('制动中 · 停稳后可微调','Braking · Jog after stopping')
 if(s.go&&Math.abs(stop)<=b)return t('现在制动','BRAKE NOW')
 if(s.go&&(Math.sign(stop)!==s.go||Math.abs(s.x)>44&&s.x*s.go>0))return t('制动，停稳后反转','Brake, then reverse')
 if(s.go)return t('青线进入橙框时制动','Brake as cyan enters orange')
 if(Math.abs(dx)<2)return dx>0?t('微调 + ¼ 格','Jog +¼'):t('微调 − ¼ 格','Jog −¼')
 if(!s.eco&&s.duty+p.load>1)return t('先切低档，避免制动过热','Select low gear before moving')
 return dx>0?t('点「正转」靠近目标','Tap Forward to approach'):t('点「反转」靠近目标','Tap Reverse to approach')
}
function scale(s,t){
 const p=plans[s.mode],gap=error(s)
 const extent=Math.max(6.2,Math.abs(gap)*1.15)
 // The central hairline is the current sensor. The blue needle is the
 // inertial endpoint. Tick labels move continuously under both cursors.
 const at=x=>(50+48*(x-s.x)/extent).toFixed(3)+'%'
 const stride=extent>25?4:extent>13?2:1
 const ticks=[]
 const low=Math.ceil((s.x-extent*1.06)/stride)*stride
 for(let v=low;v<s.x+1.06*extent;v+=stride){
   const long=!(v%(stride*4))
   ticks.push(`<i class="${long?'large':''}" style="left:${at(v)}">${long?' <small>'+signed(v,0)+'</small>':''}</i>`)
 }
 const label=t('距离','To go')+' '+signed(gap)
 const start=Math.max(1,50+48*(gap-p.band)/extent),end=Math.min(99,50+48*(gap+p.band)/extent)
 return `<div class="zScale" role="img" aria-label="${label}">
   ${ticks.join('')}
   <span class="zGate" style="left:${start.toFixed(3)}%;width:${(end-start).toFixed(3)}%"></span>
   <span class="zAt"></span>
   <span class="zStop" style="left:${at(forecast(s))}"></span>
 </div>`
}
const failure=(key,t)=>key==='hot'?t('制动过热','Brake too hot'):key==='limit'?t('超出行程','Travel limit'):t('超过时限','Time expired')
const cause=(key,t)=>key==='hot'?t('低档制动消耗更少，停车等待也能降温。','Brake from low gear. Let the drive cool at rest.'):key==='limit'?t('留意方向，在 ±52 格之前制动。','Check direction and brake before ±52.'):t('提前看青线，停稳后用微调收尾。','Watch the stop needle. Jog after stopping.')
export function zeroUI(p,k,t){
 const c=k.zero,s=c.s,m=s.mode,plan=plans[m],best=p.zero[m].best
 const ready=canJog(s),lock=canLock(s)
 const hit=Math.abs(residual(s))<=plan.band
 const slow=!!(c.assist&&slowZone(s))
 const label=c.play?t('暂停','Pause'):s.ticks?t('继续','Resume'):t('开始','Start')
 const won=s.end==='ok'
 const key=(k,name)=>`<small>${k}</small>${name}`
 const button=(code,text,type='',on=false,off=false)=>btn('zeroMotor:'+code,text,type+(on?' on':''),active(on)+(c.replay||off?' disabled':''))
 const head=`<div class="zHeader"><div><small>VERNIER　 /　 ${pad(m+1)}</small><h2>${t(...plan.name)}</h2></div>
    <div class="zTabs">${plans.map((v,j)=>btn('zeroMode:'+j,pad(j+1),j===m?'active':'',active(m===j)+' aria-label="'+t(...v.name)+'"')).join('')}</div>
   </div>`
 const lower=`<div class="zMore">
   ${!s.end?ib('zeroPlay',c.play?'pause':'play',label):''}
   ${!s.end?btn('zeroAssist',slow?'¼×':t('缓速','Assist'),c.assist?'on':'',active(c.assist)+' aria-label="'+t('自动慢速','Auto slow')+'"'):''}
   ${c.old?btn('zeroBack',t('退出回放','Exit replay')):btn('zeroReset',ico('reset')+(c.confirm?t('确认','Confirm'):t('重置','Reset')),c.confirm?'on':'')}
   ${best?btn('zeroBest',ico('film')+t('最佳','Best')+' '+best.time.toFixed(1)+'s','zBest'):''}
 </div>`
 const sequence=`<div class="zSeq">${t('顺序','Track')}　${plan.indices.map((v,j)=>`<i class="${j<s.i?'done':j===s.i?'next':''}">${j<s.i?'✓ ':''}${signed(v,0)}</i>`).join(' › ')}</div>`
 const over=`<div class="zResult">
   <h3>${won?t('校准完成','Calibrated'):failure(s.end,t)} ${won?stars(s.stars):''}</h3>
   ${won?`<p>${c.record?t('新的最佳记录 · ','New best · '):''}${t('三星目标','Three medals')} ≤ ${plan.par} s　±${plan.fine}　≤ 94%</p>`:`<p>${cause(s.end,t)}</p>`}
   <div class="zRecap"><span>${t('用时','Time')}<b>${(s.ticks/hz).toFixed(2)} s</b></span>
     <span>${t('最大偏差','Max error')}<b>${s.locks.length?worst(s).toFixed(3):'—'}</b></span>
     <span>${t('制动峰值','Peak heat')}<b>${Math.round(s.peak*100)}%</b></span></div>
   ${won&&m<2?btn('zeroMode:'+(m+1),t('下一项','Next')+' · '+t(...plans[m+1].name)+ico('next'),'zMain'):''}
   ${!won?btn('zeroReset',ico('reset')+t('再试一次','Retry'),'zMain'):btn('relayEnter:'+m,ico('laser')+t('星间接力','Crosslink'),m===2?'zMain':'')}
 </div>`
 const view=t(...[['读头','Reader'],['晨光','Sunrise'],['滚子','Rollers'],['全景','Drum']][c.camera])
 const heat=bound(s.duty)*100
 return `<div class="zStage">
   <div class="zTools">${btn('zeroExit',ico('back')+(c.old?t('回到现场','Live'):t('回转环','Bearing')))}
     ${btn('zeroView',ico('camera')+view,'','title="'+t('切换机位','Camera')+' · V"')}</div>
   <section class="zDeck" aria-label="${t('回转环校准','Bearing calibration')}">
   ${head}
   <div class="zClock">${sequence}<strong>${Math.max(0,plan.seconds-s.ticks/hz).toFixed(1)} s</strong></div>
   ${s.end?over:`<div class="zWork">
     <div class="zNumbers">
       <span>${t('位置','Position')}<b>${signed(s.x)}</b></span>
       <span class="zForecast">${t('预计停点','Stop at')}<b>${signed(forecast(s))}</b></span>
       <span class="zTarget">${t('目标','Target')}<b>${signed(target(s),0)} <em>±${plan.band}</em></b></span>
     </div>
     ${scale(s,t)}
     <div class="zInfo"><em>${signed(s.v)} ${t('格/秒','div/s')}</em>
       <span class="${heat>76?'zWarm':''}">${t('制动负荷','Heat')} <i><i style="width:${heat}%"></i></i> ${Math.floor(heat)}%</span></div>
     <strong class="zCue${hit&&s.go?' apply':lock?' lock':''}">${note(c,t)}
       <i style="width:${s.hold/plan.hold*100}%"></i>
     </strong>
     <div class="zMotors">
       ${button(-1,key('A',t('反转','Reverse')),'',s.go===-1,!!s.jog)}
       ${button(0,key('S',t('制动','Brake')),'zBrake'+(s.go&&hit?' hit':''),!s.go&&!!s.v,!!s.jog)}
       ${button(1,key('D',t('正转','Forward')),'',s.go===1,!!s.jog)}
       ${button(-2,key('Z','− ¼'),'',s.jog?.sign<0,!ready)}
       ${button(3,key('Q',s.eco?t('低档','Low'):t('快档','Fast')),'zEco',s.eco,!!s.jog)}
       ${button(2,key('X','+ ¼'),'',s.jog?.sign>0,!ready)}
     </div>
   </div>`}
   ${lower}
   </section>
 </div>`
}
