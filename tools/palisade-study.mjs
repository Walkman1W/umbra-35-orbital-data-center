import {mkdirSync,writeFileSync} from 'node:fs'
import {Matrix4,Vector3} from 'three'
import {plateFrame,plateShot} from '../src/palisade-shots.js'
import {mountPoint,tangents,latchPose,devices,seats,serviceRadius} from '../src/palisade-frame.js'
import {dawnFrame} from '../src/shots.js'
import {sunlight,solarDisc} from '../src/horizon.js'
const {frame:sky,azimuth}=dawnFrame(false,16/9)
const rig=new Matrix4().makeBasis(...tangents).setPosition(mountPoint())
const mount=rig.toArray(),anchor=mountPoint().toArray()
function pose(turn){
 return devices.map(([x,y,z],i)=>{
    const {angle,slide,lift}=latchPose(turn[i])
    const core=new Matrix4().makeTranslation(x,y,z)
    const collar=new Matrix4().makeRotationY(angle).setPosition(x,y+slide,z)
    const button=collar.clone().multiply(new Matrix4().makeTranslation(0,0,lift))
    return {core:core.toArray(),collar:collar.toArray(),button:button.toArray()}
 })
}
const indicators=Array.from({length:3},(_,i)=>{
    const t=(-.441+i*.034)/serviceRadius,r=serviceRadius+.131
    return new Matrix4().makeRotationX(-t).setPosition(.426,r*Math.sin(t),r*Math.cos(t)-serviceRadius).toArray()
})
const plan=Array.from({length:720},(_,i)=>{
 const frame=i+1
 const {palisade,phase,tilt,shade,portTrim}=plateFrame({frame,rail:true,clean:true})
 const {pos,look,fov}=plateShot(palisade,16/9)
 return {frame,phase,camera:palisade.camera,pos:pos.toArray(),look:look.toArray(),fov,level:palisade.level,tilt,shade,portTrim,
    turn:palisade.turn,parts:pose(palisade.turn),sun:sunlight(sky,azimuth,phase).toArray(),disc:solarDisc(phase),sky:sky.up.toArray()}
})
const arms=[[0,0],[0,1],[1,0],[1,1],[.2,.2],[.44,.44]]
for(let i=0;i<=72;i++){
 arms.push([i/72,1-i/72],[i/72,i/72])
}
const travel=arms.map(pair=>({turn:pair,parts:pose(pair)}))
mkdirSync('work/experiments',{recursive:true})
writeFileSync('work/palisadeTake.json',JSON.stringify({plan,mount,anchor,indicators,devices,seats,travel}))
const min=Math.min(...plan.map(x=>Math.hypot(x.pos[0],x.pos[1])))
console.log(plan.length,'poses',travel.length,'audit',min)
