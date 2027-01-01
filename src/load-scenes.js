// Only the active scene owns its loading state. The core station, hardware
// visible from the menu and existing ECHO receiver path live in director.js.
const kits={
  transport:['aurora','limen','tern'],
  assembly:['keel','gantry'],
  relay:['kite','flock'],
  mimo:['mimo','mimokey'],
  eva:['eva'],
  roof:['rail'],
  seed:['seed'],
  cupola:['cupola']
}

// read() is the camera's actual frame, including deep links, stills and
// FAR SHORE. Preload each film's cuts together to keep audio synchronized.
function needs(key,d){
  const reel=d.preview&&!d.preview.inspection&&!d.preview.arc
  switch(key){
    case 'transport':return reel||d.view==='launch'||d.view==='rendezvous'||d.limen||d.tern
    case 'assembly':return reel||d.view==='berth'&&d.berth
    case 'relay':return reel||d.preview?.arc||d.view==='film'||d.formation||d.kite
    case 'mimo':return d.mote||d.eva?.mimo||d.story||d.preview?.inspection
    case 'eva':return d.eva&&!d.eva.mimo
    case 'roof':case 'seed':case 'cupola':return d[key]
  }
}

// A deep link may fetch alongside the station, but cannot attach before
// firstLight creates the parent rig. No per-frame promises or allocations
// once loaded. Drop unmounted results when the pilot leaves during a fetch.
export function sceneLoader(load,mount,notify){
  const packs=Object.entries(kits).map(([key,files])=>({key,files}))
  let disposed=false,active=false,state='ready'
  function report(){
    if(disposed||!active)return
    let next='ready'
    for(const p of packs)if(p.want&&!p.ready){
      next=p.error?'failed':'loading'
      if(p.error)break
    }
    if(next!==state){
      state=next
      notify(next)
    }
  }
  function finish(p){
    if(!active||!p.parts)return
    try{
      mount[p.key](...p.parts)
      p.ready=true
    }catch(err){p.error=err;console.error(err)}
    p.parts=null
  }
  function begin(p){
    p.busy=true;p.error=null
    Promise.all(p.files.map(async name=>load(name))).then(parts=>{
      if(disposed)return
      p.busy=false
      if(!p.want)return
      p.parts=parts
      finish(p)
      report()
    },err=>{
      if(disposed)return
      p.busy=false
      if(!p.want)return
      p.error=err||true
      console.error(err)
      report()
    })
  }
  function sync(d,retry=false){
    if(disposed)return false
    for(const p of packs){
      if(p.ready)continue
      p.want=!!needs(p.key,d)
      if(!p.want){p.parts=p.error=null;continue}
      if(p.parts)finish(p)
      else if(!p.busy&&(!p.error||retry))begin(p)
    }
    report()
    return state==='ready'
  }
  return {preload:sync,request(d,retry){active=true;return sync(d,retry)},dispose(){disposed=true}}
}
