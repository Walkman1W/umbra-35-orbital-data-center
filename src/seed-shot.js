import {bound,rad,ramp} from './flight.js'
import {solarDisc,dawnActuators} from './horizon.js'
import {vec} from './rig.js'
import {seedMotion,seedView,seedAxes} from './seed-drive.js'
import {craneGate} from './gantry-shot.js'
export const seedCuts=[1,86,152,228,306,390,464,555,640]
export const seedStills=[46,129,194,273,352,432,507,588,683,538]
export const seedCut=f=>f>=519&&f<555?9:Math.max(0,seedCuts.findLastIndex(a=>f>=a))
export const seedNames=[
 ['离架','Departure'],['冷端','Radiators'],['折叠翼','Foldout'],['驱动轴','Drive'],['破晓','Sunrise'],
 ['物镜','Objective'],['电池片','Solar cells'],['星种','Seed'],['追日','Sun lock'],['线束','Harness']
]
export const seedSession=()=>({frame:588,camera:7,rail:false,clock:false,clean:false,rate:1,menu:false})
export const seedPhase=f=>f<464?.102+.747*ramp(7,453,f):f<555?2.91+.71*ramp(464,554,f):
 seedView.phase+(f-588)*.002
export function seedFrame(k,reduce=false,photo=false,phase=0){
 const frame=k.frame,p=photo?phase:seedPhase(frame)
 const camera=k.rail?seedCut(frame):k.camera
 return {view:'sunrise',focus:'wide',phase:p,day:solarDisc(p),...dawnActuators(p),
     seed:{...seedMotion(frame),camera,frame,phase:p,clean:k.clean,rail:k.rail&&!photo,steady:reduce}}
}
const R=seedAxes()
export function seedShot(k,aspect,clean=true,w=1280,h=720){
 const j=k.camera,f=k.frame
 const t=j===9?ramp(519,555,f):ramp(seedCuts[j],j===6?519:seedCuts[j+1]||720,f)
 const q=k.rail&&!k.steady?t-.5:0
 let pos,look,fov
 const take=(p,v,theta)=>{pos=vec(...p).applyMatrix4(R);look=vec(...v).applyMatrix4(R);fov=theta}
 switch(j){
   case 0:take([-2.68+q*2,-.496+q*.691,-4.163-q*.62],[0,-.052,0],37);break
   case 1:take([2.241+q*.541,-1.97+q*.297,1.853],[.513,-.883,.022],31);break
   case 2:take([2.03+q*.74,1.635,2.34-q*.45],[1.643,.129,.18],39);break
   case 3:take([1.54+q*.191,.568-q*.31,.971],[.948,.043,.235],29);break
   case 4:take([3.637+q*.376,1.895+q*.54,6.44],[0,-.16,.074],32);break
   case 5:take([.132+q*1.277,.13-q*.164,2.514],[0,.015,1.048],33.9);break
   case 6:take([-2.51+q*1.382,-.435,1.939],[-1.674,.076,.237],35);break
   case 9:take([1.941+q*.108,.532+q*.31,1.23-q*.38],[.738,.147,.474],30.31);break
   case 8:take([4.549+q*4.41,-2.491+q*2.497,8.35+q*4.58],[-.048,-.169,0],32.8);break
   default:{
      const {x,y,range}=seedView
      const e=k.rail&&!k.steady?(f-588)/94:0
      look=vec(x,y,0)
      pos=vec(x+.43*e,y+.114*e,range+.348*e)
      fov=seedView.fov
   }
 }
 const gate=k.train&&!clean?craneGate(w,h):{a:1,b:1}
 const ratio=j===7?1672/941:j===4||j===8?1.607:1.476
 const factor=Math.max(1/gate.b,ratio/(aspect*gate.a))
 fov=2*Math.atan(Math.tan(fov*rad/2)*factor)/rad
 if(fov>79){
    pos.sub(look).multiplyScalar(Math.tan(fov*.5*rad)/Math.tan(39.5*rad)).add(look)
    fov=79
 }
 return {pos,look,fov}
}
