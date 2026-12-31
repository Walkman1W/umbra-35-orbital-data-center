// Real-time game geometry, shaders and camera path. Temporal subframes
// share the same pure state evaluator as the interactive preview.
import {recorder} from './sequence.mjs'
import {arcCuts,arcDuration,arcChapters,arcFrame} from '../../src/arc.js'
import {patrolCuts,patrolDuration,patrolChapters,inspectionFrame} from '../../src/inspection.js'
import {sequence as voyageCuts,duration as voyageDuration,chaptersAt as voyageChapters,sequenceIndex,previewFrame} from '../../src/prologue.js'
import {ramp} from '../../src/flight.js'
import {mark} from '../../src/glyph.js'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createHash} from 'node:crypto'
import {mkdir,writeFile,statfs,readFile,rename,access} from 'node:fs/promises'
import {basename,dirname} from 'node:path'

import {metadata} from './chapters.mjs'
import {sunChapters,sunCuts,firstLightFrame} from './firstlight.mjs'
const sunrise=process.argv.includes('--sunrise')
const patrol=process.argv.includes('--patrol')
const arc=process.argv.includes('--arc')
const premium=patrol||sunrise||arc
const useGPU=process.argv.includes('--gpu')
const [sequence,duration,chaptersAt,evalFrame]=arc?[arcCuts,arcDuration,arcChapters,arcFrame]:sunrise?[sunCuts,30,sunChapters,firstLightFrame]:patrol?
 [patrolCuts,patrolDuration,patrolChapters,inspectionFrame]:
 [voyageCuts,voyageDuration,voyageChapters,previewFrame]
