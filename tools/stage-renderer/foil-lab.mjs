// Repeatable bay view, plus a retained glancing angle over the rack.
// Intentional export after the actual game response including the lens.
// Does not time simultaneous Cycles and ANGLE work.
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {loadImage,createCanvas} from '@napi-rs/canvas'
import {stageGame} from './game.mjs'
import {testRig} from '../test-rig.mjs'
import {solarDisc,dawnActuators} from '../../src/horizon.js'
const [dest='work/foil',name='entry',size='960x540',flags='0,1',filter='side,bay']=process.argv.slice(2)
const [width,height]=size.split('x').map(Number)
await mkdir(dest,{recursive:true})
const base=testRig({start:'#sunrise'}).inspect()
const source=await readFile('public/models/sunrise.glb')
const results={width,height,name,model:createHash('sha256').update(source).digest('hex'),metrics:[],camera:[]}
let data
function config(id){
  const side=id==='side',phase=id==='rail'?.933:.805
  const cold=side?{stage:'brief',eye:3,selected:2,extension:1,lever:1,loads:[4,4,0,3],offline:2,failed:-1,phase,clean:true}:null
  data={...base,phase,quality:2,focus:id==='station'?'vista':'compute',cold,day:solarDisc(phase),...dawnActuators(phase)}
}
const box=[.046,.553,.163,.904]
function stats(v,w,h,reference=false){
 const y=[],hue=[],shimmer=[]
 for(let j=Math.ceil(box[1]*h);j<box[3]*h;j++){
    for(let i=Math.ceil(box[0]*w);i<box[2]*w;i++){
       const p=(j*w+i)*4
       const l=(v[p]*.2126+v[p+1]*.7152+v[p+2]*.0722)/255
       y.push(l);hue.push((v[p]-v[p+2])/255)
       shimmer.push(Math.abs(v[p+1]-v[p+5])/255)
    }
 }
 function describe(a){
    a.sort((x,y)=>x-y)
    const q=[.01,.1,.5,.9,.99].map(k=>a[Math.floor(k*a.length)])
    return {avg:a.reduce((a,b)=>a+b,0)/a.length,q}
 }
 return {reference,luminance:describe(y),warmth:describe(hue),variation:describe(shimmer)}
}
const image=await loadImage('concepts/28-insulation.png')
const c=createCanvas(image.width,image.height)
const ctx=c.getContext('2d')
ctx.drawImage(image,0,0)
results.art=stats(ctx.getImageData(0,0,image.width,image.height).data,image.width,image.height,true)
config('side')
const game=await stageGame({width,height,clean:true,read:()=>data})
const n=width*height
const read=(x,y)=>{
 Object.assign(game.surface,{offsetX:x,offsetY:y})
 game.render(1/60)
 return game.readback()
}
const luminance=(rgba,i)=>rgba[4*i]*.2126+rgba[4*i+1]*.7152+rgba[4*i+2]*.0722
function rmse(a,b){
 let v=0
 for(let i=0;i<a.length;i++)v+=(a[i]-b[i])**2
 return Math.sqrt(v/a.length)
}
function rmsData(a){
  return Math.sqrt(a.reduce((v,p)=>v+p*p,0)/a.length)
}
try{
 for(const key of filter.split(',')){
    config(key)
    Object.assign(game.surface,{offsetX:0,offsetY:0})
    const diag=game.render(.05,true)
    results.camera.push([key,diag.calls,diag.triangles,game.objects.cam.position.toArray(),game.objects.cam.fov])
    const plate=game.objects.flagship?.jacket
    let roi=null
    const types=plate?flags.split(',').map(Number):[-2]
    for(const v of types){
       if(plate)plate.value=v
       read(0,0)
       const pic=Uint8Array.from(read(0,0))
       await game.capture(`${dest}/${name}-${key}-${v}.png`)
       const r={key,v,pans:[],pixels:0}
       if(key==='side')r.crop=stats(pic,width,height)
       if(key==='station') {results.metrics.push(r);continue}
       const ids=roi||[]
       if(!roi)for(let i=0;i<n;i++){
         const x=i%width,y=Math.floor(i/width),a=pic[4*i],b=pic[4*i+1],d=pic[4*i+2]
         if(x===0||x===width-1||y===0||y===height-1)continue
         if(key==='side'){
            if(x<width*box[0]||x>width*box[2]||y<height*box[1]||y>height*box[3])continue
         }else if(!(a>70&&a>b*1.17&&b>d*1.51&&y<height*.76))continue
         ids.push(i)
       }
       roi=ids
       r.pixels=ids.length
       const reference=new Float32Array(n)
       const errorAt=Array.from(ids,()=>[])
       for(const [tx,ty] of [[-.45,.025],[-.142,.001],[.16,-.014],[.461,-.029]]){
          reference.fill(0)
          const full=read(tx,ty)
          const measurements=ids.map(i=>luminance(full,i))
          for(let j=0;j<4;j++)for(let i=0;i<4;i++){
             const patch=read(tx+.25*i-.375,ty+.25*j-.375)
             for(const k of ids)reference[k]+=luminance(patch,k)/16
          }
          const target=ids.map(i=>reference[i])
          r.pans.push({x:tx,y:ty,rmse:rmse(target,measurements)})
          for(const [i,errors] of errorAt.entries())errors.push(measurements[i]-target[i])
       }
       r.motion=rmsData(errorAt.map(a=>rmsData(a.slice(1).map((x,i)=>x-a[i]))))
       r.average=r.pans.reduce((v,t)=>v+t.rmse,0)/r.pans.length
       results.metrics.push(r)
       console.log(name,key,v,r.pixels,r.motion,r.average)
    }
 }
}finally{
 game.release()
 await writeFile(`${dest}/${name}.json`,JSON.stringify(results,null,2))
}
