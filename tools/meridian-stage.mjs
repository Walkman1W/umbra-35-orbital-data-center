// Export an optical ephemeris in an Earth-centred frame, kilometres.
// Build this before tools/meridian.py. The runtime does not load this file.
import {mkdir,writeFile} from 'node:fs/promises'
import {Vector3,Matrix4} from 'three'
import {dawnFrame,meridianShot,meridianTracks} from '../src/shots.js'
import {dawnSeconds,sunlight,solarDisc,orbitRadius} from '../src/horizon.js'
import {rad} from '../src/flight.js'
const folder=process.argv[2]||'work/meridian'
await mkdir(folder,{recursive:true})
const v=(...a)=>new Vector3(...a)
const aspect=16/9,{frame,azimuth}=dawnFrame(false,aspect),cam=meridianShot(aspect)
const fwd=cam.look.clone().sub(cam.pos).normalize(),vertical=v(0,1,0)
const right=fwd.clone().cross(vertical).normalize(),up=right.clone().cross(fwd).normalize()
const rows=[]
for(const [i,site] of meridianTracks.entries()){
 const path=[]
 for(let j=0;j<720;j++){
   const phase=j/719,d=dawnSeconds(phase)
   const lon=(site.lon+.058*d)*rad,lat=(site.lat+.034*d)*rad
   const {sin,cos}=Math
   const vertical=v(cos(lon)*cos(lat),sin(lon)*cos(lat),sin(lat))
   const east=v(-sin(lon),cos(lon),0)
   const north=vertical.clone().cross(east).normalize()
   const local=w=>v().addScaledVector(east,w.dot(frame.east)).addScaledVector(north,w.dot(frame.north)).addScaledVector(vertical,w.dot(frame.up)).normalize()
   const dir=local(fwd),t=local(up),r=local(right)
   const pos=vertical.clone().multiplyScalar(6371*orbitRadius)
   const sun=local(sunlight(frame,azimuth,phase))
   const e=new Matrix4().makeBasis(r,t,dir.clone().negate()).setPosition(pos).toArray()
   const p=sun.clone().applyMatrix4(new Matrix4().makeBasis(r,t,dir.clone().negate()).invert())
   const aperture=Math.tan(cam.fov*rad/2)
   if(Math.abs(phase-.738)<.00072)console.log(i,phase,(1-p.x/(p.z*aperture*aspect))*.5,(1+p.y/(p.z*aperture))*.5)
   path.push({f:j+1,phase,sun:sun.toArray(),matrix:e,ratio:solarDisc(phase),lon:lon/rad,lat:lat/rad})
 }
 rows.push({...site,path})
}
const data={name:'MERIDIAN',fps:24,frames:720,aspect,fov:cam.fov,r:6371,rc:6371*orbitRadius,rows}
await writeFile(folder+'/meridian-camera.json',JSON.stringify(data))