const [out='outputs/UMBRA-35-'+(arc?'First-Return-UHD60':sunrise?'FirstLight-UHD60':patrol?'Patrol':'Voyage')+'.mp4',size='3840x2160',s='4',range='0:'+duration]=process.argv.slice(2).filter(s=>!s.startsWith('--'))
const [width,height]=size.split('x').map(Number)
const [first,last]=range.split(':').map(Number)
const fps=process.argv.includes('--60fps')?60:24,spp=Number(s),begin=first*fps,end=last*fps
if(!([1,4,8].includes(spp)&&Number.isInteger(begin)&&Number.isInteger(end)&&begin>=0&&end<=duration*fps&&begin<end&&width%2===0&&height%2===0&&width*height<=9e6))throw Error('Invalid output settings')
if(sequence.some(([tick])=>!Number.isInteger(tick*fps/24)))throw Error('Cut between frames')
const ff=process.env.FFMPEG||'ffmpeg',temp=arc?'work/arc-score':sunrise?'work/dawn60':patrol?'work/patrol-score':'work/voyage'
const audio=temp+'/master.wav'
await access(audio)
await mkdir(dirname(out),{recursive:true})
const names=arc?['Terminator','TIDE observatory','Kite','Bearing datum','Optical handover','Echo peak','Formation','Homecoming']:sunrise?['Forward airlock','Compute rows','Sunrise']:patrol?['Black start','Solar release','Coolant circuit','Cold plate','Mote','Optical handover','Dawn']:['Airlock','Ascent','Rendezvous','Unfurl','Assembly','Shipyard','Umbra','Constellation','First light']
const chapters=metadata(arc?'First Return':sunrise?'First Light':patrol?'Dawn Patrol':'Voyage',chaptersAt,names,first,last,fps)
const meta=temp+'/'+basename(out)+'.ffmeta'
await writeFile(meta,chapters)
const parts=out.slice(0,-4)+'.partial.mp4'
const stampW=Math.round(Math.min(width*.57,height*.846)),stampH=Math.round(stampW*68/526)
const image=await loadImage(Buffer.from(mark.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="'+stampW+'" height="'+stampH+'" ').replace('currentColor','#eff4f9')))
const plate=createCanvas(stampW,stampH),brush=plate.getContext('2d')
brush.drawImage(image,0,0,stampW,stampH)
const logo=brush.getImageData(0,0,stampW,stampH).data
function title(pixels,time){
 if(premium){
   const f=ramp(0,.53,time)*(1-ramp(duration-.72,duration,time))
   if(f<1)for(let i=0;i<pixels.length;i+=4){
     pixels[i]=Math.round(pixels[i]*f)
     pixels[i+1]=Math.round(pixels[i+1]*f)
     pixels[i+2]=Math.round(pixels[i+2]*f)
   }
   return pixels
 }
 if(time<.51||time>72.08){
   const background=ramp(0,.51,time)*(1-ramp(72.08,73.91,time))
   const alpha=ramp(72.4,73.65,time)*(1-ramp(74.421,74.992,time))
   for(let i=0;i<pixels.length;i+=4){
     pixels[i]=Math.round(pixels[i]*background)
     pixels[i+1]=Math.round(pixels[i+1]*background)
     pixels[i+2]=Math.round(pixels[i+2]*background)
   }
   if(alpha>0){
     const x=(width-stampW)>>1,y=(height-stampH)>>1
     for(let v=0;v<stampH;v++){
       let j=(x+(y+v)*width)*4
       for(let i=v*stampW*4;i<(v+1)*stampW*4;i+=4,j+=4){
         const a=alpha*logo[i+3]/255
         if(!a)continue
         for(let k=0;k<3;k++)pixels[j+k]=Math.round(a*logo[i+k]+(1-a)*pixels[j+k])
       }
     }
   }
 }
 return pixels
}
const check=async()=>{
 const disk=await statfs(dirname(out))
 if(disk.bsize*disk.bavail<2610000000)throw Error('Insufficient disk reserve')
}
await check()
const r=await recorder(width,height,spp,evalFrame,useGPU)
const codec=['-c:v','libx264','-preset',premium?'slow':'medium','-crf',spp>1?premium?'15':'15.8':'18','-threads',premium?'7':'5','-g',String(fps*5),
 '-force_key_frames',sequence.map(([n])=>n/24-begin/fps).filter(t=>t>=0&&t<last-first).join(',')||'0','-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709']
const child=spawn(ff,['-y','-hide_banner','-loglevel','error','-f','rawvideo','-pixel_format','rgba','-video_size',size,'-framerate',String(fps),'-i','pipe:0',
 '-ss',String(first),'-i',audio,'-f','ffmetadata','-i',meta,
 '-map','0:v:0','-map','1:a:0','-map_metadata','2','-map_chapters','2','-t',String(last-first),'-filter_threads','2',
 '-vf','scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709',...codec,
 '-c:a','aac','-b:a','256k','-movflags','+faststart',parts],{windowsHide:true,stdio:['pipe','ignore','inherit']})
let failure
const elapsed=()=>Number(((performance.now()-start)/1000).toFixed(2))
const start=performance.now(),record=[]
child.on('error',e=>{failure=e});child.stdin.on('error',e=>{failure=e})
const wait=new Promise(resolve=>child.on('close',resolve))
try{
 await once(child,'spawn')
 const frameTimes=sequence.map(([f])=>f*fps/24)
 for(let i=begin;i<end;i++){
   if(i%120===0)await check()
   const t=(i+.5)/fps
   const pixels=title(r.frame(t,.495/fps),t)
   if(failure||child.stdin.destroyed)throw failure||Error('Encoder exited early')
   // Record every frame's checksum separately from the compressed movie.
   record.push([i,createHash('sha256').update(pixels).digest('hex'),r.game.metrics.at(-1).calls])
   if(!child.stdin.write(pixels))await once(child.stdin,'drain')
   if(i===begin||(i+1)%24===0||i+1===end)console.log(i+1,'/',end,sequence[sequenceIndex(i,frameTimes)][1],elapsed()+'s')
 }
 child.stdin.end()
 const status=await wait
 if(status!==0||failure)throw failure||Error('Encoder exited '+status)
 const unique=new Set(record.map(r=>r[1])).size
 if(unique<record.length*.991)throw Error('Unexpected repeated frames '+unique)
 await writeFile(temp+'/'+basename(out)+'.frames.json',JSON.stringify({first,last,width,height,spp,fps,useGPU,unique,elapsed:elapsed(),frames:record}))
 await rename(parts,out)
 console.log('Rendered',out,record.length,'frames',unique,'unique')
}finally{
 if(child.stdin.writable)child.stdin.end()
 r.release()
}
