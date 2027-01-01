import * as T from 'three'
import {vec,flare,fitArm} from './rig.js'
import {grappleRig} from './grip-rig.js'
import {markings} from './markings.js'
import {span,rootLead,rollState} from './blanket.js'
import {opticalHeads} from './optics.js'
import {arrayRoll,radiatorFold,rad,ramp,bound,mix} from './flight.js'

// A single PBR program and eleven sets of transforms replace the exported
// material splits. The data stays in metres, +Y up, nose towards +Z.
export const nose=31.26
const axis=vec(0,0,1)
const marker=mat=>/Dock amber/.test(mat)?5:/Work light/.test(mat)?6:/Marker|Starboard|^Port$/.test(mat)?7:0
function kind(m){
  const name=m.name
  if(/^Suit /.test(name))return 17
  if(/^Dial |^Mark /.test(name))return 0
  if(/^(Fiducial |Pin )/.test(name))return 11
  if(/^wound /.test(name))return 8
  if(/^Fiber /.test(name))return 14
  if(/^Knurl /.test(name))return 15
  if(/^Seed \| blue array/.test(name))return 16
  if(/silicon/.test(name))return 1
  if(/Ceramic|ceramic|Frost|enamel/.test(name))return 2
  if(/aluminised polyimide/.test(name))return 12
  if(/^Metal line/.test(name))return 13
  if(/Kapton/.test(name))return 3
  if(/bronze|braid/.test(name))return 4
  return marker(name)
}
export function packPart(node,accept=null,classify=kind){
  let size=0,count=0
  const bits=[]
  node.traverse(m=>{
    if(!m.isMesh||accept&&!accept(m.material))return
    bits.push(m)
    size+=m.geometry.attributes.position.count
    count+=m.geometry.index.count
  })
  const g=new T.BufferGeometry(),pos=new Float32Array(3*size),norm=new Float32Array(3*size)
  const paint=new Uint8Array(4*size),alloy=new Uint8Array(4*size)
  const index=new (size>65535?Uint32Array:Uint16Array)(count)
  let offset=0,j=0
  for(const {geometry,material} of bits){
    const {position,normal,color}=geometry.attributes
    const v=geometry.index
    const tape=/^Weave /.test(material.name)
    const id=tape&&node.name==='Blanket'?9:tape&&node.name==='Packet'?10:classify(material)
    const rgb=material.color.toArray().map(x=>Math.round(Math.sqrt(x)*255))
    const metallic=Math.round(material.metalness*255),rough=Math.round(material.roughness*255)
    for(let i=0;i<position.count;i++){
      const p=(offset+i)*3,h=(offset+i)*4
      pos[p]=position.getX(i);pos[p+1]=position.getY(i);pos[p+2]=position.getZ(i)
      norm[p]=normal.getX(i);norm[p+1]=normal.getY(i);norm[p+2]=normal.getZ(i)
      paint[h]=rgb[0];paint[h+1]=rgb[1];paint[h+2]=rgb[2]
      if(id===12&&/aluminised polyimide/.test(material.name)){
        // Local chart packed into the existing RGB channels. The coat has
        // a uniform base tint. Two 12-bit axes cost no extra GPU buffer.
        const uv=geometry.attributes.uv
        const u=Math.round(bound(uv.getX(i))*4095)
        const s=Math.round(bound(1-uv.getY(i))*4095)
        paint[h]=u>>4
        paint[h+1]=s>>4
        paint[h+2]=(u&15)+((s&15)<<4)
      }
      paint[h+3]=color?Math.round(color.getX(i)*255):255
      alloy[h]=metallic;alloy[h+1]=rough;alloy[h+2]=id
      alloy[h+3]=id===5?255:id===6?128:id===7?160:0
    }
    for(let i=0;i<v.count;i++)index[j++]=v.getX(i)+offset
    offset+=position.count
  }
  g.setAttribute('position',new T.BufferAttribute(pos,3))
  g.setAttribute('normal',new T.BufferAttribute(norm,3))
  g.setAttribute('coating',new T.BufferAttribute(paint,4,true))
  g.setAttribute('alloy',new T.BufferAttribute(alloy,4,true))
  g.setIndex(new T.BufferAttribute(index,1))
  return g
}
function hullMaterial(shared){
  const mat=new T.MeshStandardMaterial({roughness:.43,metalness:.32})
  mat.name='First Light | albedo · baked occlusion · alloy · emission'
  mat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,shared)
    // Sample attributes inside the covered region of thin triangles. With
    // MSAA the pixel center can be far outside a bevel. Extrapolation there
    // used to produce negative occlusion and poison the HDR accumulator.
    const fields=`centroid varying vec4 vCoat, vAlloy;
      centroid varying vec3 vLocal, vWorld;
      centroid varying vec2 vState;
      uniform vec4 emergency;
      uniform float atWork;
      uniform float lightRatio,transmission,inspection,readState,carriage;
      uniform vec3 sunVector;
      uniform sampler2D polyimide,wearMap;
      uniform float plateDetail;
      uniform float filterFilm;
    `
    for(const stage of ['vertex','fragment']){
      const chunk='normal_pars_'+stage
      sh[stage+'Shader']=sh[stage+'Shader']
        .replace('varying vec3 vViewPosition;', 'centroid varying vec3 vViewPosition;')
        .replace('#include <'+chunk+'>',T.ShaderChunk[chunk].replaceAll('varying vec3','centroid varying vec3'))
    }
    sh.vertexShader=fields+`
      attribute vec4 coating;
      attribute vec4 alloy;
      attribute vec2 status;
    `+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vCoat=coating;
      vAlloy=alloy;
      if(abs(alloy.z*255.-12.)<.5){
        vec3 bytes=floor(coating.rgb*255.+.5);
        vCoat.rg=(bytes.xy*16.+vec2(mod(bytes.z,16.),floor(bytes.z/16.)))/4095.;
      }
      vLocal=position;
      vState=status;
      vWorld=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
    `)
    sh.fragmentShader=fields+`
      float grain(vec3 p) {
        vec3 k=fract(p*.1031);
        k+=dot(k,k.yzx+33.33);
        return fract((k.x+k.y)*k.z);
      }
      // Analytic footprint of a pair of orthogonal copper lines. With a
      // close lens a main interconnect occupies more than a pixel at UHD.
      float metallization(vec2 coord,vec2 halfWidth){
        vec2 radius=max(fwidth(coord)*.5,vec2(.00001));
        vec2 d=abs(fract(coord+.5)-.5);
        vec2 coverage=clamp((min(d+radius,halfWidth)-max(d-radius,-halfWidth))/(radius*2.),0.,1.);
        return max(coverage.x,coverage.y);
      }
      float fillet(vec2 v,float w){
        vec2 dx=abs(fract(v+.5)-.5)/max(fwidth(v),vec2(.00001));
        return 1.-smoothstep(.0,w,min(dx.x,dx.y));
      }
    `+sh.fragmentShader.replace('#include <color_fragment>',`
      float part=floor(vAlloy.z*255.+.5);
      vec3 base=vCoat.rgb*vCoat.rgb;
      float ao=pow(clamp(vCoat.a,0.,1.),1.54);
      float rough=clamp(vAlloy.y,.046,1.),metal=clamp(vAlloy.x,0.,1.);
      vec3 lamp=vec3(0.);
      vec3 P=vLocal;
      float brush=grain(floor(P*vec3(148.,192.,101.)));
      float wear=grain(floor(P*vec3(92.,132.,117.)));
      vec3 crease=vec3(0.,0.,1.);
      float variance=0.;
      vec3 china=vec3(.5,.5,0.);
      if(part==2.&&plateDetail>.5){
         // One metre brush strokes, in local object coordinates. Use the
         // face plane for the broad patterns to preserve the stencil scale.
         vec3 dx=dFdx(P),dy=dFdy(P);
         vec3 weight=abs(cross(dx,dy));
         vec2 uv=weight.z>=max(weight.x,weight.y)?P.xy:weight.x>weight.y?P.zy:P.xz;
         vec2 chart=uv*1.0416667+vec2(.61,.13);
         vec3 body=texture2D(wearMap,chart).rgb;
         vec3 layer=texture2D(wearMap,mat2(.9183,-.3959,.3959,.9183)*chart*2.343+.314).rgb;
         china=vec3(body.rg*.72+layer.rg*.28,max(body.b,layer.b*.58));
      }
      if(part==12.){
        base=vec3(.887,.345,.036);
        metal=.96;
        if(filterFilm>=-.5){
           vec2 dx=dFdx(vCoat.rg)*vec2(512.,2048.);
           vec2 dy=dFdy(vCoat.rg)*vec2(512.,2048.);
           float area=sqrt(abs(dx.x*dy.y-dx.y*dy.x));
           float distant=filterFilm*smoothstep(1.46,7.52,area);
           vec3 d=texture2D(polyimide,vCoat.rg,.56*filterFilm+.33*distant).xyz*2.-1.;
           d.xy*=1.-.46*distant;
           variance=filterFilm*clamp(1.-length(d)+.014*distant,0.,.4);
           crease=normalize(vec3(1.16*d.xy,max(d.z,.21)));
        }
        rough=min(.5,sqrt(.149*.149+2.66*variance));
      }
      if(part==13.){
         vec3 streaks=floor(P*vec3(471.,472.,12.));
         float visible=1.-smoothstep(.006,.057,length(fwidth(P)));
         float polish=visible*(grain(streaks)-.5);
         rough=clamp(rough+.047*polish,.176,.427);
         base*=1.+.148*polish;
      }
      if(part==16.){
        vec2 cell=(P.xy+vec2(-.027,.4755))*vec2(8./.582,13./.951);
        vec2 line=abs(fract(cell+.5)-.5);
        float width=max(.00014,max(fwidth(cell.x),fwidth(cell.y)));
        float bond=1.-smoothstep(.031-width*.52,.047+width*.52,length(line));
        float finger=metallization(cell*vec2(4.,2.),vec2(.007,.005));
        float solder=metallization(cell,vec2(.009,.009));
        float silicon=.76+grain(vec3(floor(cell),34.))*.4;
        float density=1.-smoothstep(.18,.85,width);
        base=vec3(.006,.014,.073)*silicon;
        base+=density*(vec3(.026,.042,.067)*finger+vec3(.103,.069,.033)*solder+vec3(.685,.346,.066)*bond);
        metal=.483;
        rough=.226+.043*silicon;
        lamp=base*(.176+.474*lightRatio);
      }
      if(part==1.||part==8.){
        // Material distance along the flat and then over the tangent.
        // This coordinate stays attached to the cells at every payout.
        if(part==1.)P.x*=vState.x;
        else{
          float s=vState.x*18.2;
          float radius=sqrt(.035344+(18.2-s)*.0014101128);
          float arc=atan(P.x,P.y);
          P.x=s+radius*arc;
        }
        vec2 cell=P.xz*vec2(3.956,4.);
        vec2 spacing=fwidth(cell);
        float width=max(spacing.x,spacing.y);
        float bus=max(fillet(cell,1.14),.836*metallization(cell,vec2(.003052,.002784)));
        vec2 fingers=cell*vec2(5.,2.);
        float fine=max(fillet(fingers,.51),.667*metallization(fingers,vec2(.00382,.0021)));
        vec2 corner=abs(fract(cell+.5)-.5);
        float bond=1.-smoothstep(.016-width,.022+width,corner.x+corner.y);
        float density=1.-smoothstep(.1,.72,width);
        float val=grain(vec3(floor(cell),87.));
        float panel=grain(vec3(floor(cell.x/9.),floor(cell.y/6.),1.));
        base=vec3(.004,.012,.062)*(.69+.33*val+.24*panel);
        base+=density*(bus*vec3(.194,.157,.121)+fine*vec3(.047,.068,.125));
        base+=bond*(1.-smoothstep(.007,.055,width))*vec3(.234,.118,.037);
        float line=fillet(P.xz*vec2(1./2.265,1./6.),.89);
        base+=line*vec3(.064,.039,.012);
        metal=.41;
        rough=.305+.067*val+.022*panel;
        base*=mix(.074,1.,vState.y);
        lamp+=base*vec3(.44,.39,.58)*(.24+.68*lightRatio);
      }else if(part==9.||part==10.){
        // Slit carbon booms. Diagonal bundles are tied to material distance,
        // including the section still on the roll. Fade the twill at distance.
        float s=vState.x*18.2;
        float r=sqrt(max(.035344,.035344+(18.2-s)*.0014101128));
        float u=part==9.?P.x*vState.x:s+r*atan(P.x,P.y);
        float v=abs(P.z)-3.09;
        float w=part==9.?v+.61*P.y:v;
        vec2 tape=vec2(u+w,u-w);
        float mx=max(fwidth(u),fwidth(w));
        float aa=1.-smoothstep(.00081,.0047,mx);
        vec2 rope=cos(tape*719.);
        float pick=.5+.5*sin(u*589.)*sin(w*589.);
        float twill=mix(rope.x,rope.y,pick);
        float rib=cos(w*278.)*(1.-smoothstep(.002,.009,mx));
        base=vec3(.029,.036,.046)*(1.+.54*aa*twill+.22*rib);
        rough=.36-.089*aa*twill+.021*rib;
        metal=.46;
        // Pairs of printed alignment bands every 1.6 metres.
        float gauge=abs(fract((u+.17)*.625)-.5)*1.6;
        float bead=max(abs(gauge-.013)-.004,abs(v)-.061);
        float d=max(.0004,mx);
        float stripe=(1.-smoothstep(-d,d,bead))*(1.-smoothstep(.009,.028,d));
        base=mix(base,vec3(.56,.277,.055),stripe);
        lamp+=base*(.16+.147*lightRatio);
      }else if(part==2.&&abs(vState.x-31.)<.25){
        // Inspection magnification. Keep grain at sub-millimetre scale.
        float fine=1.-smoothstep(.00046,.0025,length(fwidth(P)));
        float dab=grain(floor(P*vec3(681.,827.,701.)));
        float abrasion=grain(floor(P*vec3(1924.,2102.,1619.)));
        float stain=sin(17.*P.z+sin(32.*P.y))*sin(P.x*14.+.77*P.y);
        float scuff=smoothstep(.956,.991,dab+.028*(wear-.54));
        rough=.361+.074*(dab-.5)+.049*fine*(abrasion-.5)+.123*scuff;
        base*=vec3(.866,.824,.769)+.046*stain+.028*(wear-.5)+fine*(.128*(abrasion-.5)-.218*scuff);
      }else if(part==2.){
        // Oxide and tool marks. Texture filtering keeps subpixel
        // scratches from shimmering on the night side of the hull.
        if(abs(vState.x-40.)<.25&&P.x<-.552)
            ao=mix(.97,ao,smoothstep(.053,.193,abs(P.y-.025)));
        if(abs(vState.x-44.)<.25&&P.z>3.473&&abs(P.x)<1.59&&P.y<2.959)
            ao=mix(.974,ao,.267);
        float diffuseMark=(china.x-.51)*.846+(china.y-.5)*.38;
        float stain=sin(P.y*17.+.612*sin(P.z*48.))*sin(P.x*13.+P.z*7.);
        float etched=clamp(china.b*1.13,0.,.69);
        float chipTaper=1.-smoothstep(.0024,.024,length(fwidth(P)));
        float nearMark=.8+.2*chipTaper;
        base*=(.877+.014*stain+nearMark*(diffuseMark-etched*.544))*mix(.18,1.,vState.y);
        rough=clamp(rough+.367*(china.g-.49)+.18*etched,.169,.79);
        metal+=.217*etched;
      }else if(part==3.){
        metal=.81;
        rough=.31+.071*(brush-.5);
        base*=vec3(1.43,1.071,.72);
      }else if(part==4.){
        metal=.82;rough=.246;
      }
      if(part==14.){
         // Conformal 2-over-2 carbon braid wrapped around a 136 mm loom.
         float circ=atan(P.x-.353,P.z-.192+.5*P.y*P.y/5.86)/6.28318531;
         vec2 twill=vec2(circ*66.+P.y*143.,circ*66.-P.y*143.);
         vec2 fiber=sin(twill*6.28318531);
         float thread=mod(floor(twill.x)+floor(twill.y),4.);
         float fade=1.-smoothstep(.00121,.00613,length(fwidth(P)));
         float twist=(thread<2.?fiber.x:fiber.y)*fade;
         base=vec3(.048,.039,.038)*(.87+.36*twist+.23*fiber.x*fiber.y*fade);
         rough=.496+.168*twist;
         metal=.614;
      }
      if(vState.x>45.5&&part==14.){
         // Bay cable: 2+2 braided sleeves. On the arm, use the local
         // centre plane of the conduit. The wire lies aft along Z.
         float slot=vState.x>46.5?floor((P.x-.694)/.078):0.;
         vec2 centre=vState.x>46.5?vec2(.733+slot*.078,-.211):vec2(0.,P.y>0.?.121:-.134);
         float a=atan(P.x-centre.x,P.y-centre.y)*3.8197186;
         vec2 strand=vec2(a-P.z*108.,a+P.z*108.);
         float twill=mod(floor(strand.x)+floor(strand.y),4.);
         float pinch=sin(6.2831853*(twill<2.?strand.x:strand.y));
         float filterWidth=max(length(dFdx(strand)),length(dFdy(strand)));
         float yarn=pinch*(1.-smoothstep(.22,1.,filterWidth));
         base=vec3(.018,.018,.023)*(.86+.392*yarn);
         rough=.414+.14*yarn;
         metal=.49;
      }
      if(abs(vState.x-36.)<.25&&part==2.){
        float fine=1.-smoothstep(.002,.029,length(fwidth(P)));
        float streak=grain(floor(P*vec3(25.,163.,6.)));
        float vein=grain(floor(P*vec3(39.,1811.,4.)));
        float dirt=grain(floor(P*vec3(21.,29.,17.)));
        rough=clamp(.481+.127*fine*(streak-.5)+fine*.079*(vein-.5),.343,.629);
        metal=.13;
        if(abs(P.z)<1.34&&P.x>2.91)ao=.463+.537*ao;
        base*=.986+.039*(dirt-.46)+(.088*brush+.111*streak-.098)*fine;
      }
      if(abs(vState.x-35.)<.25){
        // Brushed profiles on the gimbal. Fade machining marks above
        // the pixel footprint to keep the far crown stable in motion.
        float gap=length(fwidth(P));
        float detailed=1.-smoothstep(.005,.026,gap);
        float stroke=grain(floor(P*vec3(501.,14.,893.)));
        float finish=grain(floor(P*vec3(34.,771.,58.)));
        float surface=mix(stroke,finish,smoothstep(.91,1.23,-P.y));
        float abrasion=(.7*surface+.3*brush-.5)*detailed;
        base*=1.+(metal*.114+.073)*abrasion;
        rough=clamp(rough+.119*abrasion+.035,.112,.733);
      }
      if(part==17.){
        // Two thread families. Fade below their projected spacing.
        float size=length(fwidth(P));
        float band=1.-smoothstep(.00066,.00216,size);
        float textile=grain(floor(P*1642.));
        vec2 cot=vec2(dot(P,vec3(.71,.49,.22)),dot(P,vec3(-.41,.87,.79)));
        vec2 yarn=cos(4619.*cot);
        float weft=.193*(textile-.5)+.079*yarn.x*yarn.y;
        float fading=grain(floor(P*43.));
        float wick=sin(68.*P.y+61.*P.x+sin(53.*P.z));
        base*=.978+band*weft+.043*(fading-.5)+.019*wick;
        rough=clamp(rough+band*.073*yarn.y,.48,.92);
        metal=.009;
      }
      if(part==11.){
        lamp=mix(vec3(5.41,.997,.013),vec3(.196,4.12,1.244),smoothstep(.46,.97,vState.x));
      }
      if(part>=5.&&part<=7.){
        lamp=part==5.?vec3(5.67,.961,.019):part==6.?vec3(2.73,1.248,.33):base*vAlloy.w*7.82;
        if(part==6.&&abs(vState.x-45.)<.25)lamp=vec3(3.3,4.7,5.2);
        if(part==7.&&abs(vState.x-31.)<.25&&readState<.999){
          // A cold pilot light waits for motion. Cyan cues the brake,
          // green confirms a hold and red warns of excessive duty.
          lamp=readState<-.5?vec3(7.35,.255,.035):
               readState>.5?vec3(.161,5.97,8.15):vec3(4.55,1.35,.103);
        }
        if(part==7.&&vState.y<.9)lamp=vec3(6.,.047,.016);
        if(part==7.&&abs(vState.x-43.)<.25){lamp=vec3(5.49,1.35,.043)*vState.y;base*=.015+.985*vState.y;}
        if(part==7.&&abs(vWorld.x)>15.)lamp*=vWorld.x<0.?emergency.x:emergency.y;
        if(part==6.&&vWorld.z<26.&&abs(vWorld.x)<4.2)lamp*=.025+.975*emergency.z;
        if(part==5.){
           float rear=smoothstep(25.22,30.71,vWorld.z);
           float airlock=.205+.335*rear;
           if(vWorld.z>24.3&&length(vWorld.xy)<3.33)lamp*=airlock;
           lamp*=.28+.72*emergency.w;
        }
        if(part==5.&&vLocal.z < -59.9)lamp*=.56+1.53*transmission;
      }
      diffuseColor.rgb=base*mix(.48,1.,ao);
    `).replace('#include <roughnessmap_fragment>','float roughnessFactor=rough;')
     .replace('#include <metalnessmap_fragment>','float metalnessFactor=metal;')
     .replace('#include <emissivemap_fragment>','totalEmissiveRadiance=lamp;')
     .replace('#include <normal_fragment_maps>',`
         #include <normal_fragment_maps>
         vec3 warpAxis=vec3(0.),weftAxis=vec3(0.);
         vec3 uncreased=normal;
         if(part==12.){
           // Recover an orthonormal frame from the two monotonic chart
           // axes. A zero-area sliver keeps the base mesh normal.
           vec2 x=dFdx(vCoat.rg),y=dFdy(vCoat.rg);
           vec3 dir=dFdy(vViewPosition)*x.y-dFdx(vViewPosition)*y.y;
           dir-=normal*dot(normal,dir);
           float m=dot(dir,dir);
           if(m>1e-26){
             warpAxis=dir*inversesqrt(m)*sign(x.x*y.y-y.x*x.y);
             weftAxis=cross(normal,warpAxis);
             normal=normalize(warpAxis*crease.x+weftAxis*crease.y+normal*crease.z);
           }
         }
     `)
     .replace('#include <opaque_fragment>',`
        // Tight highlights track the actual half-vector. Faint blue bounce
        // and a warm scatter inside the entry tunnel make its depth readable.
        vec3 N=inverseTransformDirection(normal,viewMatrix);
        vec3 V=normalize(cameraPosition-vWorld);
        vec3 H=normalize(V+sunVector);
        float edge=pow(1.-clamp(dot(N,V),0.,1.),4.);
        if(atWork>.5){
           // A rough anti-glare finish on the cabinet. At a grazing
           // reflection the solar half vector lies on the metal grain.
           vec3 f=reflectedLight.directSpecular;
           float peak=max(f.r,max(f.g,f.b));
           float roll=part==0.?.178:part==2.?.324:1.126;
           outgoingLight=max(vec3(0.),outgoingLight-f)+f/(1.+peak/roll);
           if(part==17.){
              float rimLight=pow(1.-abs(dot(N,V)),2.);
              float angle=dot(N,normalize(vec3(.28,.66,.692)));
              float path=dot(N,normalize(vec3(-.22,-.31,.93)));
              float weft=grain(floor(P*224.));
              outgoingLight*=vec3(.81,.73,.649)*(.93+.085*weft);
              outgoingLight+=base*vec3(1.,.681,.476)*(.123*max(angle,0.)+.09*rimLight);
              outgoingLight+=base*vec3(.029,.061,.11)*max(0.,path);
           }
        }
        float lobe=pow(max(0.,dot(H,N)),max(8.,3.5/(rough*rough)));
        float rim=pow(max(0.,dot(-V,sunVector)),7.)*edge;
        outgoingLight*=mix(.48,1.,ao);
        if(inspection>0.){
          // A small coaxial camera work lamp. Its inverse-square spill
          // disappears as the sun clears the limb.
          vec3 delta=cameraPosition-vWorld;
          float falloff=inspection/(.68+dot(delta,delta));
          float facing=max(0.,dot(V,N));
          outgoingLight+=falloff*vec3(.934,.97,1.)*ao*
             (base*(.16+.93*facing)+vec3(.038)*pow(facing,13.));
        }
        if(part==1.||part==8.){
          float sunLobe=pow(max(.0,dot(sunVector,reflect(-V,N))),22.);
          float sweep=pow(max(.0, dot(normalize(vec3(V.x,0.,V.z)),normalize(vec3(-sunVector.x,0.,-sunVector.z)))),2750.);
          float border=fillet(P.xz*vec2(3.956,4.),1.53);
          float glint=(.023*sunLobe+.352*sweep*edge)*vState.y*lightRatio*(.27+1.29*border);
          // AR-coated silicon still shows a narrow, warm forward lobe.
          vec3 coatingSpec=reflectedLight.directSpecular+reflectedLight.indirectSpecular;
          outgoingLight=max(vec3(0.),outgoingLight-coatingSpec*.987);
          outgoingLight+=vec3(.75,.84,1.)*min(vec3(.018),coatingSpec*.015);
          if(part==8.)outgoingLight+=min(coatingSpec*.093,vec3(.765,.539,.234));
          outgoingLight+=vec3(1.,.48,.106)*glint+vec3(.007,.021,.055)*edge;
        }
        if(part==12.){
           vec3 ray=reflect(-normalize(vViewPosition),normal);
           vec3 q=vec3(dot(warpAxis,ray),dot(weftAxis,ray),dot(uncreased,ray));
           // A narrow reflected strip on the sunward tube and the two
           // inner faces of the pressure frame. Roughening broadens the
           // image while preserving its integral across each line.
           float blur=sqrt(1.+variance*292.);
           float tube=exp(-abs(q.y-.839*q.z)*33./blur)/blur;
           float frame=exp(-abs(abs(q.x)-1.796*q.z)*21./blur)/blur;
           float contact=smoothstep(-.052,.31,q.z);
           float gold=(1.64*tube+1.06*frame)*contact;
           float tilt=dot(crease.xy,crease.xy);
           outgoingLight*=(.823-.188*tilt)*vec3(1.12,.903,.777);
           outgoingLight+=ao*(.059+.941*lightRatio)*gold*vec3(2.244,.868,.164);
           outgoingLight+=base*ao*vec3(.027,.012,.005);
        }
        if(part==13.){
           vec3 r=reflect(-V,N);
           float line=pow(max(0.,r.y+.037),29.);
           float stripe=exp(-38.*abs(r.y-.58))*max(.0,r.x);
           float down=exp(-31.*abs(r.y+.47));
           float flank=.19+.79*lightRatio;
           outgoingLight+=ao*flank*(vec3(1.,.818,.592)*(.91*stripe+.63*line)+vec3(.24,.35,.51)*.32*down);
           outgoingLight+=base*ao*flank*(.055+edge*.28);
        }
        if(part==3.){
          vec3 coat=normalize(reflect(-V,N));
          float sharp=pow(max(dot(coat,normalize(vec3(.67,.52,.454))),0.),5.);
          outgoingLight+=vec3(1.,.446,.038)*(.15+1.41*sharp)*(.16+lightRatio)*ao;
        }
        if((part<5.&&part!=1.)||part==9.||part==10.){
          float warm=(.059*edge+.46*rim+.042*lobe)*lightRatio;
          outgoingLight+=vec3(.98,.486,.153)*warm*(.3+metal)*ao;
        }
        if(vLocal.z < -59.39 && part<5.){
          float r=length(vLocal.xy);
          vec2 lamp=abs(vLocal.xy)-vec2(1.21,1.219);
          float work=exp(-dot(lamp,lamp)*7.12);
          float strip=exp(-abs(r-2.59)*4.6);
          float well=length(vec2(abs(vLocal.x)-1.244,vLocal.y));
          float localBack=max(0.,-N.z);
          vec3 bounce=(work*vec3(.82,.64,.425)+vec3(.024,.032,.049)+strip*vec3(.129,.127,.118));
          outgoingLight+=bounce*(base+.13)*ao*(.46+.54*localBack);
          if(well<.555){
            float seal=1.-smoothstep(.44,.49,well);
            outgoingLight*=mix(.58,.016+.177*smoothstep(.38,.495,well),seal);
          }
          if(max(abs(vLocal.x),abs(vLocal.y)*.32)<.57){
            float signal=exp(-14.8*abs(abs(vLocal.y)-.136));
            outgoingLight+=vec3(.517,.103,.004)*signal*(.49+.78*transmission);
          }
        }
        if(vState.x<35.5&&vWorld.z>24.4){
          float wall=length(vWorld.xy);
          float hall=(1.-smoothstep(2.7,3.67,wall))*(.5+.5*smoothstep(1.41,2.67,wall));
          float streak=.28+.72*pow(.5+.5*cos(8.*atan(vWorld.y,vWorld.x)-3.14159),4.);
          float grooves=exp(-1.63*abs(vWorld.z-30.82))+exp(-2.*abs(vWorld.z-28.19));
          float vestibule=1.-smoothstep(2.1,2.63,wall);
          // The sky and sun are screened by the entry baffles. Keep
          // backlighting and the local warm spill from work lamps.
          float depth=1.-smoothstep(25.45,31.41,vWorld.z);
          float shield=1.-smoothstep(2.86,3.4,wall);
          float inside=shield*sqrt(max(0.,depth));
          if(part<5.||part>7.)outgoingLight*=1.-.752*inside;
          float throat=1.-smoothstep(31.,32.446,vWorld.z);
          outgoingLight+=throat*vec3(.337,.101,.009)*hall*(base+.071)*(.35+ao)*(.31+grooves*streak*2.64);
          outgoingLight+=vec3(.063,.054,.044)*vestibule*base*(.33+.4*ao)*throat;
        }
        if(vState.x>31.5&&vState.x<34.5){
          vec3 R=reflect(-V,N);
          float grainSize=length(fwidth(P));
          float fine=1.-smoothstep(.001,.018,grainSize);
          float ground=.48*grain(floor(P*vec3(311.,319.,1264.)))+
             .52*grain(floor(P*vec3(1271.,1331.,31.)))-.5;
          float sky=.21+.79*lightRatio;
          float ring=length(vWorld.xy);
          float shelter=(1.-smoothstep(2.229,3.301,ring))*
                       (1.-smoothstep(31.31,32.242,vWorld.z));
          float rail=exp(-29.*abs(R.y-.49))+.54*exp(-18.*abs(R.y+.306));
          float strip=exp(-21.*abs(dot(R,vec3(.648,.389,-.655))-.34));
          float turn=exp(-16.*abs(dot(R,vec3(.371,-.89,-.272))+.786));
          if(part!=6.&&part!=7.){
            outgoingLight*=mix(1.,.47,shelter)*(.76+.21*fine*ground);
            outgoingLight+=base*ao*sky*(vec3(.036,.052,.077)+metal*
                (vec3(.28,.21,.142)*strip+vec3(.189,.216,.283)*rail));
            if(abs(vState.x-34.)<.25&&P.y>1.66&&P.z>.011){
               float amber=smoothstep(.16,.273,P.z);
               float scratch=grain(floor(P*vec3(1214.,113.,173.)));
               float lip=exp(-159.*abs(abs(P.x)-.303+P.z*.953));
               float stain=pow(smoothstep(.12,.32,abs(P.x)),1.8);
               vec3 enamel=vec3(1.,.512,.032);
               outgoingLight+=sky*ao*(enamel*(.26+amber*.37)*amber+
                 vec3(.085,.084,.098)*(.19+.76*lip+stain));
               outgoingLight+=.62*smoothstep(.951,.998,scratch)*
                 fine*vec3(.11,.086,.067)*ao;
            }
            if(abs(vState.x-33.)<.25&&length(P.xy)<.077&&P.z<-.236){
               // Two long reflections, the white ceramic lip to one side
               // and a blue terrestrial band on the dark side of the rod.
               vec3 reflection=vec3(.682,.773,.994)*turn+vec3(.362,.543,.781)*rail;
               reflection+=vec3(1.18,.87,.617)*strip;
               outgoingLight=outgoingLight*.8+(.429+.571*sky)*ao*reflection;
            }
          }
        }
        if(abs(vState.x-31.)<.25){
          vec3 R=reflect(-V,N);
          vec3 ambient=vec3(.19,.144,.107)*(.7+.3*lightRatio);
          float accent=exp(-abs(R.z-.36)*14.);
          float seam=exp(-abs(R.z+.42)*21.);
          float fine=1.-smoothstep(.00071,.0053,length(fwidth(P)));
          float turned=grain(floor(vec3(P.z*4937.,P.y*47.,P.x*34.)))-.5;
          float polish=grain(floor(vec3(P.xy*4106.,P.z*5271.)))-.5;
          float striation=.57*turned+.466*polish;
          float graze=(.47+lightRatio*.53)*ao;
          vec3 warm=vec3(.258,.202,.15)*accent;
          vec3 cold=vec3(.116,.154,.188)*seam;
          if(part!=7.&&part!=12.){
            outgoingLight+=base*graze*(ambient+(warm+cold)*metal);
            outgoingLight*=1.+fine*.187*striation*metal;
          }
          // Four housings centred 245 mm aft along the tangential
          // coordinate. Their diffuse occlusion stays fixed as the
          // ticks and lower race move underneath. Keep metal glints.
          float radius=length(vWorld.xy);
          float axial=-vWorld.z-24.75;
          float under=1.-smoothstep(3.289,3.305,radius);
          float shoe=min(abs(dot(vWorld.xy,vec2(.70379,-.71041))),
                         abs(dot(vWorld.xy,vec2(.71041,.70379))));
          vec2 box=max(vec2(shoe-.104,abs(axial-.004)-.039),vec2(0.));
          float shelter=under*exp(-length(box)*34.);
          if(part==13.){
            // Satin lands reflect the cool pressure spine, a single
            // long warm bridge and fine axial lathe traces.
            float land=under*smoothstep(3.252,3.283,radius)*(1.-smoothstep(.062,.084,abs(axial-.016)));
            float window=dot(R.xy,vec2(.19,-.98));
            float band=exp(-10.1*abs(window-.36))+.18*exp(-16.*abs(window+.506));
            float rings=grain(floor(vec3(axial*4982.,74.,2.)))-.5;
            vec3 brushed=outgoingLight*vec3(.312,.262,.213);
            brushed+=ao*vec3(.584,.377,.179)*band*(.135+.865*lightRatio);
            brushed*=1.+fine*.19*rings;
            outgoingLight=mix(outgoingLight,brushed,land);
            float top=max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);
            outgoingLight/=1.+.34*max(0.,top-.676);
          }
          outgoingLight*=1.-.813*shelter;
        }
        if(abs(vState.x-45.)<.25){
          vec3 reflection=reflect(-V,N);
          float lower=exp(-18.*abs(reflection.y+.24));
          float warm=pow(max(0.,dot(reflection,normalize(vec3(1.,.27,.36)))),6.);
          vec3 soft=vec3(.031,.041,.067)+vec3(.069,.086,.126)*lower;
          outgoingLight+=ao*(.22+.78*lightRatio)*(base*(soft+.206)+
             metal*(.64*soft+vec3(.416,.233,.086)*warm)*(.42+edge));
          if(part==16.){
             vec3 spec=reflectedLight.directSpecular+reflectedLight.indirectSpecular;
             outgoingLight=max(vec3(.0),outgoingLight-.985*spec);
             outgoingLight=outgoingLight*vec3(.76,.736,.756)+min(.014*spec,vec3(.016,.018,.026));
             outgoingLight+=vec3(.013,.025,.076)*lower*(.11+.63*lightRatio);
          }else if(part==2.){
             outgoingLight*=vec3(.848,.807,.741);
             float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
             outgoingLight/=1.+.612*max(0.,peak-.859);
          }
        }
        if(vState.x>35.5&&vState.x<37.5){
          vec3 ray=reflect(-V,N);
          float atmo=exp(-18.*abs(ray.y+.22));
          float rim=pow(max(0.,1.-dot(V,N)),3.);
          vec3 lower=vec3(.061,.124,.19)*atmo;
          if(part==2.){
            outgoingLight+=base*ao*(.167+.113*max(0.,N.y))*(.22+.78*lightRatio);
            float paper=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
            outgoingLight/=1.+.349*max(0.,paper-1.037);
          }
          if(vState.x>36.5){
             outgoingLight+=vec3(.119,.151,.33)*atmo+vec3(.091,.033,.173)*rim;
          }else{
             outgoingLight+=ao*base*(vec3(.045,.055,.084)*(.18+.82*lightRatio)+
                         lower*metal*(.19+rim)+.077*metal*rim);
          }
        }
        if(abs(vState.x-35.)<.25){
          float grazing=.4+.6*lightRatio;
          vec3 worldRay=reflect(-V,N);
          float deck=exp(-11.1*abs(worldRay.y-.352));
          float seam=exp(-22.*abs(worldRay.y+.158));
          vec3 bounce=vec3(.181,.137,.099)*deck+vec3(.117,.152,.221)*seam;
          outgoingLight+=base*ao*(bounce*metal*grazing+vec3(.104,.081,.072)*(.51+.49*lightRatio));
          // A bounded specular shoulder preserves fastener detail beside
          // the solar image. Keep the navigation lamps above white.
          if(part<5.||part>=8.){
            float power=max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);
            outgoingLight/=1.+.276*max(0.,power-.76);
          }
        }
        if(vState.x>39.5&&vState.x<43.5){
          vec3 r=reflect(-V,N);
          float bank=1.-smoothstep(.038,.22,length(fwidth(P)));
          float soft=.078+.922*lightRatio;
          float ground=exp(-19.*abs(r.y+.33));
          float left=exp(-22.*abs(r.z-.79));
          float right=exp(-28.*abs(r.z+.451));
          float limb=exp(-16.*abs(r.y-.52));
          if(part==2.){
            outgoingLight*=vec3(.827,.898,.952)*(.756+.244*ao);
            outgoingLight+=base*vec3(.031,.046,.073)*(.21+.79*lightRatio);
          }
          if(part==13.||part==15.){
            float fine=1.-smoothstep(.00087,.00634,length(fwidth(P)));
            float scratch=fine*(grain(floor(P*vec3(178.,1469.,162.)))-.51);
            vec3 wall=vec3(.622,.537,.464)*(.73*left+1.12*right+.46*limb);
            wall+=vec3(.17,.252,.433)*ground;
            outgoingLight=outgoingLight*(.732+.16*scratch)+base*ao*soft*wall*(1.34+.21*scratch);
          }
          if(part==0.&&P.x>.336&&P.x<.486&&P.y<-.126&&P.y>-.548&&metal>.41){
             vec3 pane=outgoingLight;
             float dotLight=max(pane.r,max(pane.g,pane.b));
             outgoingLight=pane/(1.+dotLight*4.54);
          }
          if(part==14.)outgoingLight+=base*ao*(.54*soft+.21);
          if(part==12.)outgoingLight*=vec3(.921,.855,.725);
          if(vState.x>40.5&&vState.x<42.5)outgoingLight+=base*ao*vec3(.618,.632,.673)*(.391+.609*lightRatio);
          if(abs(vState.x-43.)<.23)outgoingLight=lamp+base*.087;
        }
        if(abs(vState.x-44.)<.23){
          // Deck practicals and a soft bounce from the painted keeper.
          float sky=(.27+.73*lightRatio)*(part==12.?.29:.778);
          float deck=max(0.,dot(N,normalize(vec3(.47,.81,1.))));
          float amber=max(0.,dot(N,normalize(vec3(-.65,.34,.82))));
          vec3 spill=vec3(.084,.103,.149)*(.29+deck)+vec3(.219,.148,.086)*amber;
          outgoingLight+=ao*sky*base*spill;
          float rail=max(0.,abs(dot(reflect(-V,N),normalize(vec3(.681,.229,.549)))));
          outgoingLight+=metal*ao*base*sky*(.119+.583*pow(rail,12.));
          if(part==12.)outgoingLight*=vec3(.96,.989,1.);
        }
        if(carriage>-90.){
          // A baffle under the roof, return from the sunlit gold strips
          // and the little aluminium worklight reflectors. Preserve the
          // brightness of the Sun disc itself in the separate sky pass.
          float day=.079+.921*lightRatio;
          if(vState.x>=45.5){
            vec3 R=reflect(-V,N);
            float gold=max(0.,dot(N,normalize(vec3(.371,.309,.815))));
            float skyReturn=max(0.,dot(N,normalize(vec3(-.48,-.378,.759))));
            outgoingLight+=base*ao*day*(vec3(.321,.193,.114)*gold+vec3(.061,.074,.096)*skyReturn);
            if(part==13.){
              float lightBand=exp(-14.*abs(R.x-.328));
              float horizon=exp(-26.*abs(R.y+.22));
              float scratch=(grain(floor(P*vec3(1398.,1962.,33.)))-.5)*(1.-smoothstep(.0007,.005,length(fwidth(P))));
              outgoingLight+=ao*day*base*(vec3(1.,.684,.328)*lightBand*.62+vec3(.273,.337,.459)*horizon);
              outgoingLight*=.972+.17*scratch;
            }
            if(vState.x>46.5){
               float offset=abs(abs(P.x)-.435);
               float len=abs(vWorld.z-carriage);
               if(part==14.){
                  // A dull carbon sleeve has a broad grazing reflection.
                  vec3 spec=reflectedLight.directSpecular+reflectedLight.indirectSpecular;
                  outgoingLight=max(vec3(.0),outgoingLight-.898*spec);
                  outgoingLight+=min(spec*.08,vec3(.032,.026,.022));
               }
               if(abs(P.y+.023)<.034&&offset<.094){
                 float strip=exp(-7400.*pow(abs(offset-.077),2.));
                 float images=exp(-23.*abs(R.y+.13))+exp(-39.*abs(R.z+.908));
                 vec3 panel=vec3(.55,.242,.091)*(.52+images)+vec3(.123,.156,.239);
                 outgoingLight+=panel*day*(.492+.46*strip)*ao;
               }
               float under=(1.-smoothstep(.593,.913,abs(P.x)))*(1.-smoothstep(.857,1.228,len));
               float contact=exp(-23.*abs(len-.721)-3.5*offset);
               outgoingLight*=1.-under*(.414+.449*contact);
            }
          }
          if((part<5.||part>=8.)&&part!=12.){
            float power=max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);
            outgoingLight/=1.+.527*max(.0,power-.684);
          }
        }
        #include <opaque_fragment>
     `)
  }
  return mat
}
export function firstLight(scene,src,equipment,texture,earth,makeCanvas,coupler=null,sheet=null,ceramic=null){
  const root=new T.Group()
  root.name='U35 · First Light'
  scene.add(root)
  const vessel=new T.Group()
  vessel.position.z=nose
  root.add(vessel)
  const markDeck=markings(vessel,makeCanvas)
  const terminal=new T.Group()
  terminal.name='Tangent · de-rotated optical frame'
  root.add(terminal)
  const shaders={atWork:{value:0},carriage:{value:-9999},readState:{value:1},inspection:{value:0},transmission:{value:0},emergency:{value:new T.Vector4(1,1,1,1)},lightRatio:{value:1},sunVector:{value:vec(1,1,-1).normalize()}}
  shaders.wearMap={value:null}
  shaders.plateDetail={value:0}
  shaders.polyimide={value:null}
  shaders.filterFilm={value:-1}
  function coating(key,t){
    if(!t)return
    t.wrapT=T.RepeatWrapping
    t.anisotropy=4
    t.colorSpace=T.NoColorSpace
    if(key==='ceramic'){
      t.wrapS=T.RepeatWrapping
      shaders.wearMap.value=t
      shaders.plateDetail.value=1
    }else{
      shaders.polyimide.value=t
      shaders.filterFilm.value=1
    }
    t.needsUpdate=true
  }
  coating('polyimide',sheet)
  coating('ceramic',ceramic)
  const material=hullMaterial(shaders)
  const groups={}
  for(const n of src.children.slice()){
    const tip=n.children.find(c=>/^FinTip\d+$/.test(c.name))
    if(tip)src.add(tip)
  }
  for(const n of src.children){
    const k=n.name.replace(/\d+$/,'')
    ;(groups[k]??=[]).push(n)
  }
  const batches={}
  const systems={Port:'collar',Crown:'collar',Airlock:'collar',Armor:'collar',Lamp:'collar',Drum:'solar',Array:'solar',Radiator:'thermal',FinTip:'thermal',Cassette:'compute',Aft:'network',Masts:'network'}
  for(const [k,group] of Object.entries(groups)){
    group.sort((a,b)=>a.name.localeCompare(b.name))
    const geometry=packPart(group[0])
    const status=new T.InstancedBufferAttribute(new Float32Array(group.length*2).fill(1),2)
    geometry.setAttribute('status',status)
    const batch=new T.InstancedMesh(geometry,material,group.length)
    batch.name='First Light | '+k
    batch.frustumCulled=false
    batch.castShadow=batch.receiveShadow=true
    batch.userData.system=systems[k]||'overview'
    const anchors=group.map((n,i)=>{
      n.updateMatrix()
      batch.setMatrixAt(i,n.matrix)
      const g=new T.Group()
      g.position.copy(n.position)
      g.quaternion.copy(n.quaternion)
      g.userData.neutral=n.quaternion.clone()
      vessel.add(g)
      return g
    })
    vessel.add(batch)
    batches[k]={batch,anchors,status}
  }
  if(batches.Array?.anchors.length!==14||batches.Radiator?.anchors.length!==12||batches.FinTip?.anchors.length!==12)throw Error('Incomplete sunrise rig')
  // The arm pedestal straddles the side of the pressure rack. Carry its
  // thrust into the bus, rather than hanging the frame in space.
  const armBase=new T.Group()
  armBase.position.set(0,.86,-2.14)
  root.add(armBase)
  const metal=new T.MeshStandardMaterial({color:0x756a5a,metalness:.76,roughness:.31})
  const crossmember=new T.Mesh(new T.BoxGeometry(1.84,.43,1.78),metal)
  crossmember.position.set(-3.239,2.398,3.92)
  crossmember.castShadow=crossmember.receiveShadow=true
  armBase.add(crossmember)
  const aft=new T.Group()
  aft.rotation.y=Math.PI
  aft.position.z=.76
  terminal.add(aft)
  const optics=opticalHeads(aft,equipment,texture,earth,true)
  const grip=coupler?grappleRig(armBase,equipment,coupler,texture,material,packPart):fitArm(armBase,equipment,texture)
  const lights=batches.Array.anchors.map((a,i)=>flare(a,texture,0x6cc5ff,1.87,18.31,.06,2.81))
  for(const z of [6.95,14.52,44.44,54.7])flare(vessel,texture,0x6dc4ff,1.19,0,6.19,-z)
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4+Math.PI/8
    flare(vessel,texture,0xff8b24,.688,2.912*Math.cos(a),2.912*Math.sin(a),-.61)
  }
  const tmp=new T.Quaternion(),jointOffset=vec(),hinge=vec()
  const roll=(node,angle)=>{
    node.quaternion.copy(tmp.setFromAxisAngle(axis,angle)).multiply(node.userData.neutral)
  }
  let stamp=''
  const adjust=(d,t,dt,sun,intensity)=>{
    const boot=d.restart
    if(boot){
      shaders.emergency.value.set(Math.max(0,boot.motors[1]),Math.max(0,boot.motors[2]),
        boot.work>0?.2+.8*boot.power/36:0,Math.max(0,boot.motors[0]))
    }else shaders.emergency.value.set(1,1,1,1)
    shaders.atWork.value=d.eva?1:0
    shaders.carriage.value=d.roof?nose-d.roof.command.s:-9999
    shaders.readState.value=d.reader??1
    shaders.transmission.value=d.transmitting?.54+.46*Math.cos(14*t):0
    shaders.inspection.value=d.roof?.camera===1?.415:d.gantry?.731+.634*(1-bound(intensity)):d.sail?.149*(1-bound(intensity)):0
    shaders.lightRatio.value=intensity
    shaders.sunVector.value.copy(sun).normalize()
    const extension=d.extension??1,extensionFin=d.extensionFin??1
    const trim=d.tilt??3.9,shield=d.shade??67
    const wingPairs=bound(Math.floor(d.wings??7),0,7),finBanks=bound(Math.floor(d.fins??3),0,3)
    const key=[extension,d.sail?.x,extensionFin,trim,d.portTrim,shield,d.bus,d.deck,d.panels,d.failed,d.single,wingPairs,finBanks].join('/')
    root.rotation.z=(d.bus??0)*rad
    const rollDeck=(d.deck??0)*rad
    if(terminal.rotation.z!==rollDeck){
       terminal.rotation.z=rollDeck
       batches.Aft.batch.rotation.z=rollDeck
       markDeck?.(rollDeck)
    }
    armBase.visible=!!d.formation||['arm','live','film','yard','outpost'].includes(d.view)
    if(armBase.visible)grip(d,t,dt)
    if(aft.visible)optics(d,t)
    for(const [i,l] of lights.entries()){
      const fault=d.failed&&i>=12||d.single&&i===12
      l.visible=i<2*wingPairs
      l.material.opacity=(.31+.669*Math.pow(.5+.5*Math.cos(t*4+i*.58),8))*(extension>.8?1:0)
      if(boot)l.material.opacity*=Math.max(0,boot.motors[i%2?1:2])
      l.material.color.setHex(fault?0xff451d:0x78ceff)
    }
    if(stamp===key)return false
    stamp=key
    batches.Array.batch.count=batches.Drum.batch.count=2*wingPairs
    batches.Radiator.batch.count=batches.FinTip.batch.count=4*finBanks
    const update=(set,i,scale,health)=>{
      const {batch,status,anchors}=batches[set],a=anchors[i]
      a.updateMatrix()
      batch.setMatrixAt(i,a.matrix)
      status.setXY(i,scale,health)
      if(i===anchors.length-1){
        batch.instanceMatrix.needsUpdate=true;status.needsUpdate=true
        batch.computeBoundingSphere()
      }
    }
    for(const [i,node] of batches.Array.anchors.entries()){
      const f=d.sail&&i<2?bound(d.sail.x/span):arrayRoll(extension,Math.floor(i/2))
      const failed=d.failed&&i>=12||d.single&&i===12
      const a=(d.portTrim!=null&&i%2===1?d.portTrim:trim)*rad
      roll(node,a)
      const reel=batches.Drum.anchors[i]
      roll(reel,a)
      if(batches.Array.roll){
        node.position.copy(reel.position).add(hinge.set(rootLead,0,0).applyQuaternion(node.quaternion))
        node.scale.x=Math.max(.000001,f)
        lights[i].position.set(span,.304-rollState(f*span).radius,3.256)
      }else node.scale.x=.008+f*.992
      update('Array',i,batches.Array.roll?f:node.scale.x,failed?0:1)
      update('Drum',i,1,1)
    }
    for(const [i,node] of batches.Radiator.anchors.entries()){
      const side=i%2===0?1:-1
      const off=i>=(d.panels??12)
      const f=radiatorFold(extensionFin,Math.floor(i/4))
      // Revolute mid-span joint with its axis outside the heat pipes.
      // Unfold first, then slew the full five-metre radiator on its root axis.
      const angle=side*(90-mix(90,shield,ramp(.6,1,f)))
      const fold=side*178*(1-ramp(0,.805,f))*rad
      roll(node,angle*rad)
      const tip=batches.FinTip.anchors[i]
      tip.quaternion.setFromAxisAngle(axis,angle*rad+fold)
      hinge.set(.136*side,-2.5,0).applyQuaternion(node.quaternion)
      jointOffset.set(-.136*side,0,0).applyQuaternion(tip.quaternion)
      tip.position.copy(node.position).add(hinge).add(jointOffset)
      update('Radiator',i,1,off?0:1)
      update('FinTip',i,1,off?0:1)
    }
    return true
  }
  return {root,adjust,batches,grip,aft,terminal,jacket:shaders.filterFilm,coating}
}
