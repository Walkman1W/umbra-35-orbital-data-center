import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {boltStart,boltCommand,boltTick,hitWindow,boltTape,readBolt} from '../src/bolt-ops.js'
import {boltPoint} from '../src/bolt-ui.js'
import {evaShot} from '../src/eva-shots.js'
import {evaToWorld,boltAt} from '../src/eva-drive.js'
import {railGate} from '../src/rail-shots.js'
import {mimoPose,point,mimoSpec,railCenter} from '../src/mimo-pose.js'
import {mimoRig} from '../src/mimo-rig.js'
import {driverState,headSpec,origin,absolute,anchor,sightTarget,interfaces,gauge} from '../src/mimo-driver.js'

const near=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,[a,b].join(' vs '))
const equal=(a,b,t=1e-6)=>near(a.distanceTo(b),0,t)
const V=(x,y,z)=>new T.Vector3(x,y,z)
const frames=[]
for(let x=-9;x<=9;x++)for(let y=-8;y<=8;y++)frames.push({...boltStart(),x,y})
function fit(){
 const b=boltStart()
 for(const k of ['left','up','left','up','up','left','left','toggle'])assert.ok(boltCommand(b,k))
 return b
}
test('03B · All offsets retain the four contacts and one articulated face, with a truly separate spindle',()=>{
 equal(absolute(V(0,headSpec.height,headSpec.face)),evaToWorld(boltAt(0)))
 near(sightTarget.distanceTo(evaToWorld(boltAt(0))),.0235)
 for(const b of [...frames,fit()]){
   const e=gauge(b),rig=driverState(e),tool=rig.m.MimoWrench
   const {paths,m}=mimoPose(rig.pose)
   for(const [i,side] of [-1,1].entries()){
      equal(paths[i].end,point(tool,side*mimoSpec.keyX,0,headSpec.pin))
      equal(paths[i+2].end,railCenter(side))
   }
   assert.notEqual(m.Visor[0],m.Helmet[0])
   assert.ok(m.Visor[0].equals(m.Helmet[0]))
   assert.ok(!m.Visor[0].equals(m.Hull07[0]))
   equal(point(m.Visor[0]),point(m.Hull07[0]))
   assert.ok(m.Gasket[0].equals(m.Hull07[0]))
   equal(point(rig.m.MimoSpindle),point(tool))
   assert.ok(!rig.m.MimoSpindle.equals(tool))
   const expected=boltAt(0).add(V(e.motion.dx,e.motion.dy,e.motion.travel))
   equal(absolute(point(tool)),evaToWorld(expected))
   assert.ok(!e.approved)
 }
 const b=fit()
 boltTick(b,.62);boltCommand(b,'toggle')
 for(let i=0;i<145;i++){
   boltTick(b,1/60)
   const {m}=driverState(gauge(b))
   assert.ok(m.MimoSpindle.equals(m.MimoFastener))
 }
})
test('03B · Target is projected through the real gate, including portrait and landscape phone shapes',()=>{
 const s=boltStart()
 for(const [w,h] of [[1280,720],[1920,1080],[934,880],[390,844],[320,568],[667,375],[812,375],[640,320]])for(const eye of [3,6]){
   const gate=railGate(w,h)
   const {pos,look,fov}=evaShot({camera:eye,live:true,mimo:gauge(s)},w/h,false,w,h)
   const c=new T.PerspectiveCamera(fov,w/h,.006,1300)
   c.position.copy(pos);c.lookAt(look);c.updateMatrixWorld()
   const mark=boltPoint({until:{}},s,w,h,eye)
   const p=sightTarget.clone().project(c)
   near(mark.x,w*(1+p.x)/2+gate.x);near(mark.y,h*(1-p.y)/2+gate.y)
   assert.ok(mark.x>34&&mark.x<w-34&&mark.y>55&&mark.y<h-34)
   assert.ok(Math.abs(mark.x-w/2-gate.x)<gate.a/2-30)
   assert.ok(Math.abs(mark.y-h/2-gate.y)<gate.b/2-30)
 }
})
async function parts(name){
 const bytes=readFileSync('public/models/'+name+'.glb')
 const root=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
 return root.scene
}
test('03B · GLB rays reach the face across all 323 legal positions and switching to flight clears the tool',async()=>{
 const [mimo,driver]=await Promise.all([parts('mimo'),parts('mimokey')])
 for(const name of interfaces)assert.ok(driver.getObjectByName(name),name)
 const stage={root:new T.Group()}
 const r=mimoRig(stage,mimo,{},()=>V(0,0,0),()=>false,driver)
 const pieces=Object.values(r.parts).filter(p=>p!==r.parts.Socket&&p!==r.parts.MimoRotor)
 const probe=new T.Mesh()
 const cast=new T.Raycaster()
 const site=evaShot({mimo:true,camera:3},16/9)
 const local=site.pos.clone().applyMatrix4(anchor.clone().invert())
 const target=sightTarget.clone().applyMatrix4(anchor.clone().invert())
 const axis=target.clone().sub(local)
 cast.set(local,axis.clone().normalize());cast.far=axis.length()+.002
 const matrix=new T.Matrix4()
 const bad=[]
 for(const s of frames){
   const state={eva:{mimo:gauge(s)}}
   r.update(state)
   equal(r.pod.position,origin)
   const hits=[]
   for(const ob of pieces){
      probe.geometry=ob.geometry
      if(!ob.geometry.boundingBox)ob.geometry.computeBoundingBox()
      for(let i=0;i<(ob.count??1);i++){
         if(ob.isInstancedMesh)ob.getMatrixAt(i,matrix)
         else matrix.copy(ob.matrix)
         probe.matrixWorld.copy(matrix)
         const arr=[]
         probe.raycast(cast,arr)
         for(const h of arr)hits.push([h.distance,ob.name])
      }
   }
   hits.sort((a,b)=>a[0]-b[0])
   if(!hits[0]?.[1].includes('Fastener'))bad.push([s.x,s.y,hits[0]?.[1]])
   assert.equal(r.update(state),false)
 }
 assert.deepEqual(bad.slice(0,10),[])
 assert.equal(r.parts.Socket.visible,false)
 r.update({mote:{stage:'brief',count:0,action:0,elapsed:0}})
 assert.ok(r.parts.Socket.visible)
 for(const key of interfaces)assert.ok(!r.parts[key].visible)
 assert.equal(r.update({}),true)
 assert.ok(!r.root.visible)
})

