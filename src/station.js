import {arrayRoll,radiatorFold} from './flight.js'
import * as T from 'three'

// UMBRA 35 · a modular, unpressurised orbital computing platform.
// Metres, +Z towards the service port. Each wing rotates on a physical joint.
// All detail is generated here, including cell busbars and foil crinkles.
const PI = Math.PI, DEG = PI / 180
const axisY = new T.Vector3(0,1,0)
const vec = (x,y,z) => new T.Vector3(x,y,z)
const rotation = (x,y,z) => new T.Quaternion().setFromEuler(new T.Euler(x,y,z))
const along = (x,y,z) => new T.Quaternion().setFromUnitVectors(axisY, vec(x,y,z).normalize())
const Z = along(0,0,1), X = along(1,0,0)
const twin = [-1,1]
const frost = 0xe5e6e4, white = 0xfdfbf1, alloy = 0x9baab4, silver = 0xc4cfcf
const dark = 0x242b35, carbon = 0x101821, slate = 0x596675, ochre = 0xff7027
const copper = 0xe89958, blue = 0x6dd1e1, gold = 0xf6ad44

function finishTexture(pixels, w, h, color = true) {
  const tex = new T.DataTexture(pixels,w,h)
  if(color) tex.colorSpace = T.SRGBColorSpace
  tex.generateMipmaps = true
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

function photovoltaic() {
  // One continuous array laminate. Dark inter-cell gaps, fine silver grid,
  // pale copper collector rails and four visible folded sub-panels.
  const w = 1536, h = 512, pixels = new Uint8Array(w*h*4)
  for(let j=0;j<h;j++) for(let i=0;i<w;i++) {
    const k=4*(j*w+i), a=i%24, b=j%16, c=i%192, d=j%128
    const tone=0.94 + 0.09*Math.sin((i>>3)*.44)*Math.sin((j>>4)*1.731)
      + 0.08*Math.sin((i>>5)*12.31 + (j>>4)*4.28)
    const bank=0.5+0.5*Math.cos((i>>6)*3.133 + (j>>6)*1.421)
    let r=13+8*bank, g=28+16*bank, v=65+39*bank
    if(!a || !b || (a<3||a>21)&&(b<2||b>14)) {
      r=62; g=80; v=120
    }
    if(a===6||a===17) {r+=21;g+=20;v+=18}
    if(c<4||d<4) {r=11;g=18;v=36}
    if(c===1||d===1) {r=187;g=174;v=152}
    if(j%64===32) {r=132;g=119;v=103}
    if(c===12||c===184) {r=85;g=87;v=104}
    pixels[k]=r*tone
    pixels[k+1]=g*tone
    pixels[k+2]=v*tone
    pixels[k+3]=255
  }
  return finishTexture(pixels,w,h)
}

function blanket() {
  const n=128, pixels=new Uint8Array(n*n*4)
  let seed=84
  for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
    const u=i*2*PI/n, v=j*2*PI/n
    const f = 0.5 + 0.23*Math.sin(8*u+3*Math.cos(5*v+Math.sin(3*u)))
      + 0.16*Math.cos(17*v+2*Math.sin(11*u+v))
      + 0.05*Math.sin(32*u+9*v)
    seed = 16807*seed%2147483647
    const p=4*(j*n+i)
    pixels[p]=pixels[p+1]=pixels[p+2]=255*(0.90*f+0.10*seed/2147483647)
    pixels[p+3]=255
  }
  const tex=finishTexture(pixels,n,n,false)
  tex.repeat.set(5,2)
  return tex
}

// Animated markings hug their own components, never crossing free space.
function pathMarker(rgb) {
  const texels=new Uint8Array(256*4)
  const color=new T.Color(rgb).convertLinearToSRGB()
  for(let i=0;i<256;i++){
    const k=i*4
    const signal=i<102 ? Math.pow(i/102,1.4) : i<108 ? (108-i)/6 : 0
    const white=signal*signal*.72
    texels[k]=255*T.MathUtils.lerp(color.r,1,white)
    texels[k+1]=255*T.MathUtils.lerp(color.g,1,white)
    texels[k+2]=255*T.MathUtils.lerp(color.b,1,white)
    texels[k+3]=58+196*signal
  }
  const map=finishTexture(texels,256,1)
  return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false})
}

