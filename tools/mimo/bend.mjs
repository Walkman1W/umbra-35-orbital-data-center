import {mimoPose,mimoState,mimoSpec,spine} from '../../src/mimo-pose.js'
import {mote,targets,commandMote,flyMote} from '../../src/mote.js'
import {performance} from 'node:perf_hooks'
// Endpoints, root/wrist bearings and the tightest adjacent collar pair.
export function inspect(make=mimoPose,frames=75,report=true,reference=false) {
 const worst={},rad=180/Math.PI
 const watch=(k,w,at)=>{if(!worst[k]||w>worst[k][0])worst[k]=[w,at]}
 let stamp=performance.now()
 for(let i=0;i<=frames;i++)for(let count=0;count<3;count++) {
  const action=6.65*i/frames
  const {s,h}=targets[count],a=Object.assign(mote(),{s,h,count})
  commandMote(a,'launch');commandMote(a,'grip');flyMote(a,action)
  const {paths}=make(mimoState(a))
  for(let h=0;h<4;h++){
   const {curve,length,points:p,axis,normal}=paths[h]
   const at=[h,action.toFixed(3),count]
   if(reference){
    const {points}=spine(curve,mimoSpec.segments,560)
    for(let i=0;i<points.length;i++)watch('errorMm',points[i].distanceTo(p[i])*1000,[i,...at])
   }
   watch('length',length,at);watch('short',-length,at)
   let prev=axis,prevLen=length/mimoSpec.segments
   for(let j=1;j<=p.length;j++) {
    const d=j===p.length?normal:p[j].clone().sub(p[j-1])
    const a=prev.angleTo(d)
    const l=d.length()
    if(j===1||j===p.length)watch('bearing',a*rad,[j,...at])
    else {
     watch(h<2?'toolBend':'baseBend',a*rad,[j,...at])
     watch('intrusionMm',1000*(.040*Math.tan(.5*a)-Math.min(l,prevLen)*.297),[j,...at])
    }
    prev=d;prevLen=l
   }
  }
 }
 if(report)console.log(((performance.now()-stamp)/(3+3*frames)).toFixed(3),JSON.stringify(Object.fromEntries(Object.entries(worst).map(([k,[v,t]])=>[k,[+v.toFixed(3),...t]]))))
 return worst
}
if(typeof process!=='undefined'&&process.argv[1]?.endsWith('bend.mjs'))inspect(mimoPose,343,true,true)
