import {gantryRig} from './gantry-rig.js'
import {bridgePose} from './gantry-drive.js'
import {nose} from './firstlight.js'
import * as T from 'three'
import {equipmentTags} from './ship-plates.js'
import {podPose,deck,socket} from './mover.js'
import {rootLead} from './blanket.js'
import {packPart} from './firstlight.js'
import {vec} from './rig.js'
import {rad,ramp,bound} from './flight.js'
import {bays,pitch,firstBay,CPU,CELL,PV,RAD,BRIDGE,moduleAt} from './berth.js'

// The dock borrows the campaign's hardware, shaft pivots and PBR material.
// No part is hidden by a 2D cutout. The receiving rack is open geometry.
export function berthRig(flagship,kit,makeCanvas,crane=null){
  const old=flagship.batches
  const vessel=old.Port.batch.parent
  const rig=new T.Group()
  rig.name='U35 | Modular assembly'
  vessel.add(rig)
  rig.visible=false
  const legacy=[old.Aft.batch,...(old.Masts?[old.Masts.batch]:[]),old.Cassette.batch,...['Drum','Array','Radiator','FinTip'].map(k=>old[k].batch),
    ...old.Array.anchors,...vessel.children.filter(o=>o.isSprite&&o.position.y>6||o.name.startsWith('Flight markings'))]
  const labels=equipmentTags(rig,vessel,makeCanvas)
  const mat=old.Port.batch.material
  const machines=gantryRig(rig,crane,mat)
  const batches={}
  const carriers=['Berth','Habitat','Stack','Vault','Jumper','Stern','Receiver','Tug','Grapple','Drum','Array','Radiator','FinTip']
  for(const name of carriers){
    let g
    if(old[name]){
      const src=old[name].batch.geometry
      g=new T.BufferGeometry()
      g.setIndex(src.index)
      for(const k of ['position','normal','coating','alloy'])g.setAttribute(k,src.getAttribute(k))
    }else g=packPart(kit.getObjectByName(name))
    const count=['Stern','Receiver'].includes(name)?1:name==='Jumper'?6:['Radiator','FinTip'].includes(name)?12:['Array','Drum'].includes(name)?14:7
    const status=new T.InstancedBufferAttribute(new Float32Array(count*2).fill(1),2)
    g.setAttribute('status',status)
    const batch=new T.InstancedMesh(g,mat,count)
    batch.name='Shipyard | '+name
    batch.frustumCulled=false;batch.castShadow=batch.receiveShadow=true
    batch.userData.system='berth'
    const slots=new Int8Array(count).fill(-1)
    batch.userData.slots=slots
    rig.add(batch)
    batches[name]={batch,slots,status}
  }

  const edge=new T.MeshBasicMaterial({color:0xffae44,toneMapped:false})
  const selection=new T.Group()
  rig.add(selection)
  const led=new T.BoxGeometry(1,1,1)
  const guides=new T.InstancedMesh(led,edge,12)
  const M=new T.Matrix4()
  let idx=0
  for(const x of [-1,1])for(const z of [-1,1]){
    guides.setMatrixAt(idx++,M.makeScale(.157,.128,1.69).setPosition(4.089*x,0,2.961*z))
    guides.setMatrixAt(idx++,M.makeScale(1.88,.128,.157).setPosition(3.418*x,0,3.603*z))
    guides.setMatrixAt(idx++,M.makeScale(.171,.427,.171).setPosition(4.082*x,.171,3.597*z))
  }
  selection.add(guides)
  selection.name='Four corners | active berth'
  guides.frustumCulled=false;guides.raycast=()=>{}
  const blue=0x60dfff,red=0xff4624,heat=0xff9231
  const bad=new T.Color(red),electric=new T.Color(blue),thermal=new T.Color(heat)
  const bar=new T.InstancedMesh(led,new T.MeshBasicMaterial({color:0xffffff}),24)
  const flow=new T.InstancedMesh(new T.SphereGeometry(.177,8,7),new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}),48)
  // Four steps on the grilles and roof per side. Anchor against Stack fins and Habitat ribs.
  // Hidden with the wiring overlay and outside duty planning.
  const loadLights=new T.InstancedMesh(led,new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}),bays.length*16)
  const dim=new T.Color(0x0c1825),armed=new T.Color(0x55ffba).multiplyScalar(1.8)
  loadLights.name='Duty | rack utilization'
  for(const o of [bar,flow,loadLights]){
    o.frustumCulled=false
    o.raycast=()=>{}
    rig.add(o)
  }
  const turn=vec(0,1,0),point=vec(),scale=vec(),Q=new T.Quaternion(),axis=vec(0,0,1),flip=new T.Quaternion().setFromAxisAngle(vec(0,1,0),Math.PI)
  const add=(name,i,x=0,y=0,z=0,theta=0,reverse=false,stretch=1,operating=1)=>{
    const {batch,slots,status}=batches[name]
    const n=batch.count++
    point.set(x,y,z);Q.setFromAxisAngle((name==='Grapple'||name==='Habitat'||name==='Vault'||name==='Stack')?turn:axis,theta)
    if(reverse)Q.multiply(flip)
    scale.set(stretch,1,1)
    batch.setMatrixAt(n,M.compose(point,Q,scale))
    status.setXY(n,stretch,Number(operating))
    slots[n]=i
  }
  const collar=['Port','Airlock','Armor','Crown','Lamp'].map(k=>old[k]?.batch)
  collar.push(...vessel.children.filter(o=>o.isSprite&&o.position.z>-2&&o.position.y<6))
  let bare=false
  let stamp='',last=false
  const update=(d,t)=>{
    const active=d.view==='berth'&&!!d.berth
    const g=active?d.gantry:null
    const open=!!g&&!g.collar
    if(open!==bare){
      bare=open
      for(const o of collar)if(o)o.visible=!open
      labels?.bare(open)
    }
    const pose=machines?.update(g)??(g?bridgePose(g):null)
    if(last!==active){
      legacy.forEach(o=>o.visible=!active)
      last=rig.visible=active
    }
    if(!active)return
    const {plan,move,selected,trial,model,showLines,film,cargo}=d.berth
    const elapsed=move?bound(move.clock/move.span):1
    const from=move?.from
    const key=[g?.along,g?.lift,g?.angle,g?.attached,g?.bay,g?.piece,plan.join('-'),from?.join('-'),move?.fromBay,move?.toBay,elapsed,move?.cancel,move?.carry,d.tilt,d.portTrim,d.shade,cargo,d.berth.carry,d.focus==='tug'?selected:null,model.mode,model.outage,model.c.pv,model.c.fin,move?.span].join('|')
    const daylight=d.berth.duty?.sunny??(!trial||trial.minute<55||trial.minute>=90)
    if(stamp!==key){
      stamp=key
      labels?.begin()
      for(const {batch} of Object.values(batches))batch.count=0
      add('Stern',6);add('Receiver',0)
      for(const i of bays){
        const z=-firstBay-pitch*i,v=plan[i],was=from?.[i]??v
        add('Berth',i,0,0,z)
        const progress=mask=>{
          const step=d.berth.progress?.[i*3+(mask===PV?0:mask===RAD?1:2)]
          if(step!==undefined)return step
          const a=!!(was&mask),b=!!(v&mask)
          const f=ramp(0,1,elapsed)
          return a===b?Number(b):b?f:1-f
        }
        const wing=progress(PV),fin=progress(RAD),bypass=progress(BRIDGE)
        if(bypass>0)add('Jumper',i,0,-(1-bypass)*4.3,z-pitch/2)
        const {unit,lift,shift,tug,clearance,unlock}=podPose(d.berth,i,d.focus==='tug')
        if(pose&&g.attached&&g.bay===i){
          const {x,y,z:az,angle}=pose.cargo
          if(!machines)add('Habitat',i,x,y,az-nose,angle)
          labels?.add(i,g.piece,y,az-nose,angle,x)
          add(g.piece===CPU?'Stack':'Vault',i,x,y,az-nose,angle)
        }else if(unit){
          if(!g||!machines)add('Habitat',i,0,lift,z+shift)
          labels?.add(i,unit,lift,z+shift)
          add(unit===CPU?'Stack':'Vault',i,0,lift,z+shift)
          if(tug){
            add('Tug',i,0,deck+lift+clearance,z+shift+socket)
            add('Grapple',i,0,deck+lift+clearance,z+shift+socket,unlock)
          }
        }
        for(const s of [1,-1]){
          if(wing>0){
            const angle=(s===1?d.tilt:d.portTrim??d.tilt)*rad
            add('Drum',i,s*4.97,-.816,z,angle,s<0)
            if(old.Array.roll)add('Array',i,s*(4.97+rootLead*Math.cos(angle)),-.816+s*rootLead*Math.sin(angle),z,angle,s<0,Math.max(wing,.000001),i!==model.c.pv)
            else add('Array',i,s*4.97,-.816,z,angle,s<0,.008+.992*wing,i!==model.c.pv)
          }
          if(fin>0){
            const root=s*(90-(d.shade??90))*rad*ramp(.63,1,fin)
            const mid=s*178*rad*(1-ramp(0,.85,fin))
            const tx=s*2.65,ty=-3.341-(1-ramp(0,.21,fin))*.831
            const x=tx+.136*s*(Math.cos(root)-Math.cos(root+mid))+2.5*Math.sin(root)
            const y=ty+.136*s*(Math.sin(root)-Math.sin(root+mid))-2.5*Math.cos(root)
            add('Radiator',i,tx,ty,z,root,false,1,i!==model.c.fin&&i!==model.outage)
            add('FinTip',i,x,y,z,root+mid,false,1,i!==model.c.fin&&i!==model.outage)
          }
        }
      }
      labels?.commit()
      for(const {batch,status} of Object.values(batches)){
        batch.instanceMatrix.needsUpdate=status.needsUpdate=true
        batch.computeBoundingSphere()
      }
    }
    const focus=trial?.done&&trial.trip!==-1?trial.trip:selected
    selection.visible=!d.photo&&(!film||d.berth.scoped)&&d.focus!=='tug'&&(!trial||!!d.berth.duty||trial.done&&trial.trip!==-1)
    selection.position.set(0,moduleAt(plan[focus])?4.668:.149,-firstBay-pitch*focus)
    edge.color.set(trial?.trip>=0&&trial.done?red:cargo>=0?blue:0xffad42)
    edge.color.multiplyScalar(1.209+.394*Math.cos((d.reduce?0:t)*3.3))
    bar.visible=flow.visible=!d.photo&&!film&&showLines
    const duty=d.berth.duty
    loadLights.visible=bar.visible&&!!duty
    if(loadLights.visible){
      loadLights.count=0
      let n=0
      for(const [i,e] of model.eq.entries()){
        if(!e.compute)continue
        const level=duty.orders[n++]
        for(const sign of [-1,1])for(let j=0;j<4;j++){
          const z=-firstBay-pitch*i+(1.5-j)*.99
          M.makeScale(.218,.378,.818).setPosition(sign*3.768,2.54,z)
          loadLights.setMatrixAt(loadLights.count,M)
          loadLights.setColorAt(loadLights.count++,level>j?armed:dim)
          M.makeScale(.353,.155,.818).setPosition(sign*2.424,4.433,z)
          loadLights.setMatrixAt(loadLights.count,M)
          loadLights.setColorAt(loadLights.count++,level>j?armed:dim)
        }
      }
      loadLights.instanceMatrix.needsUpdate=true
      loadLights.instanceColor.needsUpdate=true
    }
    if(bar.visible){
      bar.count=flow.count=0
      for(const [i,link] of model.links.entries()){
        for(const sign of [-1,1])for(let type=0;type<2;type++){
          const amount=type?link.loop:daylight?link.daylight:link.umbra
          const lim=type?link.thermal:link.power
          const color=Math.abs(amount)>lim+1e-7?bad:type?thermal:electric
          const z=-firstBay-i*pitch,x=sign*(4.22+type*.362),y=1.347+type*.322
          bar.setMatrixAt(bar.count,M.makeScale(.181,.187,pitch-.052).setPosition(x,y,z-pitch/2))
          bar.setColorAt(bar.count++,color.clone().multiplyScalar(.779))
          if(Math.abs(amount)>.001){
            for(let j=0;j<2;j++){
              const phase=(.5*j+(d.reduce?.24:t)*(.34+bound(Math.abs(amount)/lim)*.51))%1
              flow.setMatrixAt(flow.count,M.makeTranslation(x,y,z-pitch*(amount>0?phase:1-phase)))
              flow.setColorAt(flow.count++,color.clone().multiplyScalar(2.4))
            }
          }
        }
      }
      for(const o of [bar,flow]){o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true}
    }
  }
  return {update,batches,rig,machines}
}
