// Precompute preview mip levels only. Run at the repository root with
// node tools/flight-levels.mjs [path to ffmpeg]. Game builds use the
// checked-in levels. Authoring files and full quality maps stay intact.
import {mkdirSync,statSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
const dir='public/levels/r1/'
mkdirSync(dir,{recursive:true})
let bytes=0
for(const [file,width,quality] of [
 ['day.jpg',1280,3],['night.jpg',1280,3],['weather.jpg',1280,4],
 ['world.jpg',1536,4],['lights.jpg',1536,3],['clouds.jpg',1536,5],
 ['strata.jpg',1536,4],['polyimide.png',128],['ceramic.png',256],['bay.webp',768,84]
]){
 const bay=file==='bay.webp',coating=file.endsWith('.png')
 const original=bay?'concepts/25-tidal-delta.png':'public/earth/'+file
 const codec=coating?['-pix_fmt','rgb24','-pred','mixed','-compression_level','9']:
   bay?['-c:v','libwebp','-quality',String(quality)]:['-q:v',String(quality),'-pix_fmt','yuvj420p']
 execFileSync(process.argv[2]||'ffmpeg',['-v','error','-nostdin','-y','-i',original,
   '-vf','scale='+width+':-2:flags='+(bay?'lanczos':'area'),'-frames:v','1',...codec,'-update','1',dir+file],{windowsHide:true})
 const size=statSync(dir+file).size
 bytes+=size
 console.log(file,size)
}
console.log('Total preview bytes',bytes)
