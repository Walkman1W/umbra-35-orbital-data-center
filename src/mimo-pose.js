// MOTE-07 / MIMO · metric local rig. +X starboard, +Y up, +Z camera.
import {berthMotion,portraitMotion} from './mimo-face.js'
// The service socket shares the vehicle frame at the end of the approach.
// Curves are expressed in metres. Only the distance between bellows changes.
import {Matrix4,Vector3} from 'three'
import {approachGuide,targets,actionTime,portTurns,serviceTimes} from './mote.js'
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const Z=V(0,0,1),Y=V(0,1,0)
const mat=()=>new Matrix4()
export const mimoSpec=Object.freeze({
 rx:.3692,ry:.4615,rz:.3692,segments:32,port:.074,toolBore:.062,
 railX:.665,railY:-.508,railZ:.828,railR:.026,
 keyX:.191,keyY:-.176,keyZ:1.024,turn:portTurns,
 rootX:.311,rootY:.196,rootZ:.007,
 tool:.173,clamp:.158
})
const S=mimoSpec
export const angles={align:1.05,atPort:2.94,lock:3.64,release:3.92,clear:4.43,lift:5.6,end:actionTime}
const bound=t=>Math.min(1,Math.max(0,t))
const smooth=t=>t*t*t*(10+t*(-15+6*t))
export const interval=(t,a,b)=>smooth(bound((t-a)/(b-a)))
const local=(at,x,y,z)=>at.clone().multiply(mat().makeTranslation(x,y,z))
const rz=t=>mat().makeRotationZ(t)
const rx=t=>mat().makeRotationX(t)
const ry=t=>mat().makeRotationY(t)
const home=(x,y,z)=>mat().makeTranslation(x,y,z)
const blend=(a,b,t)=>a.clone().lerp(b,t)
export const point=(m,x=0,y=0,z=0)=>V(x,y,z).applyMatrix4(m)
export const pinAxis=(s,h)=>V(.854*s,.47*h,.153).normalize()
export const shoulder=(s,h)=>V(s*S.rootX,h*S.rootY,S.rootZ)
export const railCenter=s=>V(S.railX*s,S.railY,S.railZ)
export const driverFrame=turn=>home(0,S.keyY,0).multiply(rz(turn)).multiply(home(0,-S.keyY,0))
export const toolSeat=(side,turn)=>V(side*S.keyX,S.keyY,S.keyZ).applyMatrix4(driverFrame(turn))
export const lids=['DoorUL','DoorUR','DoorLL','DoorLR']
export const covers=['Helmet','Visor','Hull07','Gasket',...lids]
export const mimoNames={Helmet:1,Visor:1,Hull07:1,Gasket:1,DoorUL:1,DoorUR:1,DoorLL:1,DoorLR:1,
    Scanner:4,LaunchTube:4,Coupling:4,
    Collar:S.segments*4,Boot:S.segments*4,Wrist:4,ClawL:1,ClawR:1,
    Tip:4,Hook:4,Keeper:2}
