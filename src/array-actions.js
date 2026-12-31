import {playRoll,payout,pay,brake,stepHz,gauge,span,recorded,assignments} from './blanket.js'
import {bound} from './flight.js'

export function arraySession(mode=0){
 return {a:payout(mode),eye:0,preview:true,length:14.2,slow:false,clean:false,tip:false,source:null,head:0,refresh:0}
}
export function arrayFrame(c){
 const {a}=c
 const phase=c.preview?.828:bound(.32+a.time/49.5)
 const x=c.preview?c.length:a.x
 return {phase,day:phase>.68?1:phase<.4?0:.58,tilt:9.16,portTrim:-10.71,shade:78,
   sail:{trim:-10.71,x,mode:a.mode,time:a.time,eye:c.eye,v:a.v,level:a.lever,clean:c.clean,preview:c.preview,
     reviewing:!!c.source,playing:a.go,result:a.notice,stars:a.stars}}
}
function scrub(c,n){
 const orders=c.source??c.a.orders
 const steps=Math.max(0,c.a.steps-n)
 c.a=playRoll(c.a.mode,orders,steps)
 if(c.source)c.head=c.source.filter(([at])=>at<=steps).length
}
export function runRoll(c,dt){
 const a=c.a
 if(!a.go||!(dt>0)||!Number.isFinite(dt))return
 if(!c.source)return pay(a,dt)
 const current=a.hold+dt
 a.hold=0
 const target=a.steps+Math.floor((current+1e-8)*stepHz)
 const left=current-(target-a.steps)/stepHz
 while(c.head<c.source.length&&c.source[c.head][0]<=target&&!a.notice){
   const [at,g]=c.source[c.head++]
   pay(a,(at-a.steps)/stepHz)
   brake(a,g)
 }
 if(!a.notice)pay(a,(target-a.steps)/stepHz+Math.max(0,left))
}
export function arrayControl(p,u,{fit,sound,redraw,draw,persist}){
 const sun=u.dawn
 function settle(c){
   const {a}=c
   if(!a.notice)return false
   const book=p.sails[a.mode]
   c.clean=false
   if(!c.source){
     if(a.stars&&(!book||book.stars<a.stars||book.stars===a.stars&&book.time>a.time)){
        p.sails[a.mode]=recorded(a)
        persist()
     }
     sound(a.stars?'clamp':'failure')
   }
   draw();fit()
   return true
 }
 function handle(id,key,n){
   if(!id.startsWith('sail')||u.view!=='sunrise')return false
   if(u.modal||u.photo||sun.run||sun.patrol||sun.pair||sun.cold||sun.thermo)return true
   const c=sun.sail
   if(id==='sail'){
     if(c)return true
     sun.saved={phase:sun.phase,play:sun.play,focus:u.focus,started:sun.started}
     sun.reel=sun.clean=sun.play=false;u.focus='solar'
     sun.sail=arraySession(n)
     try{history.replaceState({},'',location.pathname+location.search+'#array')}catch{}
     draw();fit();return true
   }
   if(!c)return true
   const {a}=c
   const mode=a.mode
   let frame=false
   switch(id){
     case 'sailExit':
       sun.phase=sun.saved?.phase??.805;u.focus=sun.saved?.focus??'solar';sun.started=sun.saved?.started??true;sun.play=sun.saved?.play??false
       sun.sail=sun.saved=null
       try{history.replaceState({},'',location.pathname+location.search+'#sunrise')}catch{}
       frame=true;break
     case 'sailClean':c.clean=!c.clean;frame=true;break
     case 'sailEye':c.eye=(c.eye+1)%4;frame=true;break
     case 'sailMode':if(c.preview&&assignments[n])c.a=payout(n);break
     case 'sailReset':sun.sail=arraySession(mode);frame=true;break
     case 'sailNext':if(a.notice){sun.sail=arraySession(1-mode);frame=true}break
     case 'sailPreview':if(c.preview)c.length=bound(c.length+n*.25,0,span);break
     case 'sailTip':c.tip=!c.tip;break
     case 'sailSlow':c.slow=!c.slow;break
     case 'sailPlay':
       if(!u.ready||a.notice)return true
       if(c.preview){c.preview=false;frame=true}
       a.go=!a.go
       break
     case 'sailBack':
       if(c.preview)return true
       scrub(c,4*stepHz);frame=true;break
     case 'sailStep':
       if(!u.ready||a.notice)return true
       if(c.preview){c.preview=false;frame=true}
       a.go=true;runRoll(c,.5);a.go=false
       if(settle(c))return true
       break
     case 'sailGear':
       if(c.preview||c.source)return true
       if(brake(a,n))sound('servo')
       break
     case 'sailReplay':
     case 'sailBest':{
       const tape=id==='sailBest'?p.sails[mode]?.play:a.notice?a.orders:null
       if(!tape||!u.ready)return true
       c.a=payout(mode);c.source=tape;c.head=0
       c.preview=false;c.clean=false;c.slow=false;c.a.go=true
       if(tape[0]?.[0]===0){brake(c.a,tape[0][1]);c.head++}
       frame=true
       break
     }
     case 'sailTake':if(c.source&&!a.notice){c.source=null;a.go=false}break
     default:return true
   }
   if(frame){draw();fit()}else redraw()
   return true
 }
 function keyboard(code){
   const c=sun.sail
   const {a}=c
   if(code==='Escape')return c.clean?'sailClean':'sailExit'
   if(code==='Enter'||code==='Space')return a.notice?'sailReplay':'sailPlay'
   if(/^Digit[0-4]$/.test(code))return 'sailGear:'+code.slice(-1)
   if(code==='ArrowLeft'||code==='ArrowRight'){
      const n=code==='ArrowLeft'?-1:1
      return c.preview?'sailPreview:'+n:'sailGear:'+(a.lever+n)
   }
   return {KeyV:'sailEye',KeyZ:'sailBack',KeyX:'sailStep',KeyH:'sailClean',KeyA:'sailTake',KeyB:'sailTip',KeyR:'sailReset',KeyF:'sailSlow'}[code]
 }
 function tick(dt,now){
   const c=sun.sail,a=c.a
   if(!a.go)return
   const before=gauge(a)
   runRoll(c,dt*(c.slow?.25:1))
   if(settle(c))return
   const after=gauge(a)
   if(!before.inZone&&after.inZone)sound('clamp')
   if(before.inZone&&!after.inZone)sound('servo')
   if(!c.clean&&now>=c.refresh){redraw();c.refresh=now+50}
 }
 return {tick,handle,keyboard}
}
