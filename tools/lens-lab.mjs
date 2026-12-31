// Match high-level landmarks from the art board with a single perspective
// camera. There is no screen-space distortion or model rescaling.
import {mkdirSync, writeFileSync} from 'node:fs'
import {rad} from '../src/flight.js'
const ratio=16/9,base=[22.53,8.76,21.51,4.95,-2.5,-12,35.26,9.94,-3.49]
const keys=['ring','width','height','stern','mast','port tail','first cell','seventh cell','first fin','last fin','rack cap','outer edge','foil reflections','cell slope','panel width']
export function grade(a){
  const [x,y,z,tx,ty,tz,fov,right,left]=a
  const yaw=Math.atan2(x-tx,z-tz),pitch=Math.atan2(y-ty,Math.hypot(x-tx,z-tz))
  const si=Math.sin(yaw),co=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch)
  const f=.5/Math.tan(fov*rad*.5)
  function xy(X,Y,Z){
    const side=co*(X-x)-si*(Z-z)
    const range=si*(x-X)+co*(z-Z)
    const depth=cp*range+sp*(y-Y)
    return [.5+f*side/(ratio*depth),.5-f*((Y-y)*cp+sp*range)/depth]
  }
  const array=(i,s,ext=18.42,delta=0)=>{
    const a=(s===1?right:left)*rad
    return xy(s*(4.97+ext*Math.cos(a)),-.82+s*ext*Math.sin(a),-7.04-7.48*i+delta)
  }
  const samples=Array.from({length:32},(_,i)=>xy(5.85*Math.cos(i/16*Math.PI),5.85*Math.sin(i/16*Math.PI),.3))
  const x1=Math.min(...samples.map(p=>p[0])),x2=Math.max(...samples.map(p=>p[0]))
  const y1=Math.min(...samples.map(p=>p[1])),y2=Math.max(...samples.map(p=>p[1]))
  const aft=xy(0,.2,-60)
  const head=array(0,1),end=array(6,1)
  const all=Array.from({length:7},(_,i)=>[-3.07,3.07].map(d=>array(i,1,18.42,d))).flat()
  const inner=array(0,1,.06)
  const center=[(x1+x2)/2,(y1+y2)/2]
  const landmarks=[
    [center,[.221,.523],3.25],
    [[x2-x1],[.361],2.32],[[y2-y1],[.687],1.8],
    [aft,[.891,.088],2.52],
    [xy(0,6.26,-55.23),[.838,.053],1.4],
    [array(6,-1),[.32,.082],.62],
    [head,[.945,.484],1.73],
    [end,[.982,.21],1.31],
    [xy(4.14,-8,-7.04),[.455,.684],.96],
    [xy(4.14,-8,-44.44),[.687,.44],.89],
    [xy(3.12,3.24,-9.4),[.425,.231],.95],
    [[Math.max(...all.map(p=>p[0]))],[.988],2.31],
    [array(3,1,13),[.811,.323],.44],
    [[head[1]-inner[1]],[.124],1.12],
    [[array(0,1,18.42,3.06)[1]-array(0,1,18.42,-3.06)[1]],[.083],.87]
  ]
  const crop=(lo,v,hi)=>Math.max(0,lo-v,v-hi)
  const clamp=80*crop(.017,x1,.11)**2+8*crop(.073,y1,.221)**2+
    1600*crop(.03,landmarks[4][0][1],.12)**2+2400*crop(.939,landmarks[11][0][0],.991)**2+
    80*crop(.79,y2,.902)**2+1600*crop(.16,Math.max(...all.map(p=>p[1])),.553)**2
  const score=landmarks.reduce((sum,[actual,target,weight])=>sum+actual.reduce((t,n,i)=>t+((n-target[i])*weight)**2,0),clamp)
  return {score,landmarks:Object.fromEntries(landmarks.map(([v],i)=>[keys[i],v.map(x=>+x.toFixed(4))]))}
}
const sets={
  'broad':[[14,29],[6,18],[12,27],[1.1,10],[-5,1],[-15,-9],[31,44],[-4.8,13],[-22,-3]],
  'long':[[18,36],[5,18],[17,41],[1.1,11],[-8,1],[-17,-9],[22,29],[1.3,13],[-24,-4]]
}
export function fit(bounds){
  const pin=(x,i)=>Math.max(bounds[i][0],Math.min(bounds[i][1],x))
  let a=base.map(pin),best=grade(a)
  for(const step of [1,.12,.018]){
    for(let iter=0;iter<240;iter++){
      const before=best.score
      for(let i=0;i<a.length;i++)for(let j=i;j<a.length;j++){
        for(const u of [-step,step])for(const v of j===i?[0]:[-step,0,step]){
          const b=a.slice()
          b[i]=pin(a[i]+u,i);b[j]=pin(b[j]+v,j)
          const hit=grade(b)
          if(hit.score<best.score-1e-9){a=b;best=hit}
        }
      }
      if(before-best.score<1e-9)break
    }
  }
  const config=a.map(v=>+v.toFixed(3))
  return {config,...grade(config)}
}
const result={base:{config:base,...grade(base)}}
for(const [name,set] of Object.entries(sets))result[name]=fit(set)
mkdirSync('work/experiments',{recursive:true})
writeFileSync('work/experiments/lens.json',JSON.stringify(result,null,2))
console.log(JSON.stringify(result))
