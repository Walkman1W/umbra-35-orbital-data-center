import {plateSession} from './kite-actions.js'
import {fresh,plans,hz,step,order,record,book,better,readTape,assist,nextAction,running} from './prime.js'

export function primeSession(p,mode=p.prime[p.primeMode]?.draft?p.primeMode:0,origin=null,reset=false){
 const draft=!reset&&p.prime[mode].draft
 const s=readTape(mode,draft)||fresh(mode)
 const prime={s,origin,assist:draft?.assist!==false,camera:draft?.camera||0,free:false,replay:null,old:null,
    confirm:false,record:false,play:false,acc:0,stored:s.ticks,refresh:-100,rewound:false}
 return {...plateSession(),prime}
}
export function primeControl(p,u,{draw,redraw,fit,sound,persist,fragment,open,theme}){
 const d=u.dawn
 const active=()=>d.kite?.prime
 function stash(c=active()){
   if(!c||c.replay)return
   if(c.far){c.stored=c.s.ticks;c.far();return}
   const {s}=c,b=p.prime[s.mode]
   if(s.end==='ok'){
      const run=record(s)
      if(better(run,b.best)){b.best=run;c.record=true}
   }
   p.primeMode=s.mode
   b.draft=!s.end&&s.tape.length?{...book(s),assist:c.assist,camera:c.camera}:null
   c.stored=s.ticks
   persist()
 }
 function enter(mode,origin=null,reset=false,old=null){
    d.kite=primeSession(p,mode,origin,reset)
    const c=active()
    if(old&&(!p.prime[mode].draft||reset)){c.camera=old.camera;c.assist=old.assist}
    d.clean=d.play=d.reel=false
    if(reset||old)stash(c)
    u.focus='wide';theme();fragment('#prime');draw();fit()
 }
 function leave(c){
    stash(c)
    const k=d.kite=c.origin||plateSession()
    k.clean=k.play=k.rail=false
    fragment('#palisade');theme();draw();fit()
 }
 function manual(){
    const c=active()
    if(!c||c.free)return
    c.free=true
    redraw()
 }
 function rewind(c){
    const s=c.s,to=Math.max(0,s.ticks-5*hz)
    const next=to?readTape(s.mode,s,to):fresh(s.mode)
    if(next){
       c.s=next;c.play=false;c.record=false;c.rewound=true;c.acc=0
       stash(c);sound('tick');draw();fit()
    }
 }
 function loadReplay(c){
    const tape=p.prime[c.s.mode].best
    if(!tape)return
    c.play=false
    stash(c)
    d.kite.prime={...c,s:fresh(c.s.mode),acc:0,play:true,replay:tape,old:c.old||c,
      free:false,next:0,record:false,rewound:false}
    d.kite.clean=false
    sound('tick');draw();fit()
 }
 function seek(n){
    const c=active(),tape=c?.replay
    if(!tape)return
    const next=readTape(c.s.mode,tape,n)
    if(!next)return
    c.s=next;c.play=false;c.acc=0;c.next=next.tape.length
    redraw();fit()
 }
 function command(s,id){
    const start=s.phase==='ready'&&!id
    if(!order(s,id))return false
    sound(id>=3?'tick':s.phase==='brake'||s.locks[id-1]?.phase==='brake'?'clamp':'servo')
    return start
 }
 function handle(id,key,n){
    if(id==='dispatchPrime'){
       if(Number.isInteger(n)&&plans[n]){open();enter(n)}
       return true
    }
    if(u.view!=='sunrise'||u.photo)return false
    if(id==='primeEnter'&&!active()&&d.kite?.palisade){
       d.kite.play=false
       enter(p.prime[p.primeMode]?.draft?p.primeMode:0,d.kite)
       return true
    }
    const c=active()
    if(!c)return false
    const s=c.s,m=s.mode
    if(id==='kiteClean'||id==='primeClean'){
       d.kite.clean=!d.kite.clean;draw();fit();return true
    }
    if(id==='photo'||id.startsWith('kite'))return true
    if(!id.startsWith('prime'))return false
    if(id!=='primeReset')c.confirm=false
    c.rewound=false
    switch(id){
       case 'primeExit':
         if(!c.old){leave(c);return true}
         d.kite.prime=c.old;d.kite.clean=false;draw();fit();return true
       case 'primeCamera':
         if(!c.free)c.camera=(c.camera+1)%4
         c.free=false;stash(c);draw();fit();return true
       case 'primeAssist':c.assist=!c.assist;break
       case 'primeBest':loadReplay(c);return true
       case 'primePlay':
         if(c.replay&&s.end)return loadReplay(c),true
         if(s.end)return true
         if(s.phase==='ready'&&!c.replay)command(s,0)
         c.play=!c.play
         break
       case 'primeMode':
         if(!Number.isInteger(n)||!plans[n]||m===n||c.replay)return true
         stash(c);enter(n,c.origin,false,c);return true
       case 'primeReset':
         if(c.replay)return true
         if(!s.end&&(s.ticks||s.tape.length)&&!c.confirm){
           c.confirm=true;c.play=false;break
         }
         sound('servo');enter(m,c.origin,true,c);return true
       case 'primeRewind':
         if(!c.replay&&(s.ticks||s.tape.length))rewind(c)
         return true
       case 'primeCmd':
         if(c.replay||s.end)return true
         if(command(s,n<0?nextAction(s):n))c.play=true
         break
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
             command(s,replay.tape[c.next++][1])
          }
       }
       const slow=assist(s),phase=s.phase,errors=s.errors,relief=s.relief
       const cost=c.assist&&slow?3:1
       if(c.acc+1e-8<cost)break
       c.acc-=cost
       if(!running(s)){c.play=false;c.acc=0;break}
       step(s)
       if(!slow&&assist(s)){change=true;sound('data')}
       if(s.errors>errors||s.relief>relief){change=true;sound('puff')}
       else if(s.phase!==phase||s.locks.some(l=>l.phase==='hold'&&l.wait===26)){change=true;sound('clamp')}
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
    return {KeyK:'primeExit',Escape:d.kite.clean?'primeClean':'primeExit',KeyM:'sound',
       KeyV:'primeCamera',KeyC:'primeCamera',KeyR:'primeReset',KeyT:'primeRewind',KeyH:'primeClean',
       KeyF:'primeAssist',KeyE:'primeCmd:-1',KeyX:'primeCmd:-1',KeyA:'primeCmd:1',KeyD:'primeCmd:2',
       KeyW:'primeCmd:0',Space:'primePlay',KeyP:'primePlay',KeyG:'primeBest',
       Digit1:'primeCmd:3',Digit2:'primeCmd:4',Digit3:'primeCmd:5'}[code]
 }
 return {handle,run,manual,keyboard,stash,seek}
}
