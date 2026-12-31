// Paired studies. All right-hand plates use flight hardware in a read-only
// state. Construct the pose once on entry, not during the render loop.
import {dawnActuators,solarDisc} from './horizon.js'
import {previewFrame} from './prologue.js'
import {inspectionFrame} from './inspection.js'
import {kiteSession,plateSession,ternSession,limenSession,vernierSession,tangentSession,kiteFrame} from './kite-actions.js'
import {groupSession} from './group-play.js'
import {surveyFrame} from './survey-actions.js'
import {pass} from './survey.js'
import {ico,ib,btn,pad} from './glyph.js'

import {evaMovie} from './eva-shots.js'
import {roofMovie} from './rail-shots.js'
import {seedSession,seedFrame} from './seed-shot.js'
import {craneScene,gantryDefaults} from './gantry-shot.js'
import {cupolaSession} from './cupola-shot.js'
const station=(focus,phase=.805)=>()=>({focus,phase,day:solarDisc(phase),...dawnActuators(phase)})
const film=seconds=>()=>previewFrame(seconds)
const patrol=frame=>()=>inspectionFrame(frame/24)
const study=k=>()=>kiteFrame({...k(),clean:true},false)
const yard=()=>{
 const {preview,...stage}=previewFrame(51.97)
 return stage
}
const wrist=()=>{
 const {preview,...stage}=previewFrame(44.31)
 return {...stage,armEye:1,arm:{...stage.arm,locked:true,action:.632}}
}
const formation=()=>groupSession({map:{built:[]}})
const imager=()=>({focus:'imager',...surveyFrame({s:pass(2),eye:0,now:0,clean:true})})

