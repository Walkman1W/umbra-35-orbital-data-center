import {cooling,heatLedger,turnValve,runThermal,thermalStars,period,tickSeconds,perMinute,rebuild} from './thermostat.js'

export function loopSession(mode=0){
 return {s:heatLedger(mode===1?1:0),play:false,clean:false,finished:false,eye:0,rate:60,
   trace:true,coach:false,replay:null,distance:0,refresh:0}
}
export function loopFrame(c,reduce){
 const s=c.s, f=cooling(s)
 const {valve,mode,set,core,radiator}=s
 return {day:+f.sun,tilt:0,portTrim:0,bus:0,load:f.row[1],panels:f.row[2],shade:f.shade,
    thermo:{eye:c.eye,clean:c.clean,mode,valve,set,minute:f.minute,distance:reduce?0:c.distance,trace:c.trace,core,radiator,
      playing:c.play,finished:c.finished,good:s.good,review:!!c.replay}}
}
// Replay only accepted commands, in tick order, before the first affected
// step. Large display deltas can cross several commands at once.
export function advanceLoop(c,seconds){
 const s=c.s
 if(!Number.isFinite(seconds)||seconds<0)return
 const due=Math.min(period,Math.floor(s.clock+(s.remainder+seconds+1e-8)/tickSeconds))
 const changes=c.replay
 if(changes){
   const remainder=due===period?0:s.remainder+seconds-(due-s.clock)*tickSeconds
   s.remainder=0
   while(c.head<changes.length&&changes[c.head][0]<=due){
     const [at,k]=changes[c.head++]
     runThermal(s,(at-s.clock)*tickSeconds)
     turnValve(s,k)
   }
   runThermal(s,(due-s.clock)*tickSeconds)
   s.remainder=Math.abs(remainder)<1e-8?0:remainder
 }else runThermal(s,seconds)
}
export function thermalControl(p,u,{draw,redraw,persist,fit,sound}){
 const sun=u.dawn
 function reset(mode){
   const c=loopSession(mode)
   sun.thermo=c
   return c
 }
 function finish(c){
   if(c.s.clock<period)return false
   c.play=false;c.clean=false;c.finished=true
   const s=c.s
   if(!c.replay){
     const prev=p.loops[s.mode]
     if(!prev||prev.good<s.good||prev.good===s.good&&s.changes.length<prev.play.length){
       p.loops[s.mode]={play:s.changes.map(item=>[...item]),good:s.good,stars:thermalStars(s)}
       persist()
     }
     sound(thermalStars(s)>0?'clamp':'failure')
   }
   draw();fit()
   return true
 }
 function change(c,n){
   if(c.finished||c.replay)return
   if(turnValve(c.s,n))sound('servo')
 }
 function seek(c,delta){
   c.play=false
   const end=Math.min(period,Math.max(0,c.s.clock+delta*perMinute))
   if(delta<0){
      const back=c.replay||c.s.changes
      c.s=rebuild(c.s.mode,back,end)
      if(c.replay)c.head=c.replay.filter(([at])=>at<=end).length
      c.finished=false
   }else advanceLoop(c,(end-c.s.clock)*tickSeconds-c.s.remainder)
   return finish(c)
 }
 function handle(id,key,n){
   if(u.view!=='sunrise'||!id.startsWith('loop'))return false
   if(u.modal||u.photo||sun.run||sun.pair||sun.patrol||sun.cold)return true
   if(id==='loop'){
     if(!sun.thermo){
       sun.saved={phase:sun.phase,focus:u.focus,started:sun.started,play:sun.play}
       sun.reel=sun.clean=sun.play=false;u.focus='thermal'
       reset(n)
       try{history.replaceState({},'',location.pathname+location.search+'#thermal')}catch{}
       draw();fit()
     }
     return true
   }
   const c=sun.thermo
   if(!c)return true
   const s=c.s,mode=s.mode
   let adjust=false
   switch(id){
     case 'loopExit':
       sun.phase=sun.saved?.phase??.805;u.focus=sun.saved?.focus??'thermal';sun.started=sun.saved?.started??true;sun.play=sun.saved?.play??false
       sun.saved=sun.thermo=null
       try{history.replaceState({},'',location.pathname+location.search+'#sunrise')}catch{}
       adjust=true;break
     case 'loopMode':if(n!==mode&&s.clock===0&&!c.replay&&!c.play){reset(n);adjust=true}break
     case 'loopLevel':change(c,n);break
     case 'loopPlay':if(u.ready&&!c.finished)c.play=!c.play;break
     case 'loopReset':reset(mode);adjust=true;break
     case 'loopNext':if(c.finished){reset(1-mode);adjust=true}break
     case 'loopBack':if(s.clock>0){if(seek(c,-5))return true;adjust=true}break
     case 'loopStep':if(u.ready&&!c.finished&&seek(c,5))return true;break
     case 'loopEye':c.eye=(c.eye+1)%4;adjust=true;break
     case 'loopTrace':c.trace=!c.trace;break
     case 'loopRate':c.rate=c.rate===60?180:c.rate===180?15:60;break
     case 'loopHint':c.coach=!c.coach;break
     case 'loopClean':c.clean=!c.clean;adjust=true;break
     case 'loopReplay':
     case 'loopRecord':{
       const source=id==='loopRecord'?p.loops[mode]?.play:c.finished?s.changes:null
       if(!source||!u.ready)return true
       const d=reset(mode)
       d.replay=source;d.head=0;d.eye=c.eye;d.play=true
       d.rate=180;advanceLoop(d,0);adjust=true
       break
     }
     case 'loopTake':if(c.replay&&!c.finished){c.replay=null;c.play=false}break
     default:return true
   }
   if(adjust){draw();fit()}
   else redraw()
   return true
 }
 function tick(dt,now){
   const c=sun.thermo
   if(!c)return
   if(!p.reduce)c.distance+=dt*(.618+.284*c.s.valve)
   if(!c.play)return
   const before=c.s.valve,stage=cooling(c.s).i
   advanceLoop(c,dt*c.rate)
   if(finish(c))return
   if(cooling(c.s).i!==stage)sound('clamp')
   else if(c.replay&&before!==c.s.valve&&c.s.valve===c.s.set)sound('servo')
   if(!c.clean&&now>=c.refresh){redraw();c.refresh=now+75}
 }
 function keyboard(code){
   const c=sun.thermo
   if(/^Digit[0-6]$/.test(code))return 'loopLevel:'+code.slice(-1)
   if(code==='Escape')return c.clean?'loopClean':'loopExit'
   if(code==='Space'||code==='Enter')return c.finished?'loopReplay':'loopPlay'
   const k=c.s.set
   return {ArrowLeft:'loopLevel:'+(k-1),ArrowRight:'loopLevel:'+(k+1),KeyV:'loopEye',KeyQ:'loopTrace',KeyH:'loopClean',KeyZ:'loopBack',
    KeyX:'loopStep',KeyB:'loopHint',KeyR:'loopReset',KeyF:'loopRate',KeyA:'loopTake'}[code]
 }
 return {handle,tick,keyboard}
}