// Build one indexed mesh per material per moving assembly. Hinges stay
// independent, with shared immutable geometry for all identical leaves.
function workshop() {
  const boxGeo=new T.BoxGeometry()
  const rods=new Map(), rings=new Map(), palette=new Map()
  const matrix=new T.Matrix4(), normal=new T.Matrix3(), point=new T.Vector3()
  const identity=new T.Quaternion()
  return function assembly(tag,material) {
    const pos=[], norms=[], uv=[], color=[], index=[]
    function part(geo, at, size, tint, quaternion=identity) {
      if (!palette.has(tint)) palette.set(tint,new T.Color(tint))
      const rgb=palette.get(tint)
      const attrs=geo.attributes, start=pos.length/3
      matrix.compose(at,quaternion,size)
      normal.getNormalMatrix(matrix)
      for(let i=0;i<attrs.position.count;i++) {
        point.fromBufferAttribute(attrs.position,i).applyMatrix4(matrix)
        pos.push(point.x,point.y,point.z)
        point.fromBufferAttribute(attrs.normal,i).applyNormalMatrix(normal)
        norms.push(point.x,point.y,point.z)
        uv.push(attrs.uv.getX(i),attrs.uv.getY(i))
        color.push(rgb.r,rgb.g,rgb.b)
      }
      const ids=geo.index.array
      for(let k=0;k<ids.length;k++) index.push(start+ids[k])
    }
    function box(x,y,z,sx,sy,sz,tint,q) {
      part(boxGeo,vec(x,y,z),vec(sx,sy,sz),tint,q)
    }
    function drum(x,y,z,r,h,tint,q,n=16,ratio=1) {
      const key=n+':'+ratio
      if (!rods.has(key)) rods.set(key,new T.CylinderGeometry(ratio,1,1,n,1,false,PI/n))
      part(rods.get(key),vec(x,y,z),vec(r,h,r),tint,q)
    }
    function strut(a,b,r,tint,n=6) {
      const d=vec(b[0]-a[0],b[1]-a[1],b[2]-a[2])
      const span=d.length()
      if(span<1e-5)return
      drum((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,span,tint,
        new T.Quaternion().setFromUnitVectors(axisY,d.normalize()),n)
    }
    function ring(x,y,z,r,t,tint,q) {
      const key=(t/r).toFixed(3)
      if(!rings.has(key))rings.set(key,new T.TorusGeometry(1,+key,6,28))
      part(rings.get(key),vec(x,y,z),vec(r,r,r),tint,q)
    }
    function pipe(path,r,tint,period=0) {
      const curve=new T.CatmullRomCurve3(path.map(v=>vec(...v)),false,'centripetal')
      const geo=new T.TubeGeometry(curve,Math.max(path.length*3,10),r,6,false)
      if(period){
        const uv=geo.attributes.uv
        const repeats=curve.getLength()/period
        for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*repeats)
      }
      part(geo,vec(0,0,0),vec(1,1,1),tint)
      geo.dispose()
    }
    function mount(parent) {
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      geo.setAttribute('normal',new T.Float32BufferAttribute(norms,3))
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
      geo.setIndex(index)
      geo.computeBoundingSphere()
      const mesh=new T.Mesh(geo,material)
      mesh.name=tag
      mesh.castShadow=mesh.receiveShadow=true
      parent.add(mesh)
      return mesh
    }
    return {box,drum,strut,ring,pipe,mount}
  }
}

