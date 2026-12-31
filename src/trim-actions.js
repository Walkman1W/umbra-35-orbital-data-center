import {limenSession,ternSession} from './kite-actions.js'
import {fresh,plans,hz,step,order,pose,record,logbook,better,readTape,hold,stopError,envelope} from './trim.js'

export function trimSession(p,mode=p.trim[p.trimMode]?.draft?p.trimMode:0,origin=null,reset=false){
 const draft=!reset&&p.trim[mode].draft
 const s=readTape(mode,draft)||fresh(mode)
 const trim={s,origin,bank:draft?.bank||0,assist:draft?.assist!==false,fine:!!draft?.fine,
   camera:draft?.camera||0,free:false,replay:null,old:null,confirm:false,record:false,
   play:false,acc:0,stored:s.ticks,refresh:-100,rewound:false}
 return {...limenSession(),trim}
}
export function assistance(s){
 if(s.contact||s.end)return false
 if(!s.brake&&envelope(s).window)return true
 return s.belts.some(b=>!hold(b)&&stopError(b)<.068&&b.x*b.tx+b.y*b.ty<.001)
}
export function trimControl(p,u,{draw,redraw,fit,sound,persist,fragment,open,theme}){
 const d=u.dawn
 const active=()=>d.kite?.trim
 function stash(c=active()){
   if(!c||c.replay)return
   if(c.far){c.stored=c.s.ticks;c.far();return}
   const {s}=c,b=p.trim[s.mode]
   if(s.end==='ok'){
      const run=record(s)
      if(better(run,b.best)){b.best=run;c.record=true}
   }
   p.trimMode=s.mode
   b.draft=!s.end&&(s.ticks||s.tape.length)?{...logbook(s),bank:c.bank,
     assist:c.assist,fine:c.fine,camera:c.camera}:null
   c.stored=s.ticks
   persist()
 }
 function enter(mode,origin=null,reset=false,old=null){
    d.kite=trimSession(p,mode,origin,reset)
    const c=active()
    if(old&&(!p.trim[mode].draft||reset)){c.camera=old.camera;c.assist=old.assist}
    d.clean=d.play=d.reel=false
    if(reset||old)stash(c)
    u.focus='wide';theme();fragment('#trim');draw();fit()
 }
 function leave(c){
    stash(c)
    const k=d.kite=c.origin||ternSession()
    k.clean=k.play=k.rail=false
    fragment(k.tern?'#tern':'#limen');theme();draw();fit()
 }
 function manual(){
    const c=active()
    if(!c||c.free)return
    c.free=true
    redraw()
 }
 function rewind(c){
    const s=c.s
    const to=Math.max(0,(s.contact||s.ticks)-5*hz)
    const next=to?readTape(s.mode,s,to):fresh(s.mode)
    if(next){
       c.s=next;c.bank=next.tape.at(-1)?.[1]||0
       c.play=false;c.record=false;c.rewound=true;c.acc=0
       stash(c);sound('tick');draw();fit()
    }
 }
 function loadReplay(c){
    const tape=p.trim[c.s.mode].best
    if(!tape)return
    c.play=false
    stash(c)
    d.kite.trim={...c,s:fresh(c.s.mode),bank:0,fine:false,acc:0,play:true,replay:tape,old:c.old||c,
      free:false,next:0,record:false,rewound:false}
    d.kite.clean=false
    sound('tick');draw();fit()
 }
 function seek(n){
    const c=active(),tape=c?.replay
    if(!tape)return
    const next=readTape(c.s.mode,tape,n)
    if(!next)return
    c.s=next;c.play=false;c.acc=0;c.next=next.tape.length;c.bank=next.tape.at(-1)?.[1]||0
    redraw();fit()
 }
 function handle(id,key,n){
    if(id==='dispatchTrim'){
       if(Number.isInteger(n)&&plans[n]){open();enter(n)}
       return true
    }
    if(u.view!=='sunrise'||u.photo)return false
    if(id==='trimEnter'&&!active()&&(d.kite?.tern||d.kite?.limen)){
       d.kite.play=false
       enter(p.trim[p.trimMode]?.draft?p.trimMode:0,d.kite)
       return true
    }
    const c=active()
    if(!c)return false
    const s=c.s,m=s.mode
    if(id==='kiteClean'||id==='trimClean'){
       d.kite.clean=!d.kite.clean;draw();fit();return true
    }
    if(id==='photo'||id.startsWith('kite'))return true
    if(!id.startsWith('trim'))return false
    if(id!=='trimReset')c.confirm=false
    c.rewound=false
    switch(id){
       case 'trimExit':
         if(!c.old){leave(c);return true}
         d.kite.trim=c.old;d.kite.clean=false;draw();fit();return true
       case 'trimCamera':
         if(!c.free)c.camera=(c.camera+1)%4
         c.free=false;stash(c);draw();fit();return true
       case 'trimAssist':c.assist=!c.assist;break
       case 'trimBest':loadReplay(c);return true
       case 'trimPlay':
         if(c.replay&&s.end)return loadReplay(c),true
         if(s.end)return true
         c.play=!c.play
         break
       case 'trimMode':
         if(!Number.isInteger(n)||!plans[n]||m===n||c.replay)return true
         stash(c);enter(n,c.origin,false,c);return true
       case 'trimReset':
         if(c.replay)return true
         if(!s.end&&(s.ticks||s.tape.length)&&!c.confirm){
           c.confirm=true;c.play=false;break
         }
         sound('servo');enter(m,c.origin,true,c);return true
       case 'trimRewind':
         if(!c.replay&&(s.ticks||s.tape.length))rewind(c)
         return true
       case 'trimBank':
         if(c.replay||!m||s.end||s.contact)return true
         c.bank=n===0||n===1?n:1-c.bank
         sound('tick');break
       case 'trimFine':
         if(c.replay||s.end||s.contact)return true
         c.fine=!c.fine;break
       case 'trimPulse':{
         if(c.replay||s.end||s.contact)return true
         const pulse=c.fine&&Math.abs(n)<=2?3*n:n
         if(order(s,c.bank,pulse))sound(pulse===8?'servo':pulse?'puff':'clamp')
         break
       }
       default:return true
    }
    if(!c.play)stash(c)
    redraw();return true
 }
 function run(dt,now){
    const c=active()
    if(!c||!c.play)return
    const {s}=c,replay=c.sample||c.replay
    c.acc+=dt*hz
    let change=false
    while(c.acc>=1-1e-8){
       if(replay){
          while(c.next<replay.tape.length&&replay.tape[c.next][0]===s.ticks){
             const [,bank,n]=replay.tape[c.next++]
             c.bank=bank
             if(n&&n!==8)c.fine=Math.abs(n)>2
             order(s,bank,n)
             sound(n===8?'servo':n?'puff':'clamp')
          }
       }
       const slow=assistance(s),contact=s.contact
       const cost=c.assist&&slow?3:1
       if(c.acc+1e-8<cost)break
       c.acc-=cost
       step(s)
       if(!slow&&assistance(s)){change=true;sound('data')}
       if(!contact&&s.contact){change=true;sound('clamp')}
       if(s.contact&&s.ticks-s.contact===132)sound('servo')
       if(s.end){
          c.play=false;c.acc=0
          stash(c)
          sound(s.end==='ok'?'success':'failure')
          if(d.kite.clean){d.kite.clean=false;draw();fit()}else redraw()
          return
       }
    }
    if((!replay||c.sample)&&s.ticks-c.stored>=hz)stash(c)
    if(!d.kite.clean&&(change||now-c.refresh>=40)){c.refresh=now;redraw()}
 }
 function keyboard(code){
    return {KeyK:'trimExit',Escape:d.kite.clean?'trimClean':'trimExit',KeyM:'sound',
       KeyV:'trimCamera',KeyC:'trimCamera',KeyR:'trimReset',KeyT:'trimRewind',KeyH:'trimClean',
       KeyF:'trimAssist',KeyQ:'trimBank',KeyZ:'trimFine',KeyB:'trimPulse:8',KeyX:'trimPulse:0',
       KeyA:'trimPulse:-1',KeyD:'trimPulse:1',KeyW:'trimPulse:2',KeyS:'trimPulse:-2',
       ArrowLeft:'trimPulse:-1',ArrowRight:'trimPulse:1',ArrowUp:'trimPulse:2',ArrowDown:'trimPulse:-2',
       Space:'trimPlay',KeyP:'trimPlay',KeyG:'trimBest',
       Digit1:'trimMode:0',Digit2:'trimMode:1',Digit3:'trimMode:2'}[code]
 }
 return {handle,run,manual,keyboard,stash,seek}
}
