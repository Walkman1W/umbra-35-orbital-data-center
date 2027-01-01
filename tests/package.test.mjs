import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {predict} from '../src/physics.js'
const art=(await readdir('concepts')).filter(f=>f.endsWith('.png'))
const dist=process.env.UMBRA_BUILD||'outputs/UntilSunrise'
const file=await readFile(dist+'/UMBRA-35-Flight.html','utf8')
test('all art, Earth, model and audio sources are embedded byte for byte and deployed',async()=>{
 const start='<script>window.orbitAssets='
 assert.ok(file.includes(start))
 const off=file.indexOf(start)+start.length
 const embedded=JSON.parse(file.slice(off,file.indexOf('</script>',off)))
 const paths=Object.fromEntries(art.map(n=>[n,'art/'+n]))
 for(const k of ['day','night','weather','world','lights','clouds','strata'])paths[k]='earth/'+k+'.jpg'
 for(const k of ['coast','pacific','basalt','polyimide','ceramic'])paths[k]='earth/'+k+'.png'
 for(const k of ['arm','aurora','sunrise','keel','mimo','mimokey','coldplate','manifold','mandrel','grip','tide','kite','echo','closed','flock','crosslink','vernier','limen','tern','palisade','cupola','gantry','seed','rail','eva'])paths[k]='models/'+k+'.glb'
 for(const k of ['score','launch','eclipse','dawn','voyage','patrol','return','arc'])paths[k==='launch'?'launchSound':k]='audio/'+k+'.mp3'
 const thumbnails=(await readdir('public/journal')).filter(n=>n.endsWith('.jpg'))
 assert.equal(thumbnails.length,62)
 for(const f of thumbnails)paths['journal/'+f.slice(0,-4)]='journal/'+f
 assert.equal(art.length,40)
 assert.deepEqual(Object.keys(embedded).sort(),Object.keys(paths).sort())
 for(const [k,path] of Object.entries(paths)){
  const expected=await readFile(art.includes(k)?'concepts/'+k:'public/'+path)
  const site=await readFile(dist+'/play/'+path)
  assert.ok(site.equals(expected),path)
  assert.ok(Buffer.from(embedded[k].split(',')[1],'base64').equals(expected),k)
  if(k==='01-daybreak.png'||k==='25-tidal-delta.png')assert.equal(file.indexOf(embedded[k]),file.lastIndexOf(embedded[k]))
 }
})
test('inline CSS contains all three typefaces and the JavaScript bundle is shared',async()=>{
 const css=file.slice(file.indexOf('<style>'),file.indexOf('</style>'))
 assert.ok(!css.includes('url(\'./'))
 for(const name of ['grotesk','bold','plex']){
   const data=await readFile(dist+'/play/fonts/'+name+'.woff2')
   assert.ok(css.includes('font/woff2;base64,'+data.toString('base64')),name)
 }
 const script=await readFile(dist+'/play/app.js','utf8')
 assert.ok(file.includes('<script>'+script.replaceAll('</script','<\\/script')+'</script></body>'))
 const layers=['style','mote','cold','journal','thermal','grip','survey','kite','link','relay','zero','trim','prime','exhibit','cupola','gantry','rail','far','until']
 const styles=await Promise.all(layers.map(name=>readFile('src/'+name+'.css','utf8')))
 const site=await readFile(dist+'/play/ui.css','utf8')
 assert.ok(site===styles.join('\n'),'The web release must contain all CSS layers in order')
 const suffix=styles.slice(layers.indexOf('journal')).join('\n').replace("url('./art/25-tidal-delta.png')",'var(--bay)')
 assert.ok(css.endsWith(suffix),'The offline release must match the web UI through the final layer')
 assert.ok(css.includes('var(--daybreak)')&&file.includes('--bay')&&file.includes('25-tidal-delta.png'))
 assert.ok(file.includes('SIL OPEN FONT LICENSE'))
})
test('No external launch scripts, stylesheets or font downloads. Local source notices retained',()=>{
 assert.doesNotMatch(file,/<script [^>]*src=|<link rel="stylesheet"|@import url\(/)
 assert.ok(file.includes('NASA Worldview'))
 assert.ok(file.includes('The MIT License')||file.includes('MIT License'))
})
test('Classic mission teaches three independent reasons to revise a design',()=>{
 assert.equal(predict({load:100,panels:12}).end.toFixed(2),'44.99')
 assert.equal(predict({load:95,panels:8}).margin.toFixed(2),'-24.72')
 assert.equal(predict({load:85,panels:12}).tasks,127.5)
 assert.equal(predict({load:95,panels:10}).success,true)
 assert.equal(predict({load:90,panels:12}).success,true)
})
