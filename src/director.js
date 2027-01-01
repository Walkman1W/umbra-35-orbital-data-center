import {sceneLoader} from './load-scenes.js'
import {textureLevels} from './texture-levels.js'
import {seedShot} from './seed-shot.js'
import {seedSky} from './seed-drive.js'
import {seedRig} from './seed-rig.js'
import {cranePose,craneGate} from './gantry-shot.js'
import {gantrySky} from './gantry-sky.js'
import {cupolaShot,cockpitSky} from './cupola-shot.js'
import {cupolaRig} from './cupola-rig.js'
import {ternRig} from './tern-rig.js'
import {primeSpace,primeMarkers} from './prime-shots.js'
import {trimSpace} from './trim-shots.js'
import {ternShot,ternSky} from './tern-shots.js'
import {handLimits,guardBearing} from './vernier-shots.js'
import {linkLayout,linkShot,targetSky,receiverGate} from './link-optics.js'
import {echoRig,echoShot,echoTexture} from './echo-rig.js'
import {procession,groupShot,groupSky} from './procession.js'
import {kiteRig,kiteShot,kiteSky,kiteLayout} from './kite-rig.js'
import {tideRig,tideShot,carriageOffset,surveyLayout,surveySky,surveyShot} from './tide-rig.js'
import * as T from 'three'
import {previewPose} from './prologue.js'
import {cameraBack} from './focus.js'
import {arcLens} from './arc.js'
import {railRig} from './rail-rig.js'
import {evaRig} from './eva-rig.js'
import {evaSky,evaShot,toolSky} from './eva-shots.js'
import {evaToWorld} from './eva-drive.js'
import {railGate,railShot,railSky} from './rail-shots.js'
import {carAt} from './rail-drive.js'
import {inspectionLens} from './inspection.js'
import {filmLens} from './glare.js'
import {berthRig} from './berth-rig.js'
import {constructionFrame,orbitFrame,contactLight,serviceFrame} from './orbit-frame.js'
import {tugTarget} from './mover.js'
import {sailFrame,addRollers,sailShot,sailLayout} from './array-rig.js'
import {manifold,thermalShot,thermalLayout,sampleDial} from './manifold.js'
import {coldRig,coldShot} from './cold-rig.js'
import {moteRig,moteShot,moteCenter,mimoSky,slate} from './mote-rig.js'
import {bayZ} from './berth.js'
import {shadowCache,shadowKey} from './shadows.js'
import {framePanel} from './metrics.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {frames} from './portraits.js'
import {armLens,assemblyFrame} from './grip-rig.js'
import {firstLight,nose} from './firstlight.js'
import {prepareSelection} from './picking.js'
import {storyShot} from './until-scene.js'
import {makeGuides,consoleSpace} from './until-guides.js'
import {dawnShot,dawnFrame,dawnReel,planTransfer,frameAlong,meridianTracks,meridianZoom,behindStation} from './shots.js'
import {skyDome,globalMaps,solarDisc} from './horizon.js'
import {createEarth} from './earth.js'
import {createStation} from './station.js'
import {createGlobe} from './globe.js'
import {model,vec,fitArm,flare,lightMap} from './rig.js'
import {finale,shots as filmCuts} from './fleet.js'
import {opticalHeads} from './optics.js'
import {limenShot,limenSky} from './limen-shots.js'
import {contact} from './contact.js'
import {flightRig} from './rocket.js'
import {mix,ramp,bound,rad} from './flight.js'

import {crossShot,crossSky,crossSpace} from './cross-shot.js'
import {plateShot} from './palisade-shots.js'
import {tangents} from './palisade-frame.js'
import {palisadeRig} from './palisade-rig.js'
import {vernierRig} from './vernier-rig.js'
import {crossRig} from './cross-rig.js'
import {environment,lighting,firstLightRig,incidentMeter,passRig} from './lighting.js'