test('03B · Rejected, centred, seated, overload, low torque, running on and signed receipt have different evidence',()=>{
 const b=boltStart()
 assert.ok(boltCommand(b,'toggle'))
 assert.equal(b.errors,1)
 assert.equal(gauge(b).failed,true)
 assert.equal(driverState(gauge(b)).sig.hue,0xff3818)
 assert.equal(gauge(b).approved,false)
 for(const k of ['left','up','left','left','up','left','up'])boltCommand(b,k)
 assert.equal(gauge(b).aligned,true)
 assert.equal(gauge(b).approved,false)
 boltCommand(b,'toggle');boltTick(b,.6)
 boltCommand(b,'toggle');boltTick(b,2.62)
 assert.equal(b.stage,'slip')
 assert.equal(b.errors,2)
 assert.equal(gauge(b).approved,false)
 const high=b.spin
 boltTick(b,.72)
 assert.ok(b.spin<high)
 boltTick(b,1.5)
 near(b.torque,0);near(b.spin,0)
 boltCommand(b,'toggle');boltTick(b,.8);boltCommand(b,'toggle')
 const stop=b.cut
 assert.ok(stop>b.torque)
 assert.equal(gauge(b).status,'coast')
 boltTick(b,.762)
 near(b.torque,stop);assert.equal(b.retries,1)
 boltCommand(b,'toggle')
 for(let i=0;i<186&&!hitWindow(b);i++)boltTick(b,1/60)
 assert.ok(gauge(b).ready);assert.ok(!gauge(b).approved)
 assert.ok(driverState(gauge(b)).sig.ring[0]>driverState(gauge(b)).sig.ring[7])
 boltCommand(b,'toggle');boltTick(b,.705)
 assert.equal(b.stage,'release');assert.equal(b.logs.length,1)
 assert.ok(!gauge(b).approved)
 assert.ok(driverState(gauge(b)).sig.hue!==0x55ffab)
 boltTick(b,1.6)
 assert.equal(b.logs.length,1)
 assert.ok(gauge(b).approved)
 assert.equal(driverState(gauge(b)).sig.hue,0x55ffab)
 assert.equal(gauge({...b,logs:[]}).approved,false)
 const replay=readBolt(boltTape(b))
 assert.deepEqual(gauge(replay),gauge(b))
})