const align=(p,z)=>{
 const x=Y.clone().cross(z).normalize()
 return mat().makeBasis(x,z.clone().cross(x).normalize(),z).setPosition(p)
}
// A degree-six curve maintains smooth curvature during tucked turns.
// The wrist derivative blends along the intended approach axis.
// Reference sampler. A chord table re-parameterises each arm
// by physical distance. Tracking is independent of sampling history.
export function spine(curve,n=S.segments,res=28){
 const count=res*2
 const stations=[curve[0]],dist=[0]
 for(let i=1;i<=count;i++){
    const t=i/count,s=1-t,p=s*s,q=t*t
    const v=curve[0].clone().multiplyScalar(p*p*p).addScaledVector(curve[1],6*p*p*s*t)
     .addScaledVector(curve[2],15*p*p*q).addScaledVector(curve[3],20*p*s*q*t)
     .addScaledVector(curve[4],15*p*q*q).addScaledVector(curve[5],6*q*q*t*s)
     .addScaledVector(curve[6],q*q*q)
    dist.push(dist[i-1]+v.distanceTo(stations[i-1]));stations.push(v)
 }
 const length=dist[count],points=[curve[0]]
 let j=1
 for(let i=1;i<n;i++){
    const s=length*i/n
    while(j<count&&dist[j]<s)j++
    points.push(blend(stations[j-1],stations[j],(s-dist[j-1])/(dist[j]-dist[j-1])))
 }
 points.push(curve[6])
 return {points,length}
}
function sidePoint(s,xyz){return V(s*xyz[0],xyz[1],xyz[2])}
// Unroll before reeling. A degree-elevated circular bend has precisely
// the same tangent at the sleeve as the fully extended spline. Animate
// the bend angle, then translate the intact wrist through a hollow gland.
function travelArc(socket,u,side,h,k,reach,roll){
 const {unroll=0,feed=0}=k.berth||{}
 const swing=k.idle||0
 const high=h===1
 let angle=(high?2.72+.127*swing:2.591-.071*swing)*(1-unroll)
 const elbow=V(-.056*side,-h*(high?.278+.073*swing:.141-.071*swing),1)
 const r=high?.182:.191
 // Shorten on the way to radial. The longest sweep stays within
 // the charger's service envelope and clear of the opposite pair.
 let length=(high?2.72:2.591)*r*(1-.57*interval(unroll,.08,.982))
 if(k.acting){
   const {curious,surge,drift,yawn,proud}=k.acting
   // Change the bending plane in the shoulder frame. Keep the drive
   // axis fixed at the throat, including while the body banks.
   const gesture=(w,r,len,y,z)=>{
     angle+=w*(r-angle);length+=w*(len-length)
     elbow.y+=w*(y-elbow.y);elbow.z+=w*(z-elbow.z)
   }
   if(high){
     if(side<0)gesture(curious,2.924,.444,.744,.813)
     else gesture(curious,1.386,.546,-.66,.837)
     gesture(surge,side<0?1.327:.917,side<0?.457:.566,-.163,.944)
     gesture(drift,2.861,.437,-.034,1)
     gesture(yawn,2.633,.464,-.876,1)
     gesture(proud,1.723,.439,.445,.886)
   }else{
     gesture(curious,2.483,.501,.287,.865)
     gesture(surge,1.483,.349,.24,1)
     gesture(drift,2.018,.418,-.116,.96)
     gesture(yawn,1.847,.35,.001,.863)
     gesture(proud,2.767,.498,.171,.867)
   }
 }
 elbow.transformDirection(roll)
 const v=elbow.addScaledVector(u,-elbow.dot(u)).normalize()
 // The aft pair sweeps down and around its own bearing. Linear mixing
 // of two opposed guide vectors would snap through a zero-length vector.
 if(!high&&k.acting?.surge)v.applyAxisAngle(u,2.46*side*k.acting.surge)
 const start=socket.clone().addScaledVector(u,.101-.368*feed)
 const tangent=u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v,Math.sin(angle))
 const radius=angle>1e-7?length/angle:0
 const extent=angle>1e-7?radius*Math.sin(angle):length
 const span=angle>1e-7?radius*(1-Math.cos(angle)):0
 const q=angle>1e-7?4/3*radius*Math.tan(angle*.25):length/3
 const end=socket.clone().addScaledVector(u,(.101+extent)*(1-feed)+(-.048-reach)*feed).addScaledVector(v,span)
 const handle=q*(1-feed)+feed*(.267-.048-reach)/3
 let nodes=[start,start.clone().addScaledVector(u,handle),end.clone().addScaledVector(tangent,-handle),end]
 for(let degree=4;degree<=6;degree++){
   const next=[start]
   for(let j=1;j<degree;j++)next.push(blend(nodes[j],nodes[j-1],j/degree))
   next.push(end);nodes=next
 }
 return {points:nodes,normal:tangent}
}
// Roll the body towards its left shoulder so the free hand clears the
// display. The distant link travels above the hood. On the near side
// the bellows turn outboard before dropping into the jaw's slide axis.
// Only interior handles move. Both mechanical interfaces stay pinned.
function serviceBend(curve,upper,side,normal,axis,amount){
 const [base,,,,,,wrist]=curve
 const at=(i,next)=>curve[i].lerp(next,amount)
 const exit=d=>at(1,base.clone().addScaledVector(axis,d))
 const entry=(run,lead)=>{at(4,wrist.clone().addScaledVector(normal,-run));at(5,wrist.clone().addScaledVector(normal,-lead))}
 if(upper&&side<0){
   exit(.279)
   at(2,V(-.872,.708,-.038))
   at(3,V(-.653,.621,.938))
   entry(.557,.215)
 }else if(upper){
   exit(.189)
   at(2,V(.577,.655,.628))
   at(3,V(.78,.52,.856))
   entry(.371,.159)
 }else if(side<0){
   exit(.268)
   at(2,V(-.899,-.598,-.122))
   at(3,V(-.649,-.592,.292))
   entry(.314,.131)
 }else{
   exit(.12)
   at(2,V(.441,-.414,.27))
   at(3,V(.591,-.485,wrist.z-.26))
   entry(.154,.081)
 }
}
function path(side,h,k,orientation){
 const upper=h===1
 const q=xyz=>sidePoint(side,xyz)
 const socket=shoulder(side,h),axis=pinAxis(side,h)
 socket.applyMatrix4(orientation);axis.transformDirection(orientation)
 const start=socket.clone().addScaledVector(axis,.101)
 const f=k.spread
 const a=upper?k.reach:k.base
 const final=upper?k.work:k.tie
 const reach=upper?S.tool:S.clamp
 const mid=upper?[.702,.265,.146]:[.696,-.275,.087]
 const flat=upper?[.91,.453,.105]:[.918,-.489,.048]
 const tangent=upper?[.071,-.064,.119]:[.043,.063,.115]
 const wide=upper?[.212,-.04,.052]:[.189,-.028,.052]
 // Keep the upper wrist clear of the socket lip until its axis is radial.
 const guide=upper?k.guides?.[side<0?0:1]:null
 const anchor=guide?guide.elbow:k.stance?[.665,-.546,.353+side*.077]:upper?[.769,.25,.638]:[.606,-.545,.311]
 const slope=upper?[-.108,-.114,.23]:[.026,-.038,.111]
 const rootLength=.135
 const inner=blend(q(mid),q(flat),f).lerp(q(anchor),a)
 const along=blend(q(tangent),q(wide),f).lerp(q(slope),a)
 const stowed=upper?[.417,.114,.491]:[.455,-.13,.442]
 const expanded=upper?[1.147,.138,.367]:[1.146,-.276,.316]
 // Keep the tool coaxial while backing off the rotated square drive.
 const roll=k.twist*interval(a,.17,1)
 const retract=upper?q([.287,S.keyY,S.keyZ]).applyMatrix4(driverFrame(roll)):q([S.railX,S.railY,.63])
 const driver=upper&&k.wrench
 const aim=driver?V(side*S.keyX,0,k.wristZ).applyMatrix4(driver):upper?toolSeat(side,k.twist):railCenter(side)
 const end=blend(q(stowed),q(expanded),f).lerp(retract,a).lerp(aim,final)
 const pull=upper?[-.693,-.261,.674]:[-.604,.151,.785]
 const free=upper?[-.256,-.774,.579]:[-.146,.62,.77]
 const port=upper?V(-side,0,0).applyAxisAngle(Z,roll):Z
 if(driver)port.transformDirection(driver)
 const normal=blend(q(pull).normalize(),q(free).normalize(),f).lerp(port,a).normalize()
 const wrist=end.clone().addScaledVector(normal,-reach)
 const curve=[start,start.clone().addScaledVector(axis,rootLength+.056*f+.055*a),
   inner.clone().sub(along),inner,inner.clone().add(along).lerp(wrist.clone().addScaledVector(normal,-(guide?.run??(.204+.071*f+.052*a))),guide?.mix??.79),
   wrist.clone().addScaledVector(normal,-(guide?.approach??(.106+.036*f+.019*a))),wrist]
 if(f<.99&&!driver){
   const route=travelArc(socket,axis,side,h,k,reach,orientation)
   const passage=interval(Math.max(f,a),0,.99)
   for(let i=0;i<curve.length;i++)curve[i].lerp(route.points[i],1-passage)
   normal.subVectors(curve[6],curve[5]).normalize()
   wrist.copy(curve[6])
   end.copy(wrist).addScaledVector(normal,reach)
 }
 // A spring guide relaxes the turn through the middle of the unfurl.
 // The 03B cabinet has a short starboard run. The last bearing on that
 // arm has its own approach curve, still tangent to the same crossbar.
 if(k.wrench&&side>0&&!upper){
   curve[1].copy(curve[0]).addScaledVector(axis,.113)
   curve[2].set(.511,-.423,.343);curve[3].set(.615,-.481,.391)
   curve[4].set(.657,-.507,.464);curve[5].set(.665,-.508,.559)
 }else if(!k.wrench){
   const w=interval(f,0,.44)*(upper?1-interval(a,.28,.76):1)
   if(w){
     const distance=upper?.128:.113+.024*a
     curve[5].lerp(wrist.clone().addScaledVector(normal,-distance),w)
     if(upper){
       curve[4].addScaledVector(V(-side*.076,0,-.004),w)
       curve[3].y+=.017*w
     }else{
       curve[4].addScaledVector(V(-side*.068,-.006,.084*a),w)
       curve[3].addScaledVector(V(0,-.015,-.082*a),w)
     }
   }
 }
 if(k.sweep)serviceBend(curve,upper,side,normal,axis,k.sweep)
 const tool=driver?local(driver,side*S.keyX,0,k.wristZ).multiply(ry(-side*Math.PI/2)):align(end,normal)
 return {curve,tool,axis,socket,normal,end,wrist,upper,side}
}
// Explicit stage evidence. Aiming or selecting a camera cannot set
// any of these fields. Port credit is the completed hardware counter.
export function mimoState(a){
 const i=Math.max(0,Math.min(a.count||0,targets.length-1))
 const time=a.action||0
 const service=a.stage==='service'||a.stage==='timeout'&&time>0
 const live=a.stage==='flight'
 const error=a.stage==='timeout'
 const complete=a.stage==='success'&&a.count===targets.length
 const track=live?approachGuide(a):null
 const ready=!!track?.ready,fast=!!track?.fast
 const speed=Math.hypot(a.vs||0,a.vh||0)
 const steady=!!a.steady
 const brief=a.stage==='brief'&&!a.rec
 const tick=a.portraitTick??a.elapsed??0
 const berth=brief&&a.deck?berthMotion(tick,steady):null
 const locked=service&&a.proof>0&&time>=angles.lock&&time<=angles.release&&a.grip>=1-1e-6
 const status=error?'timeout':complete?'complete':service?
    time<serviceTimes.seat?'align':time<serviceTimes.brace?'anchor':time<serviceTimes.lock?'grip':
    !a.proof?'incomplete':time<serviceTimes.indexed?'operate':time<serviceTimes.clear?'test':'return':
    a.stage==='capture'?'brake':ready?'ready':a.stage==='brief'?'stowed':'flight'
 const ramp=(a,b)=>interval(time,a,b)
 const g=(a,b,c,d)=>ramp(a,b)*(1-ramp(c,d))
 const motion=steady?0:interval(speed,0,2.43)*.346
 const spread=service?g(.033,1.466,5.19,actionTime):motion
 const base=service?g(1.476,2.543,4.962,5.763):0
 const reach=service?g(1.563,2.881,4.793,5.618):0
 const work=service?g(2.911,3.383,4.317,4.774):0
 const tie=service?g(2.573,2.998,4.415,4.779):0
 const clamped=service?g(3.004,3.241,4.159,4.407):0
 const hold=service?g(3.389,3.64,3.92,4.268):0
 const twist=service?a.rotation||0:0
 const look=service?g(.933,2.654,4.326,5.814):0
 const sweep=service?g(1.643,2.52,4.944,5.714):0
 const acting=!a.rec&&(complete||brief&&!berth&&!Number.isFinite(a.wake))?
      portraitMotion(tick,complete,steady):null
 const swing=berth?berth.t*Math.PI/9:acting?acting.phase*Math.PI/8:null
 const idle=brief&&!steady?Math.sin(swing===null?tick*1.32:4*swing):0
 const cruise=steady?0:Math.sin(swing===null?tick*.981:3*swing)*.128+
     (acting?.curious||0)*.143-(acting?.drift||0)*.163
 const yaw=cruise*(1-look)+look*(-.784+(steady?0:.041*Math.cos(time*3.86)))
 const belly=-cruise*.248*(1-look)-.634*look
 return {i,tick,time,status,reserve:a.reserve,wake:a.wake,live,service,error,complete,ready,locked,count:a.count||0,spread,
    reach,base,work,tie,clamped,hold,twist,fast,speed,brief,yaw,belly,sweep,idle,berth,acting,steady}
}
function bearing(k,top){
 const yaw=top?k.yaw*.955:k.stance?-.204:k.belly??-k.yaw*.248
 const state=ry(yaw)
 if(k.acting)state.premultiply(rx(k.acting.nod)).premultiply(rz(k.acting.tilt))
 if(k.stance)state.premultiply(k.stance)
 return state
}
function shutter(s,part,opening){
 // Slide the cap below the outer surface before moving it azimuthally.
 const back=1-.016*interval(opening,0,.26)
 return part.clone().multiply(ry(.64*s*interval(opening,.28,1))).scale(V(back,1,back))
}
export function mimoPose(k,res=46){
 const m=Object.fromEntries(Object.keys(mimoNames).map(n=>[n,[]]))
 const helmet=bearing(k,true),lower=bearing(k,false)
 const cam=helmet.clone().multiply(home(0,0,.368))
 m.Helmet.push(helmet);m.Visor.push(helmet.clone())
 m.Hull07.push(lower);m.Gasket.push(lower.clone())
 for(let i=0;i<4;i++)m.Scanner.push(lower.clone().multiply(ry(-.58+i*Math.PI/2)))
 const paths=[]
 for(const h of [1,-1])for(const side of [-1,1]){
    const main=h>0?helmet:lower
    const chain=path(side,h,k,main)
    const {socket,axis,curve,tool,upper}=chain
    const {points,length}=spine(curve,S.segments,res)
    const {shut=0,unroll=0,feed=0}=k.berth||{}
    m[lids[paths.length]].push(shutter(side,main,1-shut))
    const pin=align(socket,axis)
    m.LaunchTube.push(pin)
    m.Coupling.push(local(pin,0,0,-.166*interval(feed,.14,.82)))
    let up=V(0,1,0)
    for(let j=0;j<S.segments;j++){
       const a=points[j],b=points[j+1]
       const z=b.clone().sub(a)
       const l=z.length()
       z.divideScalar(l)
       const x=up.clone().cross(z).normalize()
       up=z.clone().cross(x).normalize()
       const center=blend(a,b,.5)
       const basis=mat().makeBasis(x,up,z).setPosition(center)
       m.Collar.push(basis.clone().scale(V(1,1,l)))
       m.Boot.push(basis.clone().scale(V(1,1,l)))
    }
    m.Wrist.push(local(tool,0,0,upper?-S.tool:-S.clamp))
    if(upper)m[side<0?'ClawL':'ClawR'].push(tool)
    else m.Keeper.push(tool)
    const gap=(1-unroll)*(upper?(.136+.329*k.spread)*(1-k.hold):(.085+.757*k.spread)*(1-k.clamped))
    const root=upper?.041:.034,depth=upper?-.065:-.052
    for(const sign of [-1,1]){
       const hinge=local(tool,0,root*sign,depth)
       const tip=hinge.multiply(rz(sign<0?Math.PI:0)).multiply(rx(-gap))
       m[upper?'Tip':'Hook'].push(tip)
    }
    paths.push({...chain,length,points})
 }
 return {m,paths,cam,key:driverFrame(k.twist)}
}

