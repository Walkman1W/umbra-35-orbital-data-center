// Both optical desks switch tapes through the same paused dialog.
// A flight is identified by its accepted upstream orders, not its score.
import {manifestId,matchFlight} from './manifest-log.js'
import {kitOnBoard} from './survey-actions.js'
import {record,Hz} from './survey.js'
import {modes,supply} from './payload.js'
import {steps} from './cross-track.js'
import {btn,ico,pad} from './glyph.js'

export function options(p,c,receiver){
 const {s}=c,m=s.mode,a=p.relays[m],entry=receiver?p.links[m]:a
 const list=[],keys=new Set()
 function append(source,type){
   if(!source)return
   const id=manifestId(source)
   if(keys.has(id))return
   keys.add(id)
   const old=matchFlight(entry,source)
   list.push({source:old||source,type,saved:!!old,current:id===manifestId(s)})
 }
 function addSurvey(q){
   if(q?.stars)append({kit:q.kit,survey:q},'survey')
 }
 function addCargo(q){
   if(q?.stars)append({kit:q.kit,survey:q.survey,relay:q},'cargo')
 }
 if(receiver){
    addCargo(a.delivery);addCargo(a.best)
 }
 if(c.survey?.s.mode===m)addSurvey(record(c.survey.s))
 addSurvey(p.surveys[m].best)
 append({kit:kitOnBoard(p),survey:null},'training')
 for(const row of [entry.draft,...entry.recent??[]])append(row,'old')
 return list
}
export function manifestMenu(p,k,t){
 const receiver=!!k.link,c=k.link||k.relay
 const {s}=c,m=s.mode,job=modes[m],prefix=receiver?'rx':'relay'
 const chain=receiver&&p.links[m].chain
 const name=q=>q.relay?t('星间接力','Crosslink'):q.survey?receiver?t('测绘图层 · 演练','Survey drill'):t('实战测绘','Survey'):t('演练数据','Training')
 const equipment=q=>({cell:t('储能','Battery'),laser:t('光学','Optics'),cool:t('散热','Cooling')})[q]||t('标准','Stock')
 function tape(o,i){
   const {source:q,current,saved}=o
   const cap=q.relay?.tiles??(receiver?job.packets:supply(m,q.survey))
   const total=cap.reduce((a,b)=>a+b,0)
   const label=name(q)+(q.survey?'　'+q.survey.score+t(' 分',' pts'):'')
   const clock=receiver?Math.floor((q.tick??0)/Hz)+' s':(q.orders?.length??0)+' / '+steps[m]
   const count=saved?q.total+' / '+total:total+t(' 块',' tiles')
   const action=current?t('本局','Current'):saved?t('继续','Resume'):t('载入','Load')
   const detail=equipment(q.kit)+'　·　'+count+'　·　'+(saved?clock:cap.join(' + '))
   return btn(prefix+'Manifest:'+i,`<i>${pad(i+1)}</i><span><b>${label}</b><small>${detail}</small></span><strong>${action}${ico(current?'check':'next')}</strong>`,
        'mfChoice'+(current?' here':''),current?'disabled':'')
 }
 const title=receiver?'ECHO':'TANGENT'
 const wide=options(p,c,receiver)
 const tip=receiver?
   t('接力批次保留每颗星的实际库存。测绘演练沿用你拍到的目标，提供满载图块。','Crosslinks retain each Kite’s actual inventory. A survey drill uses your targets with full capacity.'):
   t('测绘得分决定可编码的图块数。演练数据可用满额图块。','Your survey score sets the number of available tiles. Training gives you full capacity.')
 const chainTitle=t('回放最佳三段交付','Replay best full route')
 return `<div class="mfLog"><small>${title}　/　${job.id}</small><p>${tip}</p>
   <div>${wide.map(tape).join('')}</div>
   ${chain?btn('rxChain',ico('play')+chainTitle+'　'+Math.min(chain.stars,chain.relay.stars,chain.survey.stars)+' / 3','mfReplay'):''}
   <p>${t('每个任务保留最近四个未完成批次。换批次后可在这里继续。','Each job keeps up to four in-progress runs. Resume them here after switching runs.')}</p></div>`
}
