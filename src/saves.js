import {restore,key,save} from './profile.js'
import {pad,btn,ico} from './glyph.js'

// Portable logs carry the same checkpoint data as a reload. Keep the host's
// language, accessibility and video/audio settings when changing pilots.
const options=['lang','quality','reduce','audio','music','fx']
const format='UMBRA35 / FLIGHT'
export const limit=1024*1024
export const bayCount=3
const shelf=key+'.slot.'
const fields=['restarts','handoffs','patrols','traces','service','marks','cursor','active','launch','rendezvous',
 'deploy','arm','live','map','yard','berth','watches','archive','shifts','best']
function state(p){
 // restore() is the allowlist. A new checkpoint section automatically
 // travels through files, slots and undo. Older v2 logs need only fields.
 return Object.fromEntries(Object.entries(restore(p)).filter(([k])=>!options.includes(k)))
}
// This checksum catches damaged transfers. A player controls their own file.
function checksum(data){
 let a=1,b=0
 for(let i=0;i<data.length;i++){a=(a+data.charCodeAt(i))%65521;b=(a+b)%65521}
 return (b*65536+a).toString(16).padStart(8,'0')
}
export function logFile(p,stamp=Date.now()){
 const content={format,version:2,stamp,flight:state(p)}
 const code=checksum(JSON.stringify(content))
 return JSON.stringify({...content,code})+'\n'
}
export function readLog(raw){
 if(typeof raw!=='string'||raw.length>limit)return null
 try{
   const file=JSON.parse(raw.replace(/^\uFEFF/,''))
   if(!file||file.format!==format||file.version!==2||!Number.isSafeInteger(file.stamp)||file.stamp<=0||file.stamp>8640000000000000)return null
   const {version,stamp,flight,code}=file
   if(!flight||!fields.every(k=>Object.hasOwn(flight,k)))return null
   if(checksum(JSON.stringify({format,version,stamp,flight}))!==code)return null
   if(!Array.isArray(flight.marks)||flight.marks.length!==6||!Array.isArray(flight.shifts)||flight.shifts.length!==3)return null
   const recovered=restore(flight)
   return {stamp,profile:recovered}
 }catch{return null}
}
export function switchLog(current,profile){
 const next=restore(profile)
 for(const id of options)next[id]=current[id]
 // Several controllers hold on to the dock, including undo and replay UI.
 const dock=current.berth
 Object.assign(dock,next.berth)
 Object.assign(current,next,{berth:dock})
}
export function collection(device){
 const read=(id)=>{
   try{
     const raw=device.getItem(shelf+id)
     if(!raw)return null
     const parsed=readLog(raw)||{damaged:true}
     parsed.raw=raw
     return parsed
   }catch{return null}
 }
 const store=(id,log)=>{
   try{
     device.setItem(shelf+id,log)
     return device.getItem(shelf+id)===log
   }catch{return false}
 }
 const discard=(id)=>{try{device.removeItem(shelf+id)}catch{}}
 return {read,store,discard}
}
const when=stamp=>{
 const d=new Date(stamp)
 return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}　${pad(d.getHours())}:${pad(d.getMinutes())}`
}
export function vaultScreen(p,u,t,inspect){
 const v=u.box
 const summary=(profile)=>{
    const {stars,max,total,done}=inspect(profile)
    return `<span class="slotMetrics"><span>${ico('check')} ${done} / ${total}</span><span>${ico('trophy')} ${stars} / ${max}</span></span>`
 }
 function checkpointLine(profile){
   const b=profile.until
   if(!b)return ''
   const state=b.arrived?b.bolt?t('已收图','Delivered'):t('复盘','Review'):
      b.bolt?t('待日出','Dawn'):b.sortie?'03B':b.steps.length===5?'MIMO':
      b.mod?[0,35,55,72,86][b.steps.length]+':00':
      [t('太阳翼','Array'),t('散热','Heat'),t('备件','Spare')][b.switched]
   return `<span class="slotStory">${t('直到日出','Until Sunrise')} · ${state}</span>`
 }
 function hero(profile){
   const serial=profile.active?pad(profile.cursor+1)+' / 06':'—'
   return `<div class="logStatus"><div class="slotHeading">${u.stored===false?t('当前页面','This tab'):t('当前进度','Current save')}${summary(profile)}</div>
   <div><span>${t('经典','Classic')}　${serial}</span>
   <span>${t('验收','Hulls')}　${profile.berth.best.filter(Boolean).length} / ${profile.berth.best.length}</span>
   <span>${t('检修回放','Replays')}　${profile.traces.filter(Boolean).length} / ${profile.traces.length}</span></div>${checkpointLine(profile)}</div>`
 }
 function entry(item){
   if(!item)return t('空存档','Empty')
   if(item.damaged)return t('读取失败','Unreadable')
   return `<time>${when(item.stamp)}</time>${summary(item.profile)}${checkpointLine(item.profile)}`
 }
 const sound=v.saved?`<div role="status" class="good">${t('已存入位置 ','Saved in slot ')}${pad(v.saved)}</div>`:v.error?`<div role="alert" class="slotError">${v.error}</div>`:''
 if(v.confirm){
   const {item,id,writing}=v.confirm
   const tag=writing?t('替换存档','Overwrite slot')+' '+pad(id+1):
     id==='file'?t('导入文件','Import a file'):id==='previous'?t('还原上次进度','Undo load'):t('载入存档','Load slot')+' '+pad(id+1)
   const n=inspect(item.profile||p)
   return `<div class="vault">${hero(p)}<h2>${tag}</h2><div class="slotPreview">${entry(item)}</div>
     <div class="checkpoints">${n.groups.map(g=>`<span>${g.name}<b>${g.done} / ${g.rows.length}</b></span>`).join('')}</div>
     <p>${writing?t('这个位置的旧记录将被当前进度替换。','This slot will be overwritten with your current progress.'):
     t('载入后回到主菜单，当前活动将结束。保留本机设置和载入前的进度，可在这里还原一次。','Return to the menu and end this activity. Your settings stay. You can undo this load here.')}</p>
     ${sound}<div class="fileActions">${btn('vault',t('取消','Cancel'),'secondary')}${btn('confirmSave',writing?t('替换','Overwrite'):t('载入','Load'),'primary')}</div></div>`
 }
 return `<div class="vault">${hero(p)}<div class="shelf">
 ${v.slots.map((s,i)=>`<div class="saveSlot">
   <em>${pad(i+1)}</em><div>${entry(s)}</div>
   ${btn('writeSlot:'+i,t('保存','Save'),'secondary')}
   ${btn('viewSlot:'+i,t('载入','Load'),'secondary',!s||s.damaged?'disabled':'')}
 </div>`).join('')}</div>
 <div class="fileActions">${btn('exportSave',t('导出文件','Export file'),'secondary')}${btn('importSave',t('导入文件','Import file'),'secondary')}</div>
 <input type="file" id="flightFile" accept=".json,application/json" hidden>
 ${v.previous?.profile?btn('beforeLoad',t('还原载入前的进度','Undo last load')+ico('next'),'linkBtn revertFile'):''}
 ${sound}<p${!u.stored?' role="alert" class="slotError"':''}>${u.conflict?t('另一窗口已更新进度。请先导出本页存档，再刷新。','Another tab saved a new flight. Export this run before reloading.'):!u.stored?t('自动保存失败。当前进度仅在本页，请在关闭前导出文件。','Autosave failed. This run is only in this tab. Export a file before closing.'):t('存档保存在本机，含《直到日出》、经典战役、远岸、建造和检修记录。限时作业保留成绩与最佳回放。','Saved on this device. Includes Until Sunrise, classic flight, Far Shore, builds and service records. Timed drills keep results and best replays.')}</p>
 ${btn('settings',t('返回设置','Back to settings'),'secondary')}</div>`
}

export function saveDesk(p,u,t,{show,toast,resume,store}){
 const storage=collection({getItem:k=>localStorage.getItem(k),setItem:(k,s)=>localStorage.setItem(k,s),removeItem:k=>localStorage.removeItem(k)})
 let request=0
 const refresh=(confirm=null,error='',saved=0)=>{
   request++
   u.box={confirm,error,saved,slots:Array.from({length:bayCount},(_,id)=>storage.read(id)),previous:storage.read('previous')}
   show('vault')
 }
 const issue=()=>t('无法在本机保存。请先导出当前进度。','Storage unavailable. Export your progress first.')
 async function file(input){
   const file=input.files?.[0]
   if(!file||u.modal!=='vault'||!u.box||u.box.confirm)return
   const check=++request,context=u.box
   let item=null
   try{if(file.size<=limit)item=readLog(await file.text())}catch{}
   if(request!==check||u.box!==context||u.modal!=='vault')return
   if(!item)return refresh(null,t('文件损坏、过大或版本不兼容。原进度已保留。','Corrupt, oversized or incompatible file. Your save is unchanged.'))
   refresh({item,id:'file'})
 }
 const changed=()=>refresh(null,t('存档已在其他窗口更改，请重新选择。','Saves changed in another window. Please select again.'))
 function write(id){
   if(u.box.slots[id]?.raw!==storage.read(id)?.raw)return changed()
   if(!storage.store(id,logFile(p)))return refresh(null,issue())
   refresh(null,'',id+1)
 }
 function action(name,n){
   if(name==='vault'){refresh();return}
   if(u.modal!=='vault')return
   const v=u.box
   if(name==='confirmSave'&&v.confirm){
     const {id,item,writing}=v.confirm
     if(writing)return write(id)
     const prior=storage.read('previous')
     if(store&&!store.fresh())return refresh(null,t('当前进度已变更或无法读取。先导出本页存档，再刷新。','Local progress changed or is unavailable. Export this run, then reload.'))
     if(prior?.raw!==v.previous?.raw)return changed()
     if(id!=='file'&&storage.read(id)?.raw!==item.raw)return changed()
     const back=logFile(p)
     if(!storage.store('previous',back))return refresh(null,issue())
     const candidate=restore(item.profile)
     for(const k of options)candidate[k]=p[k]
     if(!(store?store.write(candidate,true):save(candidate))){
       if(prior?.raw)storage.store('previous',prior.raw)
       else storage.discard('previous')
       return refresh(null,issue())
     }
     switchLog(p,candidate)
     resume()
     toast(t('进度已载入','Save loaded'))
     return
   }
   if(v.confirm)return
   if(name==='exportSave'){
     const data=new Blob([logFile(p)],{type:'application/json'})
     const a=document.createElement('a')
     const url=URL.createObjectURL(data)
     a.download='UMBRA35-'+new Date().toISOString().slice(0,19).replaceAll(':','-')+'.json'
     a.href=url;a.click()
     setTimeout(()=>URL.revokeObjectURL(url),30000)
     return
   }
   if(name==='importSave')return document.getElementById('flightFile').click()
   if(name==='beforeLoad'&&v.previous?.profile)return refresh({item:v.previous,id:'previous'})
   if(!Number.isInteger(n)||n<0||n>=bayCount)return
   const item=v.slots[n]
   if(name==='writeSlot')return item?refresh({item,id:n,writing:true}):write(n)
   if(name==='viewSlot'&&item?.profile)return refresh({item,id:n})
 }
 return {action,file}
}
