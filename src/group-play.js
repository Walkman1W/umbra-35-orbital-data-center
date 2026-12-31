// A read-only flight deck over the campaign network. The rare case of
// an unfinished map with no relays gets an explicit rehearsal copy.
import {sites,topology,separation,rad} from './flight.js'
import {stationAngles} from './procession.js'
const standby=[0,1,3,2,5,6,8]
export function groupSession(p,live=false){
 const source=live?p.map:p.archive||p.map
 const demo=source.built.length<2
 const map=demo?{mod:'',built:standby.slice(),linked:true,pick:1,time:0}:
      {...source,built:[...source.built]}
 const {edges}=topology(map)
 const roster=map.built.map((n,i)=>{
    const crew=edges.filter(e=>e.includes(n)).map(([a,b])=>a===n?b:a)
    return {code:sites[n][0],id:n,index:i,adjacent:crew.map(n=>map.built.indexOf(n)),links:crew.map(j=>sites[j][0]),
       chord:Math.round(2*6371*1.067*Math.sin(separation(0,n)*rad*.5))}
 })
 const cuts=[['全景','All'],['主站','Base'],...roster.slice(1).map(({code})=>['鸢 '+code,'Kite '+code])]
 return {group:true,ground:false,roster,cuts,edges,map,demo,camera:0,frame:637,rail:false,clean:false,play:false,started:false,refresh:0,rate:1}
}
export const groupEye=k=>k.rail?k.frame<145?1:k.frame<345?2:0:k.camera
export function groupFrame(k,reduce,photo,phase,tilt,preset){
 const sun=photo?phase:(k.frame-1)/720
 const camera=photo&&preset>=0?preset:groupEye(k)
 return {phase:sun,map:k.map,...stationAngles(sun),formation:{
    camera,index:Math.max(0,camera-2),frame:k.frame,rail:k.rail&&!photo,
    clean:k.clean,steady:reduce,tilt:photo?tilt:0}}
}
