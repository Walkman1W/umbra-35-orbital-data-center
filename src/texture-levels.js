// Upload a small real texture before first light. Keep using that level
// if a full-size map fails. Replace a whole texture, never resize one
// after a WebGL upload. Consumers share the same uniform slots.
export const levelRoot='./levels/r1/'
export const levelOrder=['polyimide','weather','ceramic','clouds','day','night','world','lights','strata']
export function textureLevels(load,onProgress=()=>{}){
  const slots=new Map()
  let stopped=false,running=null
  function attach(slot,t){
    if(stopped){t.dispose();return null}
    const previous=slot.texture
    slot.install(t)
    slot.texture=t
    if(previous!==t)previous?.dispose()
    return t
  }
  function add(key,install){
    if(slots.has(key)||!levelOrder.includes(key))throw Error('Unknown or duplicate texture '+key)
    const file=key+(['polyimide','ceramic'].includes(key)?'.png':'.jpg')
    const slot={full:'./earth/'+file,install}
    slots.set(key,slot)
    // The regional cloud map also drives the cloud-shadow gradient. A
    // half-resolution first pass would visibly move whole cloud edges.
    slot.original=key==='weather'
    const small=levelRoot+file
    slot.job=load(slot.original?slot.full:small).catch(async()=>{
      if(stopped)return null
      // Static mirrors made before this release may have only originals.
      slot.original=!slot.original
      return load(slot.original?slot.full:small).catch(()=>null)
    }).then(t=>t?attach(slot,t):null).finally(()=>{if(!stopped)onProgress()})
    return slot.job
  }
  const ready=()=>Promise.all(Array.from(slots.values(),s=>s.job))
  function refine(){
    if(running)return running
    running=ready().then(async()=>{
      let i=0
      const next=async()=>{
        while(!stopped&&i<levelOrder.length){
          const slot=slots.get(levelOrder[i++])
          if(!slot||slot.original)continue
          const t=await load(slot.full).catch(()=>null)
          if(t)attach(slot,t)
        }
      }
      // Let the next mission fetch geometry alongside the texture upgrades.
      await Promise.all([next(),next()])
    })
    return running
  }
  function dispose(){
    stopped=true
    for(const slot of slots.values()){
      slot.texture?.dispose()
      slot.texture=null
    }
  }
  return {add,ready,refine,dispose,get size(){return slots.size}}
}
