// Model coordinates are metres. A positive distance locks a plane normal to the
// optical axis. Zero tracks the orbit pivot, -1 locks the stars at infinity.
export function focusDepth(distance,pivot,near){
  if(distance<0)return Infinity
  return Math.max(near,distance||pivot)
}

// Mirrored rank-1 lattice in a pixel. Pair opposite rays through equal-area
// annuli. The order alternates radii for a usable image after just a few pairs.
export function lensSample(index,count,diameter){
  const pair=index>>1,side=index&1?-1:1,half=count>>1
  const step={8:3,16:7,32:9,64:25}[count]||1
  const column=pair*step%half
  const jx=side*((column+.5)/count-.5)
  const jy=side*((column*step+(step-1)/2+.5)%count/count-.5)
  const ring=pair%2===0?pair/2:half-1-(pair>>1)
  const theta=(pair+.5)*2.399963229728653
  const r=side*diameter*.0005*Math.sqrt((ring+.5)/half)
  return {jx,jy,dx:r*Math.cos(theta),dy:r*Math.sin(theta)}
}

// Parallel off-axis cameras, with no toe-in and no second depth approximation.
// Real geometry between the lens and its focus occludes each ray independently.
export function expose(cam,sky,{width,height,depth},sample,draw){
  const p=cam.projectionMatrix,inv=cam.projectionMatrixInverse
  const restore=p.clone(),originalInv=inv.clone(),eye=cam.position.clone()
  const {dx,dy,jx,jy}=sample,m=p.elements
  try{
    cam.translateX(dx)
    cam.translateY(dy)
    m[8]+=2*jx/width-m[0]*dx/depth
    m[9]+=2*jy/height-m[5]*dy/depth
    inv.copy(p).invert()
    cam.updateMatrixWorld(true)
    if(sky)sky.unproject.value.copy(inv)
    draw()
  }finally{
    cam.position.copy(eye)
    p.copy(restore)
    inv.copy(originalInv)
    cam.updateMatrixWorld(true)
    if(sky)sky.unproject.value.copy(inv)
  }
}

// The first frame of a new angle stays sharp under motion. Accumulate only
// after the view settles. Stop sampling once the full preview has converged.
export function cameraBack(){
  let signature=null,amount=0
  function reset(){signature=null;amount=0}
  function next(cam,lens,sky,pivot,width,height,full=false){
    const {distance,diameter,exposure,sun,tilt}=lens
    const depth=focusDepth(distance,pivot,cam.near)
    lens.depth=depth
    const count=diameter>0?(full?64:32):(full?16:8)
    const state=[width,height,diameter,distance,exposure,sun,tilt,lens.phase,lens.day,...cam.matrixWorld.elements,...cam.projectionMatrix.elements]
    const moving=full||!signature||state.some((v,i)=>i<9?v!==signature[i]:Math.abs(v-signature[i])>0.000001)
    if(moving){
      signature=state
      amount=0
    }
    lens.total=count
    lens.samples=amount
    if(!full&&moving)return null
    const start=amount
    amount=full?count:Math.min(count,amount+1)
    lens.samples=amount
    return {start,end:amount,count,sky,width,height,depth,diameter}
  }
  return {reset,next}
}
