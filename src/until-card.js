import {journey} from './until.js'
import {mark} from './glyph.js'
import {duration} from './flight.js'

// No score, result or image is read from the file. Rebuild the actual
// orbit, validate the sortie and replay the wrench before issuing a card.
export function flightRecord(book){
  const r=journey(book)
  if(r.stage!=='report')return null
  const {live:s,flight:f,driver:b}=r
  return {trace:s.trace.slice(),watts:r.book.steps.map(row=>row[0]),reserve:s.battery,work:s.work,heat:s.high,
    antenna:s.mod,minutes:duration(s.mod),ports:f.count,elapsed:f.elapsed,delta:f.spent,expert:!!r.book.sortie.mode,
    torque:b.torque,guide:b.auto}
}

const ink='#f4f8ff',warm='#ffb579',teal='#8bf1d8',dim='#a6bbcf',line='#2b4257'
export function printRecord(canvas,data,lang,hero,Path=Path2D){
  if(!data)throw Error('Incomplete orbit')
  const w=canvas.width=1440,h=canvas.height=1800,c=canvas.getContext('2d')
  const t=(zh,en)=>lang==='zh'?zh:en
  function type(value,x,y,size,fill=ink,end='left',mono=false,bold=false,limit=w){
    c.font=(bold?'700 ':'500 ')+size+'px '+(mono?'Plex, Consolas,':'Space, Arial,')+'"Microsoft YaHei UI","PingFang SC",sans-serif'
    c.fillStyle=fill;c.textAlign=end;c.fillText(String(value),x,y,limit)
  }
  function box(x,y,a,b,color){c.fillStyle=color;c.fillRect(x,y,a,b)}
  function path(points,color,width=2){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath()
    for(const [i,[x,y]] of points.entries())if(i)c.lineTo(x,y);else c.moveTo(x,y)
    c.stroke()
  }
  box(0,0,w,h,'#06111e')
  if(hero){
    c.imageSmoothingQuality='high'
    c.drawImage(hero,0,0,w,w*800/1528)
  }
  const vignette=c.createLinearGradient(0,421,0,755)
  vignette.addColorStop(0,'#06111e00');vignette.addColorStop(.63,'#06111eb0');vignette.addColorStop(1,'#06111e')
  box(0,421,w,335,vignette)
  c.save();c.translate(76,73);c.scale(1.22,1.22)
  for(const [i,[,d]] of Array.from(mark.matchAll(/<path [^>]*?d="([^"]+)"/g)).entries()){
    c.fillStyle=i>=5?warm:ink;c.fill(new Path(d),'evenodd')
  }
  c.restore()
  type(t('直 到 日 出','U N T I L   S U N R I S E'),78,216,29,warm,'left',true)
  type('U–35    /    2068',1360,105,26,dim,'right',true)
  type(t('澜湾   /   第一圈','LAN BAY    /    ORBIT 01'),1360,151,26,ink,'right',true)
  box(78,651,58,4,warm)
  type(t('地面站回执','GROUND RECEIPT'),158,662,28,warm,'left',true)
  type(t('洪水图已送达','Flood map delivered'),74,761,88,ink,'left',false,true,1070)
  type('90:00',1360,759,62,teal,'right',true)
  type(t('东岸救援队已经动身。计算站重新见到阳光。','The east bank team is moving. The station is back in sunlight.'),78,824,35,dim,'left',false,false,1284)
  box(78,872,1284,2,line)
  const stat=[
   [t('日出储能','DAWN CHARGE'),data.reserve.toFixed(1),'kWh'],
   [t('计算用能','IT WORK'),data.work.toFixed(1),'kWh'],
   [t('峰值积热','PEAK HEAT'),data.heat>=1.995&&data.heat<2?'<2.00':data.heat.toFixed(2),'kWh'],
   [t('下传时间','DOWNLINK'),data.minutes,'min']
  ]
  for(const [i,[key,num,unit]] of stat.entries()){
    const x=[78,433,767,1119][i]
    type(key,x,942,26,dim,'left',true)
    type(num,x,1018,60,teal,'left',true)
    const width=c.measureText(String(num)).width
    type(unit,x+width+13,1017,28,ink,'left',true)
  }
  box(78,1060,1284,2,line)
  const a=80,b=1360,xx=minute=>a+(b-a)*minute/90,yy=charge=>1333-charge/130*167
  type(t('储能曲线','BATTERY TRACE'),a,1121,26,dim,'left',true)
  type(t('日照 55 分钟','55 MIN SUN'),xx(55)-18,1121,24,warm,'right',true)
  type(t('地影 35 分钟','35 MIN SHADOW'),xx(55)+18,1121,24,'#9dc2ff','left',true)
  const pts=data.trace.map((v,i)=>[xx(i),yy(v)])
  box(a,1151,xx(55)-a,182,'#192331')
  box(xx(55),1151,b-xx(55),182,'#0a2645')
  box(xx(72),1151,xx(72+data.minutes)-xx(72),182,'#68fac833')
  c.setLineDash([7,8]);path([[a,yy(52)],[b,yy(52)]],warm);c.setLineDash([])
  path(pts,teal,5)
  for(const m of [0,35,55,72,86,90]){
    const [x,y]=pts[m]
    c.fillStyle=m===90?warm:ink;c.beginPath();c.arc(x,y,m===90?10:6,0,2*Math.PI);c.fill()
    type(m,x,1376,24,dim,'center',true)
  }
  type(t('各段功率','IT LOAD')+'   /   '+data.watts.join('   ›   ')+' kW',a,1448,28,ink,'left',true,false,917)
  const option=({laser:t('光终端','OPTICAL'),cool:t('冷却泵','PUMP'),cell:t('电池组','BATTERY')})[data.antenna]
  type(option,b,1448,28,warm,'right',true)
  box(78,1492,1284,2,line)
  type('MIMO 07',a,1565,41,ink,'left',false,true)
  type(data.ports+'/3  '+t('已检','PORTS')+'   ·   '+data.elapsed.toFixed(1)+' s   ·   Δv '+data.delta.toFixed(2)+' m/s',b,1565,32,teal,'right',true)
  type(data.expert?t('专家巡检','EXPERT'):t('标准巡检','STANDARD'),a,1621,25,dim,'left',true)
  type('03B   /   '+(data.guide?t('引导','GUIDED'):t('手动','MANUAL'))+'   /   '+data.torque.toFixed(2)+' N·m',b,1621,30,ink,'right',true)
  box(78,1672,1284,2,line)
  type('FLYNN GUO     /     UMBRA 35',a,1745,25,dim,'left',true)
  type('umbra.agentsignals.ai',b,1745,32,warm,'right',false,true)
  return canvas
}

export async function prepareRecord(card,book,lang,art){
  const record=flightRecord(book)
  if(!record)throw Error('No valid flight')
  const hero=art?.decode?await art.decode().then(()=>art,()=>null):null
  if(!card.isConnected)return
  printRecord(card,record,lang,hero)
  return new Promise((resolve,reject)=>card.toBlob(blob=>blob?resolve(blob):reject(Error('No PNG')),'image/png'))
}
