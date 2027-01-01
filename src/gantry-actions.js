import {spacer,spacerView,suitAct,suitTick,suitKeys,cacheSuit} from './bolt-actions.js'
import {evaCut,evaStills} from './eva-shots.js'
import {roofView,roofSession,roofKeys,cacheRoof,roofAct,roofTick} from './rail-actions.js'
import {roofCut,roofStills} from './rail-shots.js'
import {nodeAct,nodeKeys,nodeTick,nodeView,nodeSession} from './seed-console.js'
import {seedCut,seedStills} from './seed-shot.js'
import {seedSet} from './seed-ops.js'
import {bound} from './flight.js'
import {gantryDefaults,craneScene,craneFrame,craneStills,craneCut} from './gantry-shot.js'
import {craneLoad,carriage,advanceCrane,craneCommand,railKeys,jobs,snapshotCrane,playCrane,craneBest,advice,railStop,hoistBrake} from './gantry.js'
const cut=k=>k.eva?evaCut(k.frame):k.roof?roofCut(k.frame):k.seed?seedCut(k.frame):craneCut(k.frame)
const stills=k=>k.eva?evaStills:k.roof?roofStills:k.seed?seedStills:craneStills
const end=k=>k.seed||k.roof||k.eva?720:960
export function craneSession(mode=-1){
 return {...gantryDefaults(),mode,s:mode<0?null:carriage(mode),menu:false,rate:1,
    eye:0,follow:true,relive:null,tag:0,route:false}
}
export function craneView(k,reduce=false,photo=false,phase=0,tilt=0){
 if(k.eva)return spacerView(k,reduce,photo,phase)
 if(k.roof)return roofView(k,reduce,photo,phase)
 if(k.seed)return nodeView(k,reduce,photo,phase,tilt)
 if(!k.s){
    const f=craneScene(k,reduce)
    if(photo)f.phase=phase
    return f
 }
 const s=k.s
 const stage=s.stage,angle=k.eye===0?stage==='complete'||stage==='ready'?6:stage==='pickup'||stage==='release'?2:
   (stage==='descent'||stage==='recover'||stage==='retry')&&s.lift<1.792?7:stage==='ride'?9:6:[6,9,3,1,7,0][k.eye-1]
 const camera=reduce&&k.eye===0?6:angle
 const sun=photo?phase:.612+bound(s.tick/(60*30))*.32
 return craneFrame({...craneLoad(s),stage,frame:craneStills[camera]??707,rail:k.follow&&!reduce,
    train:true,clean:k.clean,camera,film:false,target:s.bay,auto:k.eye===0},sun)
}
export function craneControl(p,u,api){
 let redraw=0,checkpoint=0
 const current=()=>u.view==='gantry'&&u.hoist
 const sound=api.sound
 const fit=()=>api.fit()
 function stash(){
    const k=current()
    if(k?.route)return api.routeSave?.()
    if(k?.eva)return cacheSuit(k,p,api)
    if(k?.roof)return cacheRoof(k,p,api)
    if(!k||k.relive||!k.s)return
    p.craneWork[k.mode]=k.s.mark||!k.s.tick?null:snapshotCrane(k.s)
    api.persist()
 }
 function start(mode,fresh=false,relive=false){
    const k=current()
    if(k&&!fresh)stash()
    if(!jobs[mode])return
    const next=craneSession(mode)
    if(relive&&p.cranes[mode]){
       next.relive=p.cranes[mode]
       next.s.go=true
    }else if(!fresh&&p.craneWork[mode]){
       next.s=playCrane(p.craneWork[mode])||next.s
    }else if(fresh){
       p.craneWork[mode]=null
       api.persist()
    }
    u.hoist=next
    if(!k)api.open()
    api.fragment('#hoist-'+(mode+1))
    checkpoint=redraw=0
    api.draw(true)
 }
 function manual(){
    const k=current()
    if(!k)return
    if(!k.s&&k.rail){k.camera=cut(k);k.rail=false}
    k.follow=false
    api.draw()
 }
 function seek(f){
    const k=current()
    if(!k||k.s||k.task||!Number.isFinite(f))return
    k.frame=bound(f,1,end(k));k.clock=false
    k.menu=false
    api.draw(true)
 }
 function leave(){
    stash()
    if(u.hoist.route)return api.routeBack()
    if(u.hoist.eva&&u.hoist.task){
       u.hoist=spacer(p)
       api.fragment('#eva')
       return api.draw(true)
    }
    if(u.hoist.task){
       u.hoist=roofSession(p)
       api.fragment('#rail')
       return api.draw(true)
    }
    if(u.hoist.check){
       u.hoist=nodeSession()
       api.fragment('#seed')
       return api.draw(true)
    }
    if(u.hoist.s){
       const old=u.hoist
       u.hoist=craneSession()
       u.hoist.frame=707
       api.fragment('#gantry')
       return api.draw(true)
    }
    api.leave()
 }
 function handle(id,key,n){
    if(id==='eva'||id==='dispatchEva'||id==='boltRun'&&Number.isInteger(n)&&n>=0&&n<3){
       if(current())stash()
       if(u.hoist?.route)return true
       u.hoist=spacer(p,id==='boltRun'?n:-1)
       if(!current()||u.modal||u.photo)api.open()
       else api.draw(true)
       api.fragment(id==='boltRun'?'#bolt-'+(n+1):'#eva')
       return true
    }
    if(id==='rail'||id==='dispatchRail'||id==='scanRun'&&Number.isInteger(n)&&n>=0&&n<3){
       if(current())stash()
       if(u.hoist?.route)return true
       u.hoist=roofSession(p,id==='scanRun'?n:-1)
       if(!current()||u.modal||u.photo)api.open()
       else api.draw(true)
       api.fragment(id==='scanRun'?'#scan-'+(n+1):'#rail')
       return true
    }
    if(id==='seed'||id==='dispatchSeed'||id==='seedRun'&&Number.isInteger(n)&&n>=0&&n<3){
       if(current())stash()
       if(u.hoist?.route)return true
       u.hoist=nodeSession(id==='seedRun'?n:-1)
       if(!current()||u.modal||u.photo)api.open()
       else api.draw(true)
       api.fragment(id==='seedRun'?'#seed-'+(n+1):'#seed')
       return true
    }
    if(id==='gantry'||id==='dispatchGantry'){
       if(u.view==='gantry')stash()
       u.hoist=craneSession()
       api.open();api.fragment('#gantry')
       return true
    }
    if(id==='hoistJob'&&jobs[n]&&!u.hoist?.route){start(n);return true}
    const k=current()
    if(k?.eva&&!u.photo&&suitAct(k,p,u,id,key,n,api))return true
    if(k?.roof&&!u.photo&&roofAct(k,p,u,id,key,n,api))return true
    if(k?.check&&!u.photo&&nodeAct(k,id,key,n,api))return true
    if(!k||!id.startsWith('hoist'))return false
    const s=k.s
    if(u.photo)return true
    if(id==='hoistBack'){leave();return true}
    if(id==='hoistRate'){k.rate=k.rate===1?.3333333333333333:1}
    else if(id==='hoistHud'){k.clean=!k.clean;k.menu=false;if(k.task||(k.roof||k.eva)&&k.follow)api.fit()}
    else if(id==='hoistEyes'){
       k.menu=!k.menu
       if(k.menu&&s?.go){s.go=false;stash()}
       if(k.menu&&k.check?.go){k.check.go=false;stash()}
       if(k.menu&&k.task?.go){k.task.go=false;stash()}
    }
    else if(k.task)return true
    else if(id==='hoistCamera'&&Number.isInteger(n)&&n>=0&&n<stills(k).length){
       k.menu=false;k.follow=true
       if(s){
          k.eye=n%7
       }else{
          k.camera=n;k.frame=stills(k)[n];k.clock=k.rail=false
       }
    }else if(id==='hoistCycle'){
       k.follow=true;k.menu=false
       if(!s)return handle('hoistCamera','',((k.rail?cut(k):k.camera)+1)%stills(k).length)
       k.eye=(k.eye+1)%7
    }else if(id==='hoistFilm'&&!s){
       k.menu=false
       if(k.rail){k.camera=cut(k);k.rail=false;k.clock=false}
       else{k.follow=true;k.rail=true;k.frame=1;k.clock=true}
    }else if(id==='hoistReview'&&s&&!k.route){
       if(k.relive||!p.cranes[k.mode])return true
       start(k.mode,false,true);return true
    }else if(id==='hoistReset'&&s){
       if(k.route){api.routeRetry();return true}
       start(k.mode,true,!!k.relive);return true
    }else if(id==='hoistLeaveReview'&&k.relive){
       start(k.mode);return true
    }else if(id==='hoistNext'&&s?.mark){
       if(k.route){api.routeNext();return true}
       start((k.mode+1)%jobs.length);return true
    }else if(id==='hoistPlay'){
       k.menu=false
       if(!s){
          if(k.frame>=end(k)){k.frame=1;k.clock=false}
          k.clock=!k.clock
       }else if(k.relive&&s.mark){
          start(k.mode,true,true);return true
       }else if(k.relive)s.go=!s.go
       else if(!s.mark)craneCommand(s,'go')
    }else if(id==='hoistCmd'&&s&&!k.relive&&railKeys.includes(key)&&!s.mark){
       k.menu=false
       const ok=craneCommand(s,key)
       if(!ok&&key==='lower')sound('failure')
       else if(ok&&key==='lower')sound('link')
       if(ok&&!s.go)s.go=true
    }else return true
    if(s&&!k.relive&&s.tick>0&&!s.mark)stash()
    api.draw(['hoistCamera','hoistCycle','hoistFilm'].includes(id))
    return true
 }
 function hot(e){
    const k=current()
    if(!k||u.photo)return false
    const s=k.s
    const list={KeyV:'hoistCycle',KeyK:'hoistBack',KeyM:'sound',KeyB:'hoistEyes',
       KeyH:'hoistHud',Space:'hoistPlay',KeyF:'hoistRate',KeyP:'photo'}
    if(!s&&!k.check&&!k.task)Object.assign(list,{KeyC:'hoistFilm',KeyE:k.seed?'seedRun:0':'hoistJob:0',KeyL:k.seed?'seedRun:2':'hoistJob:2'})
    else if(k.check)list.Space='seedEngage'
    else if(k.relive)Object.assign(list,{KeyR:'hoistReset',Enter:'hoistLeaveReview'})
    else if(s)Object.assign(list,{KeyA:'hoistCmd:left',KeyD:'hoistCmd:right',KeyS:'hoistCmd:brake',
       KeyW:'hoistCmd:lower',KeyQ:'hoistCmd:yawL',KeyE:'hoistCmd:yawR',KeyI:'hoistCmd:index',
       KeyG:'hoistCmd:auto',KeyR:'hoistReset',KeyX:'hoistCmd:creep',Enter:s.mark?'hoistNext':'hoistPlay'})
    if(e.code==='Escape')list.Escape=k.menu?'hoistEyes':k.clean?'hoistHud':'pause'
    if(/^Digit[1-9]$/.test(e.code)&&(!s||+e.code[5]<=7))list[e.code]='hoistCamera:'+(+e.code[5]-1)
    if(k.seed&&!k.check&&e.code==='Digit0')list.Digit0='hoistCamera:9'
    const raw=(k.eva?suitKeys(k,e.code):null)||(k.roof?roofKeys(k,e.code):null)||(k.check?nodeKeys(k,e.code):null)||list[e.code]
    if(!raw)return false
    e.preventDefault()
    if(!e.repeat||/^hoistCmd:yaw|^seedCmd:(minus|plus)|^(scan|bolt)Cmd:(up|down|left|right)/.test(raw))api.action(raw)
    return true
 }
 function advanceReplay(k,dt){
    const s=k.s
    let ticks=Math.floor(s.rem+dt*60+1e-8)
    s.rem+=dt*60-ticks
    const rem=s.rem;s.rem=0
    const tape=k.relive.events
    while(!s.mark&&ticks>0){
       while(k.tag<tape.length&&tape[k.tag][0]===s.tick){
          if(!s.tick)s.go=false
          craneCommand(s,tape[k.tag++][1],false)
       }
       const count=Math.min(ticks,(tape[k.tag]?.[0]??Infinity)-s.tick)
       if(!s.go||!count)break
       advanceCrane(s,count/60)
       ticks-=count
    }
    s.rem=rem
 }
 function tick(dt,now){
    const k=current()
    if(!k)return
    const s=k.s
    if(k.task&&k.eva)return suitTick(k,p,dt,now,api)
    if(k.task)return roofTick(k,p,dt,now,api)
    if(k.check)return nodeTick(k,p,dt,now,api)
    if(!s){
       if(!k.clock)return
       k.frame=Math.min(end(k),k.frame+dt*24*k.rate)
       if(k.frame===end(k))k.clock=false
       if(now>=redraw||!k.clock){
           if(p.reduce&&k.rail&&k.camera!==cut(k)){k.camera=cut(k);fit()}
           api.redraw();redraw=now+66
       }
       return
    }
    if(!s.go)return
    const last=s.stage,helper=advice(s),oldErrors=s.errors
    const ease=!k.relive&&!s.auto&&k.rate===1&&(
        s.stage==='ride'&&s.gear&&Math.abs(railStop(s)-s.bay*7)<1.72||
        s.stage==='descent'&&!s.slow&&hoistBrake(s)<1.072)
    const seconds=dt*k.rate*(ease?.31:1)
    if(k.relive)advanceReplay(k,seconds)
    else advanceCrane(s,seconds)
    if(oldErrors<s.errors)sound('failure')
    else if(s.mark){
       sound('success');k.clean=false;k.menu=false
       if(!k.relive){
          if(!k.route)craneBest(p.cranes,s)
          stash()
       }
       api.draw(true)
    }else if(s.stage!==last)sound(s.stage==='release'||s.stage==='ride'?'link':'pulse')
    else if(advice(s)!==helper&&['brake','ease','seat'].includes(advice(s)))sound('pulse')
    if(now>=checkpoint||s.stage!==last){checkpoint=now+1120;stash()}
    if(now>=redraw||s.stage!==last||!s.go||helper!==advice(s)){
       api.redraw();redraw=now+51
    }
 }
 function dial(i,n){
    const k=current()
    if(k?.check&&seedSet(k.check,i,n)){
       if(k.route)api.routeSave?.()
       api.redraw()
    }
 }
 return {start,manual,seek,handle,hot,tick,stash,dial}
}
