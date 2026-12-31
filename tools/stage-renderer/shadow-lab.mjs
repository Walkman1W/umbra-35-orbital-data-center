import {stage} from './stage.mjs'
import {dawnShot,dawnCameras,dawnReel} from '../../src/shots.js'
import {handoff,steer,advanceOptics,aimHead} from '../../src/handoff.js'
import {solarDisc} from '../../src/horizon.js'
import {createHash} from 'node:crypto'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const held=process.argv.includes('--holdout')
const width=held?786:1152,height=held?1056:648,aspect=width/height
const world=await stage({width,height,quality:held?1:2})
const {gl}=world
const frames=[]
const add=(id,expected,extra={})=>frames.push({id,expected,params:extra})
add('unlit',true,{phase:0})
for(const phase of [.108,.196,.305,.398,.421]){
 const pose=dawnReel(phase,aspect)
 add('shadow',false,{phase,camera:pose.key,pose})
}
for(const phase of [.439,.519,.56,.605,.699,.805]){
 assert.ok(solarDisc(phase)>0)
 add('rising',true,{phase})
}
for(const camera of dawnCameras)add('still',false,{camera})
for(let t=0;t<8;t++){
 const pose=dawnShot(held?'solar':'vista',aspect)
 pose.pos.sub(pose.look).applyAxisAngle(world.cam.up,t*.358).add(pose.look)
 add('orbit',false,{pose,time:t*.386})
}
for(const roll of [.03,.03,.093,0])add('tilt',roll!==.03||frames.at(-1).id!=='tilt',{roll})
for(const tilt of [2.43,5.3,-9.48])add('gears',true,{gears:{tilt}})
add('restore',true)
const h=handoff(+held)
aimHead(h,.6,-.5);steer(h,'play')
for(let t=0;t<4;t++){
 advanceOptics(h,.28)
 add('relay',true,{camera:'network',gears:{handoff:structuredClone(h)}})
}
add('relay-still',false,{camera:'relay',gears:{handoff:structuredClone(h)}})
add('reset',true,{camera:'network'})
add('back-dark',false,{phase:.078})
add('after-dark',true,{phase:.805})
const digest=b=>createHash('sha256').update(b).digest('hex')
const names=['src/shadows.js','src/firstlight.js','src/optics.js','src/handoff.js','src/horizon.js','src/shots.js','src/lighting.js','src/glare.js','public/models/sunrise.glb','public/models/arm.glb','tools/stage-renderer/stage.mjs','tools/stage-renderer/shadow-lab.mjs']
const log={
 renderer:gl.getParameter(gl.RENDERER),gl:gl.getParameter(gl.VERSION),width,height,held,
 node:process.version,hashes:Object.fromEntries(names.map(name=>[name,digest(readFileSync(name))])),
 quality:held?1:2,checks:[],times:{always:[],eligible:[]},stats:{}
}
const stamp=()=>performance.now()
const run=(method,n,verify=false)=>{
  let total=0
  // Both paths enter after the same unlit epoch. Cache eligibility
  // covers an already allocated depth texture during timed replays.
  let samples=[]
  for(let i=0;i<frames.length;i++){
    const {id,expected,params}=frames[i]
    const refreshShadow=method==='always'||'eligible'
    gl.finish()
    const begin=stamp()
    const rendered=world.render({...params,refreshShadow})
    gl.finish()
    const elapsed=stamp()-begin
    if(method==='eligible'&&i>0)assert.equal(rendered,expected,'invalidation '+id+' #'+i)
    total+=elapsed
    samples.push({id,rendered,ms:elapsed})
    if(verify){
      if(method==='always'){
        frames[i].baseline=Buffer.from(world.read())
      }else{
        const b=world.read(),a=frames[i].baseline
        let max=0,codes=0
        for(let j=0;j<a.length;j++){
          const e=Math.abs(a[j]-b[j])
          max=Math.max(max,e)
          if(e)codes++
        }
        log.checks.push({id,i,max,codes,rendered,baseline:digest(a),candidate:digest(b)})
        delete frames[i].baseline
        assert.ok(max<=1,'readback '+id+' #'+i+' error '+max)
      }
    }
  }
  if(n>=0)log.times[method].push({n,total,samples})
}
const quant=t=>{
 const a=t.slice().sort((a,b)=>a-b)
 return {n:t.length,median:a[Math.floor(a.length/2)],p95:a[Math.ceil(a.length*.95)-1],min:a[0],max:a.at(-1)}
}
try{
 const first=world.render({phase:.17,refreshShadow:'eligible'})
 assert.equal(first,true)
 run('always',-2,true);run('eligible',-2,true)
 console.log('Readback matched',log.checks.length,'poses')
 for(let i=-1;i<9;i++){
   for(const method of i%2?['eligible','always']:['always','eligible'])run(method,i)
 }
 for(const [k,v] of Object.entries(log.times)){
   const ticks=v.flatMap(a=>a.samples)
   const of=groups=>quant(ticks.filter(t=>groups.includes(t.id)).map(t=>t.ms))
   log.stats[k]={batch:quant(v.map(t=>t.total)),all:quant(ticks.map(t=>t.ms)),
     orbit:of(['still','orbit']),moving:of(['rising','gears','relay']),dark:of(['shadow'])}
 }
 mkdirSync('work/experiments',{recursive:true})
 writeFileSync('work/experiments/'+(held?'shadow-held':'shadow')+'.json',JSON.stringify(log))
 console.log('Refreshed',log.checks.filter(c=>c.rendered).length,'/',frames.length,JSON.stringify(log.stats))
}finally{world.release()}
