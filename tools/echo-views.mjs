// Export exact game camera positions in Blender Z-up coordinates.
import {echoCamera,echoPose,echoShot} from '../src/echo-rig.js'
import {writeFileSync} from 'node:fs'
const output=process.argv[2]??'work/echoViews.json'
const str=v=>[v.x,-v.z,v.y]
const rows=[]
for(const aspect of [16/9,375/812])for(let f=1;f<=960;f++){
  const {az,alt}=echoPose(f)
  for(let i=0;i<12;i++){
    const e={frame:f,camera:i,rail:i>=10,steady:i===11}
    const {pos,look}=echoShot(e,aspect,true)
    rows.push([aspect,f,echoCamera(e),i,az,alt,str(pos),str(look)])
  }
}
writeFileSync(output,JSON.stringify(rows))
console.log(rows.length,'cameras')