// Actions tagged with @ are playback positions, never a campaign reset.
export const studies=[
 [station('wide',.866),'sunrise','沿主桁架看过去，远端的光学平台刚刚见光。','Follow the spine to the sunlit optical deck.'],
 [station('vista',.122),'darkroom','暗面只留工作灯。看地球反光怎样勾出桁架。','Earthshine outlines the truss between the work lights.'],
 [patrol(538),'dispatchLoop:0','追踪接头两侧的供液管和回液管。','Trace the supply and return lines on either side of the joint.'],
 [patrol(701),'dispatchRack:0','抽屉有独立冷板，拉出后可以沿导轨整件更换。','Each drawer slides out with its own cold plate.'],
 [film(53.84),'sunrise','实机采用长桁架，让受光面与散热面分开转动。','A long truss gives the two wing systems separate pivots.'],
 [film(35.96),'@33','先展开电池毯，再转动背后的散热板。','The solar blankets unroll before the radiators open.'],
 [patrol(964),'dispatchMote:0','检修艇靠短促点火靠泊，停在机械腕可及的地方。','The service craft brakes within reach of the wrist.'],
 [study(()=>({...formation(),camera:2,frame:539})),'dispatchGroup','对照站间的相对朝向。编队视图压缩了间距。','Compare the headings. This view compresses the distance between stations.'],
 [station('thermal',.904),'dispatchLoop:0','白翼侧面对日，板面尽量朝向深空。','The white panels turn edge-on to the Sun and radiate into space.'],
 [patrol(1203),'dispatchBeam:0','两台望远镜共用基座，各自瞄准不同的目标。','The two telescopes share a deck and point independently.'],
 [film(9.69),'@6.4','看喷流如何照亮箭体和导流槽内壁。','Watch the exhaust light the rocket and the trench walls.'],
 [film(42.62),'openArm','转到载荷背后，检查搬运点与导轨的位置。','Orbit behind the payload to see the pickup and rail alignment.'],
 [film(27.42),'@26.5','交会时两组翼面都收拢，为来船留出通道。','Both wing sets stay folded to clear the approach corridor.'],
 [station('vista'),'sunrise','拖到右边看原画，再拉回左边，绕到朝阳的一侧。','Slide right for the painting. Slide left and orbit to the sunlit side.'],
 [()=>({...station('collar',.829)(),palisade:{camera:0,frame:42,rail:false,clean:true,turn:[0,0],level:3}}),'dispatchLimen','从舱口向外看，导向瓣在锁钩之前接触来船。','Look out from the hatch. Guide petals meet the visitor before the hooks.'],
 [station('network',.936),'dispatchTangent','沿镜筒找到俯仰轴，再看底座上的方位轴。','Find the elevation pivots on the barrels and the azimuth bearings below.'],
 [film(4.23),'@2.875','巡检道低于平台。湿润路面映出塔架工作灯。','The wet service road reflects the gantry lights below the deck.'],
 [yard,'berth','船坞有七个舱位，桁架两侧为搬运设备留出了空间。','Seven bays line the spine with clearance for cargo operations.'],
 [film(46.67),'berth','拖船在轨道外侧接货，最后一段由导轨接手。','The tug carries cargo to the rail for the final slide into place.'],
 [patrol(861),'dispatchMote:0','喷口成对布置，制动时仍能调整侧向位置。','Paired jets correct lateral drift under braking.'],
 [patrol(755),'dispatchRack:0','观察铜色冷板、软管和算力芯片之间的热路径。','Follow heat from the processors to the copper plates and coolant lines.'],
 [patrol(224),'dispatchSail:0','卷筒放出电池毯，边缘的支撑带一起伸展。','The roll pays out the blanket and its edge supports together.'],
 [wrist,'openArm','把镜头移到腕部，检查锁爪和导向面之间的间隙。','Zoom into the wrist to check clearance around the jaws.'],
 [station('imager',.92),'imager','遥感相机伸出遮光筒，让镜头避开站体反光。','The camera deploys its baffle to shade the entrance pupil.'],
 [imager,'dispatchSurvey:0','左侧是虚构的澜湾。右侧是执行制图任务的相机。','Fictional Lan Bay on the left. The survey camera on the right.'],
 [study(kiteSession),'dispatchKite','中继站两侧的太阳翼和散热翼分别展开。','The relay opens its arrays and radiator vanes separately.'],
 [study(()=>kiteSession(true)),'dispatchEcho','看双侧耳轴如何托住整台地面望远镜。','The two trunnions carry the ground telescope above its base.'],
 [station('compute',.889),'dispatchRack:0','斜光下观察隔热毯的折痕、接缝与外露线束。','Raking light reveals the blanket seams, creases and wiring.'],
 [study(formation),'dispatchGroup','对照近端中继站与远处母站的比例。站间距已压缩。','Compare the relay and main station. Station spacing is compressed.'],
 [study(tangentSession),'dispatchRelay:0','切到光链路任务，控制两台镜筒交接同一批数据。','Take the controls and hand the data stream from one telescope to the other.'],
 [study(vernierSession),'dispatchZero:0','观察固定指针与转动刻度，再试着让它们对零。','Watch the moving scale under the pointer, then try to align zero.'],
 [study(limenSession),'dispatchLimen','三片黄色导向瓣引导来船，六根阻尼杆吸收接触位移。','Three gold petals guide the approach. Six dampers take up the stroke.'],
 [study(ternSession),'dispatchTern','查看脊梁下的铜管和八组喷口。三个锁座对应昼门的三只锁钩。','Trace the piping between eight jet clusters. Three keepers mate to the three hooks on Limen.'],
 [study(plateSession),'dispatchPalisade','按 C 看检修短片。白色细带贴着金色保温层，沿管线找到橙蓝锁片。','Press C to watch the service film. Follow the tracers on the insulation to the two locking tabs.'],
 [()=>({...station('meridian',.738)(),meridian:0}),'meridian','灯光来自夜间地表图。按 B 换一条观测航迹，拖进度条看云层换色。','City lights follow the night mosaic. Use B to change tracks, then scrub through dawn.'],
 [study(cupolaSession),'dispatchCupola','点三块仪表可凑近看。按 C 看驾驶席短片，E 接管日出复电。','Click the displays to lean in. Press C to watch or E to take over the restart.'],
 [()=>craneScene(gantryDefaults()),'dispatchGantry','沿轨道移动门架，观察落座销和五节伸缩臂。','Look under the module for the guide pins, then inspect all five stages of the ram.'],
 [()=>seedFrame(seedSession()),'dispatchSeed','看物镜里的地球倒影。把时间拨回零，观察三折太阳翼和独立的散热调向轴。','Find Earth reflected in the objective. Scrub to zero to see the hinged panels and radiator spindles deploy.'],
 [()=>roofMovie(602,{rail:false}),'dispatchRail','从抱轨轮看向地平线，再切到光路机位找橙色测点。','Follow the keeper wheels to the horizon. Switch to Optics to find the orange target.'],
 [()=>evaMovie(602,{rail:false}),'dispatchEva','绕到面罩前看地球的倒影，再亲手校准 03 舱的锁紧扭矩。','Orbit to the gold visor for a reflection of Earth, then set the lock torque on bay 03.']
]
export function studyIndex(hash){
 const match=/^#compare-([0-9]{1,2})$/.exec(hash)
 return match&&studies[+match[1]-1]?+match[1]-1:-1
}
export function poseFor(i){
 return {view:'sunrise',focus:'wide',day:1,film:0,load:100,panels:12,failed:false,racks:['ai','cell','cool'],
   ...studies[i][0](),freeze:true,exhibit:true}
}
export function plateValues(pct,t){
 const zone=pct===0?'live':pct===100?'art':'both'
 return {zone,value:t('概念图 '+pct+'%，实机 '+(100-pct)+'%','Concept '+pct+'%, live '+(100-pct)+'%')}
}

