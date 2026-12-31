import fs from 'node:fs/promises'
import {build} from 'esbuild'
const out='outputs/Sunrise/',web=out+'play/'
await fs.mkdir(web+'earth',{recursive:true})
const read=f=>fs.readFile(f,'utf8')
const raw=async(f,mime)=>'data:'+mime+';base64,'+(await fs.readFile(f)).toString('base64')
const js=await build({entryPoints:['sunrise/scene.js'],bundle:true,minify:true,write:false,target:'es2021'})
const code=js.outputFiles[0].text
const html=await read('sunrise/index.html')
await fs.writeFile(web+'index.html',html.replace('src="loader.js"','src="loader.js"').replace('<script src="loader.js">','<script>window.inGame=true</script><script src="loader.js">'))
await fs.writeFile(web+'loader.js',code)
await fs.copyFile(out+'umbra-dawn.glb',web+'umbra-dawn.glb')
const assets={station:await raw(out+'umbra-dawn.glb','model/gltf-binary')}
for(const n of ['weather','day','night']){
 const f='earth/'+n+'.jpg'
 await fs.copyFile('public/'+f,web+f)
 assets[n]=await raw('public/'+f,'image/jpeg')
}
const credits=[await read('node_modules/three/LICENSE'),await read('docs/EARTH.md')].join('\n')
await fs.writeFile(out+'Sunrise.html',html.replace('<script src="loader.js"></script>',()=>'<script>window.orbitAssets='+JSON.stringify(assets)+'</script><script>'+code.replaceAll('</script','<\\/script')+'</script>')+'<!--'+credits.replaceAll('--','—')+'-->')
if(!process.argv.includes('--scene')){
 const temp='work/dawn35/snapshot/'
 await fs.mkdir(temp,{recursive:true})
 await fs.cp('src',temp+'src',{recursive:true})
 const edit=async(file,pairs)=>{
   let s=await read(temp+file)
   for(const [a,b] of pairs){if(!s.includes(a))throw Error(a);s=s.replace(a,()=>b)}
   await fs.writeFile(temp+file,s)
 }
 await edit('src/screens.js',[["home?btn('art',","home?ib('sunrise','solar',t('轨道日出','Orbital dawn'))+btn('art',"],["done?primary('commitDeploy'","done?btn('sunrise',ico('solar')+t('进入轨道日出校准','Calibrate at sunrise'),'secondary')+primary('commitDeploy'"]])
 await edit('src/main.js',[["case 'home':case 'tour':","case 'sunrise':persist();location.href='./index.html?game';return\n    case 'home':case 'tour':"],["  u.ready=true","  u.ready=true\n  if(location.hash==='#calibrated'){const q=new URLSearchParams(location.search),roll=Number(q.get('roll')),shade=Number(q.get('shade'));const preset={pv:1,fin:1,yaw:25,roll,shade,busy:''};if(Math.abs(roll)<=35&&shade>=35&&shade<=90&&geometry(preset).ready){p.deploy=preset;enter(2);history.replaceState({},'',location.pathname)}}"]])
 let pack=(await read('pack.mjs')).split('if(!test){')[0].replace("const out=test?'work/preview':'outputs/play'","const out='"+web.slice(0,-1)+"'").replace("'src/main.js'","'"+temp+"src/main.js'").replace("out+'/index.html'","out+'/game.html'")
 await fs.writeFile('work/dawn35/pack.mjs',pack)
 await import('../work/dawn35/pack.mjs')
}

