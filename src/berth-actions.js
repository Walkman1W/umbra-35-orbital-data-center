import {watchControl} from './watch-actions.js'
import {moduleAt,balance,moveModule,bays,revise,dryRun,stepTrial,certify,referenceStart,contracts,safeDesign,empty} from './berth.js'
import {nextMotion,unhook,pickTime} from './mover.js'
import {dawnActuators,solarDisc} from './horizon.js'
export const dockSession=()=>({
  undo:contracts.map(()=>[]),redo:contracts.map(()=>[]),
  move:null,cargo:-1,carry:0,trial:null,watch:null,showLines:false,ground:true,film:false,clock:0,play:false,tracking:true,clean:false
})
export function dockControl(p,u,t,{draw,show,close,persist,toast,fit,sound,hud,navigate}){
  const motion=u.build
  const b=p.berth
  const design=()=>b.drafts[b.mode]
  let lastModel
  const model=()=>{
    if(!lastModel||lastModel.mode!==b.mode||lastModel.design!==design())lastModel=balance(b.mode,design())
    return lastModel
  }
  const shift=watchControl(p,u,{model,draw,show,close,persist,fit,sound,hud})
  const fitBay=()=>{if(u.focus==='bay'||u.focus==='tug')fit()}
  const observe=d=>{
    d.berth={...motion,model:model(),selected:b.selected,plan:design()}
    d.photo=u.photo
    if(motion.watch&&!motion.film)shift.observe(d)
    const trial=d.berth.trial
    if(motion.film){
      d.reel=motion.tracking&&!u.photo
      d.phase=u.photo?u.photoPhase:motion.clock/30
      d.day=solarDisc(d.phase)
      Object.assign(d,dawnActuators(d.phase))
    }else{
      d.day=trial?Number(trial.minute<55||trial.minute>=90):Number(!u.dark)
      d.bus=0;d.tilt=0;d.shade=90
    }
  }
  const reset=()=>{
    motion.move=null;motion.cargo=-1;motion.carry=0;motion.trial=null;motion.watch=null
    motion.film=false;motion.clock=0;motion.play=false;motion.tracking=true;motion.clean=false
  }
  const write=(next,why='edit',fromBay=-1,toBay=-1)=>{
    if(!next)return
    const before=design()
    next=safeDesign(next)
    if(next.every((v,i)=>v===before[i]))return
    if(why!=='undo')motion.undo[b.mode].push(before)
    if(why==='edit')motion.redo[b.mode]=[]
    if(why==='undo')motion.redo[b.mode].push(before)
    if(motion.undo[b.mode].length>64)motion.undo[b.mode].shift()
    b.drafts[b.mode]=next
    motion.move=p.reduce?null:nextMotion(before,fromBay,toBay,motion.carry,next)
    motion.cargo=-1
    sound('servo')
  }
  const focus=i=>{
    if(!bays.includes(i))return
    if(motion.cargo!==-1){
      const at=motion.cargo
      const update=moveModule(design(),at,i)
      if(update)write(update,'edit',at,i)
      else if(!p.reduce)motion.move=unhook(design(),at,motion.carry)
      motion.cargo=-1
    }
    b.selected=i
    fitBay()
  }
  function handle(id,key,n){
    if(id==='berth'){
      reset()
      if(key!==undefined&&contracts[n])b.mode=n
      navigate('berth')
      return true
    }
    if(u.view!=='berth'||!id.startsWith('bay'))return false
    if(shift.handle(id,n))return true
    const trial=motion.trial
    const history=motion.undo[b.mode],future=motion.redo[b.mode]
    const editing=!motion.film&&!trial
    const free=editing&&motion.cargo<0
    switch(id){
      case 'bayList':if(editing)show('bayList');return true
      case 'bayPanel':if(!motion.film)show('bayPanel');return true
      case 'bayReset':if(free)show('bayReset');return true
      case 'bayMode':
        if(!editing||!contracts[n])return true
        close();reset();b.mode=n;b.selected=0;u.focus='overview';u.dark=false;fit()
        break
      case 'bayRestore':
        if(!free)return true
        close()
        if(key==='shift'&&p.watches[b.mode])write(p.watches[b.mode].design)
        else if(key==='record'&&p.watches[b.mode]?.best)write(p.watches[b.mode].best.design)
        else if(key==='best'&&b.best[b.mode])write(b.best[b.mode])
        else if(key==='initial')write(referenceStart[b.mode])
        else if(key==='clear')write(empty())
        break
      case 'bayFocus':if(!motion.film)focus(n);break
      case 'bayView':
        if(!['overview','bay','rail','tug'].includes(key)||motion.film)return true
        if(key==='tug'&&u.focus!=='tug'&&free&&!moduleAt(design()[b.selected])){
          const filled=bays.filter(i=>moduleAt(design()[i]))
          if(filled.length)b.selected=filled.sort((a,c)=>Math.abs(a-b.selected)-Math.abs(c-b.selected))[0]
          else{
            // Empty trusses have sockets, but no payload grapple to inspect.
            toast(t('还没有舱体 · 先装入算力舱或电池舱','Fit a compute or battery module to inspect the tug'))
            u.focus='bay';fit();break
          }
        }
        u.focus=u.focus===key?'overview':key;fit()
        break
      case 'bayPart':
        if(!free)return true
        write(revise(design(),b.selected,key))
        break
      case 'bayJumper':
        if(free&&n>=0&&n<6){
          focus(n);write(revise(design(),n,'bridge'))
        }
        break
      case 'bayMove':
        if(!editing)return true
        if(motion.cargo>=0){
          motion.move=p.reduce?null:unhook(design(),motion.cargo,motion.carry)
          motion.cargo=-1;break
        }
        if(!(design()[b.selected]&3)){
          toast(t('先选中一座算力舱或储能舱','Select a compute or storage module first'))
          return true
        }
        motion.cargo=b.selected;motion.move=null;motion.carry=p.reduce?1:u.focus==='tug'?.349:0
        sound('servo')
        break
      case 'bayUndo':
        if(free&&history.length)write(history.pop(),'undo')
        break
      case 'bayRedo':
        if(free&&future.length)write(future.pop(),'redo')
        break
      case 'bayLines':if(!motion.film)motion.showLines=!motion.showLines;break
      case 'bayFrame':if(trial&&!motion.film)motion.ground=!motion.ground;break
      case 'bayTest':
        if(!free)return true
        motion.trial=dryRun(b.mode,design())
        if(!motion.trial)return true
        motion.move=null;motion.cargo=-1;motion.showLines=true
        u.focus='overview';u.dark=false;fit()
        sound('pulse');break
      case 'bayPlay':
        if(motion.film){
          if(motion.clock>=30){motion.clock=0;motion.tracking=true;fit(true)}
          motion.play=!motion.play
        }else if(trial&&!trial.done)trial.play=!trial.play
        break
      case 'baySpeed':
        if(trial&&!trial.done)trial.rate=trial.rate===6?18:trial.rate===18?1:6
        break
      case 'bayEdit':
        if(trial?.trip>=0&&trial.done){b.selected=trial.trip;motion.showLines=true}
        reset();u.focus='overview';u.dark=false;fit()
        break
      case 'bayFilm':
        if(!motion.film&&trial?.done&&trial.model.valid){
          motion.film=true;motion.clock=0;motion.play=true;motion.tracking=true;motion.clean=false;u.focus='vista';fit(true)
        }
        break
      case 'bayTrack':
        if(motion.film){motion.tracking=!motion.tracking;if(motion.tracking)fit(true)}
        break
      case 'bayClean':
        if(motion.film)motion.clean=!motion.clean
        break
      case 'bayExit':
        motion.film=motion.play=motion.clean=false
        u.focus='overview';fit(true)
        break
      case 'bayNext':
        if(!trial?.done||!trial.model.valid)return true
        reset()
        b.mode=(b.mode+1)%contracts.length
        b.selected=0;u.focus='overview';fit()
        break
      default:return false
    }
    persist();draw()
    return true
  }
  let refresh=0
  function tick(dt,now){
    const {trial,move,film}=motion
    if(film){
      if(motion.play){
        motion.clock=Math.min(30,motion.clock+dt)
        if(motion.clock>=30){motion.play=motion.clean=false;draw()}
        if(!motion.play||now>refresh){refresh=now+80;hud()}
      }
    }else if(motion.watch)shift.tick(dt,now)
    else if(motion.cargo>=0&&motion.carry<1){
      const before=motion.carry
      motion.carry=Math.min(1,before+dt/pickTime)
      if(before<.341&&motion.carry>=.341)sound('clamp')
    }else if(move){
      const before=move.clock
      move.clock+=dt
      if(before<move.span*.874&&move.clock>=move.span*.874)sound('clamp')
      if(move.clock>=move.span)motion.move=null
    }else if(trial?.play){
      const change=stepTrial(trial,dt)
      if(trial.done){
        if(certify(b,trial)){persist();sound('success')}
        else{sound('failure');b.selected=trial.trip;motion.showLines=true}
        draw()
      }else{
        if(change)sound('pulse')
        if(change||now>refresh){hud();refresh=now+90}
      }
    }
  }
  function keyboard(e){
    if(u.photo)return false
    const k=e.code
    if(motion.film)return {Space:'bayPlay',KeyC:'bayExit',KeyH:'bayClean',KeyV:'bayTrack',Escape:motion.clean?'bayClean':'bayExit'}[k]
    if(e.key>='1'&&e.key<='7'&&e.key.length===1)return 'bayFocus:'+(Number(e.key)-1)
    if(k==='KeyV')return 'bayView:bay'
    if(k==='KeyG'&&!motion.trial)return 'bayView:tug'
    if(k==='KeyL')return 'bayLines'
    if(motion.watch)return shift.keyboard(k)
    if(motion.trial){
      if(k==='KeyS'&&motion.trial.done&&motion.trial.model.valid)return 'bayShift'
      if(k==='KeyG')return 'bayFrame'
      if(k==='Escape')return 'bayEdit'
      if(k==='Space')return motion.trial.done?motion.trial.model.valid?'bayFilm':'bayEdit':'bayPlay'
      return false
    }
    if(motion.cargo>=0&&k==='Escape')return 'bayMove'
    if(k==='ArrowLeft'||k==='ArrowRight')return 'bayFocus:'+((b.selected+7+(k==='ArrowLeft'?-1:1))%7)
    return {KeyQ:'bayPart:cpu',KeyW:'bayPart:battery',KeyE:'bayPart:pv',KeyR:'bayPart:fin',KeyT:'bayPart:bridge',
      KeyX:'bayMove',KeyZ:'bayUndo',KeyY:'bayRedo',Space:'bayTest'}[k]
  }
  return {handle,observe,keyboard,reset,tick}
}
