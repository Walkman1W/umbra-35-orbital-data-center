// Count submitted frames, not timer callbacks. No readings leave this page.
export function framePanel(canvas){
  const counter=document.createElement('output')
  counter.id='meter'
  counter.hidden=true
  counter.setAttribute('aria-live','off')
  document.body.appendChild(counter)
  let mark=0,start=0,times=[],screen=''
  const describe=n=>n<10000?String(n):n<1e6?Math.round(n*1e-3)+'k':(n/1e6).toFixed(2)+'M'
  return (now,d,calls,triangles,fx)=>{
    if(d.stats===counter.hidden)counter.hidden=!d.stats
    if(!d.stats){screen='';return}
    const newPage=screen!==d.view||now-mark>3000||now<mark
    if(newPage){
      start=mark=now;times=[];screen=d.view
      counter.textContent='GPU　·　'+canvas.width+' × '+canvas.height
      return
    }
    times.push(now-mark);mark=now
    if(now-start<1100)return
    const fps=1000*times.length/(now-start)
    const slow=times.sort((a,b)=>a-b)[Math.floor(.95*(times.length-1))]
    counter.textContent=`${fps.toFixed(1)} FPS  ·  P95 ${Math.round(slow)}ms  ·  ${canvas.width}×${canvas.height} ${fx?'HDR':''}  ·  ${calls} DC  ·  ${describe(triangles)} △`
    start=now;times.length=0
  }
}
