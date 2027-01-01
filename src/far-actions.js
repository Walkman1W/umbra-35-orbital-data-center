import {bound,flightData} from './flight.js'
import {predictStop,seated} from './seating.js'
import {balance} from './berth.js'
import {booster,launchButton,launchStep,wrist,wristButton,wristStep,latched} from './far-pilot.js'
import {voyages,targets,settled,gear,reserve,grid,validLayout,simulate,schedule} from './far-power.js'
import {farGuide} from './far-guide.js'
import {sequence,initial,routable,relayPath,tapeFor,runTape,medal,direct,deliver} from './far-route.js'
import {workshop,special} from './far-loans.js'
import {passIndex,eyeCount,farFrame,deployment} from './far-shots.js'

export function newDesk(p){
 const m=p.far.selected
 return {r:null,preview:initial(m),info:false,elapsed:0,eye:0,follow:true,clean:false,question:false}
}
const assistance=(r,k)=>{if(!r.used.includes(k))r.used.push(k)}
const copy=r=>JSON.parse(JSON.stringify(r))
function planOf(f){return f.r&&farGuide[''+f.r.m+f.r.pack+f.r.bay]}
function landing(f){
 const {m,pack,bay,plan,levels}=f.r
 f.base=settled(m,bay)
 f.stock=reserve(f.base,plan,pack)
 f.grid=grid(m,plan)
 f.hull=balance(0,plan)
 f.win=schedule(f.grid)
 f.model=simulate(f.grid,levels)
 f.advice=null
 if(!f.win.ok){
    // Remove only out-of-plan stowage before trying to spend a remaining part.
    const ref=planOf(f).plan
    for(const remove of [true,false])for(const [i,v] of plan.entries())for(const [j,bit] of gear.entries()){
       if(!((v^ref[i])&bit)||Boolean(v&bit)!==remove||f.advice)continue
       f.advice={i,j,remove}
    }
 }
}
function fitting(f,from,reduce){
 const r=f.r
 landing(f)
 f.move=reduce?null:deployment(f.move,from,r.plan)
}
function flow(f){
 const {m,path}=f.r
 f.net=relayPath(m,path)
 f.pick=f.net.next.includes(f.net.goal)?f.net.goal:f.net.next[0]??f.net.last
}
function ready(f){
 if(!f?.r)return false
 const r=f.r
 switch(r.stage){
 case 'manifest':case 'bay':return true
 case 'rig':return !!f.win.ok
 case 'orbit':return r.minute>=90&&f.model.ok
 case 'link':return !!f.net.win
 case 'arrival':return true
 default:return !!medal(r.stage,f.borrow?.s()||f.s)
 }
}
export const farReady=ready
export function expedition(p,u,t,api){
 const {draw,redraw,sound,fit,persist,action,fragment,toast}=api
 const active=()=>u.view==='farshore'&&u.fr
 const show=()=>{redraw()}
 function save(){
    const f=active(),r=f?.r
    if(!r||r.stage==='arrival')return
    const s=f.borrow?.s()||f.s
    if(s){
       r.log[r.stage]=tapeFor(r.stage,s)
       if(f.tool?.dawn?.kite?.[r.stage]?.sample)r.log[r.stage].guide=true
    }
    p.far.drafts[r.m]=r
    persist()
 }
 function hub(){
    save()
    u.fr=newDesk(p)
    api.stop()
    if(!active()||u.modal||u.photo)api.open()
    else draw(true)
    fragment('#farshore')
    api.music('dawn')
 }
 function reset(r,guide=false,restore=false){
    const {m,stage}=r
    api.stop()
    if(!restore){
       delete r.log[stage]
       r.used=r.used.filter(k=>k!==stage)
    }
    const f=u.fr={r,question:false,clean:false,info:false,again:false,eye:0,follow:true,borrow:null,s:null,
       cursor:stage==='rig'?r.bay:0,elapsed:0,refresh:-100,stamp:-10,time:0,run:false,acc:0,history:[],move:null}
    if(special(stage)){
       f.borrow=workshop(p,f,{fit,sound,draw,redraw:show,action,save,retry,next,leave:hub})
    }else if(stage==='burn')f.s=runTape(r,stage)||booster()
    else if(stage==='wrist'){
       f.s=runTape(r,stage)||wrist(m,r.pack)
       f.eye=f.s.slide?2:1
    }else if(stage==='rig'||stage==='orbit'||stage==='arrival')landing(f)
    else if(stage==='link')flow(f)
    p.far.selected=m
    if(guide)guideNow(f)
    if(!active()||u.modal||u.photo)api.open()
    save()
    api.music(stage==='arrival'?'return':stage==='burn'||stage==='manifest'?'score':stage==='link'||stage==='orbit'?'eclipse':'dawn')
    draw(true)
    fragment('#farshore-'+(m+1))
 }
 function start(m,fresh=false,review=false){
    if(!routable(m))return
    if(active()?.r)save()
    if(review){
       if(p.far.best[m])reset(copy(p.far.best[m]),false,true)
       return
    }
    if(!fresh&&p.far.drafts[m])return reset(copy(p.far.drafts[m]),false,true)
    reset(initial(m))
 }
 function retry(){
    const f=active(),r=f?.r
    if(!r||r.stage==='arrival')return
    if(r.stage==='orbit')r.minute=0
    if(r.stage==='link')r.path=[0]
    if(r.stage==='rig')r.plan=settled(r.m,r.bay)
    reset(r)
 }
 function next(){
    const f=active(),r=f?.r
    if(!r||!ready(f))return
    if(r.stage==='rig'&&f.move){f.advanceWhenLocked=true;return}
    save()
    if(r.stage==='arrival')return hub()
    if(r.stage==='link'){
       if(!deliver(p.far,r))return toast(t('记录核对失败，请从航程页继续。','Record check failed. Resume from the schedule.'))
       persist();sound('success')
       reset(r,false,true)
       return
    }
    if(r.stage==='bay')r.plan=settled(r.m,r.bay)
    if(r.stage==='rig')r.minute=0
    r.stage=sequence[sequence.indexOf(r.stage)+1]
    sound('link')
    reset(r)
 }
 function shift(f,cmd){
    const {r,s}=f
    if(r.stage==='burn'){
       if(s.miss)return retry()
       if(cmd==='go'&&s.go&&!s.hold&&(s.stage!==3||s.auto||!f.run)){
          f.run=!f.run
       }else if(launchButton(s,cmd)){
          if(cmd==='go'){f.run=s.go;sound(s.stage?'release':'tick')}
          if(s.stage===4||s.miss){f.run=false;sound(s.miss?'failure':'success')}
       }
    }else if(r.stage==='wrist'){
       if(cmd==='hold'||s.locked&&cmd==='grip')f.run=!f.run
       else if(wristButton(s,cmd)){
          f.run=!!(s.slide?.go||s.locked)
          if(cmd==='grip'){f.eye=2;fit()}
          sound('servo')
       }else if(cmd==='grip')sound('alert')
    }
 }
 function guideNow(f){
    const {r,s}=f
    assistance(r,r.stage)
    if(f.borrow)return f.borrow.guide()
    if(r.stage==='burn'){launchButton(s,'auto');f.run=true}
    if(r.stage==='wrist'){wristButton(s,'auto');f.run=true}
    if(r.stage==='link'){r.path=direct[r.m].slice();flow(f);sound('link')}
    if(r.stage==='rig'){
       const tip=f.advice
       if(!tip)return
       f.cursor=tip.i;part(f,tip.j)
    }
    if(r.stage==='orbit'&&!r.minute&&!f.run){
       r.levels=f.win.best.slice()
       f.model=simulate(f.grid,r.levels)
       sound('data')
    }
 }
 function guide(f){
    const r=f.r
    if(ready(f)||r.stage==='manifest'||r.stage==='bay'||r.stage==='arrival'||r.stage==='orbit'&&(r.minute>0||f.run))return
    const limited=r.stage==='burn'||r.stage==='wrist'||r.stage==='prime'||r.stage==='trim'
    if(limited){
       const c=f.tool?.dawn?.kite?.[r.stage]
       if(c?.sample){c.play=!c.play;draw();return}
       if(f.s?.auto){f.run=!f.run;draw();return}
       if(!f.question&&(c?.s.tape.length||c?.s.ticks||f.s?.ticks||f.s?.tape.length)){
          f.question='guide'
          f.run=false;if(c)c.play=false
          draw();return
       }
       return reset(r,true)
    }
    guideNow(f)
    save();draw()
 }
 function part(f,n){
    f.advanceWhenLocked=false
    const {r,cursor:i}=f,bit=gear[n]
    if(!bit||!Number.isInteger(n)||i===6&&n!==0)return
    const plan=r.plan.slice()
    plan[i]^=bit
    if(!validLayout(r.m,r.pack,r.bay,plan))return sound('alert')
    f.history.push({plan:r.plan,i})
    if(f.history.length>48)f.history.shift()
    const old=r.plan
    r.plan=plan
    fitting(f,old,p.reduce)
    sound('servo')
 }
 function pause(f){
    f.run=false
    const k=f.tool?.dawn?.kite?.[f.r?.stage]
    if(k)k.play=false
    if(f.tool?.hoist)f.borrow.s().go=false
 }
 function handle(id,key,n){
    if(id==='farshore'){hub();return true}
    if(id==='farStart'&&routable(n)){start(n);return true}
    const f=active()
    if(!f)return false
    const r=f.r,stage=r?.stage,ok=ready(f)
    if(id==='farBack'){if(r)hub();else api.leave();return true}
    if(id==='farCancel'){f.question=false;draw();return true}
    if(id==='farConfirm'&&f.question){
       if(f.question==='guide')return reset(r,true),true
       if(f.question==='reset')return retry(),true
       if(f.question==='return'){
          r.minute=0;r.stage='rig';delete r.log.prime
          r.used=r.used.filter(k=>!['prime','orbit'].includes(k))
          return reset(r,false,true),true
       }
       if(f.question==='restart')return start(p.far.selected,true),true
    }
    if(f.question)return id.startsWith('far')||/^(?:trim|prime|hoist|seed)/.test(id)
    if(id==='farHud'){
       if(f.borrow)return f.borrow.handle(f.tool.hoist?'hoistHud':stage+'Clean','',NaN)
       f.clean=!f.clean;draw(true);return true
    }
    if(id==='farEye'&&!f.borrow){
       f.eye=f.follow?(f.eye+1)%eyeCount(stage):f.eye;f.follow=true
       draw(true);return true
    }
    if(id==='farResume'&&!r)return start(p.far.selected),true
    if(id==='farRestart'&&!r){f.question='restart';draw();return true}
    if(id==='farBest'&&!r)return start(p.far.selected,false,true),true
    if(id==='farShip'&&!r&&routable(n)){
       p.far.selected=n;u.fr=newDesk(p)
       persist();draw(true);return true
    }
    if(!r)return id.startsWith('far')
    if(id==='farGuide'){
       if(stage==='wrist'&&f.s.locked)return true
       guide(f);return true
    }
    if(id==='farNext'&&ok){next();return true}
    if(id==='farReset'){
       if(stage==='arrival')return true
       if(stage==='link'||stage==='orbit'||f.s?.miss||f.borrow?.s().end){retry();return true}
       pause(f);f.question='reset';draw();return true
    }
    if(f.borrow)return f.borrow.handle(id,key,n)
    if(!id.startsWith('far'))return id==='photo'
    if(id==='farPack'&&stage==='manifest'&&routable(n))r.pack=n
    else if(id==='farBurn'&&stage==='burn')shift(f,key==='go'?key:n)
    else if(id==='farPause'&&(stage==='burn'&&f.s.go||stage==='wrist'&&(f.s.auto||f.s.locked||f.s.slide?.go)))f.run=!f.run
    else if(id==='farGrip'&&stage==='wrist')shift(f,Number.isInteger(n)?n:key)
    else if(id==='farBay'&&stage==='bay'&&targets(r.m).includes(n)){
       r.bay=n;r.plan=settled(r.m,n);f.follow=true;fit()
    }else if(id==='farSlot'&&stage==='rig'&&Number.isInteger(n)&&n>=0&&n<7){
       f.cursor=n;f.follow=true;fit()
    }else if(id==='farPart'&&stage==='rig')part(f,n)
    else if(id==='farUndo'&&stage==='rig'&&f.history.length){
       f.advanceWhenLocked=false
       const last=f.history.pop(),from=r.plan
       r.plan=last.plan;f.cursor=last.i
       fitting(f,from,p.reduce)
    }else if(id==='farPhase'&&stage==='orbit'&&!f.run&&!r.minute&&Number.isInteger(n)&&n>=0&&n<5)f.cursor=n
    else if(id==='farDuty'&&stage==='orbit'&&!f.run&&!r.minute&&Number.isInteger(n)&&n>=0&&n<=5){
       r.levels[f.cursor]=n
       f.model=simulate(f.grid,r.levels)
    }else if(id==='farRun'&&stage==='orbit'&&f.model.ok&&r.minute<90){
       f.run=!f.run;f.cursor=passIndex(r.minute);sound(f.run?'link':'tick')
    }else if(id==='farRewire'&&stage==='orbit'){
       pause(f);f.question='return'
    }else if(id==='farPeer'&&stage==='link'&&f.net.next.includes(n))f.pick=n
    else if(id==='farHop'&&stage==='link'&&f.net.next.includes(f.pick)){
       r.path.push(f.pick);flow(f);sound(f.net.win?'success':'link')
    }else if(id==='farUndo'&&stage==='link'&&r.path.length>1){r.path.pop();flow(f)}
    else if(id==='farSpeed'&&stage==='orbit')f.fast=!f.fast
    else if(id==='farDownload'&&stage==='arrival')api.download(r)
    else if(id==='farFollowing'&&stage==='arrival'){
       hub();return handle('farShip','',(r.m+1)%3)
    }
    save()
    draw();return true
 }
 function tick(dt,now){
    const f=active(),r=f?.r
    if(!f||f.question)return
    if(f.borrow)return f.borrow.tick(dt,now)
    const prev=f.elapsed
    f.elapsed+=dt
    if(!r)return
    if(r.stage==='arrival'&&!p.reduce&&f.follow&&!f.eye&&[6,11,16].some(x=>prev<x&&f.elapsed>=x))fit()
    if(f.move){f.move.clock+=dt;if(f.move.clock>=f.move.span){f.move=null;if(f.advanceWhenLocked)return next();show()}}
    if(!f.run)return
    const s=f.s
    let change=false
    if(r.stage==='orbit'){
       const before=f.cursor
       r.minute=Math.min(90,r.minute+dt*(f.fast?12:3))
       f.cursor=passIndex(r.minute)
       if(before!==f.cursor){change=true;sound(f.cursor===2?'alert':'tick')}
       if(r.minute>=90){change=true;f.run=false;sound('success')}
    }else if(r.stage==='burn'){
       const before=s.stage,t0=s.time
       f.acc+=dt*60*(s.stage===3&&!s.auto&&flightData(s).speed>7.26?.32:1)
       while(f.acc>=1-1e-8){
          f.acc--
          if(!launchStep(s)||s.hold){f.run=false;change=true;break}
       }
       if(t0< -1.09&&s.time>=-1.09)sound('lift')
       if(Math.ceil(t0)!==Math.ceil(s.time)&&t0<0)sound('tick')
       if(change||before!==s.stage)sound(s.miss?'failure':s.stage===4?'success':s.hold?'pulse':'release')
    }else if(r.stage==='wrist'){
       const before=s.slide,old=s.action,a=before
       const slow=!s.auto&&a?.v>0&&predictStop(a,s.item)<.086
       f.acc+=dt*120*(slow?.27:1)
       while(f.acc>=1-1e-8){
          f.acc--
          if(!wristStep(s)||latched(s)){f.run=false;change=true;break}
       }
       if(!before&&s.slide){f.eye=2;fit();change=true}
       if(old<.621&&s.action>=.621){sound('clamp');if(!p.reduce){f.eye=1;fit()}}
       if(!f.run)sound(latched(s)?'success':s.slide?.guard?'alert':s.slide&&seated(s.slide)?'link':'tick')
    }
    if(now>=f.stamp||change){f.stamp=now+973;save()}
    if(now>=f.refresh||change){f.refresh=now+50;show()}
 }
 function hot(e){
    const f=active(),r=f?.r,k=e.code,stage=r?.stage
    if(!f)return
    if(e.target?.tagName==='INPUT'&&['ArrowLeft','ArrowRight','Home','End'].includes(k))return
    const clean=f.borrow?.clean()??f.clean
    const ask=f.question
    const list={KeyM:'sound',KeyK:'farBack',Escape:clean?'farHud':'pause',KeyH:'farHud',KeyV:'farEye',KeyR:'farReset',KeyG:'farGuide'}
    if(ask){
       // A native button already handles Enter and Space. Never turn a
       // focused Cancel (or a held gameplay key) into a destructive reset.
       if(k==='Escape'){e.preventDefault();if(!e.repeat)action('farCancel')}
       else if(k==='Tab'){
          e.preventDefault()
          const go=e.target?.dataset?.go==='farCancel'?'farConfirm':'farCancel'
          document.querySelector('.fsAsk [data-go="'+go+'"]')?.focus()
       }else if(k==='Enter'||k==='Space'){
          if(e.repeat||!['farCancel','farConfirm'].includes(e.target?.dataset?.go))e.preventDefault()
       }
       return
    }
    const digit=/^Digit[0-9]$/.test(k)?+k[5]:-1
    if(!r){
       list.Enter=list.Space='farResume';list.Escape='home'
       if(digit>0&&digit<=3)list[k]='farShip:'+(digit-1)
    }else if(ready(f)){list.Enter='farNext';if(stage!=='rig')list.Space='farNext'}
    if(stage==='manifest'&&digit>=1&&digit<=3)list[k]='farPack:'+(digit-1)
    if(stage==='burn'&&!ready(f))Object.assign(list,{Space:'farBurn:go',Enter:'farBurn:go',KeyP:'farPause',
       Digit1:'farBurn:70',Digit2:'farBurn:85',Digit3:'farBurn:100'})
    if(stage==='bay'&&digit>0)list[k]='farBay:'+(digit-1)
    if(stage==='wrist'&&!ready(f)){
       Object.assign(list,{KeyP:'farPause',KeyA:'farGrip:x-',KeyD:'farGrip:x+',KeyQ:'farGrip:r-',KeyE:'farGrip:r+',
           KeyW:'farGrip:z-',KeyS:'farGrip:z+',Enter:'farGrip:grip',Space:'farGrip:grip'})
       if(f.s.slide)Object.assign(list,{KeyW:'farGrip:2',KeyA:'farGrip:1',KeyD:'farGrip:3',KeyS:'farGrip:0'})
    }
    if(stage==='rig'){
       if(digit>0)list[k]='farSlot:'+(digit-1)
       Object.assign(list,{KeyQ:'farPart:0',KeyW:'farPart:1',KeyE:'farPart:2',KeyZ:'farUndo'})
    }
    if(stage==='orbit'&&!ready(f)){
       const i=f.cursor
       if(digit>=0&&digit<=5)list[k]='farDuty:'+digit
       Object.assign(list,{Space:'farRun',Enter:'farRun',KeyF:'farSpeed',ArrowLeft:'farPhase:'+((i+4)%5),
          ArrowRight:'farPhase:'+((i+1)%5),ArrowUp:'farDuty:'+bound(r.levels[i]+1,0,5),ArrowDown:'farDuty:'+bound(r.levels[i]-1,0,5)})
    }
    if(stage==='link'){
       if(!ready(f))list.Enter=list.Space='farHop'
       list.KeyZ='farUndo'
       if(digit>0&&digit<=f.net.next.length)list[k]='farPeer:'+f.net.next[digit-1]
    }
    if(f.borrow){
       if(['KeyM','KeyK','KeyG','KeyH','Escape'].includes(k)||ready(f)&&k==='Enter'){}
       else return f.borrow.hot(e)
    }
    if(!list[k])return
    e.preventDefault()
    if(!e.repeat||stage==='wrist'&&/Key[ASDWQE]/.test(k))action(list[k])
 }
 function manual(){
    const f=active()
    if(!f)return
    if(f.borrow)return f.borrow.manual()
    f.follow=false
    show()
 }
 return {save,handle,hot,tick,manual,frame:()=>farFrame(u.fr,p),dial:(i,n)=>active()?.borrow?.dial?.(i,n),pause:()=>{if(active()){pause(u.fr);save()}}}
}
