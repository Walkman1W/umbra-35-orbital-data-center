import {btn,ib,ico,stars,pad} from './glyph.js'
import {dawnActuators,solarDisc} from './horizon.js'
import {seedPose} from './seed-drive.js'
import {seedNames,seedCut,seedSession,seedFrame} from './seed-shot.js'
import {arrayChecks,seedBench,seedTick,seedSet,seedConfig,seedGuide,seedTicket,readSeed,seedCommand,
        seedLimit,nodePreview,seedRead} from './seed-ops.js'

export const nodeHelp=t=>[
 t('星种是一颗独立的小型算力节点。物镜、控制柜、六块双面电池板和两片散热翼共用一套轨道光照。','Seed is an independent compute node. Its objective, processor, six bifacial panels and two radiators share the same moving sun.'),
 t('按 B 换机位，C 看展开短片，E 接管。拖动画面自由观察，V 回到跟拍，H 隐藏界面。P 进入摄影，再按 P 拍照，Esc 返回。','B opens the camera list. C plays deployment. E takes control. Drag to orbit, V to reframe, H to hide controls, P for photo mode. Press P again to shoot, Esc to return.'),
 t('测试中按空格释放。调节橙色指针至青色区间，再按空格开始带载。三路最低值需要覆盖整个 120 秒。','Press Space to release the node. Move each amber pointer inside the cyan band. Press Space to test the three circuits over 120 seconds.'),
 t('W 和 S 选择轴，A 和 D 微调。一次通过得三星，保护停机后通过得两星，G 自动对准得一星。','W and S select an axis. A and D trim it. A clean run earns three medals, recovery earns two, and G assists for one.')
]
export const nodeSession=(id=-1)=>({...seedSession(),seed:true,route:false,check:arrayChecks[id]?seedBench(id):null,
    mode:id,eye:0,follow:true,stamp:0,flash:0})
