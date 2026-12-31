// Lighting and flow states of a running station and fleet.
import {testRig} from '../test-rig.mjs'
import {stageGame} from './game.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {balance} from '../../src/berth.js'
import {ids,dispatchWatch} from '../../src/watch.js'
import {compositor} from './supersample.mjs'
import {createCanvas,ImageData} from '@napi-rs/canvas'
import {fixtures} from '../watch-study.mjs'
import {dispatchState,balanced} from '../../src/dispatch.js'
const [dir='work/dutyViews',size='960x540',spp='1',...names]=process.argv.slice(2)
const [width,height]=size.split('x').map(Number)
await mkdir(dir,{recursive:true})
const client=testRig({start:''})
const base={...client.inspect(),quality:2},profile=client.read()
const map={...profile.map,built:[0,1,3,2,5,6,8],linked:true}
const dispatch=dispatchState(2,map)
balanced(dispatch)
const cases={}
for(const i of [0,1,2,3]){
 const plan=fixtures[i],m=balance(i,plan)
 const orders=ids(m).map((_,j)=>j?4:1)
 for(const [focus,ground,minute] of [['bay',false,55],['overview',false,5.3],['rail',false,12],['overview',true,73.8],['rail',true,56]]){
   const step=minute<55?2:3
   const id='pass'+i+focus+Math.floor(minute)
   const duty=dispatchWatch(m,step,minute<55?m.reserve+7:m.cap-1,orders)
   const berth={plan,ground,selected:ids(m)[0],duty,model:{...m,links:duty.links,outage:duty.isolated},
    trial:{minute,orbit:1,trip:-1,done:false},move:null,showLines:true,cargo:-1}
   cases[id]={view:'berth',focus,berth,bus:0,tilt:0,shade:90,day:+(minute<55)}
 }
}
for(const [i,t] of [3,6.1,10.9,11.8,16.66,18.6,20.1,22.12,28].entries())cases['fleet'+i]={view:'film',map,film:t}
cases.net={view:'map',map}
cases.orbits={view:'map',map,dispatch,pulse:.59}
const live={view:'live',focus:'overview',bus:0,tilt:0,shade:90,racks:['ai','cool',''],failed:true,load:92}
for(const m of [2,17,53.8,61,79,89.58]){
 for(const ground of [true,false])cases['orbit'+Math.floor(m)+(ground?'G':'S')]={...live,orbitTime:m,ground,day:+(m<55),transmitting:m===79}
}
let data=base
const game=await stageGame({width,height,read:()=>data,clean:true})
const api={render({offsetX=0,offsetY=0}){
  Object.assign(game.surface,{offsetX,offsetY})
  return game.render(.001)
},read:()=>game.readback()}
const sample=compositor(api,width*height,+spp)
const canvas=createCanvas(width,height),ctx=canvas.getContext('2d')
try{
 for(const [name,config] of Object.entries(cases)){
   if(names.length&&!names.includes(name))continue
   data={...base,phase:undefined,tilt:undefined,shade:undefined,...config}
   game.render(.1,true)
   const m=game.render(2.17)
   if(spp==='1')await game.capture(dir+'/'+name+'.jpg')
   else{
      const px=sample(()=>({}))
      ctx.putImageData(new ImageData(new Uint8ClampedArray(px.buffer,px.byteOffset,px.byteLength),width,height),0,0)
      await writeFile(dir+'/'+name+'.png',canvas.toBuffer('image/png'))
   }
   console.log(name,m.calls,m.triangles,m.hdr)
 }
}finally{game.release()}
