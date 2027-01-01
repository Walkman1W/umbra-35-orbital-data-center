import * as THREE from 'three';

// A camera-relative establishing shot. Project NASA's regional Earth mosaics
// onto two concentric spheres and grade the result for a silhouetted vehicle.
// No remote requests or dependence on camera near/far or world scale.
const vertex = /* glsl */`
  varying vec2 frame;
  void main() {
    frame = position.xy;
    gl_Position = vec4(frame, 1.0, 1.0);
  }
`;

const fragment = /* glsl */`
  varying vec2 frame;
  uniform sampler2D surfaceMap;
  uniform sampler2D cityMap;
  uniform sampler2D weatherMap;
  uniform vec3 ready;
  uniform vec2 drift;
  uniform float roll, level, solarX, halo;
  uniform float aspect, day, pixelHeight, renderScale;

  float hash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise2(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1,0)), f.x),
               mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
  }
  float sq(float x) { return x*x; }

  // Sparse subpixel point-spread functions with a nonuniform brightness
  // distribution. In vacuum the stars do not twinkle.
  vec3 stars(vec2 p) {
    vec2 uv = p * 16.0 + 30.0;
    vec2 id = floor(uv);
    float pick = hash(id);
    if (pick > 0.24) return vec3(0);
    vec2 off = vec2(hash(id+13.2),hash(id-25.9));
    vec2 delta = (fract(uv) - (0.13 + 0.74 * off)) * pixelHeight / (32.0 * renderScale);
    float hot = sq(sq(pick / 0.24));
    float rr = dot(delta,delta);
    float spread = 0.45 + hot * 0.41;
    float intensity = exp(-rr/spread) * (0.21 + 0.62*hot)
                    + hot * 0.081 * exp(-rr * 0.072);
    return mix(vec3(0.68,0.82,1),vec3(1,0.93,0.82),off.y) * intensity;
  }

  // Local camera axes point right, upward and forward. The eye is at the
  // origin, lengths in Earth radii. UVs are EPSG:4326, east/right, north/up.
  vec2 geodetic(vec3 local) {
    const float lat = radians(18.8);
    float north = local.y*cos(lat) + local.z*sin(lat);
    float equator = local.z*cos(lat) - local.y*sin(lat);
    vec2 ll = vec2(122.8 + degrees(atan(local.x, equator)), degrees(asin(clamp(north,-1.0,1.0))));
    return (ll + drift - vec2(99.,12.)) / vec2(56.,35.);
  }

  // A synthetic marine deck is available during network loss or decoding.
  vec2 fallback(vec2 uv) {
    vec2 p = uv*vec2(30.,19.);
    p.y += 1.8*sin(p.x*0.7) + noise2(p);
    float w = noise2(p)*0.5 + noise2(p*3.7)*0.3 + noise2(p*14.)*0.2;
    float coast = smoothstep(0.36,0.58,1.0-uv.x+w*0.8-0.42);
    return vec2(coast,smoothstep(0.45,0.76,w));
  }

  void main() {
    vec2 p = vec2(frame.x*aspect,frame.y);
    vec2 screen = mat2(cos(roll),sin(roll),-sin(roll),cos(roll)) * p - vec2(0.,level);
    vec3 ray = normalize(vec3(screen * 0.34433, 1.0)); // Fixed 38° plate
    const float dist = 1.067;
    const float pitch = acos(1.0/dist) - 0.035;
    const vec3 up = vec3(0,cos(pitch),-sin(pitch));
    const vec3 north = vec3(0,sin(pitch),cos(pitch));
    vec3 center = -up * dist;
    float axis = dot(ray,center);
    float miss2 = dist*dist-axis*axis;
    float height = (sqrt(max(miss2,0.0)) - 1.0) * 6371.0;
    float edge = max(0.65,0.62*fwidth(height));
    float arc = exp(-0.61*sq(screen.x - solarX));
    float sunrise = exp(-3.8*sq(screen.x - solarX)) * day;
    float limbSun = smoothstep(0.25,1.,day) * (0.44 + 0.56*arc);

    // Grade in display space, independent of the vehicle's ACES exposure.
    vec3 space = vec3(0.008,0.015,0.033) + vec3(0.009,0.018,0.036)*arc;
    float cloudBand = noise2(p*1.5 + drift * .009)*.43+noise2(p*6.0)*.24+noise2(p*17.)*.18+noise2(p*43.)*.11+noise2(p*140.)*.04;
    float milky = exp(-sq((p.y-.54*p.x-.32+.45*(cloudBand-.5))/.36));
    vec3 color = space + vec3(.055,.076,.112)*milky*smoothstep(.24,.78,cloudBand)*.82;
    if(level < -1.8){
      color+=stars(p+drift*.008)+.39*stars(p*2.09+drift*.009);
      gl_FragColor=sRGBTransferEOTF(vec4(color,1.));
      #include <colorspace_fragment>
      return;
    }
    vec2 sunCenter=vec2(solarX, -.1018-.061*solarX*solarX + .007);
    vec2 sv=screen-sunCenter;
    float rr=length(sv);
    float spec=exp(-7.8*abs(sv.x))*exp(-1.9*abs(sv.y));
    float rising=halo*pow(day,1.5);
    if (height > -edge) {
      color += stars(p + drift * vec2(0.009,0.005)) + .35*stars(p*2.09+drift*.009);
      float h = max(height,0.);
      color += vec3(0.012,0.079,0.18) * (0.22 + limbSun) * exp(-h/79.);
      color += vec3(0.092,0.34,0.62) * (0.29 + limbSun) * exp(-h/23.);
      color += vec3(0.51,0.39,0.26) * limbSun * exp(-h/7.5);
      color += vec3(0.22,0.078,0.04)*sunrise*exp(-h/47.);
      // Diffuse airglow above the nightside limb.
      color += vec3(0.01,0.057,0.056) * (1.-day)*exp(-sq((h-80.)/17.));
    }

    if (height < edge) {
      float mu = sqrt(max(0.,1.-miss2));
      vec3 n = ray * (axis - mu) - center;
      vec2 uv = geodetic(vec3(n.x,dot(n,north),dot(n,up)));
      // Independent elevated shell, about 7 km above sea level.
      vec3 cn = (ray * (axis - sqrt(max(0.,1.0022-miss2))) - center) * 0.9989;
      vec2 cuv = geodetic(vec3(cn.x,dot(cn,north),dot(cn,up)));
      vec2 base = vec2(0.);
      if (min(ready.x, ready.z) < 0.999) base = fallback(uv);
      vec3 map = texture2D(surfaceMap,uv).rgb;
      vec3 film = texture2D(weatherMap,cuv).rgb;
      float clouds = mix(base.y,smoothstep(0.18,0.97,min(film.r,film.b)*0.76+film.g*0.24),ready.z);
      float land = mix(base.x,smoothstep(.017,.114,map.g - 0.54*map.b),ready.x);
      float city = texture2D(cityMap,uv,-0.42).r;
      float urban = texture2D(cityMap,uv,2.6).r;
      // Sun travels below the local tangent as eclipse begins.
      vec3 sun = normalize(vec3(-0.62, mix(-0.50,0.206,day),0.77));
      float sunHeight = dot(n,sun);
      float light = smoothstep(-0.11,0.17,sunHeight);
      float dark = 1.-smoothstep(-0.125,0.005,sunHeight);
      float terminator = exp(-sq(sunHeight/0.064));
      vec3 sea = vec3(0.018,0.106,0.21) + map * vec3(0.08,0.17,0.28);
      float sheen = pow(max(0.,dot(n,normalize(sun-ray))),54.0);
      sea += vec3(0.26,0.34,0.40) * sheen * (1.-land);
      vec3 landColor = vec3(0.068,0.137,0.166) + vec3(0.46,0.42,0.34)*map.grg;
      vec3 ground = mix(sea,landColor,land);
      float offsetMask = texture2D(weatherMap, cuv+vec2(-0.002,0.001)).r;
      ground *= 1.-0.31*offsetMask*ready.z;
      float detail = (film.b - texture2D(weatherMap, cuv+vec2(-.00047,.00067)).b) * ready.z;
      float relief=film.g-texture2D(weatherMap,cuv+vec2(.00155,-.0036)).g;
      vec3 cloudDay = mix(vec3(0.42,0.57,0.73),vec3(.90,.944,.96),clouds) + detail*.31+relief*.18;
      cloudDay += vec3(.26,.12,.03)*sunrise*(.2+.9*spec);
      sea += vec3(.47,.27,.13)*spec*rising;
      vec3 cloudNight = vec3(0.079,0.127,0.187);
      vec3 night = mix(vec3(0.009,0.032,0.067),vec3(0.021,0.052,0.095),land);
      vec3 surface = mix(mix(night,cloudNight,clouds*0.69),
                         mix(ground,cloudDay,clouds),light);
      surface += vec3(0.18,0.082,0.043)*terminator*(clouds*0.84 + 0.14);
      float windows = noise2(uv * vec2(5600.,3500.));
      float cityFlux = smoothstep(0.12,0.97,city) * (0.70 + 0.33*windows)
                     + 0.31 * smoothstep(0.075,0.52,urban);
      if (ready.y < 1.) {
        float coastLights = smoothstep(0.61,0.81,noise2(uv*vec2(102.,80.))) * land;
        cityFlux = mix(coastLights * smoothstep(.69,.98,windows),cityFlux,ready.y);
      }
      cityFlux *= dark * (1.0-0.73*clouds);
      surface += vec3(1.42,0.87,0.41) * cityFlux;
      surface += vec3(.89,.56,.31)*spec*rising*(1.-land)*(.8-.36*clouds);
      surface += vec3(.22,.081,.019)*exp(-1.9*rr)*smoothstep(.28,1.,clouds)*rising;

      float haze = exp(-mu*7.7);
      vec3 hazeColor = mix(vec3(.034,.111,.22),vec3(.23,.59,.93),limbSun);
      surface = mix(surface,hazeColor,haze*0.88);
      surface += vec3(.085,.185,.30)*exp(-mu*3.8)*limbSun;
      surface += vec3(0.46,0.208,0.068)*sunrise*exp(-mu*14.0);
      surface += vec3(0.13,0.093,0.06)*limbSun*exp(-mu*33.0);
      color = mix(color,surface,1.0 - smoothstep(-edge,edge,height));
    }
    // Spectral bloom, a thin photographic streak and an atmospheric solar disc.
    float glint=1.-smoothstep(.017,.021,rr);
    float spoke=pow(abs(cos(atan(sv.y,sv.x)*6.+.6)),20.);
    float streak=exp(-abs(p.y-(sunCenter.y+level-sin(roll)*p.x)/cos(roll))*330.)*exp(-abs(sv.x)*3.5);
    color+=rising*(vec3(1.,.57,.215)*(.49*exp(-rr*4.2)+1.04*exp(-rr*16.)+.14*streak)
        +vec3(1.,.85,.55)*(.52*exp(-rr*34.)+.34*spoke*exp(-rr*15.)+glint));
    color+=.094*vec3(.26,.45,.92)*exp(-abs(sv.y)*17.)*day;
    color+= (hash(gl_FragCoord.xy)-0.5)/160.;
    gl_FragColor = sRGBTransferEOTF(vec4(clamp(color,0.,1.),1.));
    #include <colorspace_fragment>
  }
`;

