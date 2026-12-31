// The U35 prologue. Mix the original game cues with contact-transmitted
// vibrations, RCS valve noise and the optical handover tones. No services.
import {spawnSync} from 'node:child_process'
import fs from 'node:fs'
const ffmpeg=process.env.FFMPEG||'ffmpeg'
const patrol=process.argv.includes('--patrol')
const rate=48000,seconds=patrol?60:75
const tau=Math.PI*2
const folder=patrol?'work/patrol-score':'work/voyage'
fs.mkdirSync(folder,{recursive:true})
const clamp=t=>Math.max(0,Math.min(1,t))
const cut=(t,t0,t1)=>{const u=clamp((t-t0)/(t1-t0));return u*u*(3-2*u)}
const sample=new Float32Array(rate*seconds*2)
const result=(args,stdin=null)=>{
 const p=spawnSync(ffmpeg,['-hide_banner','-loglevel','error','-y',...args],
   {input:stdin,maxBuffer:60*1024**2,windowsHide:true})
 if(p.error||p.status!==0)throw p.error||Error(p.stderr.toString())
 return p.stdout
}
function tonebed(name,time,gain,shape){
 const raw=result(['-i',name.endsWith('.wav')?name:'public/audio/'+name+'.mp3','-ar',String(rate),'-ac','2','-f','f32le','pipe:1'])
 const channel=new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4)
 const head=Math.round(time*rate)*2
 for(let i=0;i<channel.length&&i+head<sample.length;i+=2){
    const a=gain*shape(i/(rate*2)+time)
    sample[i+head]+=channel[i]*a
    sample[i+head+1]+=channel[i+1]*a
 }
}
if(patrol){
 tonebed('work/audio/duty-score.wav',0,1.024,t=>cut(t,0,.47)*(1-cut(t,58.85,59.994)))
}else{
tonebed('score',0,1.48,t=>cut(t,0,.51)*(1-cut(t,44.7,49.9))*(1-.41*cut(t,7,9)*(1-cut(t,14.2,17))))
tonebed('launch',5.7,.61,t=>cut(t,5.7,6.3)*(1-cut(t,13.05,16.24)))
tonebed('dawn',45,1.24,t=>cut(t,45,49.4)*(1-cut(t,73.28,74.99)))
}
let seed=0x3465d094
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1}
function play(start,length,pan,fx){
 const left=Math.sqrt((1-pan)*.5),right=Math.sqrt((1+pan)*.5)
 const end=Math.min(sample.length/2,Math.floor((start+length)*rate))
 const begin=Math.round(start*rate)
 let memory=0
 for(let i=begin;i<end;i++){
   const t=(i-begin)/rate
   const v=fx(t,t/length)*cut(t,0,.0023)*(1-cut(t,length-.018,length))
   memory+=.342*(v-memory)
   const conducted=patrol?.329*memory:v
   sample[i*2]+=left*conducted;sample[i*2+1]+=right*conducted
 }
}
function thud(at,volume,tone=57,pan=0){
 let hiss=0,rumble=0
 play(at,1.75,pan,t=>{
    hiss+=.31*(random()-hiss)
    rumble+=.043*(random()-rumble)
    return volume*(Math.sin(tau*(tone*t+1.62*(1-Math.exp(-51*t))))*.91*Math.exp(-6*t)+
      hiss*.84*Math.exp(-31*t)+rumble*.75*Math.exp(-3.2*t)+Math.sin(tau*tone*6.31*t)*Math.exp(-12*t)*.17)
 })
}
function line(at,duration,pan,frequency,end,amp){
 let phase=0
 play(at,duration,pan,(t,f)=>{
   phase+=tau/rate*(frequency+(end-frequency)*cut(f,.08,.8))
   return amp*(Math.sin(phase)+.31*Math.sin(phase*2.04))*cut(f,0,.11)*(1-cut(f,.21,1))
 })
}
function latch(at,pan=0,strength=1){
 valve(at,.19,pan,.079*strength)
 thud(at,.141*strength,87,pan)
 valve(at+.108,.098,pan*.8,.117*strength)
 thud(at+.112,.084*strength,123,pan*.81)
 for(const [freq,amp,decay] of [[1328,.016,26],[886,.011,24],[2387,.007,26],[353,.014,11.1]]){
   play(at+.113,.86,pan,t=>strength*amp*Math.sin(tau*freq*t)*Math.exp(-decay*t))
 }
}
function actuator(at,span,pan,force=.9){
 let mid=0,low=0,phase=0
 play(at,span,pan,(t,f)=>{
   mid+=.134*(random()-mid);low+=.045*(mid-low)
   const speed=(.62+.38*cut(f,0,.18))*(1-.53*cut(f,.81,1))
   phase+=tau/rate*(148*speed+.73*Math.sin(t*47))
   const env=cut(f,0,.118)*(1-cut(f,.86,1))
   return force*env*(.082*(mid-low)+.0127*Math.sin(phase)+.003*Math.sin(phase*4.05)+.0051*Math.sin(phase*2.12))
 })
}
function valve(at,len,pan,amp){
 let hiss=0,body=0
 play(at,len,pan,(t,f)=>{
   hiss+=.42*(random()-hiss);body+=.064*(hiss-body)
   return amp*(.64*hiss+.51*body)*cut(f,0,.044)*(1-cut(f,.35,1))
 })
}
if(patrol){
 // All effects are structural vibrations or receiver tones on the station.
 // Cue times correspond to actuator events in inspection.js.
 for(const [t,x] of [[.15,-.28],[.695,.29],[1.354,-.27]])latch(t,x,.42)
 actuator(.2,3,-.1,.617);line(2.6,2.05,.036,78,111,.018)
 thud(4.987,.112,45)
 const clock=t=>5+t/2.58
 const stages=[[0,7,1],[7,12,.47],[12,21,1],[21,29,.38],[29,32.5,.89],[32.5,37.695,.22]]
 let speed=0,phase=0,noise=0
 play(5,37.695/2.58,.142,t=>{
   const target=stages.find(([a,b])=>t*2.58>=a&&t*2.58<b)?.[2]??.15
   speed+=.000216*(target-speed)
   phase+=tau*(44+speed*67)/rate
   noise+=.26*(random()-noise)
   return (.016*Math.sin(phase)+.007*Math.sin(phase*3.17)+.005*Math.sin(phase*7.2)+
      .041*noise*(.52+.48*Math.sin(phase*.211)**2))*speed
 })
 for(const [at,,v] of stages.slice(1)){latch(clock(at),.217,.35);line(clock(at),.268,.07,123,110*v,.018)}
 latch(clock(37.695),.1,1.11)
 actuator(20.42,3.11,.11,.83)
 for(let i=0;i<3;i++)latch(21.38+i*.902,(i-1)*.184,.263)
 valve(23.33,2.45,-.32,.054);valve(23.81,1.6,.42,.023)
 actuator(25.39,1.46,.23,.61);latch(27.15,.146,.58)
 latch(27.55,.31,.66);valve(27.846,.81,.33,.048)
 actuator(28.44,1.916,-.16,.9);latch(30.481,-.19,.57)
 latch(31.046,-.34,.57);line(31.35,.6,-.16,436,440,.016);latch(31.941,-.24,.6)
 actuator(32.083,1.973,.124,.91)
 latch(34.025,.33,.75);actuator(34.046,.909,.158,.654);latch(34.86,.12,.74)
 line(35.22,1.57,-.18,175,94,.023)
 for(const t of [39.55,39.99,40.41])valve(t,.365,.204,.063)
 actuator(41.849,1.971,-.13,.616);thud(43.789,.097,60,-.22)
 actuator(43.949,.58,-.142,.53);latch(44.516,-.16,.75)
 line(44.66,.87,.029,651,659,.024)
 latch(45.151,.14,.52);actuator(45.37,1.766,.23,.64)
 actuator(47.56,.42,.21,.42)
 for(let j=0;j<3;j++)line(48.143+j*.175,.35,.363,440+j*110,439+j*110,.019)
 line(51.215,.516,-.32,872,880,.033);line(51.432,.77,.36,657,659,.026)
 line(52.51,3.42,.012,68,41,.027)
}else{
// The opening airlock, vent lines, ignition and hold-down release.
line(.31,1.73,-.13,135,54,.058);latch(1.63,-.19,.58)
valve(3.23,2.72,-.34,.023);valve(4.72,1.84,.44,.018)
for(let i=0;i<3;i++)line(6.26+i,.183,-.14,648,647,.031)
thud(8.56,.137,42);thud(9.11,.12,37);valve(12.24,1.355,0,.048)
for(const [t,pan] of [[16.24,-.58],[16.34,.58],[18.94,.25],[20.95,-.21],[21.04,.23],[23.88,-.23]]){
 latch(t,pan,.88);valve(t,.944,pan,.072)
}
valve(27.57,.68,-.72,.057);valve(28.21,.52,.59,.05);valve(29.23,.44,.48,.032)
line(30.26,.4,.36,443,445,.025);actuator(31.21,1.17,.31)
latch(32.37,-.14,1.35)
actuator(33.24,3.46,-.27);actuator(33.76,3.31,.34,.61)
for(let i=0;i<7;i++)latch(34.62+i*.347,(i-3)*.19,.27)
actuator(37.37,3.44,.07,.6)
for(let i=0;i<3;i++)latch(39.64+i*.435,(i-1)*.49,.566)
actuator(41.1,2.63,-.31,.69);latch(43.57,-.21)
actuator(43.8,1.235,.18,.61);latch(45.33,.146,.61)
valve(46.44,1.27,-.26,.024);valve(47.18,1.05,.22,.024)
valve(49.64,1.596,.27,.035);latch(51.72,.23,.89)
line(54.32,2,0,82,37,.066)
line(56.58,1.16,-.19,185,76,.031)
for(let i=0;i<3;i++){
 const f=[554.37,659.26,830.61][i]
 for(let j=0;j<3;j++)line(58.32+i*.615+j*.19,.62,(-.451+.416*i)*(j%2?-1:1),f,1.002*f,.036/(j*3+1))
}
for(let i=0;i<3;i++)line(61.15+.94*i,.581,(i-1)*.55,438+i*111,439+i*111,.034)
thud(64.019,.09,42);line(68.78,2,.14,91,53,.033)
}
// Short early reflections model a listening position inside the housing.
const mix=new Float32Array(sample.length)
let peak=0,power=0
for(let i=0;i<sample.length;i++){
 const v=sample[i]+.096*(sample[(i-3118)^1]||0)+.051*(sample[i-5416]||0)+.035*(sample[(i-8894)^1]||0)
 mix[i]=.909*Math.tanh(1.32*v)
 peak=Math.max(peak,Math.abs(mix[i]));power+=mix[i]**2
}
console.log({peak:20*Math.log10(peak),rms:10*Math.log10(power/sample.length)})
const wav=folder+'/mix.wav'
result(['-f','f32le','-ar',String(rate),'-ac','2','-i','pipe:0','-c:a','pcm_s24le',wav],Buffer.from(mix.buffer))
result(['-i',wav,'-af',patrol?'loudnorm=I=-26:TP=-2:LRA=12,aresample=48000':'loudnorm=I=-24:TP=-2:LRA=11,aresample=48000','-c:a','libmp3lame','-q:a','2','-metadata',patrol?'title=UMBRA 35 / Dawn Patrol':'title=UMBRA 35 / Voyage',patrol?'public/audio/patrol.mp3':'public/audio/voyage.mp3'])
result(['-i',wav,'-af',patrol?'loudnorm=I=-18.6:TP=-1.9:LRA=12,aresample=48000':'loudnorm=I=-16:TP=-1.8:LRA=12,aresample=48000','-c:a','pcm_s24le',folder+'/master.wav'])
