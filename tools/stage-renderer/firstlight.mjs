import {dawnCuts} from '../../src/shots.js'
import {dawnActuators,solarDisc} from '../../src/horizon.js'
import {bound} from '../../src/flight.js'
export const sunChapters=[0,...dawnCuts]
export const sunCuts=sunChapters.map((t,i)=>[t*24,['collar','compute','vista'][i]])
export function firstLightFrame(t){
 const phase=bound(t/30)
 return {
   preview:{key:'sunrise',seconds:t,p:phase,elapsed:0},view:'sunrise',quality:2,focus:'vista',
   load:84,panels:12,failed:false,racks:['ai','cell',''],bus:0,film:0,
   phase,reel:true,day:solarDisc(phase),...dawnActuators(phase)
 }
}
