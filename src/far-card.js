import {sites} from './flight.js'
import {gear,names,voyages,marks} from './far-power.js'
import {sequence,receiptKeys,waypoints} from './far-route.js'
import {pad} from './glyph.js'

export function flightCard(r,t,frame,canvas,lang='zh'){
 const q=r.summary,v=voyages[r.m]
 const tall=frame.width<frame.height
 const w=canvas.width=tall?1560:2400,h=canvas.height=tall?2230:1660
 const ctx=canvas.getContext('2d')
 const ink='#e7f3f6',muted='#96adbf',dim='#658097',line='#274053',gold='#ffb572',cyan='#96eddf'
 const rect=(x,y,c,d,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,c,d)}
 function text(s,x,y,size,color=ink,end='left',mono=false,bold=false,width){
    ctx.font=(bold?'700':'500')+' '+size+'px '+(mono?'Plex, Consolas':'Space, Arial')+', "Microsoft YaHei UI", sans-serif'
    ctx.textAlign=end;ctx.fillStyle=color
    if(width)ctx.fillText(s,x,y,width)
    else ctx.fillText(s,x,y)
 }
 const mono=(s,x,y,n=25,c=muted,end='left')=>text(s,x,y,n,c,end,true)
 const edge=tall?64:110,divider=h-568
 rect(0,0,w,h,'#07121d')
 const ratio=Math.max(w/frame.width,(divider-40)/frame.height)
 const dw=frame.width*ratio,dh=frame.height*ratio
 ctx.drawImage(frame,(w-dw)/2,(divider-dh)*.48,dw,dh)
 const fade=ctx.createLinearGradient(0,0,0,divider)
 for(const [p,c] of [[0,'#02070ed6'],[.18,'#03080e00'],[.54,'#06101b00'],[.93,'#07121de3'],[1,'#07121d']])fade.addColorStop(p,c)
 rect(0,0,w,divider,fade);rect(0,divider,w,h-divider,'#07121d')
 rect(edge,70,44,6,gold)
 mono('U M B R A   3 5     /     F A R   S H O R E',edge+80,84,29,ink)
 mono('LEO   /   '+v.id+'   /   REV 001',w-edge,84,29,ink,'right')
 mono('FS '+pad(r.m+1)+'   /   FIRST RETURN',edge,divider-182,28,gold)
 text(t(...v.name),edge,divider-48,108,ink,'left',false,true,w*.55)
 text(r.path.map(i=>sites[i][0]).join('  ›  '),w-edge,divider-56,48,cyan,'right')
 rect(edge,divider,w-2*edge,2,line)
 const stats=[[t('计算交付','COMPUTE'),q.work.toFixed(1)+' kWh'],[t('电池余量','RESERVE +'),q.buffer.toFixed(1)+' kWh'],
    [t('热缓冲峰值','HOT STORE'),q.storage.toFixed(1)+' kWh'],[t('母线峰值','BUS PEAK'),(q.peak*100).toFixed(1)+'%'],[t('航程评分','FLIGHT SCORE'),q.score+' / 27']]
 const span=(w-2*edge)/5
 for(const [i,[label,val]] of stats.entries()){
    const x=edge+i*span
    mono(label,x,divider+61,25,muted)
    text(val,x,divider+125,tall?43:54,i===4?gold:ink)
 }
 const y=divider+184
 rect(edge,y,w-2*edge,2,line)
 const start=edge+span*2
 mono(t(...names[r.pack])+'  /  BAY '+pad(r.bay+1),edge,y+54,26,gold)
 const dx=(span*2-67)/7
 for(const [j,b] of r.plan.entries()){
    const x=edge+dx*j
    rect(x,y+84,dx-8,91,'#162a39')
    mono(['·','IT','DC'][b&3],x+(dx-8)/2,y+122,24,ink,'center')
    gear.forEach((bit,k)=>rect(x+5+k*(dx-16)/3,y+145,(dx-22)/3,14,b&bit?[gold,cyan,'#c7dff4'][k]:line))
 }
 mono('00          25           55        90  min',start,y+54,tall?17:24)
 for(const [i,l] of r.levels.entries()){
    const x=start+(span*1.55-38)*marks[i]/90
    const d=(span*1.55-38)*(marks[i+1]-marks[i])/90
    rect(x,y+84,d-6,91,'#142838')
    rect(x,y+175-l*18,d-6,l*18,i<2?gold:cyan)
    mono(l*20+'%',x+d*.5-3,y+211,tall?16:21,ink,'center')
 }
 for(const [i,k] of receiptKeys.entries()){
    const x=edge+span*3.62+(i%3)*span*.475
    const a=y+50+Math.floor(i/3)*72
    text(t(...waypoints[sequence.indexOf(k)]),x,a,tall?18:21,muted,'left',false,false,span*.42)
    for(let j=0;j<3;j++)rect(x+j*25,a+14,17,9,j<q.marks[k]?gold:line)
 }
 rect(edge,h-101,w-2*edge,1,line)
 mono('55 LIGHT   /   35 DARK   ·   ORBITAL ENGINEERING',edge,h-46,tall?21:24,dim)
 mono('FLIGHT SIMULATION    /    U35',w-edge,h-46,tall?21:24,dim,'right')
 return canvas
}
export async function downloadCard(p,u,r,t,scene){
 const f=u.fr
 if(!scene||f.downloading)return
 const canvas=document.createElement('canvas'),old=f.clean
 f.downloading=true
 try{
    f.clean=true;scene.fit(true)
    const source=scene.contactPlate(frame=>flightCard(r,t,frame,canvas,p.lang))
    if(!source)throw Error('Missing viewport')
 }finally{
    f.clean=old;scene.fit(true);f.downloading=false
 }
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
 if(!blob)throw Error('Missing PNG')
 const link=document.createElement('a'),url=URL.createObjectURL(blob)
 link.href=url;link.download='UMBRA-35-Far-Shore-'+pad(r.m+1)+'.png'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(url),45000)
}
