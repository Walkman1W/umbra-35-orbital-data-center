// Cache small, local menu previews from this game's supersampled captures.
// The playable scenes themselves never read back their canvas or use these
// images for skyboxes. The shipped directory already contains all thumbnails.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {mkdir,writeFile,readdir} from 'node:fs/promises'
const folder='public/journal'
const root=process.argv[2]||'outputs/Frames'
const picks=process.argv.slice(3)
const keys=picks.length?picks:(await readdir(root)).filter(n=>n.endsWith('.png')).sort()
await mkdir(folder,{recursive:true})
const canvas=createCanvas(896,504),ctx=canvas.getContext('2d')
ctx.imageSmoothingEnabled=true
ctx.imageSmoothingQuality='high'
let size=0
for(const key of keys){
 const [name,stem]=key.split('=')
 const source=await loadImage(root+'/'+name)
 if(source.width!==3840||source.height!==2160)throw Error('Unexpected frame '+name)
 ctx.drawImage(source,0,0,canvas.width,canvas.height)
 const jpg=await canvas.encode('jpeg',86)
 await writeFile(folder+'/'+(stem?stem+'.jpg':name.replace('.png','.jpg')),jpg)
 size+=jpg.length
}
console.log(keys.length,'views',size,'bytes')