// Keep the separator outside the orbit canvas so a two-finger pinch never
// competes with its gesture. Both planes use the same CSS aperture.
export function exhibitUI(u,p,t,img,title){
 const page=u.index+1,entry=studies[u.index]
 const {zone:side,value}=plateValues(u.split,t)
 const zone=u.paired?'pair':side
 const pending=page===27&&u.receiver&&u.receiver!=='ready'
 const patch=entry[1].startsWith('@')
 const full=document.fullscreenEnabled?ib('full',document.fullscreenElement?'exit':'full',t('全屏切换','Toggle fullscreen'),'exFull'):''
 return `<div id="proof" data-side="${zone}" data-edge="${u.split<24?'left':u.split>76?'right':''}" style="--split:${u.split}%">
    <div class="proofHead">
      ${btn('proofBack',ico('back')+'<span>'+t('图集','Art book')+'</span>','proofBack','aria-label="'+t('返回图集','Back to art book')+'"')}
      <div class="proofPage">${ib('proofStep:-1','prev',t('上一张','Previous'))}<b>${pad(page)} <i>/ ${studies.length}</i></b>${ib('proofStep:1','next',t('下一张','Next'))}</div>
      <div class="proofTitle" aria-live="polite">${title}</div>
      <div class="proofOpts">${btn('lang',t('EN','中文'),'proofLanguage')}${full}${ib('home','close',t('主菜单','Main menu'))}</div>
    </div>
    <div class="aperture">
      <div class="negative"><img draggable="false" src="${img}" alt="${title}"></div>
      <div class="proofFlags"><span>${u.index<10?t('AI · 早期研究','AI · STUDY'):t('AI · 概念图','AI · CONCEPT')}</span><span>${t('实机 3D','LIVE 3D')}</span></div>
      ${pending?'<div class="pending">'+(u.receiver==='failed'?btn('retryReceiver',t('重载地面站','Reload receiver')):t('正在装入地面站…','Loading receiver…'))+'</div>':''}
      <div id="proofWipe" tabindex="0" role="slider" aria-label="${t('概念图占比','Concept proportion')}" aria-valuemin="0" aria-valuemax="100" aria-orientation="horizontal" aria-valuenow="${u.split}" aria-valuetext="${value}">
        <span>${ico('prev')}${ico('next')}</span>
      </div>
    </div>
    <div class="proofBase">
     <div class="proofText"><strong>${title}</strong>${page===14&&u.paired?t('上图是日出原画，拖动下方计算站可以绕到朝阳一侧。','The painting is above. Drag the station below to face the Sun.'):t(entry[2],entry[3])}</div>
     <div class="proofBar">
       <div class="proofMode">${[[100,t('原画','Art')],[50,t('对照','Split')],[-1,t('双图','Pair')],[0,'3D']].map(([pct,label],j)=>btn('proofMode:'+pct,label,'m'+j,'aria-pressed="'+(['art','both','pair','live'][j]===zone)+'"')).join('')}</div>
       <div class="proofOrbit">${ib('proofReset','focus',t('复位镜头','Reset camera'))}<span>${t('拖动旋转 · 滚轮或双指缩放','Drag to orbit · Scroll or pinch to zoom')}</span></div>
       ${btn('proofGo',(patch?t('看预演','Watch'):t('进入场景','Enter scene'))+ico('arrow'),'proofGo')}
     </div>
    </div></div>`
}

export function albumRail(files,index,src,labels,t){
 const page=Math.floor(index/8),pages=Math.ceil(files.length/8)
 return `<div class="bookStrip">${ib('artPick:'+(((page+pages-1)%pages)*8),'prev',t('上一组','Previous set'))}
  <div class="thumbs">${files.slice(page*8,page*8+8).map((f,j)=>{
    const i=page*8+j
    return btn('artPick:'+i,`<img src="${src(f)}" alt="${t(...labels[i])}"><b>${pad(i+1)}</b>`,i===index?'on':'','aria-pressed="'+(i===index)+'"')
  }).join('')}</div>${ib('artPick:'+((page+1)%pages*8),'next',t('下一组','Next set'))}</div>`
}
