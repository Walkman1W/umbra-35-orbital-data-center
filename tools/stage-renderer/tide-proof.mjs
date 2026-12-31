// Composition tests with the same meshes, moving shade hinges and full HDR
// as play. Accept current director shots or unstaged lens coordinates.
import {stageGame} from './game.mjs'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {dawnActuators} from '../../src/horizon.js'
import {postAnchor,cameraMotion} from '../../src/tide-rig.js'
import {createCanvas,ImageData} from '@napi-rs/canvas'
import {batchLens} from './batch-lens.mjs'
const [dir='work/eye',size='1152x648',samples='1',file='-',...only]=process.argv.slice(2)
const [width,height]=size.split('x').map(Number)
const canvas=createCanvas(width,height),ctx=canvas.getContext('2d')
await mkdir(dir,{recursive:true})
let data={view:'sunrise',focus:'imager',quality:2,stats:true,freeze:true,film:0,day:1,panels:12,phase:.84,...dawnActuators(.84)}
const g=await stageGame({width,height,read:()=>data,clean:true})
const obs=[]
let lens
if(+samples>1){
 lens=batchLens({render:({offsetX,offsetY})=>{
    Object.assign(g.surface,{offsetX,offsetY});g.render(0)
 },read:()=>g.readback()},g.surface.renderer,width,height,+samples)
}
async function shot(name,phase=.853,fields={},pose=null,reflection=true,focus='imager'){
 if(only.length&&!only.includes(name))return
 if(Array.isArray(fields)){
    const [x,y,z,tx,ty,tz,lens,drop=0]=fields
    fields={x,y,z,tx,ty,tz,lens,drop}
 }
 const drop=fields?.drop||0
 g.objects.flagship.tide.parent.position.y=postAnchor[1]-drop
 if(drop)fields={...fields,y:fields.y-drop,ty:fields.ty-drop}
 const tidePose=pose&&!Array.isArray(pose)?pose:Array.isArray(pose)?{az:pose[0]*Math.PI/180,tilt:pose[1]*Math.PI/180,travel:pose[2]}:cameraMotion(phase)
 data={...data,phase,focus,...dawnActuators(phase),tideLens:fields||undefined,tidePose,tideReflection:reflection}
 g.render(.2,true)
 const metrics=g.render(.1,false)
 const {cam}=g.objects
 if(lens){
   const pixels=lens(()=>({}))
   ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer,pixels.byteOffset,pixels.byteLength),width,height),0,0)
   await writeFile(dir+'/'+name+'.png',canvas.toBuffer('image/png'))
 }else await g.capture(dir+'/'+name+'.jpg')
 obs.push({name,phase,pose,reflection,tideLens:fields,xyz:cam.position.toArray(),angles:cam.quaternion.toArray(),fov:cam.fov,metrics})
 console.log(name,metrics.calls,metrics.triangles)
}
const stock=[
 ['reference',.853],['baseline',.853,{},null,false],['first',.558],['blue',.72],['closed',.059],['wings',.219],
 ['trunnion',.879,[2.961,.311,.917,1.01,.082,.296,44.164]],
 ['mast',.122,[4.146,2.116,3.669,.484,2.747,-.731,28.813]],
 ['camera',.877,[.183,-.383,3.341,.014,-.428,.235,17.441]],
 ['titanium',.878,[.319,-.497,2.66,-.039,-.047,.244,27]],
 ['catch',.894,[-1.556,-.474,3.857,.636,.128,-.079,22]],
 ['cross',.815,[-.628,-.09,3.002,.546,.044,.291,15.33]],
 ['down',.836,[.398,-2.233,1.789,.121,-.43,.098,18.5],[7,37,1]],
 ['fork',.843,[1.967,-.139,2.072,.817,.59,.217,27.9]],
 ['finger',.813,[1.874,-.731,2.318,1.043,-.477,1.024,43.25]],
 ['macro',.849,[.164,-.968,2.814,.074,-.24,.609,52.1]],
 ['side',.874,[-5.906,-1.284,4.993,.573,.367,-.366,33]],
 ['far',.821,[9.033,-4.212,8.082,-.894,.556,-4.85,27.891]],
 ['overview',.803,null,null,true,'vista'],['fins',.824,null,null,true,'thermal']
]
try{
 const series=file==='-'?stock:JSON.parse(await readFile(file,'utf8'))
 for(const row of series)await shot(...row)
 await writeFile(dir+'/angles.json',JSON.stringify(obs,null,2))
}finally{lens?.release();g.release()}
