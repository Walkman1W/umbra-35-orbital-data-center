// Optional approach assistance for the standard lesson. Commands are
// issued via the same quantised jets and recorded as normal burns.
// Braking stops in the window. Only the pilot may request capture.
import {approachGuide,burn,commandMote,flyMote,acceleration,targets} from './mote.js'
import {recordControl} from './recorder.js'

const eps=1e-8
const axes=['s','h']
const signKeys={s:['left','right'],h:['down','up']}
const brakeTime=a=>Math.max(Math.abs(a.vs)/acceleration.s,Math.abs(a.vh)/acceleration.h)
const velocity=(axis,n)=>n*(burn[axis]/3)
const time=(axis,d,n)=>d/velocity(axis,n)-velocity(axis,n)/(2*acceleration[axis])
// Choose exact signed thirds. The first axis coasts while the other
// waits to fire. Both share a brake edge, independent of display cadence.
export function approachPlan(a){
 if(a.stage!=='flight'||a.mode!==0||a.vs||a.vh||!targets[a.count])return null
 const dest=targets[a.count],legs=[]
 let end=0
 for(const axis of axes){
    const diff=dest[axis]-a[axis],d=Math.abs(diff)
    if(d<(axis==='s'?.084:.048))continue
    const limit=axis==='s'?9:8
    let n=limit
    while(n>1&&time(axis,d,n)<.21)n--
    const span=Math.max(0,time(axis,d,n))
    legs.push({d,axis,n,span,key:signKeys[axis][+(diff>0)]})
    end=Math.max(end,span)
 }
 if(!legs.length)return null
 const plan=[]
 for(const leg of legs){
    const {axis,key,d}=leg
    let n=leg.n
    while(n>1&&time(axis,d,n-1)<=end+eps)n--
    const at=a.elapsed+Math.max(0,end-time(axis,d,n))
    // Keep thirds separate so a recording never needs new opcodes.
    for(let j=0;j<n;j++)plan.push([at,key])
 }
 plan.sort(([a],[b])=>a-b)
 plan.push([a.elapsed+end,'brake'])
 return plan
}
function fire(a,key){
 const trimmed=a.fine
 a.fine=true
 if(commandMote(a,key))recordControl(a,key)
 a.fine=trimmed
}
export function guide(a){
 if(!a||a.mode||a.stage!=='flight'||!a.go)return false
 if(a.guide){a.guide=null;return 'manual'}
 if(approachGuide(a).ready)return false
 if(a.vs||a.vh){
    if(!a.brake)fire(a,'brake')
    a.guide=[[a.elapsed+brakeTime(a),'plan']]
 }else a.guide=approachPlan(a)
 return a.guide?'guide':false
}
export function advancePilot(a,real){
 if(!a?.go||!Number.isFinite(real)||real<=0)return ''
 if(!a.guide)return flyMote(a,real)
 const rate=a.slow?.4:1
 const target=a.elapsed+real*rate
 let event=''
 while(a.guide?.length&&a.guide[0][0]<=target+eps&&a.go){
    const [at,key]=a.guide.shift()
    if(at>a.elapsed)event=flyMote(a,(at-a.elapsed)/rate)||event
    if(!a.go||a.stage!=='flight'){a.guide=null;break}
    if(key==='plan'){
       a.guide=approachGuide(a).ready?null:approachPlan(a)
    }else{
       fire(a,key)
       event=key==='brake'?'hold':'pilot'
       if(!a.guide.length)a.guide=null
    }
 }
 if(a.go&&target>a.elapsed)event=flyMote(a,(target-a.elapsed)/rate)||event
 if(!a.go)a.guide=null
 return event
}