// An optional drawing surface lets the studio render and verify complete
// game scenes without loading a page or changing the player's save.
export function director(host,read,onSelect,ready,onManual,surface=null,onDisplay=null){
  const renderer=surface?.renderer??new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'})
  const canvas=renderer.domElement
  const panel=surface?.metrics??framePanel(canvas)
  const fx=filmLens(renderer)
  canvas.setAttribute('aria-label','UMBRA 35 · 3D')
  canvas.setAttribute('role','img')
  host.appendChild(canvas)
  renderer.setClearColor(0x02050c)
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.06
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(38,1,.21,3000)
  let lost=false,disposed=false,loaded=false,receiverState='',hardware=null
  let done=0,total=0,warmInspection=false
  const progress=()=>{if(!disposed)onDisplay?.('station-'+(++done)+'-'+(total+(levels?.size||0)))}
  const levels=surface||window.orbitAssets?null:textureLevels(url=>new T.TextureLoader().loadAsync(url),progress)
  const background=createEarth(scene,cam,renderer,surface?.plates,levels)
  const planetMaps=surface?.world??globalMaps(levels,levels&&read().quality>1)
  const horizon=skyDome(scene,cam,renderer,background.uniforms,planetMaps)
  scene.environment=environment(renderer)
  const map=lightMap(false,surface?.createCanvas)
  const sat=createStation()
  const fleet=finale(scene,sat,map,()=>kite?.swarm)
  scene.add(sat.root)
  const rig=lighting(scene)
  const {sun,edge,blue,fill}=rig
  const beacons=[]
  const requireDepth=shadowCache()
  let followMast=false,mastRise=0
  let eva=null,lastRoof=null,rooftop=null,seed=null,cabin=null,tern=null,echo=null,kite=null,tide=null,shipyard=null,flagship=null,inspector=null,cabinet=null,junction=null,rollers=null,currentFov=38,rail=false
  const premium=d=>!!flagship&&(['sunrise','home','rendezvous','deploy','arm','live','yard','outpost','berth'].includes(d.view)||d.view==='film'&&d.film>=filmCuts[0])
  // The tool camera is shared. Only the acting rig needs to be present.
  const activeEVA=d=>d.eva&&(d.eva.mimo?inspector:eva)
  const normalRim=vec(-19,4,-27)
  const worldSun=vec()
  for(const s of [-1,1]){
    for(let i=0;i<7;i++){
      const anchor=sat.arrays[i+(s===1?7:0)].obj
      const light=flare(anchor,map,0x70ceff,3.26,18.23,.148,0)
      beacons.push({light,i,s})
    }
    flare(sat.root,map,0xff8c47,2.05,1.42*s,5.49,-27.57)
  }
  // Sun-skimming reflections on a finely etched photovoltaic coating.
  const pv=new Set(sat.arrays.map(a=>a.obj.children[0].material))
  for(const mat of pv){
    mat.onBeforeCompile=shader=>{
      // Show only the laminate unrolled so far. Cell pitch stays constant.
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        vMapUv.x*=length(modelMatrix[0].xyz);`)
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 eye=normalize(vViewPosition);
        float sheen=pow(max(0.,dot(reflect(-eye,normal),normalize(vec3(-.48,.59,-.645)))),15.);
        float grazing=pow(1.-abs(dot(normal,eye)),4.);
        outgoingLight+=vec3(.49,.71,1.)*(.061*grazing+.66*sheen)*reflectedLight.directDiffuse.b;
        #include <opaque_fragment>`)
    }
  }
  let controls=null,deckAxis=false
  // The orbit axis is captured at construction by OrbitControls.
  // Use its public API and reconnect only when changing coordinate frames.
  function orbitAxis(deck=false){
    if(controls&&deckAxis===deck)return
    const target=controls?.target.clone()
    if(!surface)controls?.dispose()
    deckAxis=deck
    cam.up.set(0,deck?0:1,deck?-1:0)
    controls=new OrbitControls(cam,surface?null:canvas)
    if(target)controls.target.copy(target)
    controls.enablePan=false;controls.enableDamping=true;controls.dampingFactor=.113
    controls.rotateSpeed=.58;controls.zoomSpeed=.75
    controls.addEventListener('start',handCamera)
  }
  function handCamera(){
    flight=null;auto=false;rail=false
    const d=read()
    if(!photo&&(d.reel||d.eva||d.roof||d.seed?.rail||d.gantry?.rail||d.cupola?.rail||d.palisade?.rail||d.tern?.rail||d.limen?.rail||d.cross?.rail||d.formation?.rail||d.kite?.rail||d.echo?.rail||d.echo?.link))onManual?.()
    if(d.cross?.bearing)limitCloseup(d.cross.camera,controls.target)
  }
  function limitCloseup(id,centre){
    const {span,...limits}=handLimits(id)
    Object.assign(controls,limits)
    controls.cursor.copy(centre)
    controls.maxTargetRadius=span
  }
  orbitAxis()
  const select=new T.Raycaster()
  const guides=makeGuides()
  let press=null,flight=null,auto=true,photo=false,oldQuality='',lastFrame=0
  let globe=null,rocket=null,arm=null,dock=null,eyes=null,dirty=true
  let armSpace={freeWidth:1,freeHeight:1}
  let w=1,h=1,x=0,y=0,gx=0,gy=0,light=1,worldTime=0,elapsed=0,lastKey=''
  const plate={roll:.23,level:.13,x:-.17,sun:1}
  const lens={fov:38,sun:1,exposure:1,tilt:0,distance:0,diameter:0,depth:0,samples:0,total:0}
  const back=cameraBack()
  let printing=null
  const hdrPhoto=d=>!!fx&&premium(d)&&d.quality>0
  let trackingPod=false
  const lastTug=vec(),travel=vec()
  const mobile=()=> (w<780||w/h<1.04)&&!(w>h&&h<=550)
  // ECHO's GLB and the two location plates are only needed for the
  // optical handover. Commit the hierarchy after all three have loaded.
  function receiver(status){
    receiverState=status
    onDisplay?.('echo-'+status)
  }
  function acquireReceiver(retry=false){
    if(surface||!flagship||disposed||echo||receiverState==='loading'||receiverState==='failed'&&!retry)return
    receiver('loading')
    Promise.all([load('echo'),echoTexture('pacific'),echoTexture('basalt')]).then(([terminal,sky,rock])=>{
      if(disposed){sky.dispose();rock.dispose();return}
      echo=flagship.echo=echoRig(scene,terminal,sky,rock)
      if(read().echo&&!lost)fit(true)
      receiver('ready')
    }).catch(error=>{
      if(!disposed){console.error(error);receiver('failed')}
    })
  }
  let placing=false,receiverLayout,heldPort=-1
  const lastPort=vec()
  const boresight=vec()
  function fit(instant=false){
    const d=read(),m=mobile(),home=d.view==='home',tour=d.view==='tour',isMap=d.view==='map'
    if(!surface&&flagship&&!echo&&(d.preview?.arc||d.echo||d.kite&&!navigator.connection?.saveData))acquireReceiver()
    // A route picked on the splash is committed by ready() below.
    // Keep its finished robot kit through the preceding home-camera fit.
    if(flagship&&hardware&&!hardware.request(!loaded&&warmInspection?{...d,story:true}:d))return
    const sunrise=d.view==='sunrise'||!!d.berth?.film
    const noHud=!!d.story||d.exhibit||home||tour||photo||d.view==='film'||sunrise||!!d.preview||surface?.clean
    const slim=h<=550&&w>h
    const panel=slim?Math.min(w*.47,390):Math.min(396,w*.373)+Math.min(54,w*.032)
    const stageWidth=m||noHud?w:w-panel
    const available=m&&!noHud?Math.max(146,h-Math.min(h*.57,
      ['map','launch','arm','deploy','berth'].includes(d.view)?d.view==='arm'?408:d.view==='deploy'?420:d.view==='berth'?411:382:476)-72):h-(noHud?0:slim?76:114)
    gx=m?0:home?w*.189:noHud?0:-(panel*.5)
    gy=m?(home?-h*.16:tour?-h*.09:noHud?0:available*.5+64-h*.5):home?-h*.007:tour?-h*.047:0
    if(d.view==='film')gx=gy=0
    if(d.view==='arm')armSpace={freeWidth:stageWidth/w,freeHeight:available/h}
    if(sunrise){gx=d.cold?.panel&&slim&&!d.cold.clean?-(w<626?.239:.208)*w:0;gy=d.cold?.panel&&slim&&!d.cold.clean?.019*h:d.cold?d.cold.clean?0:-(m?.103:slim?.075:.069)*h:d.mote?-(m?.114:slim?.049:.064)*h:d.reel?0:d.handoff?-(m?.175:slim?.125:.115)*h:d.restart?-(m?.148:slim?.075:.056)*h:m&&!photo?-h*.08:0}
    if(d.story){
      const movie=d.story.cinema,space=consoleSpace(w,h),portrait=space.portrait
      gx=movie?0:space.x
      gy=movie?-h*.031:portrait?d.mote&&h>=748?-h*.112:-Math.min(h*.188,166):slim?0:-h*.009
    }
    if(d.cross){
      const space=crossSpace(d.cross,w,h,!!surface?.clean||d.cross.clean||photo)
      gx=space.dx;gy=space.dy
    }
    if(d.echo){
      gx=0
      gy=(d.echo.clean||surface?.clean||photo)?0:-h*(m?.07:slim?.048:.034)
    }
    if(d.formation){
      gx=0
      gy=(d.formation.clean||surface?.clean||photo)?0:h*(h<381?.002:m?-.045:w<=1190?-.04:.004)
    }
    if(d.kite||d.limen||d.tern||d.palisade){
      gx=0
      gy=((d.kite??d.limen??d.tern??d.palisade).clean||surface?.clean||photo)?0:h*kiteLayout(w,h)
    }
    if(d.seed||d.gantry||d.cupola||d.roof||d.eva&&!d.story){gx=gy=0}
    if(d.roof)lastRoof=d.roof.command.s
    if(d.roof?.live||d.eva?.live){
       const gate=railGate(w,h,!!surface?.clean||(d.eva||d.roof).clean||photo)
       gx=gate.x;gy=gate.y
    }
    if((d.gantry?.train||d.seed?.train)&&!surface?.clean&&!(d.gantry??d.seed).clean&&!photo){
       const gate=craneGate(w,h)
       gx=gate.x;gy=gate.y
    }
    if(d.palisade?.prime){
      const a=primeSpace(w,h,!!surface?.clean||d.palisade.clean||photo)
      gx=a.dx;gy=a.dy
    }
    if(d.limen?.trim){
      const a=trimSpace(w,h,!!surface?.clean||d.limen.clean||photo)
      gx=a.dx;gy=a.dy
    }
    if(d.echo?.link){
      const gate=surface?null:receiverGate(document.querySelector('.rxStage'),w,h)
      receiverLayout=linkLayout(w,h,!!surface?.clean,gate)
      const {dx,dy,room}=receiverLayout
      gx=dx;gy=dy
      if(!surface){
        const style=document.documentElement.style
        style.setProperty('--optic-x',dx+'px')
        style.setProperty('--optic-y',dy+'px')
        style.setProperty('--optic-d',room*h+'px')
      }
    }
    if(d.survey){
      const space=surveyLayout(w,h)
      gx=(d.survey.clean||surface?.clean)?0:space.dx
      gy=(d.survey.clean||surface?.clean)?0:space.dy
    }
    if(d.sail){
      gx=0
      gy=(surface?.clean||d.sail.clean)?0:sailLayout(w,h).dy
    }
    if(d.thermo){
      const bare=d.thermo.clean||surface?.clean
      const layout=thermalLayout(w,h)
      gx=bare?0:layout.dx
      gy=bare?0:layout.dy
    }
    placing=!!d.exhibit
    if(placing)gx=gy=0
    rail=sunrise&&!d.cupola&&!d.cross&&!d.formation&&!d.echo&&!d.kite&&d.play&&!photo&&!d.reduce&&d.focus==='vista'
    const focus=home?'home':isMap?'map':d.focus
    followMast=!d.survey&&!photo&&focus==='imager'&&tide&&d.view==='sunrise'&&!d.reel
    mastRise=carriageOffset(d.phase)
    const shots={
      home:[[-57,39,68],[0,-1,-1],69,54],
      collar:[[7,3,9],[0,0,30.4],14,13],
      overview:[[-55,44,66],[0,-1,-2],76,55],
      solar:[[-23,57,24],[0,0,-9],65,57],
      thermal:[[-22,9,24],[0,-3.7,21],33,21],
      compute:[[-24,9,5],[0,.64,1.8],22,14],
      tracking:[[-23,8,-9],[0,0,41],36,22],
      free:[[-23,8,-9],[0,0,36.1+(d.rendezvous?.gap||0)*.55],31,20],
      kit:[[-5.2,7.6,12],[0,4.4,[10.38,3.92,-2.54][d.slot||0]],10,7.7],
      arm:[[5.4,5.6,17],[-.63,6,8],16.5,13.4],
      slot:d.arm?.installed?.length===0?[[-10,5,9],[-.84,6.54,9.3],15.1,12.45]:[[5,4.3,12],[-.27,6.9,3.92],13.3,11.9],
      network:[[-7,3,14],[0,.27,28],13.8,8.6],
      map:[[0,0,1],[0,0,0],56,55],
      hero:[[-30,12,46],[0,0,4],53,37],
      underside:[[42,-37,-55],[0,-.7,-1],70,52]
    }
    if(premium(d)){
      shots.overview=[[-51,46,64],[0,-.61,.5],72,53]
      shots.thermal=[[27,-14,22],[0,-3.9,5.48],55,29]
      shots.network=[[4.41,2.16,-14],[0,.09,-28.44],12.9,7.9]
      for(const k of ['arm','slot','kit']){shots[k][1][1]+=.86;shots[k][1][2]-=2.14}
    }
    if(d.view==='berth'){
      const grab=tugTarget(d.berth)
      shots.tug=[[-5.8,3.93,3.55],grab,7.987,5.415]
      trackingPod=d.focus==='tug'&&!photo
      lastTug.set(...grab)
      const z=bayZ(d.berth.selected)
      shots.overview=d.berth.trial?[[-53.1,22.4,22.9],[0,-.45,.82],78,56]:[[-48.2,37,41.6],[0,-.5,.82],69,42]
      shots.bay=[[-19,10.7,6.98],[0,3.691,z],24.5,23.97]
      shots.rail=[[-10.8,45,1.82],[0,.8,-.15],61,55]
    }
    else trackingPod=false
    const [dir,p,sx,sy]=shots[focus]||shots.overview
    const margin=m?.95:home?.799:photo?.92:tour?.87:.94
    const spanX=stageWidth*margin
    const spanY=home?h*(m?.52:.82):available*(tour?.72:photo?.92:.91)
    const radius=Math.max(sx/spanX,sy/spanY)*h/(2*Math.tan(19*rad))
    const c=vec(...p),dest=vec(...dir).setLength(radius).add(c)
    let nextFov=38
    if(d.story||sunrise||home&&flagship){
      const newPose=d.story?storyShot(d,cam.aspect,w,h):activeEVA(d)?evaShot(d.eva,cam.aspect,!!surface?.clean||d.eva.clean||photo,w,h):d.roof&&rooftop?railShot(d.roof,cam.aspect,!!surface?.clean||d.roof.clean||photo,w,h):d.seed&&seed?seedShot(d.seed,cam.aspect,!!surface?.clean||d.seed.clean||photo,w,h):d.gantry?cranePose(d.gantry,cam.aspect,!!surface?.clean||d.gantry.clean||photo,w,h):d.cupola?cupolaShot(d.cupola,cam.aspect):d.palisade&&flagship?.palisade?plateShot(d.palisade,cam.aspect,!!surface?.clean||d.palisade.clean||photo,w,h):d.tern&&tern?ternShot(d.tern,cam.aspect,!!surface?.clean||d.tern.clean||photo):d.limen?limenShot(d.limen,cam.aspect,!!surface?.clean||d.limen.clean||photo,w,h):d.cross?crossShot(d.cross,w,h,!!surface?.clean||d.cross.clean||photo):d.formation?groupShot(d.formation,cam.aspect,!!surface?.clean||d.formation.clean||photo,h,w):d.echo?.link?linkShot(d.echo,w,h,!!surface?.clean,receiverLayout):d.echo&&echo?echoShot(d.echo,cam.aspect,!!surface?.clean||d.echo.clean||photo):d.kite&&kite?kiteShot(d.kite,cam.aspect,!!surface?.clean||d.kite.clean||photo):d.survey&&tide?surveyShot(d.survey,w,h,!!surface?.clean||d.survey.clean):followMast?tideShot(cam.aspect,'imager',{},d.phase):focus==='imager'&&!tide?dawnShot('thermal',cam.aspect):d.sail?sailShot(d.sail,cam.aspect,!!surface?.clean||d.sail.clean,h):d.thermo?thermalShot(d.thermo,cam.aspect,!!surface?.clean||d.thermo.clean,h):d.cold?coldShot(d.cold,cam.aspect,!!surface?.clean||d.cold.clean):d.mote?moteShot(d.mote,cam.aspect,d.reduce,!!surface?.clean):d.reel&&!photo?dawnReel(d.phase,cam.aspect,true):dawnShot(focus,cam.aspect,rail?d.phase:null,true,d.view==='sunrise'&&!d.restart&&!d.handoff&&!d.preview&&!photo)
      dest.copy(newPose.pos);c.copy(newPose.look);nextFov=newPose.fov
      if(surface&&d.framing){
        dest.copy(d.framing.pos);c.copy(d.framing.look);nextFov=d.framing.fov
      }
      if(d.handoff&&!m){
        const cover=slim?147:237
        const available=Math.max(.275,1-cover/h-.114)
        dest.sub(c).multiplyScalar(Math.max(1,.735/available)).add(c)
      }
    }
    heldPort=d.limen?.camera??-1
    if(d.limen)lastPort.copy(c)
    orbitAxis(!!d.cross?.bearing)
    controls.minDistance=isMap?68:d.eva?.046:d.roof?.091:d.seed?.064:d.gantry?.163:d.cupola?43:d.palisade?.192:d.tern?.363:d.limen?.253:d.cross?.391:(d.formation?.camera>1)?.423:d.echo?.388:d.kite?.381:focus==='imager'?1.117:d.view==='arm'?.482:sunrise||focus==='tug'?1.88:5.3
    controls.maxDistance=isMap?290:d.seed?48:d.echo?26:360
    controls.maxPolarAngle=d.echo?Math.PI*.612:Math.PI
    if(deckAxis){
       // Finish the previous damped drag before jumping to a new lens.
       controls.enableDamping=false;controls.update();controls.enableDamping=true
       limitCloseup(d.cross.camera,c)
    }
    controls.enablePan=photo
    controls.enabled=!!d.exhibit||photo||!d.echo?.link?.finder&&!d.survey&&!d.armEye&&!d.sail&&!d.thermo&&!d.cold&&!d.mote&&!d.story?.cinema&&!d.preview&&d.view!=='film'&&d.view!=='launch'&&!d.tracking
    auto=home
    const snap=placing||instant||!!d.eva||!!d.roof||!!d.seed||!!d.gantry||!!d.cupola||!!d.palisade||!!d.tern||!!d.limen||!!d.cross||!!d.formation||!!d.echo||!!d.kite||!!d.survey||!!d.armEye||!!d.sail||!!d.thermo||!!d.cold||!!d.mote||d.reel||lastKey!==d.view&&(sunrise||lastKey==='sunrise'||home||lastKey==='home')||d.view==='film'||lastKey==='film'||d.reduce||isMap||d.view==='launch'||lastKey==='launch'||lastKey==='map'
    if(snap){
      flight=null
      currentFov=nextFov
      cam.position.copy(dest);controls.target.copy(c)
      x=gx;y=gy
      controls.update()
    }else{
      flight={from:cam.position.clone(),start:controls.target.clone(),to:dest,c,age:0,duration:sunrise?1.28:.94,firstFov:currentFov,nextFov}
      // The operator may start inside the open hatch after zooming.
      // Cut directly to a safe pose if no continuous corridor exists.
      if((sunrise||d.story)&&!planTransfer(flight)){
        flight=null;currentFov=nextFov;cam.position.copy(dest);controls.target.copy(c);x=gx;y=gy
        controls.update()
      }
    }
    lastKey=d.view
    dirty=true
  }
  function resize(retain=false){
    if(lost||disposed)return
    if(printing){printing.cancel=true;printing.resize=true;return}
    back.reset()
    const sameView=retain===true&&w===host.clientWidth&&h===host.clientHeight
    w=host.clientWidth;h=host.clientHeight
    if(!w||!h)return
    const {quality:q}=read()
    const ratio=surface?.scale??Math.min(Math.max(1,devicePixelRatio||1)*(q===2?1.32:q===0?.82:1),q===2?2:1.65,Math.sqrt([1260000,2870000,5510000][q]/(w*h)))
    // Free full-size HDR attachments first. Updating the ratio and size
    // separately would allocate a transient buffer at the previous size.
    if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))fx?.release()
    renderer.setDrawingBufferSize(w,h,ratio)
    dirty=true
    requireDepth.invalidate()
    if(oldQuality!==q){
      const size=[1024,2048,3072][q]
      sun.shadow.mapSize.set(size,size)
      if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}
      oldQuality=q
    }
    cam.aspect=w/h
    if(!sameView&&!photo)fit(true)
    cam.updateProjectionMatrix()
  }
  const origin=vec(),skySettings={roll:.18,level:.19,x:-.41,sun:.93}
  function render(now,dt,job){
    if(lost||disposed||printing&&!job)return
    const d=read()
    if(flagship&&hardware&&!hardware.request(d))return
    if(!surface&&d.echo&&!echo&&flagship)return
    if(!dirty&&d.quality===0&&now-lastFrame<31&&d.view!=='launch')return
    dirty=false;lastFrame=now
    const paused=d.freeze
    if(!paused&&!d.reduce&&!d.preview)worldTime+=dt
    const t=d.preview?.seconds??worldTime
    if(!paused&&!d.preview)elapsed+=dt
    if(!d.launch?.stage||d.launch.stage<4)elapsed=0
    const movie=fleet(d,cam.aspect)
    const isMap=d.view==='map'||movie?.opening,isPad=d.view==='launch'
    const home=d.view==='home',armMode=d.view==='arm',newHull=premium(d)
    const dawn=newHull&&(home||d.view==='sunrise'||!!d.berth?.film||!!movie?.celestial)
    const workZone=newHull&&d.view==='berth'&&!dawn
    const service=newHull&&['live','deploy','arm','rendezvous','yard','outpost'].includes(d.view)
    const land=!!(d.echo&&echo&&d.view==='sunrise')
    const groundChange=echo?.update(d)
    horizon.mesh.visible=!land&&(dawn||workZone||service);background.mesh.visible=!land&&!horizon.mesh.visible
    if(flagship)flagship.root.visible=newHull&&!land&&!(seed&&d.seed)&&!(kite&&d.kite)&&!(tern&&d.tern)
    const arrangement=d.formation?procession(cam.aspect):movie?.layout
    const closeRelay=d.formation?.camera>1?arrangement.places[d.formation.index]:null
    const flier=kite?.update(d,cam.aspect,arrangement)
    sat.root.visible=!(isPad||isMap||newHull)
    const k=photo||d.reduce||d.preview?1:1-Math.exp(-dt*6)
    if(d.preview||surface?.clean)x=y=0
    else{x=mix(x,gx,k);y=mix(y,gy,k)}

    const ship=rocket?.(d,d.preview?.elapsed??elapsed,t,cam.aspect,mobile())
    const manual=dock?.(d,t,cam.aspect,mobile(),photo,d.preview||surface?.clean?1:1+Math.max(0,.153*(1-ramp(568,938,w))))
    const changedEva=eva?.update(d.eva?.mimo?null:d.eva)
    const changedRoof=rooftop?.update(d)
    if(d.roof&&!d.roof.rail&&!photo&&lastRoof!=null&&!placing){
       const shift=lastRoof-d.roof.command.s
       cam.position.z+=shift
       controls.target.z+=shift
    }
    lastRoof=d.roof?.command.s??null
    const changedSeed=seed?.update(d)
    const changedVisitor=tern?.update(d)
    const tracking=d.reel&&!photo?dawnReel(d.phase,cam.aspect,true):rail&&!photo&&d.view==='sunrise'&&d.play?dawnShot('vista',cam.aspect,d.phase,true,!d.restart&&!d.handoff&&!d.preview):null
    if(trackingPod&&d.view==='berth'&&!photo&&d.focus==='tug'){
      travel.set(...tugTarget(d.berth)).sub(lastTug)
      lastTug.add(travel)
      if(flight){flight.to.add(travel);flight.c.add(travel)}
      else{cam.position.add(travel);controls.target.add(travel)}
    }
    // Keep a manual orbit centred on the same moving guide after a
    // scrub. Carry pan and zoom in the operator's local frame.
    if(d.limen&&!photo){
      const k=d.limen
      if(k.rail||k.camera!==heldPort){
        heldPort=k.camera
        lastPort.copy(limenShot(k,cam.aspect,true,w,h).look)
      }else if(k.camera!==3&&!d.reduce){
        travel.copy(limenShot(k,cam.aspect,true,w,h).look).sub(lastPort)
        lastPort.add(travel)
        cam.position.add(travel)
        controls.target.add(travel)
      }
    }
    if(followMast&&d.view==='sunrise'&&d.focus==='imager'&&!photo&&!d.tideLens){
      const rise=carriageOffset(d.phase),delta=rise-mastRise
      mastRise=rise
      if(flight){flight.to.y+=delta;flight.c.y+=delta}
      else{cam.position.y+=delta;controls.target.y+=delta}
    }
    const wrist=d.view==='arm'&&d.armEye&&!photo&&!d.preview&&d.arm?armLens(d.arm,d.armEye,cam.aspect,{...armSpace,clean:!!d.exhibit||!!surface?.clean,offset:newHull}):null
    let exact=d.story?.cinema?storyShot(d,cam.aspect,w,h):d.eva?.rail&&activeEVA(d)&&!photo?evaShot(d.eva,cam.aspect,!!surface?.clean||d.eva.clean,w,h):d.roof?.rail&&rooftop&&!photo?railShot(d.roof,cam.aspect,!!surface?.clean||d.roof.clean,w,h):d.seed?.rail&&seed&&!photo?seedShot(d.seed,cam.aspect,!!surface?.clean||d.seed.clean,w,h):d.gantry?.rail&&!photo?cranePose(d.gantry,cam.aspect,!!surface?.clean||d.gantry.clean,w,h):d.cupola?.rail&&!photo?cupolaShot(d.cupola,cam.aspect):d.palisade?.rail&&flagship?.palisade&&!photo?plateShot(d.palisade,cam.aspect,!!surface?.clean||d.palisade.clean,w,h):d.tern?.rail&&tern&&!photo?ternShot(d.tern,cam.aspect,!!surface?.clean||d.tern.clean):d.limen?.rail&&!photo?limenShot(d.limen,cam.aspect,!!surface?.clean||d.limen.clean,w,h):d.cross?.rail&&!photo?crossShot(d.cross,w,h,!!surface?.clean||d.cross.clean):d.formation?.rail&&!photo?groupShot(d.formation,cam.aspect,!!surface?.clean||d.formation.clean,h,w):land&&d.echo.link&&d.echo.follow?linkShot(d.echo,w,h,!!surface?.clean,receiverLayout):land&&(d.echo.rail||d.echo.follow)&&!photo?echoShot(d.echo,cam.aspect,!!surface?.clean||d.echo.clean):kite&&d.kite?.rail&&!photo?kiteShot(d.kite,cam.aspect,!!surface?.clean||d.kite.clean):d.survey&&tide?surveyShot(d.survey,w,h,!!surface?.clean||d.survey.clean):d.tideLens?tideShot(cam.aspect,'imager',d.tideLens,d.phase):wrist?wrist:d.preview?.arc?arcLens(d,cam.aspect):d.preview?.inspection?inspectionLens(d,cam.aspect):d.sail?sailShot(d.sail,cam.aspect,!!surface?.clean||d.sail.clean,h):d.thermo?thermalShot(d.thermo,cam.aspect,!!surface?.clean||d.thermo.clean,h):d.cold?coldShot(d.cold,cam.aspect,!!surface?.clean||d.cold.clean):d.mote?moteShot(d.mote,cam.aspect,d.reduce,!!surface?.clean):d.preview?previewPose(d,cam.aspect,movie||manual||ship):movie||manual||ship||(!flight&&tracking)
    if(d.exhibit){
      // The authored cut supplies the initial pose once. Subsequent
      // frames stay on the inspection orbit, including launch and arm.
      if(!placing)exact=null
      else if(exact&&!deckAxis){
        const boom=exact.pos.distanceTo(exact.look)
        controls.minDistance=Math.min(controls.minDistance,boom*.18)
        controls.maxDistance=Math.max(controls.maxDistance,boom*2.4)
      }
      placing=false
    }
    if(tracking&&flight){
      flight.to.copy(tracking.pos);flight.c.copy(tracking.look)
    }
    if(exact){
      if(d.story||movie||d.eva||d.roof||d.seed||d.gantry||d.cupola||d.palisade||d.tern||d.limen||d.cross||d.formation||d.echo||d.kite||d.survey||d.tideLens||wrist||d.preview||d.mote||d.sail||d.thermo||d.cold)currentFov=exact.fov??38
      else if(tracking)currentFov=tracking.fov
      cam.position.copy(exact.pos)
      controls.target.copy(exact.look)
      // A rehearsal can change axis without re-creating OrbitControls.
      // In particular the -Z bearing axis cannot leak onto the mountain.
      if(d.preview)cam.up.set(0,1,0)
      if((d.cupola||d.mote)&&exact.up)cam.up.copy(exact.up)
      cam.lookAt(exact.look)
      if(d.cupola||d.mote)cam.up.set(0,1,0)
    }else{
      if(flight){
        flight.age+=dt
        const f=ramp(0,flight.duration,flight.age)
        currentFov=mix(flight.firstFov,flight.nextFov,f)
        frameAlong(flight,f,cam.position,controls.target)
        if(f>=1)flight=null
      }else if(auto&&!d.reduce&&!photo){
        const angle=(newHull?-.576:-.708)+.081*Math.sin(t*.104)
        const r=Math.hypot(cam.position.x-controls.target.x,cam.position.z-controls.target.z)
        cam.position.x=controls.target.x+r*Math.sin(angle)
        cam.position.z=controls.target.z+r*Math.cos(angle)
      }
      if(!job)controls.update()
    }
    if(land&&!d.echo.link?.finder&&cam.position.y<.193){
      cam.position.y=.193
      cam.lookAt(controls.target)
    }
    if(d.cross?.bearing){
       const frame=exact||crossShot(d.cross,w,h,!!surface?.clean||d.cross.clean||photo)
       if(!exact)guardBearing(cam.position,controls.target,d.cross)
       cam.up.copy(frame.up);cam.lookAt(controls.target);cam.up.set(0,deckAxis?0:1,deckAxis?-1:0)
    }
    const closePanel=d.palisade&&flagship?.palisade&&d.palisade.camera>0&&d.palisade.camera<7
    if(closePanel&&!exact){
       const cover=cam.position.dot(tangents[2])-6.366
       if(cover<0){
         cam.position.addScaledVector(tangents[2],-cover)
         cam.lookAt(controls.target)
       }
    }
    cam.near=d.eva?.006:d.roof?.011:d.seed?.006:d.gantry?.058:d.cupola?.037:closePanel?.018:d.echo?.link?.optic?2000:land||closeRelay||d.tern||d.cross||d.limen||d.kite||d.focus==='imager'||wrist||d.view==='arm'||d.sail||d.thermo?.012:(d.mote||d.cold) ? .037 : .21
    // The navigation lens sits centimetres from its target. Seven
    // switches to a 10° telephoto over 50 m away. Use the empty space
    // outside the bounding sphere for depth precision on 4 mm markings.
    if(d.limen?.trim){
       const z=d.limen.command.shipZ
       const exterior=Math.hypot(cam.position.x,cam.position.y)-6.1
       const aft=cam.position.z-z-46.17
       cam.near=Math.max(cam.near,Math.min(.538,Math.max(exterior,aft)))
    }
    if(d.tern)cam.near=Math.max(cam.near,Math.min(1.26,cam.position.length()-9.44))
    const earthLens=d.view==='sunrise'&&d.focus==='meridian'&&d.meridian!=null&&
      !d.preview&&!d.formation&&!d.tern&&!d.kite&&!d.limen&&!d.palisade&&!d.echo&&!d.cross
    cam.fov=photo?lens.fov:earthLens&&!flight?meridianZoom(currentFov,cam.position.distanceTo(controls.target)):currentFov
    cam.setViewOffset(w,h,(surface?.offsetX||0)-x,(surface?.offsetY||0)-y,w,h)
    cam.updateMatrixWorld(true)
    if(!surface&&!photo&&d.palisade?.prime&&flagship?.palisade)primeMarkers(d.palisade,cam,w,h)
    if(!surface&&!photo&&d.limen?.trim?.camera===2&&d.limen.rail&&!d.limen.clean){
      const scope=document.querySelector('.trGlass')
      if(scope){
        // Project a fixed datum on the receiver independently from the
        // travelling camera. A true zero makes the two reticles coincide.
        const aim=boresight.set(0,2.566,nose+d.limen.command.z).project(cam)
        scope.style.transform=`translate(${.5*w+x}px,${.5*h+y}px)`
        scope.lastElementChild.style.transform=`translate(${aim.x*w*.5-x}px,${-aim.y*h*.5-y}px) rotate(45deg)`
      }
    }
    globe?.(d,t,cam,w,h)
    const solarTarget=movie?.day??d.day??1
    light=d.exhibit||d.reduce||movie||d.preview||photo?solarTarget:mix(light,solarTarget,1-Math.exp(-dt*3.95))
    const twilight=ship?1-ship.v:0
    const depth=d.mote?3.954:d.eva?2.36:d.roof?4.711:d.seed?3.48:closePanel?2.17:d.echo?.link?.optic?13.7:land?9.67:d.tern?9.48:d.limen?.trim?21:d.limen?.camera===4?24:d.limen?9.34:d.cross?9.67:closeRelay||d.kite?12.6:ship?75:d.view==='rendezvous'?58:48
    // The ground telescope and aft deck share a 9.67 m shadow extent
    // but require different surface offsets. A cut can keep the projection.
    sun.shadow.normalBias=d.mote?.00123:d.eva?.0011:d.roof?.0013:d.seed?.0015:closePanel?.0017:land?.004:(d.tern||d.cross||d.kite||d.limen||closeRelay)?.006:.024
    sun.shadow.bias=d.mote?-.0000035:d.eva?-.0000031:d.roof?-.000004:d.seed?-.0000043:closePanel?-.0000036:land?-.000016:(d.tern||d.cross||d.kite||d.limen||closeRelay)?-.000027:-.000105
    if(sun.shadow.camera.right!==depth){
      Object.assign(sun.shadow.camera,{left:-depth,right:depth,top:depth,bottom:-depth,near:5,far:282})
      sun.shadow.camera.updateProjectionMatrix()
    }
    sun.target.position.copy(ship?ship.look:origin)
    if(d.view==='rendezvous')sun.target.position.z=25
    sun.position.set(...(ship?[102,54,-34]:d.bus!==undefined?[0,112,-.0001]:[38,98,-42])).add(sun.target.position)
    sun.intensity=(4.18+twilight*1.7)*light
    sun.color.setHex(ship&&twilight>.2?0xffb478:0xffead2)
    blue.position.set(-4,-2,3)
    blue.intensity=.55+.69*light
    edge.intensity=.035+(armMode?1.18:1.85)*light
    fill.intensity=.28+.12*light
    scene.environmentIntensity=.37+light*.51
    renderer.toneMappingExposure=(photo?lens.exposure:1)*(ship?.94:1.01)
    renderer.shadowMap.autoUpdate=!newHull
    edge.position.copy(normalRim)
    edge.color.setHex(0xffa55d)
    if(ship){
      sun.position.set(82,12+42*ship.v,-74).add(ship.look)
      sun.intensity=3.21+1.17*ship.v
      sun.color.setRGB(1,.433+.359*ship.v,.147+.525*ship.v)
      blue.position.set(-2,2,3)
      blue.intensity=.382+.701*ship.v
      edge.position.set(-17,5,-22)
      edge.intensity=.597+.643*ship.v
      fill.intensity=.25
      scene.environmentIntensity=.287+.389*ship.v
      renderer.toneMappingExposure=.938
    }
    let flareAxis=null,visibility=0
    if(land&&d.echo.link?.optic){
      const direction=echo.uniforms.dawnAxis.value
      const frame=targetSky(d.echo,direction)
      horizon.set(frame,0,1,d.quality,lens,true)
      sun.target.position.copy(origin)
      sun.position.copy(direction).multiplyScalar(115)
      sun.intensity=5.27
      sun.color.setHex(0xffe3bf)
      blue.position.copy(frame.up).multiplyScalar(-12)
      blue.intensity=1.191
      fill.intensity=.318
      edge.position.set(-4.48,3.1,1.77)
      edge.color.setHex(0x75aaff)
      edge.intensity=.55
      scene.environmentIntensity=.46
      renderer.toneMappingExposure=1.056
      renderer.shadowMap.needsUpdate=requireDepth('sunrise',true,'optic/'+shadowKey(d,direction),groundChange||flier,!!sun.shadow.map)
    }else if(land){
      const {direction,ratio}=echo.light(scene,renderer,rig,photo?lens.exposure:1)
      flareAxis=direction;visibility=ratio*.194
      renderer.shadowMap.needsUpdate=requireDepth('sunrise',true,'echo/'+shadowKey(d,direction),groundChange,!!sun.shadow.map)
    }else if(newHull){
      let ratio=light
      const phase=d.kite&&!photo?bound((d.kite.frame-1)/720):movie?.phase??d.phase??.794
      if(workZone){
        const actual=d.berth.trial&&!photo&&!d.reduce
        const tilt=photo?lens.tilt:0
        const frame=actual?orbitFrame(d.berth.trial.minute,tilt,d.berth.ground??true):constructionFrame(light,tilt)
        if(actual){frame.longitude-=(d.berth.trial.orbit??0)*22.5;d.bus=frame.roll;ratio=contactLight(frame)}
        const direction=horizon.set(frame,0,ratio,d.quality,lens,true)
        flareAxis=direction;visibility=ratio
        sun.position.copy(direction).multiplyScalar(115)
        sun.intensity=(actual?3.59:5.83)*ratio
        sun.color.setHex(actual?0xffe8d0:0xffcb98)
        blue.position.set(-14,7,12)
        blue.intensity=actual?.667+.105*ratio:.361+.411*light
        edge.position.set(-17,13,-11)
        edge.intensity=actual?.219+1.037*ratio:.047+1.209*light
        fill.intensity=actual?.287-.079*ratio:.169+.039*light
        scene.environmentIntensity=actual?.329+.154*ratio:.217+.266*light
        renderer.toneMappingExposure=(photo?lens.exposure:1)*(actual?1.203-.258*ratio:.967)*incidentMeter(cam,direction,ratio*(actual?.375:.669))
      }
      if(service&&armMode&&!d.preview&&d.day>.9){
        const frame=assemblyFrame(photo?lens.tilt:0)
        const workDawn=.786
        const direction=horizon.set(frame,.264,workDawn,d.quality,lens)
        ratio=solarDisc(workDawn);flareAxis=direction;visibility=ratio
        firstLightRig(scene,renderer,rig,direction,frame,ratio,false,
          (photo?lens.exposure:1)*incidentMeter(cam,direction,ratio*.542))
      }else if(service){
        const tilt=photo?lens.tilt:0
        const terminal=Number.isFinite(d.orbitTime)&&d.view==='live'&&!d.reduce
        const day=d.orbitTime<55||d.orbitTime>=90?1:0
        const live=terminal&&(!photo||d.day===day)
        const frame=live?orbitFrame(d.orbitTime,tilt,d.ground??true):serviceFrame(d.day,tilt)
        if(live)d.bus=(d.bus??0)+frame.roll
        ratio=live?contactLight(frame):light
        const direction=horizon.set(frame,0,ratio,d.quality,lens,true)
        flareAxis=direction;visibility=ratio
        passRig(scene,renderer,rig,direction,frame,ratio,
          (photo?lens.exposure:1)*incidentMeter(cam,direction,ratio*.412))
      }
      if(d.thermo){
        const frame=orbitFrame(d.thermo.minute,0,false)
        ratio=contactLight(frame);d.bus=0
        const direction=horizon.set(frame,0,ratio,d.quality,lens,true)
        flareAxis=direction;visibility=ratio
        passRig(scene,renderer,rig,direction,frame,ratio,incidentMeter(cam,direction,ratio*.412))
      }else if(dawn&&d.cross){
        const c=d.cross
        const pose=crossSky(c)
        const frame=c.studio?pose.frame:pose
        sun.target.position.set(0,.44,c.bearing?-24.75:-29.28)
        const direction=horizon.set(frame,c.studio?pose.azimuth:0,c.studio?phase:1,d.quality,lens,!c.studio)
        ratio=c.studio?solarDisc(phase):1
        flareAxis=direction;visibility=ratio
        if(c.studio){
          firstLightRig(scene,renderer,rig,direction,frame,ratio,false,
            (photo?lens.exposure:1)*incidentMeter(cam,direction,ratio))
          sun.position.add(sun.target.position)
          if(c.bearing){
            edge.position.set(12,-21,23)
            edge.color.setRGB(1,.789,.603)
            edge.intensity=ratio*2.14+.267
            blue.intensity*=.772
            fill.intensity+=.153
            scene.environmentIntensity+=.051
          }
          edge.intensity+=.739*(1-ratio)
          fill.intensity+=.152
          scene.environmentIntensity+=.13+.143*(1-ratio)
          renderer.toneMappingExposure*=1.022+.196*(1-ratio)
        }else passRig(scene,renderer,rig,direction,frame,ratio,incidentMeter(cam,direction,.368))
      }else if(dawn&&d.survey){
        const frame=surveySky(d.survey)
        const direction=horizon.set(frame,0,1,d.quality,lens,true)
        ratio=1;flareAxis=direction;visibility=1
        firstLightRig(scene,renderer,rig,direction,frame,1,false,incidentMeter(cam,direction,1))
      }else if(dawn){
        const {frame,azimuth}=d.mote?mimoSky(photo?lens.tilt:0):d.eva?.mimo?toolSky(photo?lens.tilt:0):d.eva&&eva?evaSky(photo?lens.tilt:0):d.roof&&rooftop?railSky(photo?lens.tilt:0):d.seed&&seed?seedSky(photo?lens.tilt:0):d.gantry?gantrySky(photo?lens.tilt:0):d.cupola?cockpitSky(cam.aspect,photo?lens.tilt:0):d.tern&&tern?ternSky(cam.aspect,d.tern.tilt):d.limen?limenSky(cam.aspect,d.limen.tilt,d.limen.trim):d.formation?groupSky(cam.aspect,d.formation.tilt):movie?.celestial?movie.celestial:d.kite?kiteSky(cam.aspect,photo?lens.tilt:0):d.sail?sailFrame(d.sail.trim,cam.aspect):dawnFrame(home,cam.aspect,photo?lens.tilt:0)
        const direction=horizon.set(frame,azimuth,phase,d.quality,lens)
        if(d.focus==='meridian'&&meridianTracks[d.meridian]){
           const {lon,lat}=meridianTracks[d.meridian]
           horizon.uniforms.subpoint.value.set(lon,lat)
        }
        ratio=solarDisc(phase);flareAxis=direction;visibility=ratio
        firstLightRig(scene,renderer,rig,direction,frame,ratio,home,(photo?lens.exposure:1)*incidentMeter(cam,direction,ratio))
      }
      if(activeEVA(d)){
         sun.target.position.copy(evaToWorld(vec(0,.09,.654)))
         sun.position.add(sun.target.position)
         edge.position.set(.75,4.26,2.24)
         edge.color.setRGB(1,.489,.258)
         edge.intensity=.481+1.145*ratio
         blue.position.set(.65,-3.72,2.107)
         blue.intensity=.176-.087*ratio
         fill.intensity=.102+.066*(1-ratio)
         scene.environmentIntensity=.183+.047*ratio
         if(d.eva.mimo){
            edge.position.set(-4.12,1.405,-.601)
            edge.color.setRGB(1,.592,.273)
            edge.intensity=.903+.33*ratio
            blue.position.set(2.267,1.113,1.629)
            blue.intensity=1.48
            fill.intensity=.096
            scene.environmentIntensity=.237+.143*ratio
            renderer.toneMappingExposure*=.899
         }
         sun.intensity*=.842
         renderer.toneMappingExposure*=1.043+.521*(1-ratio)
      }
      if(d.roof&&rooftop){
         sun.target.position.copy(carAt(d.roof.command.s))
         sun.position.add(sun.target.position)
         edge.position.set(4.45,3.57,3.97)
         edge.color.setRGB(1,.534,.241)
         edge.intensity=.113+.581*ratio
         blue.position.set(-3.5,3.1,4.47)
         blue.intensity=.286-.115*ratio
         fill.intensity=.128+.043*(1-ratio)
         scene.environmentIntensity=.298+.034*ratio
         sun.intensity*=.796
         renderer.toneMappingExposure*=1.061+.362*(1-ratio)
      }
      if(d.seed&&seed){
         edge.position.set(2.831,1.04,7.323)
         edge.color.setRGB(1,.63,.304)
         edge.intensity=.228+.985*ratio
         blue.position.set(-4.22,-6.41,1.41)
         blue.intensity=.387+.137*ratio
         fill.intensity=.18+.146*ratio
         scene.environmentIntensity=.218+.129*ratio
         renderer.toneMappingExposure*=1.094+.29*(1-ratio)
      }
      if(d.gantry){
        edge.position.set(5,9,13)
        edge.color.setRGB(1,.741,.504)
        edge.intensity=.303+.86*ratio
        blue.position.set(-7.47,3.33,5.24)
        blue.intensity=.447+.331*ratio
        fill.intensity+=.133
        scene.environmentIntensity+=.136+.069*(1-ratio)
        renderer.toneMappingExposure*=1.024+.219*(1-ratio)
      }
      if(closePanel){
         sun.target.position.copy(flagship.palisade.root.position)
         sun.position.add(sun.target.position)
         edge.position.set(8.16,6.2,-2.68)
         edge.intensity=.239+1.79*ratio
         edge.color.setRGB(1,.692,.416)
         blue.position.set(3.551,-3.315,1.678)
         blue.intensity=.433-.094*ratio
         scene.environmentIntensity=.227+.211*ratio
         fill.intensity=.173+.09*(1-ratio)
         renderer.toneMappingExposure*=1.04+.296*(1-ratio)
      }
      if(tern&&d.tern){
        edge.position.set(-7.67,3.42,2.151)
        edge.color.setRGB(1,.594,.268)
        edge.intensity=.332+1.729*ratio
        blue.position.set(3.14,-3.237,1.116)
        blue.intensity=.557-.173*ratio
        fill.intensity=.197+.109*ratio
        scene.environmentIntensity=.25+.146*ratio
        renderer.toneMappingExposure*=1.082+.233*(1-ratio)
      }
      if(d.limen){
        sun.target.position.set(0,0,32.62)
        sun.position.add(sun.target.position)
        edge.position.set(9,5.07,4.89)
        edge.color.setRGB(1,.646,.378)
        edge.intensity=.16+1.85*ratio
        blue.position.set(-4.72,-2.02,2.13)
        blue.intensity=.599-.246*ratio
        fill.intensity=.162+.073*(1-ratio)
        scene.environmentIntensity=.27+.097*ratio
        renderer.toneMappingExposure*=1.056+.379*(1-ratio)
      }
      if(closeRelay){
        sun.target.position.copy(closeRelay.position)
        sun.position.add(closeRelay.position)
      }
      if(movie?.celestial||d.formation){
        const dark=1-ratio
        edge.intensity+=.464*dark
        blue.intensity+=.318*dark
        scene.environmentIntensity+=.107*dark
        renderer.toneMappingExposure*=1+.48*dark
      }
      if(d.kite){
        // At release the tender fills the shadow side. Fade work lights
        // out as the sun clears the limb, retaining the blue Earth return.
        const dark=1-ratio
        blue.position.set(-4.7,2.13,-2.31)
        blue.intensity=.628+.279*dark
        edge.position.set(4.1,2.14,2.16)
        edge.intensity=1.458-.727*dark
        edge.color.setRGB(1,.551+.26*dark,.309+.358*dark)
        fill.intensity=.224+.062*dark
        scene.environmentIntensity=.367+.081*dark
        renderer.toneMappingExposure*=1.068+.47*dark
      }
      if(d.mote){
        const centre=moteCenter(d.mote)
        sun.position.sub(sun.target.position).add(centre)
        sun.target.position.copy(centre)
        edge.position.set(-4,2.85,-4.33)
        edge.color.setRGB(1,.648,.394)
        edge.intensity=.48+ratio*1.051
        blue.position.set(-2.78,-1.47,3.61)
        blue.intensity=.587-.162*ratio
        fill.intensity=.214+.046*(1-ratio)
        scene.environmentIntensity=.469+.243*ratio
        renderer.toneMappingExposure*=1.018+.229*(1-ratio)
        if(slate(d.mote)){
          blue.position.set(-1.77,1.59,3.871)
          blue.intensity=.671
          edge.position.set(2.762,1.145,2.76)
          edge.intensity=1.021
          edge.color.setRGB(1,.839,.672)
        }
      }
      worldSun.subVectors(sun.position,sun.target.position)
      const dynamic=flagship.adjust(movie?.gears?{...d,...movie.gears}:d,t,dt,worldSun,ratio)
      if(d.story?.mark&&!surface&&!photo)guides(d.story,cam,flagship.batches,w,h)
      const optical=flagship.cross?.update(d,t,cam)
      const trackingLand=tide?.update(movie?.celestial?{...d,phase}:d,cam)
      shipyard?.update(d,t)
      const turning=flagship.vernier?.update(d,cam)
      const refreshed=flagship.palisade?.update(d,cam)
      const rolled=rollers?.update(d,cam,shipyard)
      const fluid=junction?.update(d,cam)
      const drawer=cabinet?.update(d,cam)
      const moving=inspector?.update(d)
      renderer.shadowMap.needsUpdate=requireDepth(d.view,ratio>0,(closePanel?'service/':'')+shadowKey(d,worldSun),changedEva||changedRoof||changedSeed||changedVisitor||refreshed||flier||dynamic||optical||turning||trackingLand||moving||drawer||fluid||rolled,!!sun.shadow.map)
    }else requireDepth.invalidate()
    if(sat.root.visible){
      sat.update(t,{...d,sunlit:solarTarget,day:light,load:d.load/100})
      arm?.(d,t,dt)
      eyes?.(d,t)
      for(const {i,s,light:l} of beacons){
        l.material.opacity=(.32+.57*(1-light))*(.54+.44*Math.sin(4*t+i*.5+s))
        if((d.failed||d.single&&s>0)&&i===6){l.material.color.setHex(0xff400d);l.material.opacity=.85+.15*Math.cos(t*8)}
        else l.material.color.setHex(0x70d6ff)
      }
    }
    const m=mobile()
    skySettings.level=isMap?-1.97:ship?mix(-1.1,.21,ramp(7,21,d.launch.time)):home?(m?.22:-.01):armMode?.07:m?.31:.19
    skySettings.roll=photo?lens.tilt:home?.245:ship?-.155:.171
    skySettings.x=home?(m?-.31:-.27):ship?.81:m?-.34:-.91
    skySettings.sun=isMap?0:photo?lens.sun:armMode?.49:1
    if(movie)Object.assign(skySettings,movie.sky)
    for(const key in plate)plate[key]=mix(plate[key],skySettings[key],movie?1:isMap||d.reduce||Math.abs(plate.level-skySettings.level)>1?1:k*.78)
    background(t,light,plate)
    // Complete the simulation even while the camera points downrange.
    if(earthLens&&flagship&&surface?.testBehind!==false&&behindStation(cam)){
       flagship.root.visible=false
       renderer.shadowMap.needsUpdate=false
       requireDepth.invalidate()
    }
    if(cabin){
       visibility*=cabin.update(d.cupola,cam,worldSun,visibility)??1
    }
    const cinematic=fx&&(newHull||isPad)&&d.quality>0
    if(eva&&d.eva&&!d.eva.mimo)eva.reflect(renderer,cabinet,d.eva,d.quality)
    const wet=land?!d.echo.link?.finder&&echo.wet(scene,renderer,cam,d.quality):ship?.near&&ship.wet(scene,renderer,cam,[background.mesh,ship.sky],d.quality)
    let metrics
    if(cinematic){
      let plate
      if(photo){
        lens.day=d.day;lens.phase=d.phase
        plate=back.next(cam,lens,horizon.uniforms,cam.position.distanceTo(controls.target),canvas.width,canvas.height,!!job)
        if(job){
          plate.start=job.done
          job.done=plate.end=Math.min(plate.count,plate.start+job.batch)
          job.total=plate.count
        }
      }
      metrics=fx.render(scene,cam,d.quality,flareAxis,visibility,photo?lens.sun:1,plate)
    }
    else {
      fx?.release()
      renderer.render(scene,cam)
      metrics=renderer.info.render
    }
    if(dt>0)panel(now,d,metrics.calls+(wet?.calls||0),metrics.triangles+(wet?.triangles||0),!!cinematic)
  }
  resize()
  if(!surface)window.addEventListener('resize',resize)
  function preset(key){
    if(!photo||!lens.supported||printing)return
    if(read().cupola&&/^cupola[0-7]$/.test(key)){
       fit(true);x=y=gx=gy=0
       Object.assign(lens,{diameter:0,fov:Math.round(currentFov),distance:0,point:null})
       back.reset();return
    }
    const antenna=echo&&read().echo&&/^echo[0-9]$/.test(key)
    const bearing=read().cross?.bearing
    const servicePanel=read().palisade&&/^palisade[0-7]$/.test(key)
    const freighter=read().tern&&/^tern[0-7]$/.test(key)
    const airlock=read().limen&&/^limen[0-7]$/.test(key)
    const tangent=read().cross?.studio&&/^tangent[0-7]$/.test(key)
    const grouped=read().formation&&/^formation\d+$/.test(key)
    if(servicePanel||freighter||airlock||tangent||grouped||antenna||kite&&read().kite&&/^kite[0-7]$/.test(key)){
      const i=grouped?+key.slice(9):+key.slice(-1)
      const {pos,look,fov}=servicePanel?plateShot({...read().palisade,camera:i,rail:false},cam.aspect,true):freighter?ternShot({...read().tern,camera:i,rail:false},cam.aspect,true):airlock?limenShot({...read().limen,camera:i,rail:false},cam.aspect,true):tangent?crossShot({...read().cross,camera:i,rail:false,frame:Math.max(1,read().cross.frame)},w,h,true):grouped?groupShot({...read().formation,camera:i,rail:false},cam.aspect,true):antenna?echoShot({...read().echo,camera:i,rail:false},cam.aspect,true):kiteShot({camera:i},cam.aspect,true)
      controls.enableDamping=false;controls.update()
      if(bearing)limitCloseup(i,look)
      cam.position.copy(pos);controls.target.copy(look);controls.update();controls.enableDamping=true
      x=y=gx=gy=0;flight=null
      Object.assign(lens,{diameter:bearing||airlock?0:tangent?[0,32,32,32,32,0,32,32][i]:grouped?0:antenna?[0,32,32,32,0,80,32,0,32,0][i]:[32,32,32,80,80,32,0,0][i],fov:bound(Math.round(fov),bearing?10:18,75),distance:0,point:null})
      back.reset();render(performance.now(),0)
      const sample=focusAt(.5,.5)
      if(sample<0)lens.distance=0
      lens.point=null;back.reset()
      return
    }
    if(!frames[key])return
    const [focus,,diameter,point,exposure,fov,eye,to]=frames[key]
    const {pos,look}=dawnShot(focus,cam.aspect,null,true)
    if(eye){
      pos.set(...eye);pos.z+=nose
      look.set(...to);look.z+=nose
      pos.sub(look).multiplyScalar(bound(1.053/cam.aspect,1,1.86)).add(look)
    }
    controls.enableDamping=false;controls.update()
    cam.position.copy(pos);controls.target.copy(look);controls.update()
    controls.enableDamping=true
    x=y=gx=gy=0;flight=null
    Object.assign(lens,{diameter,exposure,fov,distance:0,sun:1,tilt:0})
    back.reset()
    render(performance.now(),0)
    const sample=focusAt(bound(.5+(point[0]-.5)*Math.min(1.16,16/9/cam.aspect)),point[1])
    if(sample===-1)lens.distance=0
    lens.point=null
    back.reset()
  }
  function focusAt(u,v){
    if(!photo||!lens.supported||printing)return
    select.setFromCamera(new T.Vector2(2*u-1,1-2*v),cam)
    const hits=read().cupola&&cabin?select.intersectObjects([cabin.root,flagship.root],true):read().formation&&kite?select.intersectObjects([flagship.root,kite.root,kite.swarm],true):
      select.intersectObject(echo?.root.visible?echo.root:kite?.root.visible?kite.root:flagship.root,true)
    const hit=hits.find(i=>{
      let m=i.object
      if(m===echo?.sky||!m.isMesh||m.material?.visible===false||m.material?.depthWrite===false)return false
      while(m){if(!m.visible)return false;m=m.parent}
      return -i.point.clone().applyMatrix4(cam.matrixWorldInverse).z>=cam.near
    })
    lens.distance=hit?-hit.point.clone().applyMatrix4(cam.matrixWorldInverse).z:-1
    lens.point={u,v}
    return lens.distance
  }
  canvas.addEventListener('pointerdown',e=>{press=e.isPrimary===false||e.button>0?null:[e.clientX,e.clientY,e.pointerId]})
  canvas.addEventListener('pointercancel',()=>press=null)
  canvas.addEventListener('pointerup',e=>{
    const d=read()
    const down=press
    press=null
    if(d.story||d.exhibit||(d.tern||d.limen||d.kite||d.echo||d.cross)&&!photo||d.survey||d.armEye||d.sail||d.mote||d.preview||!down||e.pointerId!==down[2]||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return
    if(photo)return focusAt(e.clientX/w,e.clientY/h)
    if(!['home','tour','deploy','live','yard','lab','sunrise','berth'].includes(d.view))return
    select.setFromCamera(new T.Vector2(e.clientX/w*2-1,-e.clientY/h*2+1),cam)
    if(d.cupola){
       const i=cabin?.pick(select)??-1
       if(i>=0)onSelect('instrument',i)
       return
    }
    if(d.formation&&kite){
      const hits=select.intersectObjects([flagship.root,kite.root,kite.swarm],true)
      const hit=hits.find(({object})=>{
        if(!object.isMesh)return false
        for(let n=object;n;n=n.parent)if(!n.visible)return false
        return true
      })
      if(hit){
        let seat=1
        if(hit.object===kite.swarm){
          const n=hit.instanceId
          seat=2+n+Number(n>=d.formation.index)
        }else if(hit.object.parent===kite.root)seat=d.formation.index+2
        if(seat!==d.formation.camera)onSelect('formation',seat)
      }
      return
    }
    if(d.thermo){
      const k=d.thermo.eye===0?sampleDial(select.ray):-1
      if(k>=0)onSelect('valve',k)
      return
    }
    const hit=select.intersectObject(premium(d)?flagship.root:sat.root,true).find(i=>{
      if(!i.object.userData.system)return false
      let m=i.object
      while(m){if(!m.visible)return false;m=m.parent}
      return true
    })
    if(hit)onSelect(hit.object.userData.system,hit.object.userData.slots?.[hit.instanceId]??hit.object.userData.slot)
  })
  function suspend(e){
    e.preventDefault()
    if(disposed)return
    lost=true;press=null;if(printing)printing.cancel=true
    onDisplay?.('lost')
  }
  function restore(){
    eva?.reset()
    if(disposed)return
    // The browser recreates the WebGL context, but render-to-texture
    // environment maps, multisample attachments and depth are transient.
    try{
      lost=false
      fx?.release()
      echo?.clear()
      scene.environment.dispose()
      scene.environment=environment(renderer)
      if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}
      oldQuality=''
      resize(true)
      if(loaded)onDisplay?.('restored')
    }catch(err){lost=true;console.error(err);onDisplay?.('failed')}
  }
  function dispose(){
    if(disposed||surface)return
    disposed=true
    hardware?.dispose()
    levels?.dispose()
    background.dispose()
    window.removeEventListener('resize',resize)
    canvas.removeEventListener('webglcontextlost',suspend)
    canvas.removeEventListener('webglcontextrestored',restore)
    echo?.clear()
    eva?.dispose()
    horizon.dispose()
    controls.dispose()
    canvas.remove()
    document.getElementById('meter')?.remove()
    renderer.dispose()
  }
  if(!surface){
    canvas.addEventListener('webglcontextlost',suspend)
    canvas.addEventListener('webglcontextrestored',restore)
  }
  const load=surface?.model??model
  const mount={
    cupola(skiff){cabin=cupolaRig(scene,skiff,surface?.createCanvas)},
    relay(swarm,flock){
      if(swarm)kite=flagship.kite=kiteRig(scene,flagship,swarm,horizon.uniforms,flock,surface?.createCanvas)
      if(kite)prepareSelection([...Object.values(kite.batches),kite.swarm].map(batch=>({batch})))
    },
    roof(rover){
      if(rover)rooftop=flagship.roof=railRig(flagship,rover,horizon.uniforms)
      if(rooftop)prepareSelection(rooftop.batches)
    },
    eva(suit){
      if(suit)eva=flagship.eva=evaRig(flagship,suit,horizon.uniforms)
      if(eva)prepareSelection(eva.batches)
    },
    assembly(frame,crane){
      shipyard=flagship.shipyard=berthRig(flagship,frame,surface?.createCanvas,crane)
      if(shipyard.machines)prepareSelection(shipyard.machines.batches)
      prepareSelection(shipyard.batches)
    },
    mimo(unit,keyAsset){inspector=moteRig(flagship,unit,map,horizon.uniforms,keyAsset)},
    transport(r,limen,visitor){
      rocket=flightRig(scene,r,map,surface)
      dock=contact(scene,r,map,flagship,limen)
      tern=flagship.tern=ternRig(scene,r,flagship,visitor,map)
    },
    seed(grain){seed=flagship.seed=seedRig(scene,flagship,grain,horizon.uniforms)}
  }
  // The studio inspects the whole scene graph immediately after assembly.
  // In play, request just the active hardware alongside the common station.
  if(!surface){
    hardware=sceneLoader(load,mount,state=>{
      if(state==='ready'&&!lost){requireDepth.invalidate();fit(true)}
      onDisplay?.('hardware-'+state)
    })
    hardware.preload(read())
  }
  const detail=name=>load(name).catch(()=>null)
  const coat=key=>surface?surface.plates?.[key]:levels?
    levels.add(key,t=>flagship?.coating(key,t)):echoTexture(key).catch(()=>null)
  const station=(name,optional=false)=>{
    const pending=optional?detail(name):load(name)
    if(surface)return pending
    total++
    return pending.then(part=>{
      progress()
      return part
    })
  }
  const studio=surface?Promise.all([
    load('aurora'),load('keel'),load('mimo').catch(()=>load('mote')),detail('kite'),detail('flock'),
    detail('limen'),detail('tern'),detail('cupola'),detail('gantry'),detail('seed'),detail('rail'),detail('eva'),load('mimokey')
  ]):[]
  Promise.all([
    station('arm'),station('sunrise'),station('coldplate'),station('manifold'),station('mandrel'),station('grip',true),station('tide',true),
    surface?.plates?.pacific?load('echo'):null,
    coat('polyimide'),
    station('closed',true),station('crosslink',true),station('vernier',true),station('palisade',true),
    coat('ceramic'),studio,levels?.ready()
  ]).then(([a,hero,cold,loop,tapes,coupler,scope,terminal,sheet,closed,heads,bearing,hoses,ceramic,kit])=>{
    if(disposed)return
    const [r,frame,unit,swarm,flock,limen,visitor,skiff,crane,grain,rover,suit,keyAsset]=kit
    if(surface)mount.cupola(skiff)
    flagship=firstLight(scene,hero,a.clone(true),map,background.uniforms,surface?.createCanvas,coupler,sheet,ceramic)
    // Indexed by local vertices only. Rigid pivots, animated instance
    // matrices and the station attitude are evaluated at pick time.
    if(terminal)echo=flagship.echo=echoRig(scene,terminal,surface.plates.pacific,surface.plates.basalt)
    if(surface)mount.relay(swarm,flock)
    if(scope)tide=flagship.tide=tideRig(flagship,scope,horizon.uniforms)
    rollers=flagship.rollers=addRollers(flagship,tapes)
    if(heads)flagship.cross=crossRig(flagship,heads,horizon.uniforms)
    flagship.vernier=vernierRig(flagship,bearing)
    flagship.palisade=palisadeRig(flagship,hoses)
    prepareSelection(flagship.batches)
    if(surface){
      mount.roof(rover)
      mount.eva(suit)
      mount.assembly(frame,crane)
      mount.mimo(unit,keyAsset)
    }
    cabinet=coldRig(flagship,cold,closed)
    junction=manifold(flagship,loop)
    eyes=opticalHeads(sat.root,a,map,background.uniforms)
    arm=fitArm(sat.root,a,map)
    if(surface){
      mount.transport(r,limen,visitor)
      mount.seed(grain)
    }
    globe=createGlobe(scene,map,planetMaps,surface?.label)
    surface?.assembled(scene,cam,controls,flagship)
    fit(true)
    loaded=true
    ready(true)
    if(levels)requestAnimationFrame(()=>{if(!disposed)levels.refine().catch(e=>console.warn(e))})
  }).catch(error=>{if(!disposed){console.error(error);ready(false)}})
  return {fit,render,resize,lens,dispose,focusAt,preset,retryReceiver:()=>acquireReceiver(true),
    warmInspection(selected){
      if(loaded)return
      warmInspection=selected
      hardware?.preload(selected?{...read(),story:true}:read())
    },
    retryHardware:()=>hardware?.request(read(),true),
    unavailable:()=>lost||disposed||renderer.getContext().isContextLost(),
    photo(v){
      if(printing)printing.cancel=true
      photo=v;gx=gy=0;auto=false;rail=false
      back.reset();fx?.eject()
      controls.enablePan=v
      if(v){
        flight=null
        lens.fov=bound(Math.round(currentFov),read().cross?.bearing?10:18,75)
        lens.supported=hdrPhoto(read())
        lens.samples=0;lens.distance=0;lens.point=null
        controls.enabled=true
      }else fit()
    },
    zoom(d){flight=null;auto=false;rail=false;cam.position.sub(controls.target).multiplyScalar(d).add(controls.target);controls.update()},
    cancel(){if(printing)printing.cancel=true},
    contactPlate(copy){
      if(lost||disposed||printing)return
      const ratio=renderer.getPixelRatio(),q=read().quality
      const edge=Math.min(renderer.capabilities.maxTextureSize,[1680,2500,3120][q])
      const scale=Math.max(ratio,Math.min(edge/Math.max(w,h),Math.sqrt([1750000,3400000,4700000][q]/(w*h))))
      try{
         if(scale>ratio)renderer.setDrawingBufferSize(w,h,scale)
         dirty=true
         render(performance.now(),0)
         return copy(canvas)
      }finally{
         if(scale>ratio){renderer.setDrawingBufferSize(w,h,ratio);dirty=true}
      }
    },
    async capture(progress){
      if(printing||!photo||disposed||lost)return
      const ratio=renderer.getPixelRatio(),q=read().quality
      const top=Math.min([2048,3072,4096][q],renderer.capabilities.maxTextureSize)
      const target=Math.min(top/Math.max(w,h),Math.sqrt([2800000,5500000,9437184][q]/(w*h)))
      const job=printing={done:0,total:0,batch:q===2?4:2}
      const ready=controls.enabled
      controls.enabled=false
      fx?.release()
      try{
        renderer.setDrawingBufferSize(w,h,target)
        do{
          if(job.cancel||lost||disposed)return
          dirty=true
          render(performance.now(),0,job)
          if(renderer.getContext().isContextLost())throw Error('GPU unavailable')
          if(job.done>=job.total)break
          progress?.(job.done/job.total)
          // Stagger the GPU work and keep cancellation accessible.
          await new Promise(resolve=>setTimeout(resolve,8))
        }while(true)
        progress?.(1)
        const width=canvas.width,height=canvas.height
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.975))
        if(job.cancel||lost||disposed)return
        if(!blob)throw Error('Could not encode photo')
        return {blob,width,height,samples:job.total||1}
      }finally{
        printing=null
        if(!disposed){
          controls.enabled=photo?ready:controls.enabled
          fx?.release()
          back.reset()
          renderer.setDrawingBufferSize(w,h,ratio);dirty=true
          if(job.resize)resize(true)
        }
      }
    }
  }
}
