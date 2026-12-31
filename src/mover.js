import {ramp,bound} from './flight.js'
import {moduleAt,pitch,bayZ} from './berth.js'

// Compact time-lapse in metres. The lower lane clears a locked stack
// by more than 1 m. The upper lane clears a stack AND its attached tug.
// The hard-capture pad lies 540 mm forward of the roof centre.
export const deck=4.228,socket=.54,lowLane=7.69,highLane=15.52
export const pickTime=2.16
const openAngle=.303
function hoist(pose,p,lane=lowLane){
  pose.lift=lane*ramp(.349,1,p)
  pose.tug=true
  pose.clearance=28*(1-ramp(0,.245,p))
  pose.unlock=openAngle*(1-ramp(.246,.347,p))
}
export function nextMotion(from,fromBay,toBay,carry,after){
  const span=fromBay>=0?4.936+.242*Math.abs(fromBay-toBay):from.some((v,i)=>moduleAt(v)!==moduleAt(after[i]))?3.06:1.34
  return {from,clock:0,span,fromBay,toBay,carry}
}
export function unhook(plan,bay,carry){
  return carry<=0?null:{from:plan,clock:0,span:pickTime*carry,fromBay:-1,toBay:-1,cancel:bay,carry}
}
export function podPose(state,i,inspect=false){
  const {plan,move,cargo,carry=1}=state
  const after=moduleAt(plan[i])
  const before=moduleAt(move?.from?.[i]??plan[i])
  const t=move?bound(move.clock/move.span):1
  const pose={unit:after,lift:0,shift:0,tug:false,clearance:0,unlock:0}
  if(cargo===i){
    hoist(pose,carry)
  }else if(move?.cancel===i){
    hoist(pose,move.carry*(1-t))
  }else if(move?.fromBay>=0&&(i===move.fromBay||i===move.toBay)){
    // A simultaneous exchange begins with the selected pod already
    // captured, or en route to its holding position. Never teleport it.
    const chosen=i===move.toBay
    const lane=chosen?lowLane:highLane
    const picked=chosen?(move.carry??0):0
    const duration=chosen&&picked===1?1:ramp(0,.324,t)
    const release=ramp(.681,1,t)
    hoist(pose,(picked+(1-picked)*duration)*(1-release),lane)
    pose.shift=(i-(chosen?move.fromBay:move.toBay))*pitch*(1-ramp(.327,.676,t))
  }else if(before!==after&&t<1){
    const swap=!!(before&&after)
    const remove=before&&(!after||t<.5)
    pose.unit=remove?before:after
    const p=swap?(remove?t:1-t)*2:remove?t:1-t
    // A departing carrier passes beyond the framing volume before the
    // replacement enters. The coupling stays seated during transport.
    pose.tug=true
    pose.lift=98*Math.pow(ramp(.308,1,p),2.58)+6.1*ramp(.308,.651,p)
    pose.clearance=52*(1-ramp(0,.224,p))
    pose.unlock=(1-ramp(.224,.306,p))*openAngle
  }else if(inspect&&state.selected===i&&!state.trial&&after){
    pose.tug=true
  }
  if(inspect&&state.selected===i&&pose.tug&&pose.unit===after&&pose.lift===0&&pose.shift===0){
    pose.clearance=pose.unlock=0
  }
  return pose
}
export function tugTarget(state){
  const pose=podPose(state,state.selected,true)
  // Retain the receiver in frame during the tug's approach. Follow the
  // payload rather than following a departing carrier out into space.
  return [0,deck+.286+Math.min(15.52,pose.lift),bayZ(state.selected)+socket+pose.shift]
}
