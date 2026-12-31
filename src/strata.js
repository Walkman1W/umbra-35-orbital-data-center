// A regional optical column above the spherical surface. X and Y are
// longitude and latitude mapped to the local NASA plate. Red is opacity,
// green is altitude divided by 18 km and blue is a baked low-Sun source.
// Do not rotate the baked source into a different orbit.
export const layers=/* glsl */`
  uniform sampler2D strata;
  uniform float meridian;
  #define STRATA_SAMPLES 10
  vec4 overcast(vec2 site,vec2 slope,float mu,vec2 dx,vec2 dy,vec2 erosion){
    const float dh=17.7/float(STRATA_SAMPLES);
    float tau=0.,light=0.,height=0.,fill=0.;
    float cell=dh*.104/sqrt(.068+mu*mu);
    for(int i=0;i<STRATA_SAMPLES;i++){
       float z=17.7-(float(i)+.58)*dh;
       // The near intersection of the ray and a concentric shell.
       // Evaluate sqrt(a*a+b) - a without cancellation overhead.
       float span=z/6371.;
       float extra=span*(2.+span);
       float depth=extra/(sqrt(mu*mu+extra)+mu);
       vec2 uv=site+depth*slope+erosion*(1.+.061*z);
       // The vertical interval projects onto an elongated footprint.
       // Align a filter axis to its signed difference to avoid banding
       // when one stratum skips over a whole kilometre of terrain.
       vec2 gap=slope*(.921*dh/6371.)*inversesqrt(mu*mu+extra);
       vec2 gx=dx,gy=dy;
       float a0=dot(dx,gap),a1=dot(dy,gap);
       if(abs(a0)>abs(a1))gx+=sign(a0)*gap;
       else gy+=sign(a1)*gap;
       vec3 data=textureGrad(strata,uv,gx,gy).rgb;
       float top=18.*data.g;
       float extent=smoothstep(-.71*dh,.61*dh,top-z);
       float a=extent*data.r*mix(.37,1.,smoothstep(.21,.855,data.r));
       float cover=(1.-tau)*(1.-exp2(-1.442695*cell*a));
       float head=smoothstep(0.,1.28*dh,z-top+1.28*dh);
       light+=cover*(.14+.86*data.b)*(.55+.5*head);
       height+=cover*top;
       fill+=cover*head;
       tau+=cover;
    }
    return vec4(tau,light,height,fill)/vec4(1.,vec3(max(.001,tau)));
  }
`

