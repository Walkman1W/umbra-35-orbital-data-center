// UMBRA 35 / roll-out photovoltaic wing. Local +X points outboard, +Y
// is the cell normal. WebGL uses a +Z rotation axis, Blender uses -Y.
// The illustrative effective thickness includes the cell backing and tapes.
export const span=18.2,rootLead=.94,coreRadius=.188,thickness=.00443
export const fullRadius=Math.sqrt(coreRadius**2+thickness*span/Math.PI)
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x))
export function rollState(x){
 const s=Number.isFinite(x)?clamp(x,0,span):0
 const radius=Math.sqrt(coreRadius*coreRadius+(span-s)*thickness/Math.PI)
 // Integrating dθ = ds/R. Use a sum of radii rather than a subtraction
 // of two very similar terms just after releasing the stowed wing.
 const angle=2*s/(fullRadius+radius)
 return {s,f:s/span,radius,angle,x:rootLead+s,y:-radius,turns:angle/(2*Math.PI)}
}
// The slit tape rolls flat, and stores elastic energy, then returns to
// a near circular section on release. Brake torque opposes drum rotation.
export const gears=[0,.43,1.28,2.72,6.4] // N m s / rad
const drag=28,mass=23
export const stepHz=120
export const assignments=[
 {cap:.21,deadline:50,par:41,limits:[[5.5,7.4,.45],[14,15.4,.38]]},
 {cap:.163,deadline:46,par:40,limits:[[3.7,5.4,.34],[9.7,11.2,.44],[14.6,15.6,.3]]}
]
export function tension(x,m){
 // A stiffer stow pack releases two finite patches of higher tension.
 return 23.6-4.6*x/span+(m?4.5*Math.exp(-((x-4.4)**2)/3)+5*Math.exp(-((x-14)**2)/5):0)
}
export function payout(mode=0){
 return {mode:mode===1?1:0,x:0,v:0,lever:0,steps:0,time:0,hold:0,go:false,loss:0,peak:0,braking:0,
   released:0,drag:0,orders:[],notice:'',stars:0}
}
export function brake(a,g){
 if(!Number.isInteger(g)||g<0||g>=gears.length||a.lever===g||a.notice)return false
 a.lever=g
 if(a.orders.at(-1)?.[0]===a.steps)a.orders.pop()
 if((a.orders.at(-1)?.[1]??0)!==g)a.orders.push([a.steps,g])
 return true
}
export function gauge(a){
 const plan=assignments[a.mode]
 const state=rollState(a.x)
 const omega=a.v/state.radius,force=tension(a.x,a.mode)
 const target=plan.limits.find(t=>a.x<t[1])
 const inZone=!!target&&a.x>=target[0]
 const limit=inZone?target[2]:a.x>=span-.0001?plan.cap:Infinity
 const power=gears[a.lever]*omega*omega
 return {...state,force,omega,power,target,inZone,limit,plan}
}
function advance(a){
 const plan=assignments[a.mode]
 // Implicit midpoint for a speed-proportional rolling brake. Freeze the
 // coefficients at a predicted midspan and solve the end event inside
 // the final step. Work is computed at that same midpoint.
 const initial=a.v
 let dt=1/stepHz
 const mid=Math.min(span,a.x+initial*.5*dt)
 const drive=tension(mid,a.mode)
 const c=gears[a.lever]/(coreRadius*coreRadius+(span-mid)*thickness/Math.PI)
 const b=c+drag
 let v=(initial+.5*dt*drive/mass)/(1+.5*dt*b/mass)
 const finish=a.x+v*dt>=span
 if(finish){
    const gap=span-a.x
    // .5 F t² + (m v0 - .5 c Δx)t - m Δx = 0
    const k=mass*initial-.5*b*gap
    dt=2*mass*gap/(k+Math.sqrt(k*k+2*mass*drive*gap))
    v=(initial+.5*dt*drive/mass)/(1+.5*dt*b/mass)
 }
 const dx=finish?span-a.x:v*dt
 a.time+=dt
 for(const [start,end,max] of plan.limits){
    const dist=Math.max(0,Math.min(end,a.x+dx)-Math.max(start,a.x))
    // Excess line speed while the release passes a vulnerable joint.
    if(dist>0)a.loss+=dist*Math.max(0,v/max-1)
 }
 a.released+=dx*drive
 a.braking+=dx*v*c
 a.drag+=dx*v*drag
 a.x=finish?span:a.x+dx
 a.v=2*v-initial
 a.peak=Math.max(a.v,a.peak)
 a.steps++
 if(finish||a.steps>=plan.deadline*stepHz){
    a.go=false;a.hold=0
    if(!finish)a.notice='late'
    else if(a.v>plan.cap)a.notice='fast'
    else if(a.loss>.84)a.notice='strain'
    else{
      a.notice='pass'
      a.stars=1+Number(a.loss<=.38&&a.time<=plan.par+4)+Number(a.loss<=.13&&a.time<=plan.par)
    }
 }
}
export function pay(a,dt){
 if(!a.go||a.notice||!(dt>0)||!Number.isFinite(dt))return
 a.hold+=dt
 while(a.hold+1e-8>=1/stepHz&&!a.notice){a.hold-=1/stepHz;advance(a)}
 if(Math.abs(a.hold)<1e-8)a.hold=0
}
export function playRoll(mode,orders,end=assignments[mode]?.deadline*stepHz){
 if(!Number.isInteger(mode)||!assignments[mode]||!Number.isInteger(end)||end<0||end>assignments[mode].deadline*stepHz||
    !Array.isArray(orders)||orders.length>stepHz*assignments[mode].deadline)return null
 const a=payout(mode)
 a.go=true
 let last=-1
 for(const cmd of orders){
   if(!Array.isArray(cmd)||cmd.length!==2)return null
   const [at,g]=cmd
   if(!Number.isInteger(at)||at<=last||at>=stepHz*assignments[mode].deadline||!Number.isInteger(g)||g<0||g>=gears.length)return null
   if(at<=end){
     pay(a,(at-a.steps)/stepHz)
     if(a.notice)return null
     brake(a,g)
   }
   last=at
 }
 pay(a,(end-a.steps)/stepHz)
 a.go=false
 return a
}

export function advice(a){
 const {target}=gauge(a)
 if(!target)return span-a.x<.588?4:0
 if(a.x+.683<target[0])return 0
 return target[2]>=.43?2:3
}
export function recorded(a){
 return {play:a.orders.map(row=>[...row]),time:a.time,stars:a.stars,loss:a.loss}
}
export function restorePayouts(data){
 return [0,1].map(m=>{
    const a=data?.[m]&&playRoll(m,data[m].play)
    return a?.notice==='pass'?recorded(a):null
 })
}
