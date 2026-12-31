// Directional depth depends on geometry and direction, not the observer.
// Cache only the sunrise set. All other sets can move the arm or a tug.
// Discard the stamp on any fully dark pass to force a fresh dawn map.
export function shadowCache(){
  let last=''
  function requireDepth(view,lit,key,changed=false,allocated=true){
    if(view!=='sunrise'&&view!=='home'){last='';return true}
    if(!lit){last='';return !allocated}
    const update=!allocated||changed||last!==key
    last=key
    return update
  }
  requireDepth.invalidate=()=>{last=''}
  return requireDepth
}
export function shadowKey(d,light){
  const pair=d.handoff?.heads
  return [d.view,d.quality,d.phase,d.kite?.frame,d.formation?.camera,d.limen?.frame,d.limen?.camera,d.tern?.camera,light.x,light.y,light.z,
    pair?.[0].x,pair?.[0].y,pair?.[1].x,pair?.[1].y].join('/')
}
