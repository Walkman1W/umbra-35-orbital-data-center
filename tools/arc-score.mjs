// First Return. Start with the original 60-second stereo cue. Add tactile
// structure-borne effects, two short confirmation motifs and a separate
// subalpine sound field during the receiver pass. All events in seconds.
import {spawnSync} from 'node:child_process'
import fs from 'node:fs'
import {ramp} from '../src/flight.js'
const tool=process.env.FFMPEG||'ffmpeg',folder=process.argv[3]||'work/arc-score'
const rate=48000,sec=60,rad=2*Math.PI
const src=process.argv[2]
if(!src)throw Error('Provide a 60 s stereo WAV as argument 1')
fs.mkdirSync(folder,{recursive:true})
function convert(args,input){
 const child=spawnSync(tool,['-hide_banner','-loglevel','error','-y',...args],{input,maxBuffer:64*1024**2,windowsHide:true})
 if(child.error||child.status!==0)throw child.error||Error(child.stderr.toString())
 return child.stdout
}
const raw=convert(['-i',src,'-ar',String(rate),'-ac','2','-f','f32le','pipe:1'])
if(raw.length<rate*sec*8)throw Error('Short source WAV')
const mix=new Float32Array(raw.buffer,raw.byteOffset,rate*sec*2)
let seed=11241986
const noise=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2147483648-1)
const sin=Math.sin
function low(cut){
 let prev=0
 const g=1-Math.exp(-rad*cut/rate)
 return v=>(prev+=g*(v-prev))
}
function air(){
 const bass=low(74),mid=low(506),high=low(2390)
 return ()=>{const v=noise();return .63*(mid(v)-bass(v))+.046*high(v)}
}
function add(i,v,p){
 mix[2*i]+=v*(1-p);mix[2*i+1]+=v*(1+p)
}
const west=air(),east=air(),valley=air()
for(let i=0;i<rate*sec;i++){
 const t=i/rate
 const wind=ramp(37.02,38.28,t)*ramp(50.42,49.33,t)*(.017+.009*sin(.65*t+.44*sin(t))+.004*sin(2.51*t))
 const shared=valley()*wind*.42
 const fade=ramp(0,.43,t)*ramp(59.98,58.17,t)
 mix[2*i]=fade*(mix[2*i]+west()*wind+shared)
 mix[2*i+1]=fade*(mix[2*i+1]+east()*wind+shared)
}
function drive(a,b,f,vol,pan,click=false){
 const start=Math.round(rate*a),len=Math.round(rate*(b-a))
 const brush=air()
 let r=0
 for(let i=0;i<len;i++){
   const x=i/len,env=ramp(0,.217,x)*ramp(1,.733,x)
   r+=rad*f/rate*(.51+.49*env+.018*sin(15*x))
   const sep=.44*(x-.5)+pan
   const y=env*vol*(sin(r)+.31*sin(r*2+.024)+.153*sin(r*4.011)+.057*sin(9*r+.173*sin(5.1*r))+brush()*.41)
   add(start+i,y,sep)
 }
 if(click)latch(b-.105,vol*1.38,pan+.15)
}
function latch(t,vol,pan){
 const n=Math.round(rate*t),air70=low(735)
 for(let i=0;i<rate*.32;i++){
   const s=i/rate
   const k=vol*ramp(0,.002,s)*(Math.exp(-32*s)*sin(448*s+1.7*sin(46*s))+.27*Math.exp(-75*s)*sin(3037*s)+.061*Math.exp(-36*s)*sin(15364*s)+.66*Math.exp(-51*s)*air70(noise()))
   add(n+i,k,pan)
 }
}
function confirm(t,f,level,pan){
 const n=Math.round(rate*t)
 for(let i=0;i<rate*1.63;i++){
   const s=i/rate
   const y=level*Math.exp(-6.09*s)*ramp(0,.012,s)*(sin(rad*f*s)+.07*sin(rad*2.018*f*s)+.03*sin(rad*3*f*s))
   add(n+i,y,pan)
   add(n+i+8141,.143*y,-pan)
 }
}
for(const d of [[5.12,7.464,143,.0041,-.22,true],[7.63,10.78,72,.005,-.08],[12.72,16.84,61,.0097,.23,true],
 [20.27,22.1,47,.0043,-.13],[22.57,26.94,87,.0097,.12,true],[30.03,32.49,133,.0061,-.2],
 [39.83,42.27,51,.0064,-.24],[42.17,44.78,109,.0088,.11,true]])drive(...d)
for(const c of [[10.325,587.33,.0054,-.13],[10.485,880,.0051,.17],[33.125,440,.0071,-.36],[33.4375,660,.0076,.32],
 [44.7,587.33,.008,-.34],[45,880,.011,.19],[45.3125,1174.66,.0079,.34]])confirm(...c)
const wav=folder+'/foley.wav'
convert(['-f','f32le','-ar',String(rate),'-ac','2','-i','pipe:0','-c:a','pcm_s24le',wav],Buffer.from(mix.buffer,mix.byteOffset,mix.byteLength))
for(const [gain,target] of [[-18.4,folder+'/master.wav'],[-25,'public/audio/arc.mp3']]){
 convert(['-i',wav,'-af',`loudnorm=I=${gain}:TP=-2.2:LRA=15,aresample=48000`,
   ...target.endsWith('.mp3')?['-c:a','libmp3lame','-q:a','2','-metadata','title=UMBRA 35 / First Return']:['-c:a','pcm_s24le'],target])
 console.log(target,fs.statSync(target).size)
}
