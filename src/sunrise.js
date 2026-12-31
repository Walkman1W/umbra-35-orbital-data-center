import {kiteUI} from './kite-ui.js'
import {surveyUI} from './survey-ui.js'
import {arrayUI} from './array-ui.js'
import {thermalUI} from './thermal-ui.js'
import {coldUI} from './cold-ui.js'
import {moteUI} from './mote-ui.js'
import {handoffUI} from './handoff-ui.js'
import {restartView} from './restart-ui.js'
import {btn,ib,ico,pad} from './glyph.js'
import {dawnCameras,meridianTracks} from './shots.js'
import {dawnSeconds,solarDisc} from './horizon.js'

export function dawnUI(p,u,t){
  const cameras=()=>[t('全景','Dawn'),t('对接环','Port'),t('算力舱','Compute'),t('太阳翼','Solar'),t('散热翼','Thermal'),t('远景','Wide'),t('光链路','Optics'),t('遥感','Imager'),t('地球','Earth')]
  const d=u.dawn
  const drill=restartView(p,u,t),pair=handoffUI(p,u,t),flight=moteUI(p,u,t),bank=coldUI(p,u,t),loop=thermalUI(p,u,t),roll=arrayUI(p,u,t),tide=surveyUI(p,u,t),kite=kiteUI(p,u,t)
  function heading(){
    const phase=d.phase
    const n=dawnSeconds(phase)
    const lit=solarDisc(phase)
    const time='T '+(n<0?'−':'+')+' '+Math.abs(n).toFixed(1)+' s'
    const label=lit===0?t('地影','Shadow'):lit===1?t('日照','Sunlight'):t('日出','Sunrise')
    return `<span class="timeDawn"><em>${label}</em> <span>${time}</span> <small>◐ ${Math.round(lit*100)}%</small></span>`
  }
  function player(){
    const place=Math.round(d.phase*1000)
    const status=d.play?t('暂停日出','Pause dawn'):place>=998||!d.started?t('重播日出','Play dawn'):t('继续日出','Resume dawn')
    return `<div class="dawnBar">
        ${ib('dawnPlay',d.play?'pause':'play',status,'playDawn')}
        <div class="dawnScrub">${heading()}<input type="range" id="dawnClock" min="0" max="1000" value="${place}" step="1" style="--pct:${place/10}%" aria-label="${t('日出进度','Dawn time')}"></div>
        ${d.reel?ib('dawnReel','close',t('退出运镜','Leave film')):ib('dawnReset','reset',t('回到日出前','Rewind'))}
      </div>`
  }
  function panel(){
    if(d.kite)return kite.render()
    if(d.survey)return tide.render()
    if(d.sail)return roll.render()
    if(d.thermo)return loop.render()
    if(d.cold)return bank.render()
    if(d.patrol)return flight.render()
    if(d.pair)return pair.render()
    if(d.run)return drill.render()
    if(d.reel)return `<div class="dawnEdit"><span class="editSlate">${ico('film')} FIRST LIGHT</span><div id="sunPlayer">${player()}</div></div>`
    const earth=u.focus==='meridian'
    return `<section class="dawnTitle"><small>${earth?'MERIDIAN':'FIRST LIGHT'}　/　LEO</small><h2>${earth?t('晨昏线','Earth limb'):t('轨道日出','Orbital dawn')}</h2><div class="dawnActions">${btn('dawnReel',ico('film')+t('电影运镜','Watch film'),'bootEntry reelBtn')}${earth?btn('meridianNext',ico('map')+t(...meridianTracks[d.region].name)+ico('next'),'bootEntry','title="B"'):u.focus==='collar'?btn('limen',ico('camera')+t('昼门 · 捕获环','Limen collar')+ico('next'),'bootEntry'):u.focus==='wide'?btn('kite',ico('orbit')+t('鸢 · 中继站','Kite relay')+ico('next'),'bootEntry'):u.focus==='imager'?btn('survey:0',ico('camera')+t('河口测绘','Map Lan Bay')+ico('next'),'bootEntry'):u.focus==='solar'?btn('sail:0',ico('solar')+t('卷轴制动','Roll-out')+ico('next'),'bootEntry'):u.focus==='thermal'?btn('loop:0',ico('thermal')+t('热控联调','Coolant loop')+ico('next'),'bootEntry'):u.focus==='compute'?btn('cold:0',ico('chip')+t('带载检修','Live service')+ico('next'),'bootEntry'):u.focus==='network'?btn('relayDrill:0',ico('laser')+t('双镜接力','Relay drill')+ico('next'),'bootEntry'):btn('blackStart:0',ico('play')+t('日出复电','Restart drill')+ico('next'),'bootEntry')}${earth?btn('survey:0',ico('camera')+t('河口测绘','Map Lan Bay'),'bootEntry moteBtn'):u.focus==='collar'?btn('palisade',ico('thermal')+t('护环 07','Panel 07'),'bootEntry moteBtn'):u.focus==='compute'?btn('rail',ico('camera')+t('巡检车 R-35','R-35 rover'),'bootEntry moteBtn','title="0"'):u.focus==='vista'?btn('cupola',ico('station')+t('观测舱','Cupola'),'bootEntry moteBtn','title="D"'):u.focus==='network'?btn('tangent',ico('camera')+t('转台特写','Optics view'),'bootEntry moteBtn'):btn('patrol:0',ico('arm')+t('检修艇','Mote'),'bootEntry moteBtn')}</div></section>
      <div class="dawnDock">
        <div class="dawnButtons">${dawnCameras.map((v,i)=>btn('dawnShot:'+v,cameras()[i],v===u.focus?'on':'',`aria-pressed="${v===u.focus}"`)).join('')}</div>
        <div id="sunPlayer">${player()}</div>
        ${btn('dawnMission',(d.returnTo===5?ico('map')+t('部署星座','Build fleet'):ico('solar')+t('校准翼面','Align wings'))+ico('next'),'primary')}
      </div>`
  }
  const help=()=>d.kite?kite.help():d.survey?tide.help():d.sail?roll.help():d.thermo?loop.help():d.cold?bank.help():d.patrol?flight.help():d.pair?pair.help():d.run?drill.help():[
    t('拖动旋转，滚轮或双指缩放。1 到 9 切换机位。9 号朝向地球，按 B 在三条观测航迹间切换。8 号机位能看到下视相机，播放日出会伸出桅杆并打开遮光门。按 3 进入算力舱后可带载检修，按 7 可进入双镜接力。播放或拖动时间轴，观察太阳越过地球边缘。百分比表示可见日面占比。','Drag to orbit and scroll or pinch to zoom. Keys 1–9 switch cameras. In view 9 use B to cycle Earth tracks. View 8 follows the telescoping mast and the imager covers during sunrise. Select Compute for Live service or Optics for the relay drill. Play or scrub time to watch the Sun clear Earth. The percentage shows the visible solar disc.'),
    t('0 进入巡检车，O 查看护环 07，K 观看鸢号中继站，G 河口测绘，U 卷轴制动，T 热控联调，J 检修算力柜，I 驾驶检修艇。C 播放 30 秒电影运镜。空格暂停或继续，拖动模型随时接管镜头。H 隐藏界面，P 进入摄影。日出按 90 分钟轨道演示。','0 opens the R-35 rover. O opens Panel 07. K opens Kite relay. G maps Lan Bay. U controls roll-out. T opens the coolant loop. J services the server. I launches the inspection craft. C starts a 30-second camera sequence. Space pauses or resumes. Orbit to take control. H hides the controls. P opens Photo mode. Sunrise uses an illustrative 90-minute orbit.'),
    d.returnTo===5?t('已完成首圈。点击部署星座进入第六关，日出复电是额外挑战。','Orbit complete. Build fleet enters Mission 06. The restart drill is optional.'):t('校准翼面会进入第三关。转动站体，调节两组独立转轴。锁定的姿态会沿用至运行关。','Align wings enters Mission 03. Turn the hull and independently trim each set of wings. The locked attitude carries through to operations.')]
  return {panel,player,help}
}
