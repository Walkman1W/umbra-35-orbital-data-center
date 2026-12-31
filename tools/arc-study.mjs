import {beam,steps,epochTime,speedOfLight,cant,epoch,bedX,bearingHeight,carrier,frameBasis} from '../src/cross-track.js'
import {passes,path,nd,horizon,site} from '../src/passes.js'
import {radius,orbiter} from '../src/survey.js'
import {rad} from '../src/flight.js'
import assert from 'node:assert/strict'
const diff=(x,y)=>x.map((v,i)=>v-y[i])
const dist=(a,b)=>Math.hypot(...diff(a,b))
const peaks={dt:0,metres:0,plane:0,speed:0,closest:1e8,local:1e8}
let n=0
const modes=[]
for(const [mode,tracks] of passes.entries()){
 const modeRows=[]
 for(const [i,o] of tracks.entries()){
   const extrema=Object.fromEntries(['pitch','yaw','range','clearance','delay','delta'].map(k=>[k,[Infinity,-Infinity]]))
   const samples=[]
   let before=null
   for(let f=epochTime(mode,0)*40;f<=epochTime(mode,steps[mode])*40;f++){
      const t=f/40
      const {y,z}=frameBasis(t)
      const a=epoch+t*nd+cant
      for(let h=0;h<2;h++){
        const p=beam(mode,i,t,h)
        for(const [k,q] of Object.entries(extrema)){
          const v=p[k]*(['pitch','yaw','delta'].includes(k)?1/rad:1)
          q[0]=Math.min(v,q[0]);q[1]=Math.max(v,q[1])
        }
        const at=t+p.delay
        const origin=[(h?1:-1)*bedX/1000,y+Math.cos(a)*bearingHeight/1000,z+Math.sin(a)*bearingHeight/1000]
        const right=Math.sin(p.yaw)*Math.cos(p.pitch),rayY=-Math.sin(p.pitch),rayZ=Math.cos(p.yaw)*Math.cos(p.pitch)
        const dir=[right,Math.cos(a)*rayY-Math.sin(a)*rayZ,Math.sin(a)*rayY+Math.cos(a)*rayZ]
        const size=speedOfLight*p.delay
        const end=origin.map((v,j)=>v+size*dir[j])
        const q=path(o,at)
        const real=horizon(q.x,q.y+site,q.z,-at)
        const clock=dist(real,origin)/speedOfLight
        const d=dist(real,end)*1e3
        const r0=dist(real,origin)
        const x=(origin.reduce((s,r)=>s+r*r,0)+r0*r0-orbiter*orbiter)/(2*r0)
        const reach=Math.sqrt(origin.reduce((s,r)=>s+r*r,0)-x*x)
        peaks.metres=Math.max(peaks.metres,d)
        peaks.dt=Math.max(peaks.dt,Math.abs(clock-p.delay))
        peaks.plane=Math.max(peaks.plane,Math.abs(reach-radius-p.clearance))
        if(!h){
          if(before)peaks.speed=Math.max(peaks.speed,40*Math.hypot(p.yaw-before.yaw,p.pitch-before.pitch)/rad)
          if(f%480===-240)samples.push(Math.round(p.range))
          before=p
        }
        n++
      }
   }
   modeRows.push({name:o.id,extrema,samples})
   console.error(o.id,Object.values(extrema).map(r=>r.map(x=>+x.toFixed(3)).join('/')).join(' '),samples.join(' '))
 }
 for(let f=epochTime(mode,0)*10;f<=tracks.at(-1).close*10;f++){
   const {y,z}=frameBasis(f/10)
   const pos=tracks.map(o=>carrier(o,f/10))
   for(const [i,p] of pos.entries()){
     peaks.local=Math.min(peaks.local,dist(p,[0,y,z]))
     for(const q of pos.slice(i+1))peaks.closest=Math.min(peaks.closest,dist(p,q))
   }
 }
 modes.push(modeRows)
}
console.error(n,peaks)
console.log(JSON.stringify({n,peaks,modes},null,2))
assert.ok(peaks.dt<1e-11&&peaks.metres<1e-4&&peaks.plane<1e-7&&peaks.closest>.2&&peaks.local>1)