// The angular differential is measured at the existing 7 km
// intersection. It gives a short, continuous chart at high incidence.
export const sampleDeck=/* glsl */`
      vec4 columns=vec4(0.);
      float rich=meridian*smoothstep(.47,.997,edge)*smoothstep(.044,.129,mu);
      if(rich>0.){
        vec2 delta=(localCloud-uv)*((mu+sqrt(mu*mu+.00221))/.00221);
        vec2 dx=dcx*vec2(6.43,5.14),dy=dcy*vec2(6.43,5.14);
        columns=overcast(uv,delta,mu,dx*.96,dy*.96,fracture*.62);
        float body=max(columns.x,cloud*.26);
        cloud=mix(cloud,body,rich);
        float ridge=clamp((columns.y-.372)*1.23+.05*columns.w,-.33,.52);
        relief=mix(relief,clamp(relief*.53+ridge,-.3,.72),rich*smoothstep(.024,.27,body));
      }
`
export const coastLight=/* glsl */`
      if(rich>0.){
         // Mip the Black Marble pattern in ground, not cloud, coordinates.
         float road=textureGrad(cityMap,uv,dsx*vec2(4.24,3.35),dsy*vec2(4.24,3.35)).r;
         vec2 town=uv*vec2(2560.,1600.);
         float lamps=smoothstep(.162,1.,road);
         vec2 tile=town*vec2(2.05,1.82);
         float clearance=length(dsx*vec2(16457.,8229.))+length(dsy*vec2(16457.,8229.));
         float gain=1.-smoothstep(.47,2.92,clearance);
         float built=dust(.415*town+vec2(39.5,18.));
         float network=smoothstep(.218,.789,dust(.238*town+4.61)+.48*(built-.5));
         float crackle=mix(built*.93+.03,random2(floor(tile)),.206+.372*gain);
         float warmStreet=lamps*lamps*(.012+2.22*pow(crackle,4.))*(.44+.76*network);
         float core=pow(smoothstep(.911,1.,road),3.);
         vec3 amber=vec3(1.24,.456,.076)*warmStreet+vec3(.081,.019,.001)*lights1;
         amber+=vec3(.41,.302,.207)*core*max(crackle-.324,0.)*network;
         glow=mix(glow,amber+glow*.087,rich);
         vec3 navy=mix(vec3(.00031,.0031,.0083),vec3(.0013,.009,.021),land);
         ground=mix(ground,navy+vec3(.002,.127,.182)*map.b*map.b*1.67,rich*dark*.64);
      }
`
export const radiance=/* glsl */`
      if(rich>0.){
        float src=columns.y;
        float high=smoothstep(3.,13.,columns.z);
        float lip=smoothstep(.29,.66,src);
        float skylight=smoothstep(-.209,-.066,altitude+.025*high);
        float bridge=exp(-sq((altitude+.043)/.118));
        float sunset=(.11+visible*.68+.21*twilight)*bridge;
        vec3 under=vec3(.0025,.0089,.022)*(.44+.63*twilight);
        vec3 top=vec3(.025,.047,.088)*(.32+1.21*twilight);
        vec3 cool=mix(under,top,clamp(.36+1.22*relief+.322*src+.094*high,0.,1.36));
        cool*=.94+.213*wave+.215*foam+.48*vapour.x*closeUp;
        float grainy=(.953+.227*(bank-.5)+.38*foam+.23*rough+closeUp*(.68*vapour.x+.47*vapour.y));
        vec3 shine=vec3(.259,.342,.521)*(.184+.438*lip+.372*max(relief,0.))*skylight;
        vec3 side=vec3(1.58,.554,.106)*sunset*(.09+1.43*lip+max(0.,relief)*1.58);
        float vapor=rich*smoothstep(.007,.128,columns.x);
        cloudColor=mix(cloudColor,(cool+shine+side)*max(.36,grainy),.906*vapor);
        ground+=vec3(.31,.083,.008)*sunset*lights1*.14;
      }
`
export const grazingLight=/* glsl */`
      if(rich>0.){
        float width=abs(dot(cross(sunLoc,upLoc),ray));
        beam*=mix(1.,.116+1.17*exp(-13.2*width),rich);
        vec2 shimmer=vec2(uv.x*63.+uv.y*21.,uv.y*98.-uv.x*40.);
        float sheen=.58*dust(shimmer)+.42*dust(shimmer*2.6);
        float angle=.049+.98*smoothstep(-.237,-.045,altitude);
        float glimmer=.18+1.39*smoothstep(.299,.737,sheen);
        silver*=mix(1.,(.39+.94*wave+.65*rough+.69*foam)*glimmer*angle,rich);
        float glare=exp(-width*87.)*smoothstep(-.139,-.043,altitude);
        silver+=.93*waterSpec*glare;
        fire*=mix(1.,.258+1.04*columns.y,rich);
      }
`
export const limb=/* glsl */`
      if(meridian>0.){
        // Spectral edge above the refracted twilight strip.
        float gold=exp(-6.49*arc)*(.36+.64*visible);
        vec3 trace=vec3(.0007,.023,.136)*exp(-sq((sky-13.)/9.34))+
            vec3(.62,.264,.052)*gold*exp(-sq((sky-4.)/4.08));
        color+=meridian*trace*(.32+.67*twilight);
      }
`
