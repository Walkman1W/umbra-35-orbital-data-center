import {pass,commands,replay,preview,playOrder,frameAt,jobs,delivery,record,
   targetWindow,used,trace,packAction,unpackAction,finishId,Hz} from './survey.js'

export const kitOnBoard=p=>p.arm?.installed?.[1]||''
export function recentSurvey(p){
 const rows=p.surveys.map(({best},mode)=>({best,mode})).filter(r=>r.best?.stars)
 rows.sort((a,b)=>b.best.count-a.best.count||b.best.score-a.best.score)
 return rows[0]??null
}
function select(c,id,detail=c.detail){
 if(c.pending||c.s.ended)return
 c.id=id;c.detail=detail
 c.plan=c.options.find(o=>o.id===id)?.options[detail]||null
}
function rebuild(c,pick){
 const s=c.s
 c.now=s.clock;c.pending=null;c.play=false;c.confirm=false;c.acquired=false;c.exposed=false
 c.options=[]
 if(s.ended){c.plan=null;return}
 for(const [id] of jobs[s.mode].rows){
   const q=trace(s,id)
   if(q)c.options.push({id,options:[0,1].map(i=>preview(s,packAction(id,i,c.quick),q))})
 }
 c.options.sort((a,b)=>a.options[0].close-b.options[0].close)
 const focus=c.options.find(a=>a.id===pick)
 const choice=focus||c.options.find(a=>a.options[0].ok)||c.options[0]
 const both=choice?.options
 select(c,choice?.id??-1,!focus&&both?.[0].ok&&!both?.[c.detail].ok?0:c.detail)
}
export function surveySession(p,mode=0,reset=false){
 const m=Number.isInteger(mode)&&jobs[mode]?mode:0
 const draft=reset?null:p.surveys[m].draft
 const s=draft&&replay(m,draft.kit,draft.play)||pass(m,kitOnBoard(p))
 const c={s,id:-1,detail:1,quick:true,eye:0,clean:false,rate:p.reduce?4:1,tip:false,
    confirm:false,refresh:0,source:null,index:0,large:false,loupe:-1}
 rebuild(c)
 return c
}
export function surveyFrame(c){
 const {az,tilt,integrating,clock,fraction,buffer,burst,point}=frameAt(c.s,c.pending,c.now)
 const survey={eye:c.eye,clean:c.clean,pose:{az,tilt,lift:1,travel:1},time:clock/Hz,mode:c.s.mode,playing:c.play,
    id:c.id,integrating,fraction,buffer:buffer/Hz,burst:burst/Hz,point,receipt:c.s.ended,orders:commands(c.s),review:!!c.source}
 return {phase:.896,day:1,load:buffer?88:32,tilt:0,portTrim:0,shade:90,survey}
}
// The deadline covers both camera time and the packet queue. A partially
// processed tile isn't counted as a receipt. Return candidates for the HUD.
export function nextDelivery(c){
 let {s}=c
 if(!s.ended&&c.pending)s=playOrder(s,c.pending)
 const plan=s.ended?null:preview(s,packAction(finishId,0,c.quick))
 return delivery(s,plan?.buffer??s.buffer)
}
export function surveyControl(p,u,{fit,sound,redraw,draw,persist,back,saveMap}){
 const sun=u.dawn
 function store(c){
   const s=c.s
   if(!c.source){
     const row=p.surveys[s.mode]
     row.draft=s.ended||!s.records.length?null:record(s)
     if(s.ended){
       const r=record(s),b=row.best
       if(r.stars&&(!b||r.stars>b.stars||r.stars===b.stars&&(r.score>b.score||r.score===b.score&&r.count>b.count)))row.best=r
     }
     persist()
   }
 }
 function cue(c,code){
    const plan=preview(c.s,code)
    if(!plan?.ok)return false
    c.pending=plan;c.now=c.s.clock;c.play=true;c.confirm=false;c.large=false
    if(!plan.finish){c.id=plan.id;c.detail=plan.detail;c.plan=plan}
    c.quick=plan.quick;c.acquired=false;c.exposed=false
    sound(plan.finish?'clamp':'servo')
    return true
 }
 function finish(c){
    const plan=c.pending
    c.s=playOrder(c.s,plan)
    store(c);rebuild(c)
    if(c.s.ended){
       sound(delivery(c.s).stars?'clamp':'failure');c.clean=false
       draw();fit();return
    }
    if(c.source&&c.index<c.source.length)cue(c,c.source[c.index++])
    else sound('clamp')
    redraw()
 }
 function review(c,tape,kit,still=false){
    if(!tape||!u.ready)return
    const s=replay(c.s.mode,kit,tape)
    if(!s?.ended)return
    c.s=still?s:pass(s.mode,kit)
    c.source=tape.slice();c.index=still?c.source.length:1;c.clean=false;c.large=still;c.loupe=-1
    rebuild(c)
    if(!still)cue(c,c.source[0])
 }
 function replace(c,m,empty=false){
    const r=surveySession(p,m,empty)
    r.eye=c.eye;r.rate=c.rate
    sun.survey=r
    return r
 }
 function handle(id,key,n){
   if(!id.startsWith('survey')||u.view!=='sunrise')return false
   if(u.modal||u.photo||sun.run||sun.patrol||sun.pair||sun.cold||sun.thermo||sun.sail)return true
   const c=sun.survey
   if(id==='survey'){
     if(c)return true
     sun.saved={phase:sun.phase,play:sun.play,focus:u.focus,started:sun.started}
     sun.reel=sun.clean=sun.play=false;u.focus='imager'
     sun.survey=surveySession(p,n)
     try{history.replaceState({},'',location.pathname+location.search+'#survey')}catch{}
     draw();fit();return true
   }
   if(!c)return true
   if(c.tip&&!['surveyTip','surveyExit'].includes(id))return true
   const {s,pending,source}=c,m=s.mode,row=p.surveys[m]
   let layout=false
   if(id!=='surveyReset')c.confirm=false
   switch(id){
     case 'surveyExit':
       if(c.large){c.large=false;break}
       sun.phase=sun.saved?.phase??.805;u.focus=sun.saved?.focus??'imager';sun.started=sun.saved?.started??false;sun.play=sun.saved?.play??false
       sun.survey=sun.saved=null
       if(sun.returnTo==='live'){back();return true}
       try{history.replaceState({},'',location.pathname+location.search+(u.focus==='imager'?'#imager':'#sunrise'))}catch{}
       layout=true;break
     case 'surveyMode':
       if(!pending&&jobs[n]&&n!==m){replace(c,n);layout=true}break
     case 'surveyTip':c.tip=!c.tip;if(c.tip)c.play=false;break
     case 'surveyEye':c.eye=(c.eye+1)%3;layout=true;break
     case 'surveyLarge':
       c.large=!c.large
       if(c.large){
          c.clean=false;c.play=false;c.tip=false
          c.loupe=c.id>=0?c.id:s.records[0]?.id??jobs[m].rows[0][0]
       }
       layout=true;break
     case 'surveyClean':c.clean=!c.clean;c.large=false;c.tip=false;layout=true;break
     case 'surveySpeed':c.rate=({1:2,2:4,4:1})[c.rate];break
     case 'surveySelect':
       if(!pending&&targetWindow(s,n)){
         if(s.ended||used(s,n)){c.large=true;c.loupe=n;c.clean=false;layout=true}
         else {select(c,n);c.loupe=n}
       }
       break
     case 'surveyStep':{
       const rows=jobs[m].rows
       const j=rows.findIndex(r=>r[0]===(c.loupe>=0?c.loupe:c.id))
       const id=rows[(Math.max(0,j)+n+rows.length)%rows.length]?.[0]
       if(id!=null&&c.large){
         c.loupe=id
         if(!pending&&!s.ended&&!used(s,id))select(c,id)
       }
       break
     }
     case 'surveyDetail':if(!pending&&!s.ended)select(c,c.id,n===0||n===1?n:1-c.detail);break
     case 'surveyBoost':if(!s.ended&&!pending){c.quick=!c.quick;rebuild(c,c.id)}break
     case 'surveyPlay':
       if(!u.ready||s.ended)return true
       c.tip=false
       if(pending)c.play=!c.play
       else if(c.plan?.ok)cue(c,c.plan.code)
       else if(s.records.length&&!c.options.some(q=>q.options[0].ok))cue(c,packAction(finishId,0,c.quick))
       break
     case 'surveySend':
       if(!pending&&!s.ended&&s.records.length&&u.ready)cue(c,packAction(finishId,0,c.quick))
       break
     case 'surveySkip':
       if(pending&&u.ready)finish(c)
       return true
     case 'surveyBack':{
       // An active order can be cancelled without losing the previous tile.
       if(source){replace(c,m);layout=true;break}
       const tape=commands(s)
       const last=pending?pending.code:tape.pop()
       const a=unpackAction(last)
       if(last!=null){
          c.s=replay(m,s.kit,tape);c.quick=a.quick
          if(a.id!==finishId)c.detail=a.detail
          c.large=false
          rebuild(c,a.id);store(c);layout=true
       }
       break
     }
     case 'surveyReset':
       if((pending||row.draft)&&!c.confirm){c.confirm=true;c.play=false;break}
       store(replace(c,m,true));layout=true;break
     case 'surveyBest':
       if(!pending&&row.best){review(c,row.best.play,row.best.kit,key==='still');layout=true}break
     case 'surveyReplay':
       if(s.ended){review(c,commands(s),s.kit);layout=true}break
     case 'surveySave':if(s.ended)saveMap(c.s);break
     default:return true
   }
   if(layout){draw();fit()}else redraw()
   return true
 }
 function keyboard(code){
   const c=sun.survey
   if(code==='Escape')return c.clean?'surveyClean':c.tip?'surveyTip':c.large?'surveyLarge':'surveyExit'
   if(c.large&&['ArrowLeft','ArrowRight'].includes(code))return 'surveyStep:'+(code==='ArrowLeft'?-1:1)
   if(c.large&&!/^Digit[1-7]$/.test(code))return {KeyL:'surveyLarge',KeyP:'surveySave',Enter:'surveyLarge',Space:'surveyLarge'}[code]
   if(/^Digit[1-7]$/.test(code))return 'surveySelect:'+(Number(code.slice(-1))-1)
   if(code==='Space'||code==='Enter'||code==='KeyE')return c.s.ended?'surveyReplay':c.pending&&code==='KeyE'?'surveySkip':'surveyPlay'
   return {KeyF:'surveyDetail',KeyB:'surveyBoost',KeyX:'surveySend',KeyZ:'surveyBack',KeyH:'surveyClean',
     KeyV:'surveyEye',KeyR:'surveyReset',KeyL:'surveyLarge',KeyP:'surveySave',KeyT:'surveySpeed',KeyI:'surveyTip'}[code]
 }
 function tick(dt,now){
   const c=sun.survey
   if(!c.play||!c.pending||!Number.isFinite(dt)||dt<=0)return
   let ticks=dt*c.rate*Hz
   while(c.pending&&c.play&&ticks>=c.pending.complete-c.now-1e-8){
     ticks=Math.max(0,ticks-(c.pending.complete-c.now))
     finish(c)
   }
   if(!c.play||!c.pending)return
   const plan=c.pending
   c.now=Math.min(plan.complete,c.now+ticks)
   if(!plan.finish&&!c.acquired&&c.now>=plan.acquired){c.acquired=true;sound('clamp')}
   if(!plan.finish&&!c.exposed&&c.now>=plan.expose){c.exposed=true;sound('press')}
   if(!c.clean&&now>=c.refresh){redraw();c.refresh=now+48}
 }
 return {handle,tick,keyboard}
}