export const nodeTitle=t=>[t('河口测绘','Estuary'),t('海岸监测','Coast'),t('晨昏交接','Terminator')]
const labels=t=>[t('太阳翼','Solar'),t('左散热翼','Port fin'),t('右散热翼','Stbd fin')]
export function nodeView(k,reduce=false,photo=false,phase=0,tilt=0){
 const s=k.check
 if(!s){
    const result=seedFrame(k,reduce,photo,phase)
    result.seed.tilt=tilt
    return result
 }
 const state=seedConfig(s)
 const p=photo?phase:state.phase
 const deploying=s.stage==='deploy'||s.stage==='stowed'
 const cam=deploying&&!reduce?seedCut(s.frame):7
 const camera=k.eye>0?k.eye-1:cam
 return {view:'sunrise',phase:p,focus:'wide',day:solarDisc(p),...dawnActuators(p),
    seed:{...state,frame:deploying?s.frame:588,camera,track:0,phase:p,
       clean:k.clean,steady:!deploying||reduce,rail:k.follow&&!photo,train:true,tilt}}
}
export function nodeTasks(p,t){
 return arrayChecks.map((s,i)=>btn('seedRun:'+i,`<small>${pad(i+1)}</small><span>${nodeTitle(t)[i]}</span>${stars(p.nodes[i]?.mark||0)}`,'gcPick')).join('')
}
export function nodePanel(k,t){
 const shot=nodeView(k).seed
 const {energy,orbit,latch}=seedPose(shot)
 const status=latch.every(Boolean)?t('锁定','Locked'):t('展开','Deploy')
 return `<section class="sdRead">
    <small>SEED　/　35　<i></i> ${status}</small>
    <b>${t('星种','Seed')}</b>
    <span>${t('发电','Power')} <strong>${Math.round(energy.watts)} W</strong>
    ${t('排热','Cooling')} <strong>${Math.round(energy.rejection)} W</strong></span>
 </section>`
}
const deg=n=>`${n>0?'+':''}${n}°`
const one=n=>n.toFixed(1)
function hint(s,t){
 if(s.stage==='stowed')return t('释放后先打开散热翼。六片电池板锁定后，调节三根轴。','Release the node. Let all six panels lock, then trim the three axes.')
 if(s.stage==='deploy')return s.frame<145?t('主铰链翻开，推杆伸展。','Opening hinges and extending spindles.'):s.frame<367?
   t('太阳翼逐片展开，锁定前母线隔离。','Unfolding. Each string stays isolated until latched.'):t('机身转向目标，准备测试。','Pointing at the observation target.')
 if(s.stage==='test')return t('满载测试中。检查两个冷端和供电余量。','Checking both coolant returns and bus output under load.')
 if(s.stage==='fault')return t(s.elapsed+' 秒时'+labels(t)[s.trip]+'不足。保护已开启，调节后再试。','Trip at '+s.elapsed+' s on '+labels(t)[s.trip]+'. Adjust the pointer and retry.')
 const q=nodePreview(s)
 if(q.safe)return t('三路最低值达标。开始 120 秒带载测试。','All minima are safe. Run the 120-second test.')
 const i=q.margins.findIndex(v=>v<0)
 return t('将'+labels(t)[i]+'调入青色区间。第 '+q.times[i]+' 秒还差 '+one(-q.margins[i])+' W。',
          'Move '+labels(t)[i]+' into cyan. Short by '+one(-q.margins[i])+' W at '+q.times[i]+' s.')
}
export function nodeUI(p,k,t){
 const s=k.check,m=s.mode,spec=arrayChecks[m]
 const unfold=['stowed','deploy'].includes(s.stage),live=s.stage==='test',passed=s.stage==='pass'
 const phase=unfold?seedConfig(s):null
 const guide=unfold?null:seedGuide(m)
 const q=nodePreview(s)
 const chosen=labels(t)
 const now=live?seedRead(m,s.settings,Math.min(120,Math.floor(s.elapsed))):q.minima
 const orbit=unfold?seedPose(phase):null
 const camera=k.eye?seedNames[k.eye-1][p.lang==='en'?1:0]:t('跟拍','Auto')
 const disabled=unfold||live||passed
 const meters=unfold?
    `<div class="sdClamps">${[...phase.rads,...phase.wings].map((v,i)=>
      `<div><span>${i<2?t('冷端','Thermal'):t('太阳翼','Panel')} ${i%2?'R':'L'}</span>
      <b>${v===1?t('已锁定','Latched'):Math.floor(v*100)+'%'}</b><i style="--x:${100*v}%"></i></div>`).join('')}
      </div><div class="sdEnergy"><span>${t('发电','Power')} <strong>${Math.round(orbit.energy.watts)} W</strong></span>
      <span>${t('排热','Cooling')} <strong>${Math.round(orbit.energy.rejection)} W</strong></span></div>`:
   `<div class="sdLegend">${live?t('实测','Now'):t('预测最低值','Min. forecast')} / ${t('要求','Target')} <b>${Math.floor(s.elapsed)} / 120 s</b></div>`+
   seedLimit.map((n,j)=>{
      const val=s.settings[j]
      const {lo,hi}=guide[j],ok=now[j]>=spec.require[j]
      return `<div class="sdLine ${s.pick===j?'selected':''} ${ok?'ok':''}">
        <div>${chosen[j]} <b>${deg(val)}</b><em>${one(now[j])}<small> / ${spec.require[j]} W</small></em></div>
        <div class="sdAxis">
         ${btn('seedMinus:'+j,'−','','aria-label="'+chosen[j]+t('减一度',' minus')+'" '+(disabled?'disabled':''))}
         <label style="--l:${(lo/n+1)*50}%;--w:${(hi-lo)/n*50}%;--x:${(val/n+1)*50}%">
          <i></i><input id="seedDial${j}" aria-label="${chosen[j]}" aria-valuetext="${deg(val)}" type="range" min="${-n}" max="${n}" step="1" value="${val}" ${disabled?'disabled':''}></label>
         ${btn('seedPlus:'+j,'+','','aria-label="'+chosen[j]+t('加一度',' plus')+'" '+(disabled?'disabled':''))}
        </div>
      </div>`
   }).join('')
 const liveLabel=s.go?t('暂停','Pause'):s.stage==='stowed'?t('释放','Release'):unfold||live?t('继续','Resume'):t('带载','Test')
 const play=passed?btn('seedNext',t(k.route?'交接':'下一站',k.route?'Handover':'Next')+ico('next'),'primary'):
   btn('seedEngage',ico(s.go?'pause':'play')+`<b>${liveLabel}</b>`,'primary','title="Space"')
 const actions=`<div class="gcActions">${ib('seedReset','reset',t('重来','Reset'))}
     ${passed?stars(s.mark):btn('seedAssist',t('辅助','Assist')+' G','',s.auto||live?'disabled':'')}
     ${play}</div>`
 return `<section class="gcScope gcLive sdPilot" aria-label="${t('星种试验','Seed test')}">
   <aside class="gcBoard"><div class="gcHeading">
   ${ib('hoistBack','back',t('返回','Back'))}<h2>${nodeTitle(t)[m]}</h2><span>SD / ${pad(m+1)}</span>
   ${btn('hoistEyes',ico('camera')+'<small>'+camera+'</small>','gcCam','aria-label="'+t('选择机位','Choose camera')+'"')}
   </div>
   ${k.menu?`<div class="gcLiveMenu"><div class="gcShelf"><span>SEED / 35</span>${ib('hoistEyes','close',t('关闭机位菜单','Close cameras'))}</div>
      <div class="gcMenu">${[t('跟拍','Auto'),...seedNames.map(q=>t(...q))].map((n,i)=>btn('seedEye:'+i,n,k.eye===i?'active':'')).join('')}</div>
      ${!k.route?`<div class="gcJobs">${nodeTasks(p,t)}</div>`:''}</div>`:''}
   ${meters}
   ${passed?`<div class="gcHint">${t('带载通过。星种可提供算力并接收数据。','Test passed. Node ready for processing.')}</div>`:
      `<div class="gcHint ${s.stage==='fault'?'urgent':''}">${hint(s,t)}</div>`}
   ${actions}</aside></section>`
}
export function nodeKeys(k,code){
 const s=k.check
 if(!s)return null
 const keys={KeyW:'seedCmd:prev',KeyS:'seedCmd:next',KeyA:'seedCmd:minus',KeyD:'seedCmd:plus',KeyR:'seedReset',
     KeyG:'seedAssist',Space:s.mark?'seedNext':'seedEngage',Enter:s.mark?'seedNext':'seedEngage',KeyV:'seedEye:'+((k.eye+1)%11)}
 if(/^Digit[0-9]$/.test(code))return 'seedEye:'+(+code[5]||10)
 return keys[code]||null
}
export function nodeAct(k,id,key,n,api){
 const s=k.check
 if(!s||!id.startsWith('seed'))return false
 if(id==='seedNext'&&s.mark){
    if(k.route)api.routeNext()
    else api.action('seedRun:'+((s.mode+1)%3))
    return true
 }
 if(id==='seedReset'){
    if(k.route){api.routeRetry();return true}
    k.check=seedBench(s.mode);k.eye=0;k.follow=true
 }else if(id==='seedEye'&&Number.isInteger(n)&&n>=0&&n<=10){
    k.eye=n;k.follow=true
 }else if(id==='seedCmd')seedCommand(s,key)
 else if(id==='seedMinus'||id==='seedPlus')seedSet(s,n,s.settings[n]+(id==='seedMinus'?-1:1))
 else if(id==='seedEngage'||id==='seedAssist'){
    seedCommand(s,id==='seedAssist'?'assist':'play')
    if(s.go)api.sound('link')
 }
 k.menu=false
 api.draw(id==='seedEye'||id==='seedReset')
 if(k.route)api.routeSave?.()
 return true
}
export function nodeTick(k,p,dt,now,api){
 const s=k.check
 if(!s?.go)return
 const before=s.stage,last=seedCut(s.frame)
 seedTick(s,dt)
 if(s.stage!==before){
    if(s.mark){
       k.clean=false
       if(!k.route&&s.mark>(p.nodes[s.mode]?.mark||0)){
          p.nodes[s.mode]=readSeed(seedTicket(s),s.mode)
          api.persist()
       }
       api.sound('success')
    }else api.sound(s.stage==='fault'?'failure':'link')
    api.draw(!k.eye&&k.follow)
 }else if(k.follow&&!k.eye&&last!==seedCut(s.frame))api.fit()
 if(now>k.stamp||before!==s.stage){
   k.stamp=now+67;api.redraw()
 }
 if(k.route&&(!s.go||now>k.flash)){
   k.flash=now+970;api.routeSave?.()
 }
}
