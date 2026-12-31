import {bound} from './flight.js'
import {cupolaSession,cupolaFrame,cupolaEye,cupolaCuts,cupolaStills} from './cupola-shot.js'
import {plateFrame,plateEye,plateStills,plateTitles} from './palisade-shots.js'
import {ternFrame,ternEye,ternStills,ternTitles} from './tern-shots.js'
import {pulses} from './tern-drive.js'
import {limenFrame,limenEye,limenStills,limenTitles} from './limen-shots.js'
import {vernierFrame,vernierEye,vernierStills,vernierTitles} from './vernier-shots.js'
import {tangentFrame,tangentEye,tangentStill} from './cross-shot.js'
import {groupSession,groupFrame,groupEye} from './group-play.js'
import {echoStills,echoCamera,echoSun} from './echo-rig.js'
import {kiteStill,kiteCamera} from './kite-rig.js'

const tangentCutsUI=[
 ['双镜','Aft deck'],['线束','Conduit'],['转向','Slew'],['码盘','Encoder'],
 ['镜背','Cold end'],['交接','Overlap'],['日出','First ray'],['导引灯','Pilot']
]
export const kiteCutsUI=[
  ['解锁','Release'],['折叠翼','Accordion'],['散热翼','Vanes'],['翼根','Bearing'],
  ['望远镜','Receiver'],['对接面','Interface'],['日出','First light'],['编队','Formation']
]
export const echoCutsUI=[
 ['云海','Caldera'],['基座','Rotor'],['跟踪','Slew'],['过顶','Transit'],['天际','Skyline'],
 ['耳轴','Trunnion'],['导星镜','Guider'],['晨光','Dawn'],['主镜','Optics'],['回传','Return']
]
export const relayCuts=k=>k.cupola?cupolaCuts:k.palisade?plateTitles:k.tern?ternTitles:k.limen?limenTitles:k.vernier?vernierTitles:k.tangent?tangentCutsUI:k.group?k.cuts:k.ground?echoCutsUI:kiteCutsUI
export const relayEye=k=>k.cupola?cupolaEye(k):k.palisade?plateEye(k):k.tern?ternEye(k):k.limen?limenEye(k):k.vernier?vernierEye(k):k.tangent?tangentEye(k):k.group?groupEye(k):k.ground?echoCamera(k):kiteCamera(k)
export const relayFrames=k=>k.ground?960:720
const stills=k=>k.cupola?cupolaStills:k.palisade?plateStills:k.tern?ternStills:k.limen?limenStills:k.vernier?vernierStills:k.tangent?tangentStill:k.ground?echoStills:kiteStill
export const kiteSession=(ground=false)=>({ground,camera:ground?7:6,frame:ground?696:588,clean:false,rail:false,play:false,started:false,solo:false,rate:1,refresh:0})
export const tangentSession=()=>({...kiteSession(),tangent:true})
export const vernierSession=()=>({...tangentSession(),vernier:true})
export const limenSession=()=>({...kiteSession(),limen:true,frame:limenStills[3],camera:3})
export const ternSession=()=>({...kiteSession(),tern:true,frame:ternStills[6],camera:6})
export const plateSession=()=>({...kiteSession(),palisade:true,frame:plateStills[1],camera:1})
const address=k=>k.cupola?'#cupola':k.palisade?'#palisade':k.tern?'#tern':k.limen?'#limen':k.vernier?'#vernier':k.tangent?'#tangent':k.group?'#formation':k.ground?'#echo':'#kite'
export function kiteFrame(k,reduce,photo=false,phase,tilt=0,preset=-1){
  if(k.cupola)return cupolaFrame(photo&&preset>=0?{...k,camera:preset,rail:false}:k,reduce,photo,phase,tilt)
  if(k.palisade)return plateFrame(k,reduce,photo,phase,tilt,preset)
  if(k.tern)return ternFrame(k,reduce,photo,phase,tilt,preset)
  if(k.limen)return limenFrame(k,reduce,photo,phase,tilt,preset)
  if(k.vernier)return vernierFrame(k,reduce,photo,phase,tilt,preset)
  if(k.tangent)return tangentFrame(k,reduce,photo,phase,tilt)
  if(k.group)return groupFrame(k,reduce,photo,phase,tilt,preset)
  if(k.ground){
    const sun=photo?phase:echoSun(k.frame)
    return {phase:sun,echo:{frame:k.frame,rail:k.rail&&!photo,camera:echoCamera(k),
      clean:k.clean,steady:reduce,sun,pan:photo?tilt:0}}
  }
  return {phase:photo?phase:(k.frame-1)/720,kite:{
    frame:k.frame,rail:k.rail&&!photo,camera:kiteCamera(k),
    clean:k.clean,steady:reduce,solo:k.solo
  }}
}
export function kiteControl(p,u,{draw,fit,redraw,fragment,audio,sound,leave}){
 const d=u.dawn
 const takeover=k=>{k.camera=relayEye(k);k.rail=false}
 function manual(){
   if(d.kite?.rail){
     takeover(d.kite);draw()
   }
 }
 function seek(frame){
   const k=d.kite
   if(!k)return
   k.play=false
   k.started=true;k.frame=bound(frame,1,relayFrames(k))
   audio();redraw()
 }
 function handle(id,key,n){
   if(u.view!=='sunrise'||u.photo)return false
   if(id==='cupola'||id==='palisade'||id==='tern'||id==='limen'||id==='vernier'||id==='tangent'||id==='kite'||id==='echo'||id==='formation'){
      if(d.survey||d.cold||d.thermo||d.sail||d.pair||d.patrol||d.run||d.kite)return true
      d.kite=id==='cupola'?cupolaSession():id==='palisade'?plateSession():id==='tern'?ternSession():id==='limen'?limenSession():id==='vernier'?vernierSession():id==='tangent'?tangentSession():id==='formation'?groupSession(p,d.returnTo==='map'):kiteSession(id==='echo')
      d.saved={phase:d.phase,started:d.started,focus:u.focus}
      d.clean=d.play=d.reel=false
      u.focus='wide'
      fragment(address(d.kite));audio();draw();fit();return true
   }
   const k=d.kite
   if(!k||!id.startsWith('kite'))return false
   if(k.cupola&&['kiteGroup','kiteVisitor','kitePartner','kiteBearing','kiteFleet'].includes(id))return true
   switch(id){
     case 'kiteShade':
       if(!k.cupola)return true
       k.slide={age:0,start:cupolaFrame(k,p.reduce).cupola.shade}
       k.shade=k.shade===1?2:k.shade===2?0:1
       sound('servo');redraw();return true
     case 'kiteAngle':
       if(!k.cupola)return true
       k.menu=!k.menu;redraw();return true
     case 'kiteDisplay':
       if(!k.cupola||![0,1,2].includes(n))return true
       takeover(k)
       k.menu=false
       k.camera=k.camera===[2,1,3][n]?6:[2,1,3][n]
       sound('tick');draw();fit();return true
     case 'kiteVisitor':{
       if(!(k.limen||k.tern))return true
       const other=k.visitor??(k.limen?ternSession():{...limenSession(),camera:4,frame:440})
       delete k.visitor;k.play=false
       other.visitor=k
       d.kite=other
       fragment(address(other));audio();draw();fit();return true
     }
     case 'kiteGroup':{
       if(k.ground||k.tangent||k.limen||k.tern||k.palisade)return true
       k.play=false
       if(!k.group){
         const f=groupSession(p,d.returnTo==='map')
         f.previous=k
         d.kite=f
       }else d.kite=k.previous??kiteSession()
       fragment(d.kite.group?'#formation':'#kite')
       audio();draw();fit();return true
     }
     case 'kiteBearing':{
       if(!k.tangent)return true
       const other=k.pivot??(k.vernier?tangentSession():vernierSession())
       k.play=false
       other.swap=k.swap
       delete k.swap;delete k.pivot
       other.pivot=k
       d.kite=other
       fragment(address(other));audio();draw();fit();return true
     }
     case 'kitePartner':{
       if(k.group||k.limen||k.tern||k.palisade)return true
       const other=k.swap??kiteSession(!k.ground&&!k.tangent)
       // Remember both timelines without storing recursive references.
       delete k.swap;k.play=false
       other.swap=k
       d.kite=other
       fragment(address(other))
       audio();draw();fit();return true
     }
     case 'kiteExit':{
       if(k.group&&k.previous)return handle('kiteGroup')
       if(d.returnTo==='map'){leave('map');return true}
       if(d.returnTo==='finale'){leave('finale');return true}
       u.focus=d.saved?.focus??(k.limen||k.tern||k.palisade?'collar':'wide');d.phase=d.saved?.phase??.805;d.started=!!d.saved?.started
       d.saved=d.kite=null;audio();fragment(u.focus==='imager'?'#imager':'#sunrise');draw();fit();return true
     }
     case 'kiteFilm':
        if(k.cupola){k.menu=false;k.shade=0;k.slide=null}
        if(k.rail){takeover(k);k.play=false}
        else{k.rail=k.play=k.started=true;k.frame=1;k.rate=1}
        break
     case 'kiteView':
        if(k.cupola)k.menu=false
        if(k.group){
          if(!k.cuts[n])return true
          k.camera=n;k.rail=k.play=false
          if(n)sound('link')
          break
        }
        if(!stills(k)[n])return true
        k.camera=n;k.rail=k.play=false;k.started=true;k.frame=stills(k)[n]
        break
     case 'kitePlay':
        if(k.play)k.play=false
        else{
          if(!k.started||k.frame>=relayFrames(k)-.001)k.frame=1
          k.play=k.started=true
        }
        audio();redraw();return true
     case 'kiteStart':seek(1);return true
     case 'kiteStep':seek(Math.round(k.frame)+n);return true
     case 'kiteRate':k.rate=k.rate===1?.25:1;audio();redraw();return true
     case 'kiteClean':k.clean=!k.clean;if(k.group){draw();return true}break
     case 'kiteFleet':if(k.ground||k.group||k.tangent||k.limen||k.tern||k.palisade)return true;k.solo=!k.solo;redraw();return true
     default:return false
   }
   audio();draw();fit()
   return true
 }
 function tick(dt,now){
    const k=d.kite
    if(k?.cupola&&k.slide){
       k.slide.age+=dt
       if(k.slide.age>=.84)k.slide=null
    }
    if(!k?.play)return
    const next=k.frame+dt*24*k.rate
    if(k.palisade){
       if([252,339,400,448].some(at=>k.frame<at&&next>=at))sound('servo')
       if([309,393,431,479].some(at=>k.frame<at&&next>=at))sound('clamp')
    }
    if(k.tern&&pulses.some(([at])=>k.frame<at&&next>=at))sound('puff')
    if(k.limen){
       if(k.frame<530&&next>=530)sound('servo')
       if(k.frame<646&&next>=646)sound('clamp')
    }
    k.frame=Math.min(relayFrames(k),next)
    if(next>=relayFrames(k)){
      k.play=false;audio();sound('servo');redraw();return
    }
    if(now-k.refresh>=50&&!k.clean){k.refresh=now;redraw()}
 }
 function keyboard(code){
   const k=d.kite
   if(k.cupola){
     const special={KeyJ:'kiteShade',KeyE:'blackStart:0',KeyL:'blackStart:1',KeyB:'kiteAngle',
       Escape:k.clean?'kiteClean':k.menu?'kiteAngle':'kiteExit'}
     if(code==='KeyG')return null
     if(special[code])return special[code]
   }
   if(k.group){
     if(/^Digit[0-9]$/.test(code))return 'kiteView:'+Number(code.slice(-1))
     if(code==='KeyE'||code==='KeyB')return 'kiteGroup'
   }
   if((k.ground?/^Digit[0-9]$/:/^Digit[1-8]$/).test(code))return 'kiteView:'+((+code.slice(-1)+9)%10)
   return {KeyL:k.palisade?'primeEnter':k.tern||k.limen?'trimEnter':k.vernier?'zeroEnter:0':null,KeyJ:k.limen||k.tern?'kiteVisitor':k.tangent?'kiteBearing':null,KeyK:'kiteExit',Escape:k.clean?'kiteClean':'kiteExit',KeyC:'kiteFilm',KeyH:'kiteClean',KeyP:'photo',
     KeyF:'kiteRate',KeyG:k.ground||k.tangent||k.limen||k.tern||k.palisade?null:'kiteGroup',KeyV:'kiteView:'+((relayEye(k)+1)%relayCuts(k).length),KeyB:k.ground||k.tangent||k.limen||k.tern||k.palisade?null:'kiteFleet',KeyE:k.palisade?'kiteExit':k.limen||k.tern?'level:1':'kitePartner',KeyM:'sound',
     Home:'kiteStart',Space:'kitePlay',ArrowLeft:'kiteStep:-24',ArrowRight:'kiteStep:24',
     BracketLeft:'kiteStep:-1',BracketRight:'kiteStep:1'}[code]
 }
 return {manual,seek,handle,keyboard,tick}
}