export function createStation() {
  const root=new T.Group()
  root.name='UMBRA 35'
  const unit=(parent,name,x=0,y=0,z=0)=>{
    const g=new T.Group()
    g.name=name
    g.position.set(x,y,z)
    parent.add(g)
    return g
  }
  const targets={
    solar:unit(root,'Photovoltaic truss',0,0,-9),
    thermal:unit(root,'Radiator carrier',0,0,21),
    compute:unit(root,'Compute bus')
  }
  const make=workshop()
  const finish=(roughness,metalness,props={})=>new T.MeshStandardMaterial({
    vertexColors:true,roughness,metalness, ...props
  })
  const metal=finish(.36,.56)
  const ceramic=finish(.41,.29)
  const foil=finish(.32,.7,{bumpMap:blanket(),bumpScale:.68})
  const pv=finish(.255,.44,{map:photovoltaic(),emissive:0x071c41,emissiveIntensity:.18})
  const isolated=pv.clone()
  const ceramicBlade=finish(.44,.34)
  const bypassedBlade=ceramicBlade.clone()
  const visor=finish(.17,.60,{emissive:0x052239,emissiveIntensity:.34})
  const indicator=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  const faultLed=indicator.clone()
  const coolant=finish(.32,.47,{emissive:0x0c566c,emissiveIntensity:.2})
  const powerTrace=pathMarker(0xffa42b)
  const heatTrace=pathMarker(0xff6c29)
  const returnTrace=pathMarker(0x00d7ff)
  const dataTrace=pathMarker(0xc275ff)
  const dataBus=make('Optical trunk flow',dataTrace)
  const s=make('Backbone and gimbals',metal)
  const shell=make('Ceramic shields',ceramic)
  const insulation=make('Service insulation',foil)
  const eyes=make('Optical glass',visor)
  const lamps=make('Status lamps',indicator)
  const pipes=make('Cold loop',coolant)
  // Seven pairs of 18.2 × 6 m roll-out photovoltaic blankets.
  const beam=make('Array mast',metal)
  const pvArm=make('Tension rails',metal)
  const pvCell=make('PV blanket',pv)
  const pvTip=make('Tip signal',indicator)
  const wingPrefab=new T.Group()
  pvCell.box(9.10,0,0,18.2,.075,6,white)
  for(const side of twin) {
    pvArm.drum(9.1,0,side*3.02,.070,18.27,alloy,X,8)
    for(let i=0;i<5;i++) pvArm.box(.15+4.47*i,0,side*3.016,.34,.21,.19,i===0?ochre:silver)
  }
  for(let j=1;j<4;j++) {
    pvArm.box(j*4.55,-.012,0,.071,.15,6.04,dark)
    pvArm.box(j*4.55,.071,0,.038,.02,6.04,silver)
  }
  pvArm.drum(0,0,0,.172,6.17,silver,Z,12)
  pvArm.drum(18.22,.00,0,.111,6.10,silver,Z,10)
  for(const side of twin) {
    for(const offset of [.36,2.54]) {
      pvArm.drum(.0,0,side*offset,.21,.32,offset>2?ochre:dark,Z,10)
      pvArm.drum(18.2,0,side*offset,.135,.34,gold,Z,8)
    }
    pvArm.strut([-.48,0,0],[0,0,2.42*side],.090,alloy)
  }
  pvArm.box(-.07,0,0,.44,.42,.82,alloy)
  pvArm.box(18.225,0,0,.30,.28,.98,dark)
  pvTip.box(18.23,.005,0,.306,.287,.57,0xa5edff)
  pvCell.mount(wingPrefab)
  pvArm.mount(wingPrefab)
  pvTip.mount(wingPrefab)
  const bankLine=make('Current to array joint',powerTrace)
  bankLine.pipe([[18.1,.17,.055],[9.1,.17,.055],[.05,.17,.055],[-.24,.17,.055]],.105,white,6.4)
  bankLine.mount(wingPrefab)
  const arrays=[]
  const rootY=.12
  for(const side of twin) {
    // Structural rails with separate outboard axles keep the blanket
    // deployment and the tracking rotation mechanically independent.
    for(const y of [-.72,.72]) beam.drum(side*4.3,y,.0,.13,44.3,silver,Z,8)
    for(let j=0;j<28;j++){
      const z=-22.1+j*1.58
      const y=j%2 ? .72:-.72
      beam.strut([side*4.3,y,z],[side*4.3,-y,z+1.58],.089,alloy)
    }
    for(let i=0;i<7;i++) {
      const z=(i-3)*6.46
      const span=[5.55,6.10,6.75,7.48,7.48,6.65,5.78][i]
      const broken=i===6
      const hinge=unit(targets.solar,'Array '+(side<0?'L':'R')+(i+1),side*span,rootY,z)
      const obj=wingPrefab.clone()
      if(side<0) obj.rotation.y=PI
      if(broken) {
        obj.children[0].material=isolated
        obj.children[2].material=faultLed
      }
      hinge.add(obj)
      hinge.rotation.order='ZXY'
      const roll=new T.Group()
      const barrel=make('Roll-out spindle',metal)
      barrel.drum(0,0,0,.305,6.16,silver,Z,16)
      for(const dz of twin){
        barrel.drum(0,0,dz*2.89,.348,.21,gold,Z,16)
        barrel.drum(0,0,dz*2.62,.335,.18,dark,Z,16)
      }
      barrel.mount(roll)
      hinge.add(roll)
      arrays.push({hinge,obj,side,roll,broken,i,marker:obj.children[3]})
      const link=span-4.3
      beam.box(side*4.3,rootY,z,.64,1.84,1.08,dark)
      beam.box(side*4.3,.95,z,.83,.17,.96,white)
      beam.drum(side*(4.3+link/2-.2),rootY,z,.34,link+.2,slate,X,10)
      beam.drum(side*(span-.59),rootY,z,.48,.44,gold,X,12)
      beam.drum(side*(span-.68),rootY,z,.50,.16,dark,X,12)
      beam.drum(side*(span-.27),rootY,z,.26,.50,silver,X,12)
      for(const dz of twin){
        beam.strut([side*4.3,-.49,z+dz*2.25],[side*(span-.44),rootY,z],.105,silver)
        beam.strut([side*2.04,.9,z+1.28*dz],[side*4.3,.63,z],.14,alloy)
      }
    }
  }
  beam.mount(targets.solar)

  // Each two-panel radiator leaf is built around a fluid rotary joint.
  // Silver, double-sided emitter panels are thermally independent of the PV.
  const rack=make('Thermal headers',metal)

  // Folding rigid leaves rotate about a pin above the face plane,
  // leaving 514 mm between surfaces for the fluid couplers.
  const leafPrefab=new T.Group()
  const fins=make('Radiating faces',ceramicBlade)
  const finMount=make('Panel manifold',metal)
  fins.box(2.5,0,0,5,.115,4,white)
  for(let j=0;j<9;j++)finMount.box(2.5,0,(j-4)*.421,4.99,.134,.024,0xaebac0)
  for(const end of twin) {
    finMount.box(2.5+2.44*end,0,0,.105,.16,4.05,silver)
    finMount.drum(2.5,0,1.986*end,.091,5.05,alloy,X,8)
    finMount.drum(2.5,0,1.986*end,.102,.62,slate,X,8)
    finMount.box(2.5+2.21*end,.0,1.9,.32,.224,.156,ochre)
    finMount.box(2.5+2.21*end,.0,-1.9,.32,.224,.156,slate)
  }
  for(const offset of [-1.16,0,1.16]){
    finMount.box(.11,.013,offset,.34,.26,.21,dark)
    finMount.box(4.934,.118,offset,.2,.34,.242,alloy)
    finMount.box(5.044,.236,offset,.19,.135,.147,copper)
  }
  fins.mount(leafPrefab)
  finMount.mount(leafPrefab)
  const hotLine=make('Supply',heatTrace)
  const coldLine=make('Return',returnTrace)
  for(const side of twin){
    hotLine.pipe([[.04,side*.14,-1.16],[2.46,side*.14,-1.16],[4.97,side*.14,-1.16]],.077,white,4.8)
    coldLine.pipe([[4.97,side*.14,1.16],[2.46,side*.14,1.16],[.04,side*.14,1.16]],.077,white,4.8)
  }
  hotLine.mount(leafPrefab)
  coldLine.mount(leafPrefab)
  const bearing=make('Interpanel pivot',metal)
  bearing.drum(0,0,0,.082,4.01,dark,Z,12)
  for(const dz of [-1.16,0,1.16]){
    bearing.drum(0,0,dz,.136,.49,alloy,Z,12)
    bearing.drum(0,0,dz,.142,.22,ochre,Z,12)
    bearing.strut([.03,0,dz],[.23,-.257,dz],.065,silver,8)
  }
  const bearingPrefab=new T.Group()
  bearing.mount(bearingPrefab)

  const blades=[]
  for(const side of twin) {
    const x=6.96*side
    rack.drum(x,-.68,0,.34,13.76,alloy,Z)
    rack.drum(x,-.68,0,.362,8.38,slate,Z)
    for(const dz of [-6.45,-2.15,2.15,6.45]){
      rack.strut([side*1.7,-1.04,dz],[x,-.68,dz],.19,silver,8)
      rack.strut([side*1.7,.93,dz],[x,-.68,dz],.137,alloy,8)
      rack.drum(x,-.68,dz,.47,.29,gold,Z)
    }
    for(let i=0;i<3;i++) {
      const z=(i-1)*4.34
      const pivot=unit(targets.thermal,'Radiator '+(side<0?'L':'R')+(i+1),x,-.68,z)
      const plate=leafPrefab.clone()
      const joint=bearingPrefab.clone()
      joint.position.set(5.08,.257,0)
      const tip=leafPrefab.clone()
      tip.position.set(.08,-.257,0)
      plate.add(joint);joint.add(tip)
      if(side<0) plate.rotation.y=PI
      pivot.add(plate)
      const bypassable=i===2
      blades.push({pivot,plate,tip,joint,side,i,bypassable})
      rack.strut([side*1.76,-.84,z+2.14],[x,-.68,z-2.14],.11,silver)
      rack.strut([side*1.76,-.84,z-2.14],[x,-.68,z+2.14],.11,silver)
      for(let yz of twin) {
        rack.drum(x,-.68,z+yz*1.17,.44,.31,white,Z)
        rack.pipe([[side*1.5,.18,z+yz*.57],[side*3,-.1,z+yz*1.12],[side*6.4,-.27,z+yz*1.12],[x,-.68,z+yz*1.12]],.106,yz>0?blue:copper)
      }
    }
  }
  rack.mount(targets.thermal)

  // Main spar, cold/hot headers, and seven isolated compute bays.
  // A raised identifier is stamped onto both bevels of each bay. Tangents
  // reverse on the outboard face, so the digits read correctly on either side.
  const glyphs=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc']
  function bayCover(side,z,serial) {
    const bevel=rotation(0,0,-side*.694)
    const cx=side*1.39,cy=1.982
    shell.box(cx,cy,z,1.32,.33,4.86,frost,bevel)
    const plate=(u,v,w,h,tint,d=.018)=>{
      const offset=vec(side*v,.164+d*.5,0).applyQuaternion(bevel)
      s.box(cx+offset.x,cy+offset.y,z-side*u,h,d,w,tint,bevel)
    }
    for(const i of twin) {
      plate(i*2.18,0,.036,1.31,slate)
      plate(i*2.3,-.09,.106,.38,alloy,.04)
      plate(i*1.85,.38,.07,.08,dark)
    }
    const digit=(u,n)=>{
      const mask=glyphs[n]
      if(mask.includes('a'))plate(u,-.277,.316,.063,dark)
      if(mask.includes('b'))plate(u+.135,-.136,.056,.258,dark)
      if(mask.includes('c'))plate(u+.135, .136,.056,.258,dark)
      if(mask.includes('d'))plate(u, .277,.316,.063,dark)
      if(mask.includes('e'))plate(u-.135, .136,.056,.258,dark)
      if(mask.includes('f'))plate(u-.135,-.136,.056,.258,dark)
      if(mask.includes('g'))plate(u,0,.316,.059,dark)
    }
    digit(-1.39,0)
    digit(-.975,serial)
    plate(-.56,0,.083,.69,ochre)
    plate(.92,-.025,1.56,.62,alloy,.041)
    for(let i=0;i<8;i++)plate(.35+i*.158,-.03,.088,.421,slate,.079)
    plate(.31,.36,.62,.069,slate)
    plate(1.093,.36,.21,.069,dark)
    plate(1.453,.36,.36,.069,ochre)
  }
  s.drum(0,0,-2,1.38,59,carbon,Z,12)
  for(const side of twin) {
    dataBus.pipe([[.97*side,2.62,-30.5],[.97*side,2.62,-12],[.97*side,2.62,12.6],
      [.97*side,2.68,15],[.97*side,2.68,24.5],[1.93*side,1.97,26.3],
      [2.46*side,1,27.1],[2.46*side,.97,29.8]],.104,white,7.5)
    s.drum(side*1.4,-.4,-1,.345,57,slate,Z,10)
    s.drum(side*2.15,-1.61,-9,.235,45,alloy,Z,8)
    pipes.drum(side*2.73,-1.42,-9,.194,45,side>0?blue:copper,Z,8)
    for(let i=0;i<14;i++){
      const z=-31.61+i*3.23
      s.strut([side*2.14,-1.62,z],[side*4.3,-.72,z+1.615],.135,silver)
      s.strut([side*2.14,-1.62,z+3.23],[side*4.3,-.72,z+1.615],.135,silver)
    }
  }
  for(let j=0;j<7;j++) {
    const z=-9+(j-3)*6.46
    const control = j===1||j===5
    s.drum(0,0,z,2.006,6.2,alloy,Z,8)
    insulation.drum(0,.05,z,2.32,5.62,gold,Z,8)
    for(const dz of twin) {
      s.drum(0,.0,z+dz*2.92,2.21,.18,slate,Z,12)
      s.drum(0,.0,z+dz*2.72,2.32,.145,silver,Z,12)
      s.box(0,-.47,z+dz*2.51,8.57,.31,.39,alloy)
    }
    shell.box(0,2.21,z,1.92,.42,4.81,frost)
    s.box(0,2.45,z,.97,.14,3.1,dark)
    for(let row=-3;row<=3;row++)s.box(.0,2.566,z+row*.414,.83,.1,.274,slate)
    s.box(0,2.43,z+2.116,1.76,.065,.34,control?ochre:alloy)
    for(let side of twin) {
      const x=side*2.4
      s.box(x,.27,z,2.56,2.78,4.98,dark)
      shell.box(side*2.32,1.54,z,1.86,.38,4.94,white)
      bayCover(side,z,j+1)
      s.box(side*2.36,1.762,z-.21,.74,.085,3.84,alloy)
      s.box(side*2.36,1.821,z-.21,.49,.045,3.56,slate)
      for(let slot=0;slot<5;slot++) {
        const a=z-1.7+slot*.751
        shell.box(side*2.365,1.851,a,.395,.05,.62,slot===1&&control?ochre:silver)
      }
      // Retaining bars above the cold plate housings.
      s.drum(side*3.243,1.8,z,.077,4.96,silver,Z,8)
      for(const dz of [-2.2,-.57,1.04,2.2]){
        s.box(side*3.23,1.57,z+dz,.19,.59,.1,alloy)
      }
      for(const dz of twin) {
        insulation.box(side*2.6,.3,z+dz*2.26,1.8,1.98,.46,gold)
        s.box(side*3.25,.36,z+dz*2.22,.78,2.42,.46,silver)
        shell.box(side*3.68,.34,z+dz*2.17,.27,2.29,.56,control?ochre:white)
        shell.box(side*3.56,1.53,z+dz*2.17,.62,.32,.56,frost,rotation(0,0,-side*.72))
      }
      s.box(side*3.651,.34,z,.11,1.97,3.74,carbon)
      for(let slot=0;slot<7;slot++) {
        const y=-.452+.263*slot
        s.box(side*3.737,y,z,.14,.174,3.48,slate)
        s.box(side*3.829,y,z+.01,.07,.076,2.99,dark)
        if(slot%2===0) lamps.box(side*3.877,y,z+1.51,.036,.074,.21,slot===2?0xf3b66d:0x65ebff)
      }
      for(const dz of [-1.17,1.17])s.box(side*3.863,.34,z+dz,.101,1.92,.09,silver)
      shell.box(side*3.02,-1.085,z,1.34,.37,4.6,frost,rotation(0,0,side*.65))
      pipes.pipe([[side*2.75,-1.42,z+1.97],[side*3.7,-1.23,z+1.97],[side*3.78,-.89,z+1.71],[side*3.78,-.89,z-1.5],[side*3.53,-.48,z-1.7]],.079,side>0?blue:copper)
      // Shielded data trunk and externally routed service loop.
      s.drum(side*.97,2.403,z,.102,6.47,side>0?copper:silver,Z,8)
      for(const dz of twin)s.box(side*.97,2.38,z+dz*1.93,.28,.32,.17,dark)
    }
  }

  // Aft end platform and electric station-keeping pods.
  shell.drum(0,0,-31.87,2.28,1.03,frost,Z,12)
  insulation.drum(0,0,-32.52,1.76,.58,gold,Z,16)
  for(const side of twin) for(const h of twin){
    const x=side*1.13,y=h*1.1
    s.drum(x,y,-32.85,.65,.92,dark,Z,16,.79)
    s.drum(x,y,-33.27,.53,.12,slate,Z,16)
    s.drum(x,y,-33.352,.44,.072,carbon,Z,16)
    s.ring(x,y,-33.386,.364,.045,copper)
  }

  // Forward instrumentation barrel and finned pump housings.
  s.drum(0,0,19,2.30,10.43,dark,Z,12)
  for(let i=0;i<3;i++){
    const z=15.38+3.64*i
    insulation.drum(0,0,z,2.44,3.41,gold,Z,12)
    shell.drum(0,0,z+.27,2.51,2.11,white,Z,12)
    s.drum(0,0,z+.51,2.538,.18,i===1?ochre:alloy,Z,12)
    s.drum(0,0,z-1.43,2.55,.16,slate,Z,12)
    for(const d of twin) {
      s.box(d*2.53,.04,z,.62,1.81,2.61,carbon)
      shell.box(d*2.89,.2,z,.23,1.43,2.44,frost)
      for(let n=0;n<5;n++)s.box(d*3.024,.22,z-.85+n*.43,.11,.89,.144,alloy)
    }
  }
  for(const side of twin){
    pipes.drum(side*.58,2.57,19,.14,12.62,side>0?blue:copper,Z,10)
    s.drum(side*1.18,2.2,19,.069,12.62,silver,Z,8)
    for(let i=0;i<5;i++)s.box(side*.58,2.528,13.5+i*2.78,.41,.276,.22,dark)
    s.pipe([[side*.97,2.403,13.44],[side*1,2.71,14],[side*.71,2.65,14.7]],.137,alloy)
    s.pipe([[side*2.73,-1.42,13.41],[side*2.86,-1.32,13.97],[side*2.72,-.55,14.52],[side*2.25,-.43,14.96]],.21,side>0?blue:copper)
  }
  s.drum(0,0,24.51,2.03,1.3,slate,Z,16)
  insulation.drum(0,0,25.8,2.27,1.87,gold,Z,16,.85)
  shell.drum(0,0,27.32,2.16,1.46,white,Z,16)
  s.drum(0,0,28.065,2.17,.28,ochre,Z,16)
  shell.drum(0,0,28.95,2.16,1.4,frost,Z,16,.85)
  s.drum(0,0,29.905,1.43,.585,carbon,Z,20)
  s.ring(0,0,30.3,1.14,.216,alloy)
  s.drum(0,0,30.37,1.09,.237,dark,Z,24)
  s.ring(0,0,30.45,1.051,.098,copper)
  s.drum(0,0,30.53,.85,.11,slate,Z,16)
  for(let i=0;i<8;i++) {
    const x=Math.cos(i*PI/4),y=Math.sin(i*PI/4)
    s.drum(x*1.4,y*1.4,29.865,.145,.717,silver,Z,8)
    if(i%2===0)lamps.drum(x*1.4,y*1.4,30.238,.124,.063,0x9af2ff,Z,8)
  }
  // A pair of optical turrets mount on independent cradles. Keep the
  // central docking approach clear. The swivel assemblies are in arm.glb.
  for(const side of twin){
    const x=3.65*side
    shell.box(x,-1.696,28.89,2.09,.391,2.096,frost)
    s.box(x,-1.951,28.89,1.834,.136,1.971,slate)
    for(const dz of twin){
      s.strut([side*1.363,-1.331,27.05+dz*.786],[x,-1.841,28.9+dz*.68],.152,alloy)
      s.strut([side*1.349,.632,26.809+dz*.711],[x-side*.41,-1.7,28.814+dz*.54],.094,silver)
    }
    s.strut([side*3.98,-1.77,28.01],[side*3.96,-1.12,25.13],.116,slate)
    s.pipe([[side*1.33,-.837,26.052],[side*2.86,-1.726,27.54],[x,-1.9,28.38]],.106,copper)
    s.drum(x,-1.51,28.89,.939,.241,slate)
    s.drum(x,-1.351,28.89,.927,.115,ochre)
    lamps.box(x,-1.75,29.964,.569,.089,.037,0x83e6fe)
    for(let j=0;j<4;j++)s.box(x+side*(.6+j*.099),-1.676,29.937,.029,.179,.038,dark)
    s.pipe([[side*.58,2.57,25.26],[side*.58,2.4,25.64],[side*.59,1.962,25.895]],.14,side>0?blue:copper)
    s.drum(side*.58,2.58,25.129,.175,.368,slate,Z,12)
  }
  // Phased-array mast over the rear service module.
  s.drum(0,3.51,-24.1,.27,2.68,dark)
  s.drum(0,4.59,-24.1,.68,.44,silver)
  const tracker=unit(targets.compute,'Link tracker',0,4.89,-24.1)
  const arrayDish=make('High gain antenna',ceramic)
  const iq=rotation(.74,0,0)
  arrayDish.drum(0,.035,0,1.48,.30,slate,iq,20,1.17)
  arrayDish.drum(0,.195,.154,1.645,.15,white,iq,20)
  arrayDish.drum(0,.291,.241,1.15,.068,silver,iq,20)
  arrayDish.drum(0,.348,.293,.41,.12,gold,iq,20)
  for(const side of twin){
    arrayDish.strut([side*1.32,.20,.16],[0,1.055,.947],.059,alloy)
    s.strut([side*.84,2.4,-24.1],[0,4.22,-24.1],.098,alloy)
    s.drum(side*1.42,3.55,-27.57,.066,3.412,alloy)
    s.drum(side*1.42,5.313,-27.57,.125,.39,white)
  }
  arrayDish.mount(tracker)
  for(const batch of [s,shell,insulation,eyes,lamps,pipes])batch.mount(targets.compute)
  const network=dataBus.mount(targets.compute)
  for (const [key,group] of Object.entries(targets)) group.traverse(n=>{
    n.userData.system=key
    if(n.material?.isMeshBasicMaterial) n.castShadow=n.receiveShadow=false
  })

  let failure=0, bypass=0, previousTime=-1
  const update=(t,state={})=>{
    root.rotation.z=(state.bus??0)*DEG
    const day=T.MathUtils.clamp(state.day??1,0,1)
    const demand=T.MathUtils.clamp(state.load??1,0,1)
    const dt=previousTime<0 || t<=previousTime ? 12 : t-previousTime
    previousTime=t
    failure+=((state.failed||state.single?1:0)-failure)*(1-Math.exp(-3.4*dt))
    bypass+=(((state.panels??12)<12?1:0)-bypass)*(1-Math.exp(-3.4*dt))
    const pulse=.5+.5*Math.cos(t*3.2)
    const focus=state.focus
    const target=focus==='solar'
    const heat=focus==='thermal'
    const data=focus==='compute'
    network.visible=data && demand>.001
    dataTrace.map.offset.x=-t*1.42
    powerTrace.map.offset.x=-t*.78
    powerTrace.opacity=day
    heatTrace.map.offset.x=returnTrace.map.offset.x=-t*.65
    pv.emissiveIntensity=target ? .6+.12*pulse:.026+.13*(1-day)
    isolated.emissiveIntensity=pv.emissiveIntensity*(1-.965*failure)
    isolated.color.setScalar(1-.925*failure)
    isolated.roughness=.32+.43*failure
    faultLed.color.setRGB(1+failure*(.6+2*pulse),1-.76*failure,1-.96*failure)
    ceramicBlade.emissive.setRGB(.038,.19,.29)
    ceramicBlade.emissiveIntensity=heat ? .53+.1*pulse:.054*(1-day)
    bypassedBlade.color.setRGB(1-.78*bypass,1-.92*bypass,1-.94*bypass)
    bypassedBlade.emissive.copy(ceramicBlade.emissive)
    bypassedBlade.emissiveIntensity=ceramicBlade.emissiveIntensity*(1-bypass)
    ceramic.emissive.setRGB(.078,.114,.16)
    ceramic.emissiveIntensity=data ? .54+.14*pulse:.084*(1-day)
    coolant.emissiveIntensity=(heat||data ? .86:.15)*(.45+.74*demand+.14*pulse)
    visor.emissiveIntensity=.24+.4*demand+.19*pulse
    tracker.rotation.y=.24*Math.sin(t*.132)
    for(const {hinge,obj,side,roll,i,broken,marker} of arrays) {
      const present=state.wings===undefined||i<state.wings
      hinge.visible=present
      if(!present)continue
      const u=arrayRoll(state.extension??1,i)
      obj.scale.x=.018+u*.982
      roll.visible=u<.9999
      roll.position.x=side*(.27+u*18.04)
      roll.rotation.z=u*-43*side
      const offline=broken&&(state.failed||state.single&&side>0)
      if(broken){
        obj.children[0].material=offline?isolated:pv
        obj.children[2].material=offline?faultLed:indicator
      }
      marker.visible=target && u>.99 && (state.sunlit??day)>.01 && !offline
      hinge.rotation.z=DEG*(state.tilt??(-14+1.7*Math.sin(t*.076+i*.04)))
      hinge.rotation.x=DEG*((state.bus!==undefined?0:-7.5+1.6*Math.sin(t*.095+i*.074))+(offline?68*failure:0))
    }
    for(const {pivot,plate,tip,joint,side,i,bypassable} of blades) {
      // Keep front radiators out of both primary wings' swept volumes.
      // A limited pivot at eclipse keeps the rotary plumbing from winding.
      pivot.visible=state.fins===undefined||i<state.fins
      const open=radiatorFold(state.extensionFin??1,i)
      const isolatedPair=bypassable && (state.panels??12)<(side>0?12:10)
      for(const leaf of [plate,tip]){
        leaf.children[0].material=isolatedPair?bypassedBlade:ceramicBlade
        leaf.children[2].visible=leaf.children[3].visible=heat&&!isolatedPair&&open>.99
      }
      const a=(side>0?69:60) + (i-1)*4 - 18*(1-day)*(1-.5*demand)
      const deployed=(state.shade??(a+3.8*Math.sin(t*.133+i*.45)))+(isolatedPair?24*bypass:0)
      joint.rotation.z=DEG*178*(1-T.MathUtils.smoothstep(open,0,.79))
      pivot.rotation.z=-side*T.MathUtils.lerp(88,deployed,T.MathUtils.smoothstep(open,.48,1))*DEG
    }
  }
  update(0)
  previousTime=-1
  return {root,update,targets,arrays,blades}
}
