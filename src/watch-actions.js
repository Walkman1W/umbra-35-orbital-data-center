import {dryRun,day,stepTrial} from './berth.js'
import {watchCount,sameHull,ids,openWatch,review,acceptOrder,undoWatch} from './watch.js'

// The order is persisted before playback, so a reload during a pass never
// consumes its energy twice. A player can still rewind the log afterwards.
export function watchControl(p,u,{model,draw,show,close,persist,fit,sound,hud}){
 const b=p.berth,s=u.build
 const journal=()=>p.watches[b.mode]
 let refresh=0
 const update=()=>{
   const w=s.watch,m=model()
   w.state=review(m,journal())
   const item=w.action??w.state.ahead
   w.projected=item?{...m,links:item.links,outage:item.isolated,worst:item.worst,limitAt:item.limitAt}:m
 }
 function enter(fresh=false){
   const m=model()
   if(s.film||s.cargo!==-1||!m.valid)return
   const same=sameHull(journal()?.design,m.design)
   if(!same&&!(s.trial?.done&&s.trial.model.valid)&&!sameHull(m.design,b.best[b.mode]))return
   if(!fresh&&!same&&journal()?.orders.length&&journal().orders.length<watchCount){show('baySwitch');return}
   if(u.modal)close()
   p.watches[b.mode]=openWatch(m,journal(),!fresh)
   if(!s.trial){
     s.trial=dryRun(b.mode,m.design)
     stepTrial(s.trial,16)
   }
   s.move=null;s.cargo=-1;s.showLines=true
   s.watch={state:null,play:false,action:null,part:0,slots:ids(m),savedFrame:s.watch?.savedFrame??s.ground}
   s.ground=false
   if(!s.watch.slots.includes(b.selected))b.selected=s.watch.slots[0]
   update()
   u.focus='overview';u.dark=false
   persist();fit();draw();sound('pulse')
 }
 const finish=()=>{
   const w=s.watch
   w.action=null;w.play=false;w.part=0
   update();draw()
   sound(w.state.done?w.state.stars?'success':'failure':'clamp')
 }
 function handle(id,n){
   const w=s.watch
   if(s.film)return false
   if(id==='bayShift'&&!w){enter();return true}
   if(id==='bayReplace'&&u.modal==='baySwitch'){enter(true);return true}
   if(!w)return false
   const book=journal()
   switch(id){
     case 'bayBrief':show('bayBrief');return true
     case 'bayPanel':show('bayCircuits');return true
     case 'bayStopShift':
       if(w.action)return true
       s.ground=w.savedFrame;s.watch=null;u.focus='overview';fit();break
     case 'bayRetryShift':if(w.state.done)enter(true);return true
     case 'bayLoad':{
       if(!Number.isInteger(n)||n<0||w.action||w.state.done)return true
       const slot=Math.floor(n/5)
       if(slot>=w.slots.length)return true
       book.draft[slot]=n%5
       if(b.selected!==w.slots[slot]){
         b.selected=w.slots[slot]
         if(u.focus==='bay')fit()
       }
       update();break
     }
     case 'bayBackstep':
       if(w.action||!undoWatch(book))return true
       update();sound('pulse');break
     case 'bayRun':{
       if(w.action||w.state.done)return true
       const action=acceptOrder(model(),book)
       if(!action)return true
       w.action=action;w.part=0;w.play=true
       update()
       persist()
       if(p.reduce)finish()
       else{sound('pulse');draw()}
       return true
     }
     case 'baySkip':if(w.action)finish();return true
     case 'bayHold':if(w.action)w.play=!w.play;break
     case 'bayFilm':return !w.state.done||!!w.action
     case 'bayEdit':case 'bayView':case 'bayFocus':case 'bayFrame':case 'bayLines':return false
     default:return true
   }
   persist();draw();return true
 }
 function tick(dt,now){
   const w=s.watch
   if(!w?.action||!w.play)return
   w.part=Math.min(1,w.part+dt*12/w.action.duration)
   if(w.part>=1||p.reduce)finish()
   else if(now>refresh){refresh=now+85;hud()}
 }
 function observe(d){
   const w=s.watch
   const a=w.action??w.state.ahead
   const orbit=a?Math.floor(a.step/2):2
   const minute=a?(a.sunny?0:day)+a.duration*w.part:90
   d.berth.trial={minute,trip:-1,done:w.state.done&&!w.action,orbit}
   d.berth.model=w.projected
   d.berth.duty=a
 }
 const keyboard=k=>{
   const w=s.watch
   if(w.action)return {Space:'bayHold',Enter:'baySkip',KeyG:'bayFrame'}[k]
   const j=w.slots.indexOf(b.selected)
   if(!w.state.done&&j>=0&&(k==='ArrowRight'||k==='ArrowLeft'))
     return 'bayLoad:'+(5*j+Math.max(0,Math.min(4,journal().draft[j]+(k==='ArrowRight'?1:-1))))
   if(!w.state.done&&(k==='ArrowUp'||k==='ArrowDown'))
     return 'bayFocus:'+w.slots[(j+w.slots.length+(k==='ArrowUp'?-1:1))%w.slots.length]
   return {KeyG:'bayFrame',Space:w.state.done?'bayFilm':'bayRun',Escape:'bayStopShift',KeyZ:'bayBackstep',KeyB:'bayBrief'}[k]
 }
 return {handle,observe,tick,keyboard}
}
