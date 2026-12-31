// Metres in flight axes. The cargo pivots about the offset capture pad.
// Positive travel is towards the stern, i.e. world -Z.
import {pitch,bayZ,bays,moduleAt} from './berth.js'
import {deck,socket} from './mover.js'
import {bound} from './flight.js'

export const bridge={span:10.92,track:.996,head:.172,upper:.3212,lower:.174,lane:6.04,
  armBase:11.889,knuckle:.964,segments:5,length:1.885,lip:.126}
export const gantryParts={FarFace:7,FarCabin:7,FarBridge:1,FarRail:14,FarWheel:8,FarReturn:4,FarGores:1,FarSocket:1,FarCollet:1,
 FarRam0:1,FarRam1:1,FarRam2:1,FarRam3:1,FarRam4:1}
export function bridgePose(command){
 const {span,lane,track,head,upper,lower,armBase,knuckle,segments}=bridge
 const along=bound(command.along,0,bays.at(-1)*pitch),z=bayZ(0)-along+socket
 const angle=command.angle??0,lift=bound(command.lift,0,lane)
 const y=deck+lift,step=(armBase-y-knuckle)/segments
 const pin={x:0,y,z,angle}
 const cargo={x:-socket*Math.sin(angle),y:lift,z:z-socket*Math.cos(angle),angle}
 const placements={}
 const add=(name,x,y,z,xrot=0,yrot=0,i=-1)=>{
   const a=placements[name]??(placements[name]=[])
   a.push([x,y,z,xrot,yrot,i])
 }
 for(const s of [-1,1]){
    const x=s*span/2
    for(const j of bays)add('FarRail',x,0,bayZ(j),0,s<0?Math.PI:0,j)
    // At contact, Vz - omega*r = 0 on a top wheel and Vz + omega*r = 0 below.
    for(const dz of [-1.176,-.392,.392,1.176])add('FarWheel',x,track+upper,z+dz,-along/upper)
    for(const dz of [-.785,.785])add('FarReturn',x,track-head-lower,z+dz,along/lower)
 }
 add('FarBridge',0,0,z);add('FarGores',0,0,z)
 for(let i=0;i<segments;i++)add('FarRam'+i,0,armBase-(i+1)*step,z)
 add('FarSocket',0,y,z,0,angle)
 add('FarCollet',0,y,z,0,angle+(command.unlock??0)*Math.PI/4)
 placements.FarFace=[]
 for(const j of bays){
    if(j===command.bay&&command.attached)add('FarFace',cargo.x,cargo.y,cargo.z,0,angle,j)
    else if(moduleAt(command.plan?.[j]??0))add('FarFace',0,0,bayZ(j),0,0,j)
 }
 placements.FarCabin=placements.FarFace
 return {placements,cargo,pin,step}
}
