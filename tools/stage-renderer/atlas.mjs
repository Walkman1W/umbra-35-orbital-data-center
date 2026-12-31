// Inspect the authored A/B poses with the same director used by WebGL.
import {stageGame} from './game.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {studies,poseFor} from '../../src/exhibit.js'
const [dest='work/atlas',size='864x486',...selection]=process.argv.slice(2)
await mkdir(dest,{recursive:true})
let data
const pick=i=>data={...poseFor(i),stats:true,quality:2}
pick(26)
const [width,height]=size.split('x').map(Number)
const game=await stageGame({width,height,read:()=>data})
const rows=[]
try{
  for(let i=0;i<studies.length;i++){
    if(selection.length&&!selection.includes(String(i+1)))continue
    pick(i)
    game.render(.3,true)
    const {cam,scene}=game.objects
    const sample=()=>{
      const pixels=game.readback()
      let total=0,bright=0
      for(let x=0;x<pixels.length;x+=4*73){
        const y=pixels[x]+pixels[x+1]+pixels[x+2]
        total+=y;bright=Math.max(bright,y)
      }
      return [total,bright,game.surface.renderer.toneMappingExposure]
    }
    const start=sample()
    const p=cam.position.clone(),q=cam.quaternion.clone()
    const stat=game.render(.08)
    const distance=p.distanceTo(cam.position),arc=q.angleTo(cam.quaternion)
    await game.capture(dest+'/'+String(i+1).padStart(2,'0')+'.jpg')
    const end=sample()
    if(!end[1]){
      const invalid=[]
      scene.traverseVisible(o=>{
        if(o.matrixWorld.elements.some(x=>!Number.isFinite(x)))invalid.push(o.name)
      })
      console.log('BLACK',start,end,cam.near,cam.far,cam.view,invalid.slice(0,9))
    }
    rows.push({start,end,...stat,n:i+1,p:p.toArray(),fov:cam.fov,distance,arc})
    console.log(i+1,stat.calls,stat.triangles,distance.toFixed(6),arc.toFixed(6))
  }
  await writeFile(dest+'/atlas.json',JSON.stringify(rows,null,2))
  for(const row of rows){
    if(!row.start[1]||!row.end[1]||!(row.distance<.00005&&row.arc<.00001))throw Error('Plate '+row.n+' is blank or jumped')
  }
}finally{game.release()}
