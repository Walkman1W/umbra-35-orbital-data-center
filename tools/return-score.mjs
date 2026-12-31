// First Return. Pan the two drives with the azimuth yoke. Resample
// against the Blender track, preserving room for short acquisition tones.
// Supply the original stereo WAV as argument 1. Outputs are 48 kHz.
import {spawnSync} from 'node:child_process'
import fs from 'node:fs'
import {echoPose} from '../src/echo-rig.js'
import {ramp} from '../src/flight.js'
const ffmpeg=process.env.FFMPEG||'ffmpeg',folder=process.argv[3]||'work/audio'
const rate=48000,sec=40,tau=2*Math.PI
fs.mkdirSync(folder,{recursive:true})
function run(args,stdin=null){
 const p=spawnSync(ffmpeg,['-hide_banner','-loglevel','error','-y',...args],
  {input:stdin,maxBuffer:48*1024**2,windowsHide:true})
 if(p.error||p.status)throw p.error||Error(p.stderr.toString())
 return p.stdout
}
const raw=run(['-i',process.argv[2]||'work/audio/FirstReturn.wav','-f','f32le','-ar',String(rate),'-ac','2','pipe:1'])
const mix=new Float32Array(raw.buffer,raw.byteOffset,rate*sec*2)
let seed=0xe35f47
const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648)-1
const sin=Math.sin
function lowpass(f){
 let a=0
 const alpha=1-Math.exp(-tau*f/rate)
 return x=>(a+=alpha*(x-a))
}
function breeze(){
 const lo=lowpass(93),hi=lowpass(537),s=lowpass(1804)
 return ()=>{const n=noise();return hi(n)-lo(n)+s(n)*.084}
}
const left=breeze(),right=breeze(),surge=breeze(),drive=lowpass(6),tilt=lowpass(4)
const steps=Array.from({length:sec*96+1},(_,i)=>echoPose(i/4+1))
let t1=0,t2=0
for(let i=0;i<sec*rate;i++){
 const t=i/rate,k=Math.floor(t*96),a=steps[k],b=steps[k+1]
 const amp=drive(Math.min(1,Math.abs(a.az-b.az)*96*2.46))
 const rot=tilt(Math.min(1,Math.abs(a.alt-b.alt)*96*5.01))
 // Separate low-frequency torque ripple and higher gear tooth mesh.
 t1+=tau*(34+49*amp)/rate
 t2+=tau*(117+104*rot)/rate
 const pan=.51*sin(a.az-.8)
 const bay=ramp(3.3,4.5,t)*ramp(9.3,7.9,t)+ramp(19.6,21.4,t)*ramp(24.8,23.9,t)
 const motor=(.005+bay*.014)*(amp*(sin(t1)+.36*sin(2*t1+.57)+.067*sin(t1*6+sin(.098*t1)))
    +.314*rot*(sin(t2)+.167*sin(2*t2+.336)))
 const g=.0076+.004*sin(.6*t+2)+.0045*(1+sin(.41*t-.32*sin(.78*t)))
 const bed=surge()*g,fade=ramp(0,1.1,t)*ramp(39.95,38.3,t)
 mix[2*i]=fade*(mix[2*i]+motor*(1-pan)+left()*g+bed)
 mix[2*i+1]=fade*(mix[2*i+1]+motor*(1+pan)+right()*g+bed)
}
function tone(t,f,level,pan){
 for(let i=0;i<rate*.8;i++){
    const u=i/rate
    const v=level*Math.exp(-9.8*u)*ramp(0,.012,u)*(sin(tau*f*u)+.084*sin(tau*2.02*f*u))
    const k=2*(Math.round(t*rate)+i)
    mix[k]+=(1-pan)*v;mix[k+1]+=(1+pan)*v
 }
}
for(const [t,f,p] of [[13.56,440,-.17],[13.73,660,.1],[31.5,587,-.31],[31.75,880,.23],[36.96,880,.27],[37.28,1174,-.28]])
  tone(t,f,.012,p)
const wav=folder+'/return-mix.wav'
run(['-f','f32le','-ar',String(rate),'-ac','2','-i','pipe:0','-c:a','pcm_s24le',wav],Buffer.from(mix.buffer,mix.byteOffset,mix.byteLength))
run(['-i',wav,'-af','loudnorm=I=-25:TP=-2.2:LRA=15,aresample=48000','-c:a','libmp3lame','-q:a','2','-metadata','title=UMBRA 35 / First Return','public/audio/return.mp3'])
run(['-i',wav,'-af','loudnorm=I=-18.4:TP=-2.1:LRA=14,aresample=48000','-c:a','pcm_s24le',folder+'/return-master.wav'])
