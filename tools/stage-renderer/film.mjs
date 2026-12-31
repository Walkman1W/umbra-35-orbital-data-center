import {stage} from './stage.mjs'
import {dawnReel} from '../../src/shots.js'
import {compositor} from './supersample.mjs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {access,mkdir,statfs} from 'node:fs/promises'
const [out='outputs/UMBRA-35-FirstLight.mp4',size='3840x2160',n='4',rate='24',pilot='0']=process.argv.slice(2)
const [width,height]=size.split('x').map(Number)
const fps=Number(rate),samples=Number(n)
const stop=Number(pilot)||fps*30
if(!([24,30,48,60].includes(fps)&&width*height<=9000000&&stop>0&&stop<=fps*30))throw Error('Invalid output size or time')
const ffmpeg=process.env.FFMPEG||'ffmpeg'
const music=process.env.UMBRA_MUSIC||'public/audio/dawn.mp3'
await access(music)
await mkdir('outputs',{recursive:true})
const free=await statfs('.')
if(free.bsize*free.bavail<2700000000)throw Error('Disk headroom insufficient')
const world=await stage({width,height})
const start=performance.now()
const draw=compositor(world,width*height,samples)
const args=['-hide_banner','-loglevel','error','-y','-f','rawvideo','-pixel_format','rgba','-video_size',size,'-framerate',rate,'-i','pipe:0','-i',music,
  '-map','0:v:0','-map','1:a:0','-t',String(stop/fps),'-filter_threads','2',
  '-af','volume=5.5dB,afade=t=in:st=0:d=0.45,afade=t=out:st=28.4:d=1.59',
  '-vf','scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p,fade=in:st=0:d=0.45,fade=out:st=29.34:d=0.65',
  '-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-crf','15','-preset','medium','-threads','5',
  '-c:a','aac','-b:a','256k','-movflags','+faststart','-metadata','title=UMBRA 35 | First Light','-metadata','comment=In-engine camera sequence · 30 seconds in low Earth orbit',out]
const child=spawn(ffmpeg,args,{windowsHide:true,stdio:['pipe','ignore','inherit']})
let error
child.on('error',e=>{error=e})
child.stdin.on('error',e=>{error=e})
const exit=new Promise(res=>child.on('close',res))
try{
  await once(child,'spawn')
  for(let i=0;i<stop;i++){
    const pixels=draw(offset=>{
      const phase=(i+.5+.57*(offset-.5))/(30*fps)
      const pose=dawnReel(phase,width/height)
      return {camera:pose.key,phase,pose}
    })
    if(error)throw error
    if(child.stdin.destroyed)throw Error('Encoder exited early')
    if(!child.stdin.write(pixels))await once(child.stdin,'drain')
    if(i===0||(i+1)%fps===0||i+1===stop){
      console.log('Rendered',i+1,'/',stop,Math.round((performance.now()-start)*.001)+'s')
    }
  }
  child.stdin.end()
  const status=await exit
  if(status!==0||error)throw error||Error('Encoder error '+status)
  console.log('Exported',out)
}finally{
  if(child.stdin.writable)child.stdin.end()
  world.release()
}
