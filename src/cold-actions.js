import {contracts,rows,current,problem,initial,replayCold,stepCold,certifyCold,suggest,canSend,powerUse,limit,cut,extend,probe,retract,restore} from './cold.js'
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=f=>{const x=clamp(f);return x*x*x*(10+x*(6*x-15))}
const open=phase=>phase==='open'||phase==='fixed'
const durations={open:3.24,fix:1.62,close:3.24}
export function coldMotion(event,f){
  const v=event==='close'?1-f:f
  return {extension:ease((v-.359)/.641),lever:ease(v/.322),reseat:event==='fix'?ease(f/.435)-ease((f-.569)/.397):0}
}
export function coldSession(mode=0){
 const m=contracts[mode]?mode:0
 return {mode:m,stage:'brief',state:initial(m),selected:2,eye:0,preview:true,clean:false,job:-1,tip:null,
   warning:'',redo:[],motion:null,lookBack:0}
}
export function rackFrame(c){
 const s=c.state
 if(c.stage==='brief'){
   const m=c.motion
   const pose=m?coldMotion(m.event,m.f):{extension:+c.preview,lever:+c.preview}
   return {stage:'brief',selected:2,eye:c.eye,...pose,clean:c.clean,loads:[3,4,2,3],
     failed:-1,offline:c.preview||m?2:-1}
 }
 const online=s.phase==='online'||s.phase==='done'
 const b=problem(s),motion=c.motion
 const lifted=open(s.phase)
 const f=motion?(motion.back?1-motion.f:motion.f):0
 const move=motion?coldMotion(motion.event,f):null
 const extended=motion&&motion.event!=='fix'?move.extension:Number(lifted)
 const cam=motion&&motion.event!=='fix'?0:c.eye
 return {stage:c.stage,panel:!motion&&(s.phase==='online'||s.phase==='open'),selected:online?c.selected:b,eye:cam,extension:extended,lever:motion&&motion.event!=='fix'?move.lever:Number(lifted),
   shoe:motion?.event==='fix'?motion.shoe:s.probe,reseat:move?.reseat??0,clean:c.clean,loads:powerUse(s),
   failed:online?b:-1,offline:online?-1:b,probe:c.warning.startsWith('probe')?Number(c.warning.at(-1)):-1}
}
export function cabinetControl(p,u,{draw,redraw,fit,persist,sound}){
 const sun=u.dawn
 const book=()=>p.service[sun.cold.mode]
 function begin(mode,fresh=false){
   const c=sun.cold=coldSession(mode)
   const v=book()
   if(fresh)v.play=[]
   c.state=replayCold(mode,v.play)??initial(mode)
   view(c);persist()
 }
 function view(c){
   c.stage=c.state.phase==='done'?'done':'work'
   c.eye=open(c.state.phase)?2:c.stage==='done'?0:1
   c.job=-1;c.tip=null;c.warning=''
   c.selected=Math.max(0,current(c.state))
 }
 function finish(){
   const c=sun.cold
   if(!c?.motion)return
   c.motion=null
   sound('clamp');draw();fit()
 }
 function run(c,cmd,back=false,redo=false){
   const slot=book(),s=c.state
   if(!back&&slot.play.length>=limit){c.warning='steps';return}
   if(!back&&cmd<cut){
      const error=canSend(s,cmd>>2,cmd&3)
      if(error){c.warning=error;sound('failure');return}
   }
   let event,shoe
   if(back){
      if(slot.play.length===0)return
      cmd=slot.play.pop();c.redo.push(cmd)
      c.state=replayCold(c.mode,slot.play)
      event=stepCold({...c.state,home:c.state.home.slice()},cmd)
      shoe=s.probe
   }else{
      event=stepCold(s,cmd)
      if(!event)return
      slot.play.push(cmd);shoe=s.probe
      if(!redo)c.redo=[]
   }
   const wasEye=c.eye
   view(c)
   if(event==='miss'&&!back)c.warning='probe'+(cmd-probe)
   if(event==='sent'&&wasEye!==2)c.eye=wasEye
   if(!back&&c.stage==='done')certifyCold(slot,c.state)
   if(durations[event]&&!p.reduce)c.motion={event,back,shoe,f:0}
   sound(back?'pulse':event==='miss'?'failure':event==='done'?'success':event==='sent'?'link':c.motion?'servo':'clamp')
   persist()
 }
 function next(c){
   const s=c.state
   if(s.phase==='online'&&c.job>=0&&c.tip?.command<cut)return c.tip.command
   return ({online:cut,off:extend,fixed:retract,closed:restore})[s.phase]
 }
 function handle(id,key,n){
   if(u.view!=='sunrise'||!id.startsWith('cold'))return false
   if(u.modal||u.photo||sun.run||sun.pair||sun.patrol)return true
   const c=sun.cold,s=c?.state
   if(id==='cold'){
     if(c)return true
     sun.saved={phase:sun.phase,focus:u.focus,started:sun.started}
     sun.reel=sun.clean=sun.play=false;sun.cold=coldSession(n)
     sun.phase=.805;u.focus='compute'
     try{history.replaceState({},'',location.pathname+location.search+'#rack')}catch{}
     draw();fit();return true
   }
   if(!c)return true
   if(c.motion&&id!=='coldExit'&&id!=='coldClean'){
     if(id==='coldSkip')finish()
     return true
   }
   const v=book()
   switch(id){
     case 'coldExit':
       sun.phase=sun.saved?.phase??.805;u.focus=sun.saved?.focus??'compute';sun.started=sun.saved?.started??true
       sun.saved=sun.cold=null
       try{history.replaceState({},'',location.pathname+location.search+'#sunrise')}catch{}
       break
     case 'coldClean':c.clean=!c.clean;break
     case 'coldEye':
       c.eye=(c.eye+1)%4;break
     case 'coldPull':
       if(c.stage==='brief'){
         c.preview=!c.preview;c.eye=0
         if(!p.reduce){
           c.motion={event:c.preview?'open':'close',back:false,f:0}
           sound('servo')
         }
       }
       break
     case 'coldMode':
       if(rows.slice(0,3).includes(n))sun.cold=coldSession(n)
       break
     case 'coldStart':if(u.ready&&c.stage==='brief')begin(c.mode);break
     case 'coldAgain':if(c.stage==='done')begin(c.mode,true);break
     case 'coldNext':if(c.stage==='done')sun.cold=coldSession((c.mode+1)%3);break
     case 'coldHome':sun.cold=coldSession(c.mode);break
     case 'coldJob':
       if(c.stage==='work'&&s.phase==='online'&&Number.isInteger(n)&&n>=0&&n<s.home.length){
          c.job=c.job===n?-1:n;c.tip=null;c.warning=''
          c.selected=c.job<0?Math.max(0,current(s)):s.home[n]
       }
       break
     case 'coldRow':
       if(c.stage!=='work'||!rows.includes(n))return true
       if(s.phase==='online'&&c.job>=0)run(c,4*c.job+n)
       else if(s.phase==='online'){c.selected=n;c.tip=null}
       else if(s.phase==='open')run(c,probe+n)
       break
     case 'coldProbe':
       if(c.stage==='work'&&s.phase==='open'&&rows.includes(n))run(c,probe+n)
       break
     case 'coldHint':
       if(c.stage==='work'){
         c.tip=suggest(s);c.warning=''
         c.job=c.tip?.command<cut?c.tip.command>>2:-1
         if(c.job>=0)c.selected=s.home[c.job]
       }
       break
     case 'coldAct':
       if(c.stage==='work'){
          const op=next(c)
          if(op===cut&&(problem(s)<0||powerUse(s)[problem(s)]))return true
          if(op!=null)run(c,op)
       }
       break
     case 'coldUndo':if(c.stage==='work'&&v.play.length)run(c,0,true);break
     case 'coldRedo':if(c.stage==='work'&&c.redo.length)run(c,c.redo.pop(),false,true);break
     default:return true
   }
   draw();fit()
   return true
 }
 function tick(dt,now){
    const c=sun.cold
    if(!c?.motion)return
    const m=c.motion
    m.f=clamp(m.f+dt/(c.stage==='brief'?2.35:durations[m.event]))
    if(m.f>=1||p.reduce)return finish()
    if(now>=c.lookBack){redraw();c.lookBack=now+55}
 }
 function keyboard(code){
    const c=sun.cold
    if(code==='Escape')return c.clean?'coldClean':c.stage==='brief'?'coldExit':'coldHome'
    if(code==='KeyH')return 'coldClean'
    if(c.motion)return code==='Enter'?'coldSkip':''
    if(code==='KeyV')return 'coldEye'
    if(c.stage==='done')return {Space:'coldAgain',Enter:'coldNext'}[code]
    const n=Number(code.replace('Digit',''))-1
    if(c.stage==='brief')return n>=0&&n<=2?'coldMode:'+n:({Space:'coldStart',Enter:'coldStart',KeyC:'coldPull'})[code]
    if(n>=0&&n<4)return 'coldRow:'+n
    const j='QWERTYUI'.indexOf(code.slice(3))
    if(code.startsWith('Key')&&j>=0&&j<c.state.home.length&&c.state.phase==='online')return 'coldJob:'+j
    return {KeyZ:'coldUndo',KeyX:'coldRedo',KeyB:'coldHint',Space:'coldAct',Enter:'coldAct'}[code]
 }
 return {handle,keyboard,tick}
}
