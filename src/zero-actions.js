import {fresh,hz,angleFor,step,order,plans,summary,better,snapshot,playTo,error,residual} from './zero.js'
import {vernierFrame} from './vernier-shots.js'
import {vernierSession} from './kite-actions.js'
import {bound} from './flight.js'

const views=[5,6,3,0]
export function zeroSession(p,mode=p.zero[p.zeroMode]?.draft?p.zeroMode:0,origin=null,reset=false){
 const draft=!reset?p.zero[mode].draft:null
 const s=playTo(mode,draft)||fresh(mode)
 const zero={origin,s,camera:draft?.camera??0,play:false,assist:draft?.assist!==false,replay:null,old:null,record:false,
   confirm:false,acc:0,refresh:0,stored:s.ticks}
 return {...vernierSession(),zero}
}
export function slowZone(s){
 return s.go!==0&&Math.abs(residual(s))<3&&!s.jog&&Math.sign(s.go)===Math.sign(error(s))
}
export function zeroScene(k){
 const c=k.zero,s=c.s
 const phase=.487+.398*bound(s.ticks/(hz*plans[s.mode].par))
 const d=vernierFrame({frame:1+phase*720,camera:views[c.camera],clean:k.clean,rail:false})
 d.bus=angleFor(s.x);d.deck=-d.bus
 d.reader=s.end&&s.end!=='ok'?-1:s.end==='ok'||s.hold?1:Math.abs(residual(s))<=plans[s.mode].band?.7:s.duty>.76?-.72:0
 d.cross.zero={mode:s.mode,view:c.camera,x:s.x,v:s.v,locked:s.i,duty:s.duty,stage:s.end,hold:s.hold}
 if(c.camera===0){
    // Place the optical needle directly over the real index, with a
    // line of sight below the weather cover and above the last crate.
    Object.assign(d.cross,{program:false,eye:[.217,-.278,.432],target:[.217,-.019,.053],up:[0,1,0],lens:31.8})
 }
 return d
}
export function zeroControl(p,u,{draw,redraw,fit,sound,persist,fragment,open,theme}){
 const d=u.dawn
 const active=()=>d.kite?.zero
 function stash(c=active()){
    if(!c||c.replay)return
    const s=c.s,b=p.zero[s.mode]
    if(s.end==='ok'){
      const log=summary(s)
      if(better(log,b.best)){b.best=log;c.record=true}
    }
    p.zeroMode=s.mode
    b.draft=!s.end&&s.ticks?{...snapshot(s),camera:c.camera,assist:c.assist}:null
    c.stored=s.ticks
    persist()
 }
 function launch(mode,origin=null,reset=false,previous=null){
    d.kite=zeroSession(p,mode,origin,reset)
    const c=d.kite.zero
    if(previous&&(!p.zero[mode].draft||reset)){c.camera=previous.camera;c.assist=previous.assist}
    d.clean=d.play=d.reel=false
    if(reset||previous)stash(c)
    u.focus='wide';theme();fragment('#zero');draw();fit()
 }
 function leave(c){
    stash(c)
    const k=d.kite=c.origin||vernierSession()
    k.play=k.clean=k.rail=false
    fragment(k.vernier?'#vernier':'#tangent');theme();draw();fit()
 }
 function handle(id,key,n){
    if(id==='dispatchZero'){
      if(Number.isInteger(n)&&plans[n]){open();launch(n)}
      return true
    }
    if(u.view!=='sunrise'||u.photo)return false
    if(id==='zeroEnter'&&!active()&&d.kite?.vernier){
      d.kite.play=false
      launch(0,d.kite);return true
    }
    const c=active()
    if(!c)return false
    const s=c.s,m=s.mode
    if(id==='relayEnter'){
      c.play=false;stash(c)
      return false
    }
    if(id==='kiteClean'||id==='zeroClean'){
      d.kite.clean=!d.kite.clean;draw();fit();return true
    }
    if(id==='photo'||id.startsWith('kite'))return true
    if(!id.startsWith('zero'))return false
    if(id!=='zeroReset')c.confirm=false
    switch(id){
      case 'zeroExit':
        if(c.old)return handle('zeroBack')
        leave(c);return true
      case 'zeroView':
        c.camera=(c.camera+1)%views.length;stash(c);draw();fit();return true
      case 'zeroAssist':
        c.assist=!c.assist;stash(c);break
      case 'zeroMode':
        if(!Number.isInteger(n)||!plans[n]||m===n)return true
        stash(c);launch(n,c.origin,false,c);return true
      case 'zeroReset':
        if(!s.end&&!c.replay&&s.ticks>0&&!c.confirm){
           c.confirm=true;c.play=false;stash(c);break
        }
        if(c.replay)return true
        sound('servo');launch(m,c.origin,true,c);return true
      case 'zeroBack':
        if(!c.old)return true
        d.kite.zero=c.old;d.kite.clean=false;draw();fit();return true
      case 'zeroBest':{
        const tape=p.zero[m].best
        if(!tape)return true
        c.play=false
        stash(c)
        d.kite.zero={...c,s:fresh(m),play:true,replay:tape,old:c.old||c,next:0,record:false,acc:0}
        d.kite.clean=false
        sound('tick');draw();fit();return true
      }
      case 'zeroPlay':
        if(s.end)return true
        c.play=!c.play
        if(!c.play)stash(c)
        break
      case 'zeroMotor':
        if(c.replay||s.end)return true
        if(order(s,n)){
           if(n!==3)c.play=true
           sound(n===0?'zeroBrake':Math.abs(n)===2?'zeroJog':n===3?'data':'zeroMotor')
        }else if(s.go&&s.go===n)c.play=true
        break
      default:return true
    }
    redraw();return true
 }
 function run(dt,now){
    const c=active()
    if(!c?.play)return
    const {s,replay}=c
    const oldIndex=s.i,mark=Math.floor(s.x),gate=Math.abs(residual(s))<=plans[s.mode].band
    // 1/60 s of pilot time costs four display ticks near the predicted stop.
    c.acc+=dt*hz
    for(;;){
       if(replay){
          while(c.next<replay.tape.length&&replay.tape[c.next][0]===s.ticks)order(s,replay.tape[c.next++][1])
       }
       const cost=c.assist&&slowZone(s)?4:1
       if(c.acc+1e-8<cost)break
       c.acc-=cost
       step(s)
       if(s.end){
          c.play=false;c.acc=0
          stash(c)
          sound(s.end==='ok'?'success':'failure')
          if(d.kite.clean){d.kite.clean=false;draw();fit()}else redraw()
          return
       }
    }
    if(oldIndex!==s.i){sound('clamp');stash(c)}
    else if(!gate&&Math.abs(residual(s))<=plans[s.mode].band)sound('data')
    else if(mark!==Math.floor(s.x))sound('zeroTick')
    if(!replay&&s.ticks-c.stored>=hz)stash(c)
    if(now-c.refresh>=41&&!d.kite.clean){c.refresh=now;redraw()}
 }
 function keyboard(code){
    return {KeyK:'zeroExit',Escape:d.kite.clean?'zeroClean':'zeroExit',
      KeyV:'zeroView',KeyR:'zeroReset',KeyH:'zeroClean',KeyQ:'zeroMotor:3',KeyM:'sound',
      KeyZ:'zeroMotor:-2',KeyX:'zeroMotor:2',BracketLeft:'zeroMotor:-2',BracketRight:'zeroMotor:2',
      ArrowLeft:'zeroMotor:-1',ArrowRight:'zeroMotor:1',KeyA:'zeroMotor:-1',KeyD:'zeroMotor:1',
      Space:'zeroMotor:0',KeyS:'zeroMotor:0',KeyF:'zeroAssist',KeyP:'zeroPlay',KeyB:'zeroBest',
      Digit1:'zeroMode:0',Digit2:'zeroMode:1',Digit3:'zeroMode:2'}[code]
 }
 return {handle,run,keyboard,stash}
}
