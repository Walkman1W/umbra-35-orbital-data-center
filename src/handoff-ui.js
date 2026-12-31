import {btn,ib,ico,pad,number as num,stars} from './glyph.js'
import {beacon,crosslinks,greenLight,newHead} from './handoff.js'

export function handoffUI(p,u,t){
  const label=()=>t('双镜接力','Optical relay')
  const command=(id,body,cls='',attr='')=>btn('slew:'+id,body,cls,attr)
  function render(){
    const s=u.dawn.pair
    const from=s.active?'B':'A',to=s.active?'A':'B'
    const home=u.dawn.returnTo==='map'?t('返回星图','To map'):t('轨道日出','Orbital dawn')
    const back=btn('endLink',ico('back')+home,'relayBack')
    const levels=btn('relayDrill:'+(1-s.mode),s.mode?t('标准模式','Standard'):t('极限模式','Expert'),'swapLevel')
    const title=s.mode?t('极限接力','Expert relay'):label()
    const perfect=s.log.filter(l=>l.green).length
    const log=s.log.map(e=>`<span class="${e.green?'good':'hot'}">${e.id}　${num(e.time)} s</span>`).join('')
    if(s.result){
      const win=s.result==='ok'
      const missed=s.result==='miss'
      const head=win?t('洪水图已接力送达','Flood map relayed'):missed?t('错过捕获窗口','Beacon lost'):t('原链路已断开','Link expired')
      const details=win?t(`${s.total} 次接力，${perfect} 次在双星重叠时完成。`,`${perfect} of ${s.total} handoffs inside the overlap.`):
        missed?t('跟随橙色光点直到锁定。试试半速，也可以在暂停时调整准星。','Follow the amber beacon until it locks. Try half speed or aim while paused.'):
        t('锁定后在绿色区间交接，最迟要在倒计时结束前按下接力。','After lock, hand off in the green band before the countdown runs out.')
      return `<section class="relayDock relayEnd"><header><b>${title}</b><span class="relayLeg">${t('最高','BEST')}</span>${stars(p.handoffs[s.mode])}</header>
       <h2>${head} ${win?stars(s.stars):''}</h2><p>${details}</p>
       <div class="relayLog">${log}</div><div class="relayKeys">${levels}${btn('relayDrill:'+s.mode,ico('reset')+t('再试一次','Retry'),'secondary')}${btn('endLink',home+ico('next'),'primary')}</div></section>`
    }
    const target=beacon(s),eye=s.heads[newHead(s)],fraction=s.seconds/s.duration
    const good=greenLight(s),late=fraction>s.green[1],warm=fraction<s.green[0]
    const color=good?'good':late?'bad':'hot'
    const xy=v=>`left:${(50+42*v.x).toFixed(2)}%;top:${(50+42*v.y).toFixed(2)}%`
    const info=!s.go?(!s.elapsed?t('点橙色信标预瞄。开始后跟随它，锁定时切到下一台。','Tap the amber beacon to aim. Start, follow it and hand off after lock.'):t('已暂停。可以先移动准星，再继续。','Paused. Adjust your aim, then resume.')):
      s.latched?(warm?t('已自动跟踪。等白线进入绿色区间再接力。','Tracking. Wait for the white line to enter the green band.'):
        good?t('双星重叠，立即接力。','Both satellites in view. Hand off now.'):t('马上接力，原链路即将断开。','Hand off now before the first link expires.')):
      t('点按或拖动准星，让白圈套住橙点，保持到锁定。','Tap or drag to hold the amber beacon inside the white circle.')
    const start=s.elapsed?t('继续','Resume'):t('开始','Start')
    const send=t('接力','Hand off')
    const cmd=s.go?command('send',ico('laser')+send,'primary '+(good?'ready':''),s.latched?'':'disabled'):command('play',ico('play')+start,'primary')
    const trail=Array.from({length:8},(_,i)=>beacon(s,s.round,Math.min(1,fraction+(i+1)*.024)))
    return `<section class="relayDock">
      <header>${back}<strong>${title}</strong>${stars(p.handoffs[s.mode])}
        <span class="relayLeg">${pad(s.round+1)} / ${pad(s.total)}</span>${!s.elapsed?levels:ib('relayDrill:'+s.mode,'reset',t('重新接力','Reset relay'))}</header>
      <div id="relayScope" role="group" aria-label="${t('光学信标，方向键微调','Optical beacon, arrow keys to steer')}">
        <i></i><i></i>${trail.map((v,i)=>`<span class="relayTrail" style="${xy(v)};opacity:${.85-i*.093}"></span>`).join('')}
        <span class="relayDot" style="${xy(target)}"></span>
        <span class="relayCmd ${!s.go&&!s.latched?'preAim':''}" style="${xy(s.aim)}"></span>
        <span class="relayCircle ${s.latched?'locked':''}" style="${xy(eye)};width:${84*s.radius}%"></span>
        <b>${to}　/　${crosslinks[s.round]}</b></div>
      <div class="relayInfo">
        <div class="relayData"><span>${from} · ${t('下传','Live')}</span> <b>${to} · ${s.latched?t('锁定','Locked'):Math.floor(s.tracking*100)+'%'}</b> <em class="${late?'bad':''}">${num(s.duration-s.seconds)} s</em></div>
        <div class="relayWindow"><i style="left:${100*s.green[0]}%;width:${100*(s.green[1]-s.green[0])}%"></i><b style="left:${100*fraction}%"></b></div>
        <p class="${s.latched?color:''}">${info}</p>
      </div>
      <div class="relayKeys">
        ${command('slow',s.speed+'×','secondary',`aria-pressed="${s.speed!==1}" aria-label="${t('切换速度','Change speed')} ${s.speed}×"`)}
        ${s.go?ib('slew:play','pause',t('暂停接力','Pause relay'),'secondary'):''}
        ${cmd}</div></section>`
  }
  const help=()=>[
    t('一台镜头保持下传，另一台捕获下一颗中继星。蓝色镜头正在发送，琥珀色镜头准备接班。每一轮都会交换。','One head sends while the other acquires the next satellite. Blue indicates transmission and amber indicates capture. The heads alternate each round.'),
    t('点击或拖动瞄准区，方向键微调。顺着虚线追踪橙点直到锁定。空格开始或暂停，按 R 接力。','Tap or drag in the finder. Use the arrows to trim. Follow the dotted path until lock. Space starts or pauses. R hands over.'),
    t('倒计时结束前交接。白线位于绿色区间时两颗星都在最佳视场内。每轮都在此时交接即可获得三星。','Hand off before timeout. Both links are strong in the green band. Hit it every round for three stars.')]
  return {render,help}
}