// Segments count this inspection's hardware cycle. The port light is
// independent and only turns green on a completed, counted inspection.
export function mimoSignal(k) {
 const wave=.5+.5*Math.cos((k.acting?.phase??k.berth?.t??k.tick)*3.7)
 const intensity=k.error?2.65:k.complete||k.ready?3.55:k.locked?4.7:k.service?3.3:2.15+.62*wave
 const hue=k.error?0xff3218:k.complete?0x53ffad:k.locked?0xffa324:k.ready?0xe4ffff:
    k.status==='test'||k.status==='return'?0x56ddfa:k.status==='grip'||k.status==='anchor'?0xffb740:0x38deff
 const fraction=k.service?Math.min(1,k.time/actionTime):0
 const ring=Array.from({length:8},(_,i)=>{
    if(k.error)return i===2||i===6?.28:1
    if(k.complete||k.locked||k.ready)return 1
    if(k.service)return i<fraction*8?.98:.18
    if(k.status==='stowed'&&Number.isFinite(k.reserve))return .087+.913*Math.min(1,Math.max(0,k.reserve*8-i))
    if(k.status==='stowed'&&Number.isFinite(k.wake))return .014+.986*Math.min(1,Math.max(0,k.wake*8-i))
    if(k.status==='brake')return i%2?.28:.98
    return 1
 })
 return {hue,intensity,ring,fraction}
}

// Independent tools. The two bottom gloves can be fully clamped while
// the upper yoke is still open. Interlock evidence is never inferred
// from these lamps. Values are shared with the offline studio.
export function wristSignal(k,sig){
 const on=k.berth?1-k.berth.feed:1
 if(k.error||k.over||k.complete||k.wrench){
   const lamp=[sig.hue,k.complete?.58:k.error||k.over?1.79:.957]
   return [lamp,lamp]
 }
 if(k.service){
   const load=k.clamped
   const brace=[load>.982?0xffa64e:0x8ce7ff,.251+.873*load]
   const drive=[k.locked?0xff971a:k.hold>.06?0xffc976:0x62d6fc,.333+.949*k.hold]
   return [drive,brace]
 }
 const lamp=[sig.hue,on*(k.ready?.622:.173)]
 return [lamp,lamp]
}
