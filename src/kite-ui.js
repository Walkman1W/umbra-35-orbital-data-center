import {skiffUI,skiffHelp} from './cupola-ui.js'
import {latchPose} from './palisade-frame.js'
import {plateTrack} from './palisade-shots.js'
import {primeUI,primeHelp} from './prime-ui.js'
import {trimUI,trimHelp} from './trim-ui.js'
import {zeroUI,zeroHelp} from './zero-ui.js'
import {relayUI,transferHelp} from './relay-ui.js'
import {linkUI} from './link-ui.js'
import {btn,ib,ico,pad} from './glyph.js'
import {echoPose} from './echo-rig.js'
import {kiteMotion} from './kite-rig.js'
import {relayCuts,relayEye,relayFrames} from './kite-actions.js'
import {crossTake} from './cross-track.js'
import {pulses,autoFocus} from './tern-drive.js'
import {limenTrack} from './limen-drive.js'
import {inspectionRoll} from './vernier-shots.js'
import {cageRatio,counts} from './vernier-drive.js'
import {rad} from './flight.js'

export function kiteUI(p,u,t){
 const link=linkUI(p,u,t)
 const help=()=>u.dawn.kite.cupola?skiffHelp(t):u.dawn.kite.prime?primeHelp(t):u.dawn.kite.trim?trimHelp(t):u.dawn.kite.zero?zeroHelp(t):u.dawn.kite.relay?transferHelp(t):u.dawn.kite.link?link.help():u.dawn.kite.palisade?[
   t('护环 07 · 双路自封接头','Palisade 07 · Paired dry breaks'),
   t('橙锁标记回液管，蓝锁标记供液管。先回收工质，再抬锁片，锁套前移 26 毫米后转动。关好两套接头，最后复压。','Orange marks return, blue marks supply. Recover the fluid, lift the tab, then slide the collar 26 mm and turn. Close both collars before refilling.'),
   t('C 播放检修短片，空格只走时，F 减速。按 4、5 查看锁片，方括号逐帧，8 回到全景，拖动轨道镜头即可接管。','C starts the film. Space advances the clock, F slows it. Try 4 and 5 for close-ups. Brackets step frames. Use 8 for sunrise. Drag to take over the shot.')
 ]:u.dawn.kite.tern?[
   t('燕鸥 · 在轨货运船','Tern · Orbital freighter'),
   t('从火箭释放的三段式货运船，使用八组共 24 个喷口控制进退和横移。蓝色喷流用于标记点火，真空中的冷气通常难以看见。','Eight clusters of three thrusters control translation after release. Blue cones mark firing jets. The cold gas itself is hard to see in vacuum.'),
   t('拖动旋转，滚轮或双指缩放。1–8 切换镜头，C 看飞行短片，空格播放，F 慢动作。J 切到对接环，L 练手飞，E 进入第二关。','Drag to orbit. Scroll or pinch to zoom. 1–8 choose views. C starts the film. Space plays. F slows time. J switches to the ring. L opens manual practice. E starts docking.')
 ]:u.dawn.kite.limen?[
   t('前四个机位检查接收环。六根伸缩杆成对工作，允许整个环小幅平移和倾斜。黄尖导向瓣用于校准朝向。','Views 1–4 inspect the receiver. Paired dampers let the ring translate and tilt. The yellow-tipped guides index the collars.'),
   t('后四个机位带入货船。第 6 个看导向瓣入槽，第 7 个看锁钩转动。接触后两端一起拉回 690 毫米。','Views 5–8 include the freighter. Try 6 to see the guides enter their slots and 7 to inspect a pawl. After contact the pair retracts 690 mm.'),
   t('按 C 跟拍，空格原地播放，4 回到日出，F 慢放，方括号逐帧。E 进入交会关卡。','C follows the film. Space runs in place. Use 4 for dawn, F for slow motion and brackets to step. E enters the rendezvous chapter.')
 ]:u.dawn.kite.vernier?[
   t('机身缓慢滚转，让太阳翼追光。回转环把光学甲板留在原来的方向，保持架带动 192 个滚子，转速略低于机身的一半。','The trunk rolls to track the Sun. The aft mount holds its heading while 192 rollers travel around the race at just under half trunk speed.'),
   t('按 C 跟随八个机位。4 看滚子，6 看读头下的刻度，7 回到日出。按空格在当前机位走时，拖动或双指缩放。','C follows all eight cameras. Try 4 for the rollers, 6 for the read head and 7 for sunrise. Space plays in place. Drag to orbit or pinch to zoom.'),
   t('检修动画将动作加快。F 慢放，方括号逐帧，H 隐藏仪表，P 摄影。按 J 转到光学甲板，选择星间接力操作双镜。','This is an accelerated inspection. F slows time, brackets step a frame, H hides controls, P opens photo mode. J switches decks. Try Crosslink to command both telescopes.')
 ]:u.dawn.kite.tangent?[
   t('这里是计算站尾部的两座转台。拨动下方时间轴，观察哪一座先完成横转，再看镜筒怎样围绕侧轴俯仰。','Two optical mounts share the aft deck. Scrub the timeline to watch each fork turn in azimuth as its telescope tilts in elevation.'),
   t('C 播放 30 秒镜头，空格只走时，1 到 8 切换机位。7 号机位是日出近景。拖动旋转，滚轮或双指缩放。','C plays the 30 s take. Space runs the clock. Use 1–8 for cameras, 7 for the dawn close-up. Drag to orbit and pinch or scroll to zoom.'),
   t('左右键跳一秒，方括号逐帧，F 切慢速，H 隐藏界面，P 打开摄影。光照时间为镜头单独编排。','Left and right skip a second. Brackets step a frame. F toggles slow motion, H hides controls and P opens photo mode. The light follows a separate film clock.')
 ]:u.dawn.kite.group?[
   t('这是一次压缩距离的近距飞越。选择画面中的飞行器或下方站号，拖动旋转，滚轮或双指缩放。0 返回全景，1 查看主站，V 轮换镜头。','This flyby compresses the distances between stations. Tap a craft or its call sign, drag to orbit and pinch or scroll to zoom. 0 returns to the wide shot, 1 inspects the base, V cycles the fleet.'),
   t('站号和邻站取自关卡网络，实际链路由轨道位置、地球遮挡和光学终端决定。没有建站记录时使用演示编队。','Call signs and neighbors come from your flight network. Orbital position, globe occlusion and optical reach determine each link. The rehearsal fleet appears before your first build.'),
   t('按 C 播放编队飞越，空格控制日出，H 隐藏界面。P 开启摄影，G 进入鸢号展开。','C starts the flyby. Space runs the sunrise clock, H hides controls and P opens the camera. G visits Kite deployment.')
 ]:u.dawn.kite.ground?[
   t('回声站在云海上方接收轨道数据。按 C 播放四十秒过境短片，拖动模型接管镜头。空格控制时间，拖进度条可检查镜架跟踪。','Echo is the last optical hop between the constellation and Earth. C plays the forty-second pass. Drag to steer, space to pause or drag the timeline to inspect the two drives.'),
   t('1 到 9 和 0 选择机位，F 切换至四分之一速。方向键左右跳一秒，方括号逐帧。','Use 1–9 and 0 for ten cameras. F toggles quarter speed. Left and right skip a second. Brackets step one frame.'),
   t('H 隐藏界面。P 打开摄影，可单独调太阳方位和日出时刻。E 查看鸢号，K 返回主站。','H hides controls. P opens photo mode with independent sun angle and time. E switches to Kite. K returns to the main station.')
 ]:[
   t('鸢是星座里的双镜中继计算站。按 C 从翼片解锁开始看完整三十秒，拖动模型可接管镜头。空格只控制时间，拖动进度条可单独观察每个关节。','Kite carries twin optical heads. C plays thirty seconds from release. Drag to steer. Space controls time and the slider lets you inspect any joint.'),
   t('1 到 8 选机位，F 切换四分之一速。左右方向键跳一秒，方括号逐帧查看。B 切换远处的编队。','1–8 recall close views. F toggles quarter speed. Arrows skip one second. Brackets step one frame. B toggles the trailing formation.'),
   t('H 隐藏控制，P 打开摄影。光照与关节运动在摄影时分开，可将展开中的翼片放在日出光下。E 切到回声站，K 返回主站。','H hides controls. P opens photo mode. Its sun clock is separate from the joints, so you can relight any stage of deployment. E switches to Echo. K returns to the station.')
 ]
 function render(){
    const k=u.dawn.kite
    const plate=k.palisade,tern=k.tern,limen=k.limen,ground=k.ground,group=k.group,tangent=k.tangent,vernier=k.vernier,frames=relayFrames(k),cuts=relayCuts(k)
    if(ground&&u.receiver&&u.receiver!=='ready'){
      const retry=u.receiver==='failed'
      return `<section class="receiverWait" role="status">
        <small>ECHO　/　01</small><span>${retry?t('地面站资源未载入','Station resources unavailable'):t('正在连接回声站…','Linking to Echo…')}</span>
        <div>${btn('kitePartner',ico('orbit')+t('鸢号','Kite'),'secondary')}
        ${retry?btn('retryReceiver',ico('reset')+t('重新载入','Try again'),'primary'):''}</div>
      </section>`
    }
    if(k.cupola)return skiffUI(k,t)
    if(k.prime)return primeUI(p,k,t)
    if(k.trim)return trimUI(p,k,t)
    if(k.zero)return zeroUI(p,k,t)
    if(k.link)return link.render(k.link)
    if(k.relay)return relayUI(p,k,t)
    const time=(k.frame-1)/24,i=relayEye(k)
    const row=ground?echoPose(k.frame):kiteMotion(k.frame)
    const current=group&&k.roster[i-1]
    const degrees=n=>(n/rad).toFixed(1)+'°'
    const camera=t(...cuts[i])
    const az=[t('方位','Az'),degrees((row.az+2*Math.PI)%(2*Math.PI))]
    const alt=[t('仰角','El'),degrees(row.alt)]
    const active=tangent&&crossTake(time)[i===2||i===3?1:0]
    const roll=vernier?inspectionRoll(k.frame):0
    const stage=limen&&limenTrack(k.frame)
    const jet=tern&&pulses.find(([start,end])=>k.frame>start&&k.frame<end)?.[2]
    const work=plate&&plateTrack(k.frame)
    const data=plate?(i===3||i===4?[t('锁程','Travel'),Math.round(100*work.turn[i-3])+'%']:[t('压力','Pressure'),Math.round(100*work.level/3)+'%']):tern?i===1?[t('调焦','Focus'),Math.round(1000*autoFocus(k.frame))+' mm']:[t('喷口','Jets'),(jet?jet==='thrust'||jet==='brake'?8:2:0)+' / 24']:limen?i===6?[t('锁钩','Pawl'),Math.round(100*stage.lock)+'%']:i>=4?[t('间隙','Gap'),stage.gap.toFixed(3)+' m']:[t('横移','Sway'),Math.round(Math.hypot(stage.x,stage.y)*1000)+' mm']:vernier?[t('机身','Body'),roll.toFixed(3)+'°']:tangent?[(i===2||i===3?'B':'A')+t('　方位','　AZ'),degrees(active.yaw)]:ground?[az,az,alt,alt,az,alt,[t('导星镜','Guider'),'02'],[t('口径','Aperture'),'1.60 m'],alt,az][i]:[
      [t('展开','Opening'),Math.round(100*(1-row[0].theta/(88.6*rad)))+'%'],
      [t('右舷折角','Fold S'),degrees(row[1].theta)],
      [t('半张角','Cant'),degrees(row[1].cant)],
      [t('追日','Pitch'),degrees(row[0].aim)],
      [t('右镜方位','Az S'),degrees(row[1].az)],
      [t('接口','Ports'),'03'],
      [t('翼展','Span'),'18.45 m'],
      [t('编队','Group'),k.solo?'01':'05']
    ][i]
    const status=plate?k.play?t('暂停检修','Pause service'):k.started&&k.frame<720?t('继续检修','Resume service'):t('重播检修','Replay service'):tern?k.play?t('暂停机动','Pause manoeuvre'):k.started&&k.frame<720?t('继续机动','Resume manoeuvre'):t('回放机动','Play manoeuvre'):limen?k.play?t('暂停对接','Pause capture'):k.started&&k.frame<720?t('继续对接','Resume capture'):t('播放对接','Play capture'):vernier?k.play?t('暂停回转','Pause roll'):k.started&&k.frame<720?t('继续回转','Resume roll'):t('重播回转','Replay roll'):tangent?k.play?t('暂停转台','Pause gimbals'):k.started&&k.frame<720?t('继续转台','Resume gimbals'):t('重播跟踪','Replay tracking'):group?k.play?t('暂停日出','Pause sunrise'):k.started&&k.frame<720?t('继续日出','Resume sunrise'):t('重看日出','Replay sunrise'):ground?(k.play?t('暂停跟踪','Pause tracking'):k.started&&k.frame<960?t('继续跟踪','Resume tracking'):t('重播跟踪','Replay tracking')):k.play?t('暂停展开','Pause sequence'):k.started&&k.frame<720?t('继续展开','Resume sequence'):t('重播展开','Replay sequence')
    const toggle=k.rail?t('退出运镜','Exit film'):plate?t('检修短片','Service film'):tern?t('飞行短片','Flight film'):limen?t('对接短片','Docking film'):vernier?t('检修短片','Service film'):tangent?t('转台短片','Optics film'):group?t('编队飞越','Flyby'):ground?t('过境短片','Pass film'):t('展开短片','Deploy film')
    const back=group&&!k.previous&&!u.dawn.returnTo?t('返回','Back'):group&&k.previous?t('鸢号','Kite'):u.dawn.returnTo==='finale'?t('档案','Archive'):u.dawn.returnTo==='map'?t('星座','Fleet'):t('主站','Main station')
    const pivot=vernier?t('双镜转台','Optics'):t('回转环','Bearing')
    const partner=k.swap?.vernier?t('回转环','Bearing'):k.swap?.tangent?t('光学转台','Optics'):tangent?t('鸢号','Kite'):group?t('展开','Deploy'):ground?t('鸢号','Kite'):t('回声站','Echo')
    const next=ground||group||tangent?'orbit':'map'
    return `<div class="kiteSlate${plate||limen||tern?' visitorSlate':group?' flySlate':vernier?' opticalSlate hasZero':tangent?' opticalSlate':''}">
        <button type="button" class="kiteBack" data-go="kiteExit">${ico('back')}${back}</button>
        <div class="kiteName"><small>${plate?'PALISADE　/　07':tern?'TERN　/　35':limen?'LIMEN　/　35':vernier?'VERNIER　/　35':tangent?'TANGENT　/　A + B':group?'UMBRA　/　FLEET':ground?'ECHO　/　01':'KITE　/　35'}</small><h2>${plate?t('护环 · 检修口','Service panel'):tern?t('燕鸥 · 货运船','Tern freighter'):limen?t('昼门 · 捕获环','Limen collar'):vernier?t('游标 · 回转环','Vernier ring'):tangent?t('切线 · 双镜转台','Tangent optics'):group?t('晨光编队','Procession'):ground?t('回声 · 地面站','Echo receiver'):t('鸢 · 中继站','Kite relay')}</h2></div>
        ${plate?btn('kiteView:7',ico('orbit')+t('日出全景','Sunrise'),'kPartner'):limen||tern?btn('level:1',ico('focus')+t('第二关 · 交会','Ch 2 · Dock')+ico('next'),'kPartner','title="E"'):group&&k.previous?'':btn(group?'kiteGroup':'kitePartner',ico(next)+partner+ico('next'),'kPartner',`aria-label="${partner}" title="${partner} · E"`)}
        ${tangent?btn('kiteBearing',ico('rotate')+pivot,'kPartner kPivot',`aria-label="${pivot}" title="${pivot} · J"`):''}
        ${limen||tern?btn('kiteVisitor',ico('orbit')+(limen?t('燕鸥','Tern'):t('昼门','Limen')),'kRx kVisitor','title="J"'):''}
        ${!plate&&!limen&&!tern&&!ground&&!group&&!tangent?btn('kiteGroup',ico('solar')+t('编队飞越','Flyby'),'kRx'):''}
        ${plate?btn('primeEnter',ico('power')+t('带载检修','Hot service'),'kRx kPilot','title="L"'):''}
        ${limen||tern?btn('trimEnter',ico('focus')+t('手飞','Pilot'),'kRx kPilot','title="L"'):''}
        ${vernier?btn('zeroEnter:0',ico('power')+t('零位校准','Calibrate'),'kRx enterZero','title="L"'):''}
        ${tangent||group?btn('relayEnter:0',ico('laser')+t('星间接力','Crosslink'),'kRx'):''}
        ${ground?btn('rxEnter:0',ico('laser')+t('接收任务','Downlink'),'kRx'):''}
      </div>
      <section class="kiteDeck${group?' flyDeck':ground?' echoDeck':''}" aria-label="${plate?t('护环机位','Panel cameras'):tern?t('燕鸥机位','Tern cameras'):limen?t('捕获环机位','Limen cameras'):vernier?t('回转环机位','Bearing cameras'):tangent?t('转台机位','Optical cameras'):group?t('编队镜头控制','Fleet cameras'):ground?t('地面站镜头控制','Echo cameras'):t('鸢号镜头控制','Kite cameras')}">
        ${group?`<div class="kiteNotes flyNotes"><b>${k.demo?t('示范编队','DEMO'):t('我的编队','MY FLEET')}</b>
          <span>${current?current.code+'　·　'+t('直连 ','LINK ')+current.links.join(' '):k.roster.length+t(' 站　·　',' stations　·　')+k.edges.length+t(' 条链路',' links')}</span>
          <span class="flyScale">${t('站距已压缩','Compressed spacing')}</span></div>`:`<div class="kiteNotes"><b>${pad(i+1)}　${camera}</b><span>${data[0]}　${data[1]}</span>
          ${plate?`<span class="kAxes">${t('回液','Return')} ${degrees(latchPose(work.turn[0]).angle)}　 ${t('供液','Supply')} ${degrees(latchPose(work.turn[1]).angle)}</span>`:tern?`<span class="kAxes">${jet?t({thrust:'推进',brake:'制动',down:'向下',up:'向上',left:'向左',right:'向右'}[jet],jet.toUpperCase()):t('滑行','COAST')}</span>`:limen?`<span class="kAxes">${t('拉回','Pull-in')}　${Math.round(690*stage.pull)} / 690 mm</span>`:vernier?`<span class="kAxes">${t("保持架","Cage")}　${(roll*cageRatio).toFixed(3)}°　　 ${counts} ${t("线","lines")}</span>`:tangent?`<span class="kAxes">${t("俯仰","EL")}　${degrees(-active.pitch)}　　 Ø 1.28 m</span>`:ground?`<span class="kAxes">AZ　${az[1]}　　 EL　${alt[1]}</span>`:btn('kiteFleet',ico('orbit')+t('僚站','Escorts'),'kSquad '+(k.solo?'':'on'),`aria-pressed="${!k.solo}"`)}

        </div>`}
        <div class="kiteShots" ${group?`style="--count:${cuts.length}"`:''}>${cuts.map((s,j)=>btn('kiteView:'+j,`<small>${group?(j===0?'◎':k.roster[j-1].code):pad(j+1)}</small><span>${group&&j>1?pad(j-1):t(...s)}</span>`,i===j?'on':'',`aria-label="${t(...s)}" aria-pressed="${i===j}"`)).join('')}</div>
        <div class="kitePlay">
          ${btn('kiteFilm',ico(k.rail?'close':'film')+`<span>${toggle}</span>`,'kiteClip '+(k.rail?'on':''),`aria-label="${toggle}"`)}
          ${ib('kitePlay',k.play?'pause':'play',status)}
          <output>${time.toFixed(1).padStart(4,'0')}<span> / ${frames/24} s</span></output>
          <input type="range" id="kiteClock" min="1" max="${frames}" step="1" value="${Math.round(k.frame)}" style="--pct:${(k.frame-1)*100/(frames-1)}%" aria-label="${plate?t('检修时间轴','Panel timeline'):tern?t('燕鸥时间轴','Tern timeline'):limen?t('捕获环时间轴','Capture timeline'):vernier?t('回转环时间轴','Bearing timeline'):tangent?t('转台时间轴','Optical timeline'):group?t('编队日出时刻','Formation sunrise time'):ground?t('地面站时间轴','Echo timeline'):t('鸢号时间轴','Kite timeline')}">
          ${btn('kiteRate',k.rate===1?'1×':'¼×',k.rate===1?'kRate':'kRate on',`aria-label="${t('切换慢动作','Toggle slow motion')}"`)}
          ${ib('kiteStart','reset',t('回到起点','Rewind'))}
        </div>
      </section>`
 }
 return {render,help}
}
