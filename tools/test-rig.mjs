// Unit-level driver for the game's own clock, event handlers, storage and
// state machine. Uses a document implementation without layout, networking,
// graphics, a media decoder, native windows or any browser.
import {key as saveKey} from '../src/profile.js'
import vm from 'node:vm'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {parseHTML} from 'linkedom'
const files=fs.readdirSync('concepts').filter(f=>f.endsWith('.png'))
const html=fs.readFileSync('index.html','utf8')
const bundle=await build({
 entryPoints:['src/main.js'],format:'iife',platform:'browser',target:'es2021',bundle:true,write:false,
 define:{__ART__:JSON.stringify(files)},
 plugins:[{name:'test-projection',setup(b){
   b.onResolve({filter:/^\.\/director\.js$/},()=>({path:'mock-render',namespace:'test'}))
   b.onLoad({filter:/^mock-render$/,namespace:'test'},()=>({contents:'export const director=globalThis.testRig'}))
 }}]
})
const source=new vm.Script(bundle.outputFiles[0].text,{filename:'game-controller.js'})
const level=()=>({value:0,cancelScheduledValues(){},setTargetAtTime(v){this.value=v},setValueAtTime(){},exponentialRampToValueAtTime(){}})
const instrument=()=>({gain:level(),type:'sine',frequency:level(),Q:level(),connect(){},start(){},stop(){}})
export function testRig({start='#sunrise',save,flat=false,deferReady=false}={}){
 const {document,window}=parseHTML(html)
 // linkedom caches a template's first fragment. The browser reparses
 // it whenever innerHTML is assigned, and exposes a live childNodes list.
 const create=document.createElement.bind(document)
 document.createElement=function(name,...args){
   if(name!=='template')return create(name,...args)
   return {set innerHTML(v){const e=create('template');e.innerHTML=v;this.content=e.content}}
 }
 const get=id=>document.getElementById(id)
 const modal=get('modal')
 for(const modal of [get('modal'),get('recovery')]){
 modal.close=()=>{modal.removeAttribute('open');modal.open=false}
 modal.showModal=()=>{modal.setAttribute('open','');modal.open=true}
 }
 document.hidden=false
 Object.getPrototypeOf(document.body).scrollTo=()=>{}
 const location={hash:start,pathname:'/test',search:''},frames=[]
 let now=0,project,ready,display,inspect,take,select,manual,audio,state=save===undefined?null:JSON.stringify(save)
 const history={replaceState(...args){location.hash=args.at(-1).match(/#.*/)?.[0]||''}}
 const slots=new Map()
 const localStorage={getItem:k=>k===saveKey?state:slots.get(k)??null,setItem:(k,v)=>{
   if(k===saveKey)state=v
   else slots.set(k,v)
 },removeItem:k=>slots.delete(k)}
 let timers=0
 const media=[]
 class Audio {
   constructor(path){this.path=path;this.dataset={};this.currentTime=0;this.paused=true;this.playbackRate=1;media.push(this)}
   play(){this.paused=false;return Promise.resolve()}
   pause(){this.paused=true}
 }
 class AudioContext {
   constructor(){audio=this;this.state='running';this.currentTime=0;this.sampleRate=12000}
   suspend(){this.state='suspended';return Promise.resolve()}
   resume(){this.state='running';return Promise.resolve()}
   createGain(){return instrument()}
   createOscillator(){return instrument()}
   createBiquadFilter(){return instrument()}
   createDynamicsCompressor(){return {threshold:level(),knee:level(),ratio:level(),connect(){}}}
   createBuffer(){return {getChannelData:()=>new Float32Array(1024)}}
   createBufferSource(){return instrument()}
   createMediaElementSource(){return instrument()}
 }
 const errors=[]
 const scope=vm.createContext({
   console:{...console,error:e=>errors.push(String(e))},window:{document,addEventListener:window.addEventListener.bind(window)},document,location,history,localStorage,
   performance:{now:()=>now},requestAnimationFrame:fn=>frames.push(fn),innerWidth:1280,innerHeight:720,devicePixelRatio:1,
   setTimeout:()=>++timers,clearTimeout(){},Audio,AudioContext,URL,AbortController,
   testRig:(host,read,hit,complete,release,surface,status)=>{
     display=status
     inspect=read;select=hit;ready=complete;manual=release
     // director.resize() observes initial state before returning its lens.
     // A cold deep link has no previous renderer to supply these fields.
     take=read()
     return project={fit(){},resize(){},dispose(){},unavailable:()=>false,photo(){},zoom(){},render(){take=read()},lens:{fov:38,exposure:1,tilt:0,sun:1,supported:true,distance:0,diameter:0,depth:1,samples:0,total:8}}
   }
 })
 source.runInContext(scope,{timeout:5000})
 assert.ok(project,'controller did not initialize')
 if(!deferReady)ready(!flat)
 function advance(sec=0,step=.1){
   const count=Math.max(1,Math.ceil(sec/step))
   for(let i=0;i<count;i++){
     const dt=sec/count
     now+=1000*dt
     if(audio?.state==='running'){
        audio.currentTime+=dt
        for(const m of media)if(!m.paused)m.currentTime+=dt*m.playbackRate
     }
     assert.ok(frames.length>=1&&frames.length<=4)
     for(const fn of frames.splice(0))fn(now)
   }
 }
 const actions=()=>Array.from(document.querySelectorAll('button[data-go]')).filter(b=>!b.closest('dialog')||modal.open).map(b=>b.dataset.go)
 const target=id=>document.querySelector('button[data-go="'+id+'"]')
 function event(node,type,init={}){
   const e=new window.Event(type,{bubbles:true,cancelable:true})
   Object.assign(e,init)
   node.dispatchEvent(e)
 }
 function press(...ids){
   for(const id of ids){
     const b=target(id)
     assert.ok(b,id+' unavailable. Current controls '+actions().join(', '))
     assert.ok(!b.hasAttribute('disabled'),id+' disabled')
     event(b,'click')
   }
 }
 function key(code,k=code.replace(/^(Digit|Key)/,''),modifiers={}){
   event(document.body,'keydown',{code,key:k,...modifiers})
 }
 function input(id,val){
   const el=get(id);assert.ok(el,'missing input '+id)
   el.value=String(val);event(el,'input')
 }
 function hidden(value){document.hidden=value;event(document,'visibilitychange')}
 advance()
 const route=hash=>{location.hash=hash;window.dispatchEvent(new window.Event('hashchange'))}
 function choose(name,files){
   const t=get(name)
   Object.defineProperty(t,'files',{value:files,configurable:true})
   event(t,'change')
 }
 return {get,location,route,localStorage,choose,document,advance,press,actions,target,key,input,hidden,errors,select,manual,inspect,
   project,display:phase=>display(phase),reconnect:ok=>ready(ok),response:()=>event(get("recovery").querySelector("button"),"click"),latest:()=>take,media,audio:()=>audio,read:()=>JSON.parse(state),text:()=>get('content').textContent.trim()}
}
