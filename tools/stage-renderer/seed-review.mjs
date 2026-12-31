// Run after the first and second 1672 x 941 inspections, before tone mapping changes.
// Coordinates are in the actual JPEG output, so values describe encoded luma only.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {seedPose,seedView} from '../../src/seed-drive.js'
import {seedFrame,seedSession} from '../../src/seed-shot.js'
import {vec} from '../../src/rig.js'
import {rad} from '../../src/flight.js'
const labels=['port','starboard']
async function batch(path){
 const im=await loadImage(path)
 if(im.width!==1672||im.height!==941)throw Error('frame size')
 const g=createCanvas(1672,941).getContext('2d')
 g.drawImage(im,0,0)
 const patches={}
 for(const [i,[x,y,w,h]] of [[72,255,369,160],[1131,365,415,184]].entries()){
    const {data}=g.getImageData(x,y,w,h)
    const c=[]
    for(let j=0;j<data.length;j+=4)c.push(.2126*data[j]+.7152*data[j+1]+.0722*data[j+2])
    c.sort((a,b)=>a-b)
    const w0=c.length
    patches[labels[i]]={pixels:w0,mean:c.reduce((x,y)=>x+y)/w0,p95:c[Math.floor(.95*w0)],p99:c[Math.floor(.99*w0)],high:c.filter(x=>x>210).length}
 }
 return patches
}
const view=seedView,group=seedPose(seedFrame(seedSession()).seed)
function xy({x,y,z}){
 const d=470.5/(Math.tan(view.fov*rad/2)*(view.range-z))
 return [836+d*(x-view.x),470.5-d*(y-view.y)]
}
const held=[]
function add(name,position,target){
 const projected=xy(position)
 held.push({name,projected,target,error:Math.hypot(...projected.map((n,i)=>n-target[i]))})
}
for(let i=0;i<2;i++)add('hinge '+(i+1),vec().setFromMatrixPosition(group.joints.SeedLink[2+i]),[[1278,430],[1457,444]][i])
for(let i of [0,5,11])add('crown '+i,vec((i-5.5)*.0521,1.01-(i%2)*.014,-.385).applyMatrix4(group.orbit.pose),i===0?[806,62]:i===5?[859,70]:[936,76])
console.log(JSON.stringify({base:await batch(process.argv[2]),tuned:await batch(process.argv[3]),held},null,2))
