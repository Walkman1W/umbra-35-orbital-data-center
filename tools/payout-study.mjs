import {pathToFileURL} from 'node:url'
import {payout,pay,stepHz,span,brake,rollState} from '../src/blanket.js'
export const controls=[[[7,2],[12,0],[21,3],[29,0],[32.5,4]],[[4,3],[12,0],[17,2],[22,0],[26,3],[30,0],[33.5,4]]].map(p=>p.map(([s,k])=>[s*stepHz,k]))

// Independent RK4 integration. All constants below are expressed as rates
// in the linear coordinate, with a separate rotational brake derivation.
function refForce(x,v,k,m){
 const r2=.035344+(.00443/Math.PI)*(18.2-x)
 const torque=[0,.43,1.28,2.72,6.4][k]*v/Math.sqrt(r2)
 const drive=23.6-.25274725274725274*x+(m===0?0:
    4.5/Math.exp((x-4.4)**2/3)+5/Math.exp((x-14)**2/5))
 return (drive-torque/Math.sqrt(r2)-28*v)/23
}
function evolve(s,k,m,h){
 const {x,v}=s
 const a=refForce(x,v,k,m),p=v+a*h/2
 const b=refForce(x+v*h/2,p,k,m),q=v+b*h/2
 const c=refForce(x+p*h/2,q,k,m),r=v+c*h
 const d=refForce(x+q*h,r,k,m)
 s.x+=h*(v+2*p+2*q+r)/6
 s.v+=h*(a+2*b+2*c+d)/6
}
export function calibrate(seed=731,runs=28){
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 let dx=0,dv=0,de=0,points=0,error=0
 const summary=[]
 for(let mode=0;mode<=1;mode++){
   const list=[controls[mode],...[0,1,2,3,4].map(k=>[[0,k]])]
   for(let i=0;i<runs;i++){
     const set=[]
     for(let t=0;t<6000;t+=Math.floor(rand()*270)+7)set.push([t,Math.floor(rand()*5)])
     list.push(set)
   }
   for(const [j,plan] of list.entries()){
     const a=payout(mode);a.go=true
     const b={x:0,v:0}
     let head=0
     while(!a.notice){
       if(plan[head]?.[0]===a.steps)brake(a,plan[head++][1])
       const k=a.lever
       pay(a,1/120)
       const diff=a.released-(a.braking+a.drag+.5*23*a.v*a.v)
       de=Math.max(de,Math.abs(diff))
       if(!a.notice){
         for(let t=0;t<5;t++)evolve(b,k,mode,1/600)
         dx=Math.max(dx,Math.abs(a.x-b.x))
         dv=Math.max(dv,Math.abs(a.v-b.v))
         points++
       }
     }
     if(j<=5)summary.push({mode,gear:j?j-1:'control',time:a.time,travel:a.x,endSpeed:a.v,slip:a.loss,status:a.notice,stars:a.stars})
   }
 }
 const begin=rollState(0)
 // Independently integrate R(θ) dθ over the tested length.
 for(let i=0;i<=512;i++){
    const v=span*i/512
    const r=rollState(v)
    let released=0
    for(let t=0;t<613;t++)released+=(begin.radius-r.angle*(t+.5)/613*.00443/(2*Math.PI))*r.angle/613
    error=Math.max(error,Math.abs(released-v))
 }
 return {points,position:dx,speed:dv,energy:de,material:error,summary}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 console.log(JSON.stringify({primary:calibrate(731,28),held:calibrate(237,12)},null,2))
}
