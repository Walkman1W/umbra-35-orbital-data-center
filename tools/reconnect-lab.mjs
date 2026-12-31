// Development-only hardware disconnect exercise. No debug controls or
// hooks in the distributed game. Run after node pack.mjs --preview.
import fs from 'node:fs'
const folder='work/preview/'
const page=fs.readFileSync(folder+'index.html','utf8')
const controls=`<aside id="reconnectLab" style="position:fixed;z-index:130;top:10vh;left:12px;display:flex;gap:6px;flex-wrap:wrap;padding:6px;background:#11223d">
<button id="autoLoss">Disconnect 3 s</button><button id="longLoss">Disconnect until retry</button>
<output id="deviceStatus" style="align-self:center;color:white;padding:0 10px">QA</output></aside>
<script>
document.addEventListener('DOMContentLoaded',()=>{
 let attempt=0
 for(const id of ['autoLoss','longLoss']){
   document.getElementById(id).onclick=()=>{
    const canvas=document.querySelector('#space canvas')
    const status=document.getElementById('deviceStatus')
    const ext=canvas?.getContext('webgl2')?.getExtension('WEBGL_lose_context')
    if(!ext){status.textContent='Unavailable';return}
    const n=++attempt
    canvas.addEventListener('webglcontextlost',()=>{
      status.textContent='Suspended '+n
      if(id==='autoLoss')setTimeout(()=>{if(canvas.isConnected)ext.restoreContext()},3000)
    },{once:true})
    canvas.addEventListener('webglcontextrestored',()=>{status.textContent='Restored '+n},{once:true})
    ext.loseContext()
   }
 }
 const host=document.getElementById('space')
 new MutationObserver(()=>{document.getElementById('deviceStatus').textContent='Canvases '+host.querySelectorAll('canvas').length}).observe(host,{childList:true})
})
</script>`
fs.writeFileSync(folder+'reconnect.html',page.replace('</body>',controls+'</body>'))