export function createEarth(scene, camera, renderer, plates=null, levels=null) {
  const uniforms = {
    surfaceMap: {value:null}, cityMap: {value:null}, weatherMap: {value:null},
    ready: {value:new THREE.Vector3()}, drift: {value:new THREE.Vector2()},
    roll:{value:.17},level:{value:0},solarX:{value:-.39},halo:{value:1},day:{value:1}, aspect:{value:camera.aspect}, pixelHeight:{value:900}, renderScale:{value:1}
  };
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader:vertex, fragmentShader:fragment,
    depthWrite:false, depthTest:false, toneMapped:false, fog:false
  });
  const sky = new THREE.Mesh(geometry,material);
  sky.name = 'Earth · East China Sea';
  sky.frustumCulled = false;
  sky.renderOrder = -99999;
  sky.raycast = () => {};
  scene.add(sky);

  let disposed = false;
  const loader = new THREE.TextureLoader();
  const loaded = [false,false,false];
  const slots = ['surfaceMap','cityMap','weatherMap'];
  const textures = ['day','night','weather'].map((name,i) => {
    const install=texture=>{

      if (disposed) { texture.dispose(); return; }
      // Shader samples native image code values and applies a single grade.
      texture.colorSpace = THREE.NoColorSpace;
      texture.anisotropy = Math.min(4,renderer.capabilities.getMaxAnisotropy());
      uniforms[slots[i]].value = texture;
      loaded[i] = true;
    }
    if(plates?.[name]){install(plates[name]);return plates[name]}
    if(levels){levels.add(name,install);return null}
    return loader.load(window.orbitAssets?.[name]||'./earth/'+name+'.jpg',install,undefined,()=>{loaded[i]=false})
  });

  let previous = -1;
  const drift = uniforms.drift.value;
  const ready = uniforms.ready.value;
  const bearing0 = Math.atan2(46,67);
  function update(t,day,skyView={}) {
    const dt = previous < 0 ? 0 : THREE.MathUtils.clamp(t-previous,0,0.1);
    previous = t;
    for (let i=0;i<3;i++) if (loaded[i]) {
      ready.setComponent(i,Math.min(1,ready.getComponent(i) + Math.max(dt*2.8, 0.055)));
    }
    uniforms.day.value = THREE.MathUtils.clamp(day,0,1);
    uniforms.aspect.value = camera.aspect;
    uniforms.roll.value=skyView.roll??.17;
    uniforms.level.value=skyView.level??0;
    uniforms.solarX.value=skyView.x??-.32;
    uniforms.halo.value=skyView.sun??1;
    uniforms.pixelHeight.value = renderer.domElement.height;
    uniforms.renderScale.value = renderer.getPixelRatio();
    // A bounded pan keeps the camera inside the mapped regional plate.
    const bearing = Math.atan2(camera.position.x,camera.position.z)-bearing0;
    drift.set(1.65*Math.sin(bearing)+1.2*Math.sin(t*.012),
              1.1*Math.sin(t*.033) + 0.36*(1.-Math.cos(bearing)));
  }
  update.mesh=sky
  update.uniforms=uniforms
  update.dispose = () => {
    disposed = true;
    scene.remove(sky);
    geometry.dispose();
    material.dispose();
    textures.forEach(texture=>texture?.dispose());
  };
  return update;
}
