// Re-integrate the recorded events on the 20 Hz clock. Draw accepted
// packets, actual lock intervals and the path followed by the telescope.
import {passes,compass} from './passes.js'
import {Hz,chassis,modes,command,tick,finished,frameSeconds,rating,loadRelay,chainMedals,ceiling,resumeLink,linkRecord,dense,pulse} from './downlink.js'
import {marks} from './survey.js'
import {pad} from './glyph.js'
import {rad} from './flight.js'
export const dimensions=[2560,1600]
export function plotLink(card,photo,c,t){
 const {s,manifest}=c
 const {mode,kit,orders}=s
 const check=resumeLink(mode,linkRecord(s))
 if(!photo||!check||!finished(check))throw Error('Need a verified pass')
 const report=rating(check),r=chassis(mode,kit)
 if(check.relay&&!loadRelay(r,check.relay))throw Error('Relay flight no longer verifies')
 const [W,H]=dimensions
 card.width=W;card.height=H
 const x=card.getContext('2d')
 const gold='#ffc28c',sky='#7cd9f3',teal='#9cfae1',paper='#f4f6fa',slate='#adc2d4',ink='#030b19'
 const box=(l,b,w,h,c)=>{x.fillStyle=c;x.fillRect(l,b,w,h)}
 const label=(title,l,b,hue=paper,scale=26,align='left',mono=false,max)=>{
   x.font=(mono?'500 ':'bold ')+scale+'px '+(mono?'Plex, Consolas':'Space')+', "Microsoft YaHei UI", sans-serif'
   x.fillStyle=hue;x.textAlign=align
   if(max)x.fillText(title,l,b,max);else x.fillText(title,l,b)
 }
 const segment=(x1,y1,x2,y2,col,w=1)=>{
   x.beginPath();x.moveTo(x1,y1);x.lineTo(x2,y2)
   x.strokeStyle=col;x.lineWidth=w;x.stroke()
 }
 const disk=(x1,y1,m,c,fill=false,width=1.5)=>{
   x.beginPath();x.arc(x1,y1,m,0,2*Math.PI)
   if(fill){x.fillStyle=c;x.fill()}else{x.strokeStyle=c;x.lineWidth=width;x.stroke()}
 }
 const task=modes[mode],list=passes[mode],points=manifest.tiles
 const span=1840,left=347,end=left+span
 const px=u=>left+span*u/r.end
 const py=i=>914+i*126
 box(0,0,W,H,'#06121f')
 label('UMBRA   35',77,94,paper,55)
 label('E C H O    /    0 1      ·      '+task.id,80,146,gold,23,'left',true)
 label(t(...task.name),W-80,98,paper,55,'right')
 label(t('回传窗口    /    接收回执','DOWNLINK    /    STATION RECEIPT'),W-80,146,slate,25,'right',true)
 box(80,194,2400,581,'#0b1d2f')
 const w=1033,h=581
 x.drawImage(photo,80,194,w,h)
 box(80,194,w,h,'#000d1d56')
 list.forEach((o,i)=>{
    const ok=check.tiles[i]>=task.base[i],cl=ok?teal:gold
    for(const idx of points[i]){
       const [u,v]=marks[idx]
       const a=80+u*w,b=194+v*h
       disk(a,b,26,ink,true);disk(a,b,22,cl,false,3)
       label(pad(i+1),a,b+7,cl,18,'center',true)
    }
 })
 const tag=manifest.marks.length?t('测绘实战记录','SURVEY RECORD'):t('演练数据','TRAINING DATA')
 box(80,712,w,63,'#031021e8')
 if(check.relay){
   const relay=check.relay
   const labelLine=(relay.survey?'TIDE '+relay.survey.score+'   ›   ':'')+'TANGENT '+relay.total+'   ›   ECHO '+check.total
   label(labelLine+(chainMedals(check)?'     '+chainMedals(check)+' / 3':''),w+58,754,teal,23,'right',true,661)
 }
 label(t('澜湾','LAN BAY')+'    /    '+tag,105,754,sky,25,'left',true)
 const cx=1455,cy=485,R=237
 label(t('北','N'),cx,231,slate,22,'center',true)
 label(t('南','S'),cx,760,slate,22,'center',true)
 label(t('西','W'),cx-263,cy+7,slate,22,'center',true)
 label(t('东','E'),cx+263,cy+7,slate,22,'center',true)
 for(let i=1;i<=3;i++)disk(cx,cy,R*i/3,'#3c566e')
 for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    segment(cx,cy,cx+Math.sin(a)*R,cy-Math.cos(a)*R,'#294359')
 }
 const polar=r=>{
    const t=compass(r.az)*rad,h=R*(1-r.alt/(Math.PI*.5))
    return [cx+h*Math.sin(t),cy-h*Math.cos(t)]
 }
 segment(1802,239,1802,730,'#34596b')
 label(t('有效图块','RECEIVED TILES'),1886,275,slate,26)
 label(check.total+' / '+report.possible,1879,392,teal,102)
 label(t('每站达标','STATIONS COVERED')+'   '+report.delivered+' / '+list.length,1888,474,paper,27,'left',true)
 label(t('未完成帧','PARTIAL FRAMES')+'   '+check.lost,1888,530,paper,27,'left',true)
 label(t('补偿次数','BOOSTS USED')+'   '+check.used,1888,586,paper,27,'left',true)
 for(let i=0;i<3;i++){
    const col=i<report.stars?gold:'#304661'
    box(1887+i*175,658,154,9,col)
    label(task.goals[i],1887+i*175,713,col,27,'left',true)
 }
 for(let j=0;j<=r.seconds;j+=30){
    const l=px(j*Hz)
    segment(l,866,l,py(3)+76,'#20364d')
    label(j+' s',l,845,slate,22,'center',true)
 }
 list.forEach((o,i)=>{
    const y=py(i)
    label(pad(i+1)+'    '+o.id,82,y+13,paper,33)
    const title=points[i].map(id=>t(...marks[id].slice(2))).join(' · ')||t('补充观测','Auxiliary')
    label(title,82,y+53,slate,23,'left',false,237)
    label(check.tiles[i]+' / '+ceiling(check)[i],W-80,y+22,check.tiles[i]>=task.base[i]?teal:gold,36,'right',true)
    box(px(o.open*Hz),y-9,span*(o.close-o.open)/r.seconds,56,'#152b40')
    c.bands[i].forEach(b=>box(px(b.start*Hz),y-9,span*(b.end-b.start)/r.seconds,7,[ '#9f5054',sky,gold][b.grade]))
 })
 let idx=0,last=polar(r),active=-1,at=0
 while(!finished(r)){
   while(idx<orders.length&&orders[idx]<(r.tick+1)*8){
      const k=orders[idx++]%8
      if(!command(r,k))throw Error('Inconsistent signal')
      if(k===pulse)box(px(r.tick),py(r.id)-16,px(Math.min(r.until,r.end))-px(r.tick),4,teal)
   }
   const n=r.total,coding=r.coding
   tick(r)
   if(r.lock&&active!==r.id){active=r.id;at=r.tick}
   if(!r.lock&&active>=0||active>=0&&finished(r)){
      box(px(at),py(active)+55,px(r.tick)-px(at),3,sky)
      active=-1
   }
   if(n<r.total){
     const w=span*frameSeconds/r.seconds
     box(px(r.tick)-w,py(r.id)+5,w-2,36,coding===dense?gold:sky)
   }
   if(r.tick%2===0||finished(r)){
      const next=polar(r)
      segment(...last,...next,r.lock?teal:'#b08e78',r.lock?4:2)
      last=next
   }
 }
 disk(...last,6,paper,true)
 const legend=[t('稳传','SAFE'),t('快传','FAST'),t('补偿','BOOST')]
 legend.forEach((title,i)=>{box(80+250*i,1450,38,9,[sky,gold,teal][i]);label(title,140+250*i,1461,slate,23)})
 label(t('左下为接收时间轴。圆图为方位与仰角，圆心为天顶。','Bars show accepted frames. The polar trace points north, with zenith at the centre.'),W-80,1461,slate,24,'right')
 segment(80,1499,W-80,1499,'#304458')
 label('U35     ·     ECHO   /   1.60 m     ·     '+(r.tick/Hz).toFixed(2)+' s',80,1554,slate,24,'left',true)
 label(t('原创情境演练    /    地形与信号均为模拟','FICTIONAL TERRAIN    /    SIMULATED SIGNAL'),W-80,1554,gold,24,'right',true)
 return card
}
export async function downloadLink(c,t){
 const snapshot=structuredClone({s:c.s,bands:c.bands,manifest:c.manifest})
 const image=new Image()
 const file='25-tidal-delta.png'
 image.src=window.orbitAssets?.[file]||'./art/'+file
 await image.decode()
 const plate=plotLink(document.createElement('canvas'),image,snapshot,t)
 const blob=await new Promise(resolve=>plate.toBlob(resolve,'image/png'))
 if(!blob)throw Error('No PNG encoder')
 const a=document.createElement('a'),url=URL.createObjectURL(blob)
 a.download='UMBRA-35-Echo-'+modes[c.s.mode].id+'.png'
 a.href=url;a.click()
 setTimeout(()=>URL.revokeObjectURL(url),15000)
}
