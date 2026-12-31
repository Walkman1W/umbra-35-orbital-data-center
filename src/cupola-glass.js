import * as T from 'three'
import {bound} from './flight.js'

const silver='#e5f4ff',grey='#97a9b8',teal='#82e6d8',honey='#ffb455'
export const dims=[[512,350],[1024,316],[512,350]]
export function instrument(ctx,id,state){
 const {power,work,energy,capacity,heat,limit,progress,time,line,span,light,tx}=state
 const c=ctx,[w,h]=dims[id]
 c.save()
 const night=c.createLinearGradient(0,0,w,h)
 night.addColorStop(0,'#10171e');night.addColorStop(.4,'#0a131a');night.addColorStop(1,'#070b12')
 c.fillStyle=night;c.fillRect(0,0,w,h)
 function label(x,y,text,size=21,color=grey,align='left'){
    c.fillStyle=color;c.textAlign=align;c.font='bold '+size+'px Consolas, monospace'
    c.fillText(text,x,y)
 }
 function rule(x,y,a,b,color='#41515c',l=1){
    c.strokeStyle=color;c.lineWidth=l;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()
 }
 function meter(x,y,width,height,n,v,color){
    c.strokeStyle=color;c.lineWidth=1.56;c.strokeRect(x,y,width,height)
    const space=(width-11)/n
    c.fillStyle=color
    for(let i=0;i<n;i++){
      const f=bound(n*v-i)
      if(f>0)c.fillRect(x+7+space*i,y+5,(space-3.6)*f,height-10)
    }
 }
 if(id===0){
    const info=[['AUX',energy/capacity,energy.toFixed(1)+' Wh'],['PV',power/36,power.toFixed(1)+' kW'],
                ['HEAT',heat/limit,Math.round(heat)+' kJ']]
    for(let i=0;i<3;i++){
       const [k,u,v]=info[i],y=46+i*94
       const paint=i===2&&u>.69?'#ff8051':teal
       label(52,y,k,21,grey)
       label(w-50,y,v,25,paint,'right')
       meter(52,y+14,w-103,38,26,u,paint)
    }
    rule(52,307,w-51,307)
    label(52,334,'DC  /  '+(state.mode===1?'36':'46')+' Wh',18)
    label(w-52,334,'BUS · 0'+(1+state.mode),18,silver,'right')
 }else if(id===2){
    label(49,59,state.unit,26,grey)
    label(w-55,59,Math.round(progress*100)+'%',32,honey,'right')
    rule(49,83,w-49,83)
    label(48,134,line,39,silver)
    meter(49,159,414,58,16,progress,honey)
    label(49,270,'IT '+Math.round(work)+' kW',25,honey)
    label(w-50,270,('TX '+(tx||0).toFixed(1)+' s'),25,honey,'right')
    rule(49,294,w-49,294)
    for(let j=0;j<3;j++){
       c.fillStyle=state.ready>j?teal:'#42484b';c.fillRect(49+34*j,312,25,9)
    }
    label(w-50,326,'RETURN',21,grey,'right')
 }else{
    const r=936,ox=w/2,oy=1122,theta=.479
    const arc=(radius,from,to,color,width)=>{
       c.strokeStyle=color;c.lineWidth=width
       c.beginPath();c.arc(ox,oy,radius,from-Math.PI/2,to-Math.PI/2);c.stroke()
    }
    const sky=c.createRadialGradient(ox,oy,r-180,ox,oy,r+109)
    for(const [v,color] of [[0,'#060e1b'],[.49,'#122641'],[.61,'#266ab0'],[.631,'#bedfff'],[.65,'#32629b'],[.79,'#17283e'],[1,'#17203400']])
       sky.addColorStop(v,color)
    c.fillStyle=sky;c.fillRect(0,0,w,h)
    arc(r+2,-.56,.56,'#72beff88',2)
    const path=r+94
    arc(path,-theta,theta,'#597584',3)
    const a=theta*(span*2-1)
    arc(path,-theta,a,silver,2.8)
    for(let i=-12;i<=12;i++){
       const angle=i*theta/12,big=i%6===0
       const d=big?18:9
       rule(ox+(path+d)*Math.sin(angle),oy-(path+d)*Math.cos(angle),ox+(path+5)*Math.sin(angle),
            oy-(path+5)*Math.cos(angle),big?'#d5e3ee':'#5c7993',big?2:1)
    }
    for(const [b,radius,color] of [[-theta*.62,6,silver],[.12*theta,6,honey],[theta*.62,6,silver],[a,13,silver]]){
       const x=ox+path*Math.sin(b),y=oy-path*Math.cos(b)
       c.fillStyle=color;c.beginPath();c.arc(x,y,radius,0,2*Math.PI);c.fill()
    }
    label(50,47,state.sector+'  /  35',22,grey)
    label(w-48,47,'SUN  '+(100*light).toFixed(0)+'%',22,light>.11?honey:silver,'right')
    label(ox,46,'T '+(time<0?'−':'+')+Math.abs(time).toFixed(1)+' s',25,silver,'center')
    label(53,277,'427 KM',19)
    label(w-54,277,'90 MIN',19,grey,'right')
 }
 c.restore()
}
// Production uses an HTML canvas, the pbuffer uses the same graphics
// rasterised into an explicit pixel texture. Both are updated only on
// a 10 Hz telemetry change or an in-cabin input.
export function glass(id,make){
 const [w,h]=dims[id]
 const canvas=make?make(w,h):document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const ctx=canvas.getContext('2d')
 const data=make?new Uint8Array(w*h*4):null
 const map=make?new T.DataTexture(data,w,h):new T.CanvasTexture(canvas)
 map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=2
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true
 const material=new T.MeshBasicMaterial({map,color:0xffffff})
 function update(s){
    instrument(ctx,id,s)
    if(data)data.set(ctx.getImageData(0,0,w,h).data)
    map.needsUpdate=true
 }
 return {material,update}
}
