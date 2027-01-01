import {build} from 'esbuild'
import fs from 'node:fs/promises'
import {gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {mark} from './src/glyph.js'
import {packLanes} from './src/model-lanes.js'
const revision=data=>createHash('sha256').update(data).digest('hex').slice(0,14)
const test=process.argv.includes('--preview')
const dist=process.env.UMBRA_BUILD||'outputs/UntilSunrise'
const out=test&&!process.env.UMBRA_BUILD?'work/preview':dist+'/play'
await fs.mkdir(out,{recursive:true})
await fs.cp('public',out,{recursive:true})
await fs.mkdir(out+'/art',{recursive:true})
await fs.mkdir(out+'/fonts',{recursive:true})
for(const [name,weight,output] of [['space-grotesk',500,'grotesk'],['space-grotesk',700,'bold'],['ibm-plex-mono',500,'plex']]){
  const origin='node_modules/@fontsource/'+name
  await fs.copyFile(origin+'/files/'+name+'-latin-'+weight+'-normal.woff2',out+'/fonts/'+output+'.woff2')
  await fs.copyFile(origin+'/LICENSE',out+'/'+name+'.txt')
}
await fs.copyFile("node_modules/three/LICENSE",out+"/THREE-LICENSE.txt")
const files=(await fs.readdir('concepts')).filter(f=>f.endsWith('.png')).sort()
for(const f of files)await fs.copyFile('concepts/'+f,out+'/art/'+f)
// Content-addressed copies are safe to cache at the edge. Plain originals
// remain available for older browsers, offline bundling and art tools.
const packed={}
for(const file of (await fs.readdir('public/models')).filter(n=>n.endsWith('.glb')&&n!=='mote.glb').sort()){
  const bytes=await fs.readFile('public/models/'+file)
  // Fingerprint U3L1 before gzip so zlib and OS headers cannot change the URL.
  const payload=packLanes(bytes)
  const path='models/'+file.slice(0,-4)+'.'+revision(payload)+'.bin'
  await fs.writeFile(out+'/'+path,gzipSync(payload,{level:6}))
  packed[file.slice(0,-4)]=['./'+path,bytes.length]
}
await build({entryPoints:['src/main.js'],bundle:true,minify:true,format:'iife',target:'es2021',outfile:out+'/app.js',define:{__ART__:JSON.stringify(files),__MODEL_PACK__:JSON.stringify(packed)},legalComments:'eof'})
const read=p=>fs.readFile(p,'utf8')
let css=await read('src/style.css')+'\n'+await read('src/mote.css')+'\n'+await read('src/cold.css')+'\n'+await read('src/journal.css')+'\n'+await read('src/thermal.css')+'\n'+await read('src/grip.css')+'\n'+await read('src/survey.css')+'\n'+await read('src/kite.css')+'\n'+await read('src/link.css')+'\n'+await read('src/relay.css')+'\n'+await read('src/zero.css')+'\n'+await read('src/trim.css')+'\n'+await read('src/prime.css')+'\n'+await read('src/exhibit.css')+'\n'+await read('src/cupola.css')+'\n'+await read('src/gantry.css')+'\n'+await read('src/rail.css')+'\n'+await read('src/far.css')+'\n'+await read('src/until.css')
await fs.writeFile(out+'/ui.css',css)
const notices=['THREE-LICENSE','space-grotesk','ibm-plex-mono']
for(const topic of ['PHYSICS','EARTH','GAME']){
  const source=await read('docs/'+topic+'.md').catch(()=>null)
  if(source){await fs.writeFile(out+'/'+topic+'.txt',source);notices.push(topic)}
}
let html=(await read('index.html')).replace('<!--wordmark-->',()=>mark)
const online=html.replace('./app.js','./app.js?v='+revision(await fs.readFile(out+'/app.js'))).replace('./ui.css','./ui.css?v='+revision(css))
await fs.writeFile(out+'/index.html',online)
console.log('Built',out,files.length,'studies')
if(!test){
  const url=async (file,type)=>'data:'+type+';base64,'+(await fs.readFile(out+'/'+file)).toString('base64')
  const assets={}
  for(const k of ['day','night','weather','world','lights','clouds','strata'])assets[k]=await url('earth/'+k+'.jpg','image/jpeg')
  for(const k of ['coast','pacific','basalt','polyimide','ceramic'])assets[k]=await url('earth/'+k+'.png','image/png')
  for(const k of ['arm','aurora','sunrise','keel','mimo','mimokey','coldplate','manifold','mandrel','grip','tide','kite','echo','closed','flock','crosslink','vernier','limen','tern','palisade','cupola','gantry','seed','rail','eva'])assets[k]=await url('models/'+k+'.glb','model/gltf-binary')
  for(const k of ['score','launch','eclipse','dawn','voyage','patrol','return','arc'])assets[k==='launch'?'launchSound':k]=await url('audio/'+k+'.mp3','audio/mpeg')
  for(const f of (await fs.readdir('public/journal')).filter(k=>k.endsWith('.jpg')).sort()){
    assets['journal/'+f.slice(0,-4)]=await url('journal/'+f,'image/jpeg')
  }
  for(const f of files)assets[f]=await url('art/'+f,'image/png')
  for(const k of ['grotesk','bold','plex']){
    const file='fonts/'+k+'.woff2'
    css=css.replace('./'+file,await url(file,'font/woff2'))
  }
  // The map & backup are already in the data dictionary. Use it once
  // to keep the offline file and the browser's decoded art cache smaller.
  css=css.replace("url('./art/01-daybreak.png')",'var(--daybreak)').replace("url('./art/25-tidal-delta.png')",'var(--bay)')
  const script=(await read(out+'/app.js')).replaceAll('</script','<\\/script')
  const txt=await Promise.all(notices.map(n=>read(out+'/'+n+'.txt')))
  const poster=await url('first-light.webp','image/webp')
  html=html.replace('./first-light.webp',()=>poster).replace('<link rel="stylesheet" href="./ui.css">',()=>'<style>'+css+'</style>')
    .replace('<script defer src="./app.js"></script>','')
    .replace('</body>',()=>'<script>window.orbitAssets='+JSON.stringify(assets)+'</script><script>'+script+'</script></body>')
    .replace('</html>',()=>'<!-- '+txt.join('\n').replaceAll('--','—')+' -->\n</html>')
  await fs.writeFile(dist+'/UMBRA-35-Flight.html',html)
  console.log('Single-file build:',Buffer.byteLength(html),'bytes')
}
