// First Return • one observation from the morning terminator to a receiver.
// Public time is seconds. The shot list has exact integer boundaries on
// both 24 and 60 Hz grids. The source columns are Blender take frames.
// Only read independent hardware clocks. Never advance the pilot's pass.
import {bound,mix,ramp} from './flight.js'
import {sequenceIndex} from './prologue.js'
import {dawnShot,meridianShot} from './shots.js'
import {solarDisc,dawnActuators} from './horizon.js'
import {kiteFrame,kiteSession,tangentSession,vernierSession} from './kite-actions.js'
import {groupFrame,groupSession} from './group-play.js'

export const arcDuration=60
export const arcChapters=[0,5,12.5,22.5,27.5,37.5,50,55]
export const arcEntrances=['meridian','dispatchSurvey:0','dispatchKite','dispatchZero:0','dispatchRelay:1','dispatchLink:0','dispatchGroup','sunrise']
export const arcCuts=[
 [0,'terminator',246,482],
 [120,'shutters',91,231],[180,'optics',239,438],[240,'trunnion',479,644],
 [300,'release',4,68],[360,'vanes',183,271],[420,'front',351,443],[480,'kite',517,619],
 [540,'coils',181,260],[600,'reader',445,519],
 [660,'pair',5,78],[720,'slew',168,239],[780,'handover',435,509],[840,'link',514,623],
 [900,'caldera',7,93],[960,'pass',315,407],[1020,'guider',580,650],[1080,'dawn',655,754],
 [1200,'formation',400,704],[1320,'home',374,686]
]
const marks=arcCuts.map(v=>v[0]/24)
const kite=kiteSession(),receiver=kiteSession(true),vernier=vernierSession(),pair=tangentSession()
const formation=groupSession({map:{built:[0]}})
const tide={
 shutters:[[3.51,.934,3.188,.544,.116,.132,25.7],[2.672,.678,3.572,.427,.112,.067,26.1]],
 optics:[[.332,-.857,2.628,.094,-.134,.262,30.1],[-.092,-.503,2.677,.086,-.274,.423,33.8]],
 trunnion:[[2.967,.291,1.264,1.017,.059,.349,41],[2.863,.385,.581,.973,.026,.239,43.7]]
}
const coordinates=['x','y','z','tx','ty','tz','lens']
const tracking=(k,frame)=>({...k,frame,rail:true,clean:true})
export function arcFrame(rawTime,d={}){
 const seconds=bound(Number.isFinite(rawTime)?rawTime:0,0,arcDuration)
 const chapter=sequenceIndex(seconds,arcChapters)
 const index=sequenceIndex(seconds,marks)
 const [,key,start,end]=arcCuts[index]
 const p=(seconds-marks[index])/((marks[index+1]??arcDuration)-marks[index])
 const frame=mix(start,end,p),phase=(frame-1)/720
 const preview={arc:true,chapter,key,seconds,index,p,elapsed:0}
 let props={}
 if(chapter===1){
   const [a,b]=tide[key],u=.49*p+.51*ramp(0,1,p)
   props.tideLens=Object.fromEntries(coordinates.map((name,j)=>[name,mix(a[j],b[j],u)]))
 }else if(chapter>=2&&chapter<=5){
   const hardware=[kite,vernier,pair,receiver][chapter-2]
   props=kiteFrame(tracking(hardware,frame),false)
 }else if(chapter===6){
   props=groupFrame(tracking(formation,frame),false,false)
 }
 const q=props.phase??phase
 return {preview,view:'sunrise',quality:d.quality??2,stats:!!d.stats,freeze:!!d.freeze,reduce:!!d.reduce,
   focus:chapter===0?'meridian':chapter===1?'imager':chapter===7?'vista':'wide',
   film:0,load:84,panels:12,failed:false,racks:['ai','cell',''],bus:0,
   phase:q,day:solarDisc(q),...dawnActuators(q),...props}
}
export function arcLens(d,aspect){
 const {p,key}=d.preview
 if(key==='terminator'){
   const angle=meridianShot(aspect).fov
   return meridianShot(aspect,angle*(1.053-.14*(p*.57+.43*ramp(0,1,p))))
 }
 return dawnShot('vista',aspect,d.phase,true,true)
}
