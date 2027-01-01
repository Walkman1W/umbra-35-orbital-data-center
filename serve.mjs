import http from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const dist=path.resolve(process.env.UMBRA_BUILD||fileURLToPath(new URL('./outputs/UntilSunrise/',import.meta.url)))
const root=process.argv.includes('--preview')&&!process.env.UMBRA_BUILD?fileURLToPath(new URL('./work/preview/',import.meta.url)):path.join(dist,'play')+path.sep
const offline=process.argv.includes('--offline')
const port=Number(process.env.PORT||(offline?4537:process.argv.includes('--preview')?4536:4535))
const types={html:'text/html',css:'text/css',js:'text/javascript',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',svg:'image/svg+xml',txt:'text/plain',glb:'model/gltf-binary',bin:'application/octet-stream',woff2:'font/woff2',mp3:'audio/mpeg'}
http.createServer(async(req,res)=>{
  try{
    let file=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
    if(file==='/')file='/index.html'
    if(offline&&file!=='/index.html')throw Error()
    const abs=offline?path.join(dist,'UMBRA-35-Flight.html'):path.resolve(root,'.'+file)
    if(!offline&&!abs.startsWith(root)||!['GET','HEAD'].includes(req.method))throw Error()
    const s=await stat(abs)
    if(!s.isFile())throw Error()
    res.writeHead(200,{'Content-Length':s.size,'Content-Type':types[abs.split('.').pop()]||'application/octet-stream','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'})
    if(req.method==='HEAD') res.end()
    else createReadStream(abs).on('error',()=>res.destroy()).pipe(res)
  }catch {res.writeHead(404);res.end('Not found')}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'))
