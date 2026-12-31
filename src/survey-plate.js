import {marks,jobs,Hz,delivery} from './survey.js'
import {pad} from './glyph.js'

// A printable telemetry sheet, drawn from verified shot history. The
// background is the same fictional coast plate used by the HUD.
export const size=[2560,1600]
export function plotSurvey(card,photo,s,t){
 if(!s?.ended||!photo)throw new Error('Missing downlink')
 const [w,h]=size
 card.width=w;card.height=h
 const x=card.getContext('2d')
 const job=jobs[s.mode],log=delivery(s)
 const chalk='#eaf4fb',amber='#ffc088',sea='#9ef7df',gray='#98b2c7'
 const line=(x0,y0,x1,y1,c,width=1)=>{
    x.strokeStyle=c;x.lineWidth=width;x.beginPath()
    x.moveTo(x0,y0);x.lineTo(x1,y1);x.stroke()
 }
 const label=(text,left,top,scale=26,color=chalk,align='left',mono=false)=>{
    x.font=(mono?'500 ':'bold ')+scale+'px '+(mono?'Plex, Consolas':'Space')+', "Microsoft YaHei UI", sans-serif'
    x.textAlign=align;x.fillStyle=color;x.fillText(text,left,top)
 }
 const box=(l,b,d,e,c)=>{x.fillStyle=c;x.fillRect(l,b,d,e)}
 const field=[80,227,1744,981]
 const [a,b,dx,dy]=field
 box(0,0,w,h,'#07121c')
 label('U M B R A   3 5',80,97,52)
 label('T I D E   /   0'+(s.mode+1)+'     '+job.id,82,166,29,amber,'left',true)
 label(t('澜湾  /  过境记录','LAN BAY   /   PASS REPORT'),w-80,99,48,chalk,'right')
 label(t('虚构地点    ·    轨道测绘演练','FICTIONAL COAST    /    SIMULATED SURVEY'),w-80,167,24,gray,'right',true)
 x.drawImage(photo,...field)
 box(...field,'rgba(0,17,37,.55)')
 for(let k=0;k<=8;k++){
   line(a+dx*k/8,b,a+dx*k/8,b+dy,'#d0faff52')
   line(a,b+dy*k/8,a+dx,b+dy*k/8,'#d0faff52')
 }
 for(const [i] of job.rows){
   const [u,v,zh,en]=marks[i]
   const ready=log.done.has(i)
   const q=s.records.find(r=>r.id===i)
   const col=ready?q.detail?sea:chalk:'#b99986'
   const px=a+dx*u,py=b+dy*v
   const tile=[px-144,py-91,288,182]
   if(ready){
     x.save()
     x.beginPath();x.rect(...tile);x.clip()
     x.drawImage(photo,...field)
     if(!q.detail)box(...tile,'#08264135')
     x.restore()
     x.lineWidth=q.detail?3:2;x.strokeStyle=col;x.strokeRect(...tile)
   }
   const dl=ready?115:92
   box(px-dl,py+46,dl*2,45,'#041320eb')
   label(pad(i+1)+'  '+t(zh,en),px,py+78,25,col,'center')
   x.beginPath();x.arc(px,py,19,0,Math.PI*2)
   x.strokeStyle=col;x.lineWidth=4;x.stroke()
   line(px-32,py,px-8,py,col,3);line(px+32,py,px+8,py,col,3)
   line(px,py-32,px,py-8,col,3);line(px,py+32,px,py+8,col,3)
 }
 box(a+23,b+dy-91,248,72,'#071420d6')
 label('4 km',a+47,b+dy-47,23,chalk,'left',true)
 const left=a+140,y=b+dy-51
 line(left,y,left+dx/16,y,chalk,3);line(left,y-6,left,y+6,chalk,3);line(left+dx/16,y-6,left+dx/16,y+6,chalk,3)
 label(t('快门日志','EXPOSURES'),1900,268,31)
 label('T + '+(s.clock/Hz).toFixed(1)+' s',w-80,268,27,sea,'right',true)
 const ids=[...s.records.map(q=>q.id),...job.rows.filter(([i])=>!s.records.some(r=>r.id===i)).map(([i])=>i)]
 ids.forEach((id,r)=>{
    const q=s.records.find(m=>m.id===id),ready=log.done.has(id)
    const ty=315+r*129
    const site=marks[id]
    const caption=ready?q.detail?t('精拍','Fine'):t('快拍','Quick'):q?t('逾时','Late'):t('缺拍','Missed')
    line(1900,ty,2480,ty,'#527384')
    label(pad(id+1)+'   '+t(site[2],site[3]),1900,ty+48,32)
    label(caption,2480,ty+48,27,ready?sea:amber,'right')
    if(q){
       label((q.expose/Hz).toFixed(2)+' → '+(q.time/Hz).toFixed(2)+' s    '+q.raw/Hz+' GB',1900,ty+94,23,gray,'left',true)
       label('+'+(ready?1+q.detail:0),2480,ty+94,24,chalk,'right',true)
    }
 })
 const regions=[[t('已接收','RECEIVED'),log.done.size+' / '+job.rows.length],[t('数据分','SCORE'),log.score+' / '+log.possible],
    [t('评级','RANK'),log.stars+' / 3'],[t('未处理','REMAINING'),(s.buffer/Hz).toFixed(2)+' GB'],[t('设备','KIT'),s.kit?s.kit.toUpperCase():'STD']]
 line(a,1277,w-a,1277,'#7893a3')
 regions.forEach(([k,v],i)=>{
   const l=a+501*i
   label(k,l,1357,25,gray,'left',true);label(v,l,1449,59,i===0?sea:chalk)
 })
 label('U35   ·   ORBITAL AI DATA CENTER    /    TIDE    /    64 × 36 km',a,1548,25,gray,'left',true)
 label(t('原创概念地貌    /    非实测影像','IMAGINED LANDSCAPE    /    TRAINING ONLY'),w-a,1548,24,amber,'right',true)
 return card
}
export async function downloadPlate(s,t){
 const plate=new Image()
 const path='25-tidal-delta.png'
 plate.src=window.orbitAssets?.[path]||'./art/'+path
 await plate.decode()
 const canvas=plotSurvey(document.createElement('canvas'),plate,s,t)
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
 if(!blob)throw new Error('No PNG encoder')
 const a=document.createElement('a'),url=URL.createObjectURL(blob)
 a.download='UMBRA-35-Tide-'+jobs[s.mode].id+'.png';a.href=url
 a.click()
 setTimeout(()=>URL.revokeObjectURL(url),15000)
}
