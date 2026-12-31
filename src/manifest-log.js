// Preserve the active flight when a different survey enters the desk.
// The active tape plus three previous manifests are bounded on import.
export const manifestId=row=>row?[
  row.kit,row.survey?.kit??'-',row.survey?.play?.join('.')??'-',row.relay?.orders?.join('.')??'-'
 ].join('/'):''
export function recoverRecent(entry,draft,decode){
 const valid=[]
 const keys=new Set([manifestId(draft)])
 if(Array.isArray(entry?.recent))for(const row of entry.recent.slice(0,3)){
    if(!row||typeof row!=='object')continue
    const decoded=decode(row)
    if(!decoded)continue
    const id=manifestId(decoded)
    if(keys.has(id))continue
    valid.push(decoded);keys.add(id)
 }
 return valid
}
export function matchFlight(entry,source){
 const id=manifestId(source)
 return [entry.draft,...entry.recent??[]].find(row=>row&&manifestId(row)===id)
}
export function storeFlight(entry,row,record){
 const id=manifestId(row)
 const recent=[entry.draft,...entry.recent??[]].filter(r=>r&&manifestId(r)!==id)
 entry.draft=record?row:recent.shift()??null
 entry.recent=recent.slice(0,3)
}
