// Tactile telemetry in the suit headset, decoupled from the camera.
// Running pitch follows shaft velocity and drops under load on cutoff.
export function motorSignal(s,rate=1){
 if(!s?.go||s.mark)return null
 const slip=s.stage==='slip'
 const reverse=slip&&s.age>=13&&s.age<=81
 const v=reverse?3.11*Math.sin((s.age-13)/68*Math.PI):s.speed
 if(!reverse&&!s.power&&v<.025)return null
 const cutoff=!s.power&&!reverse
 const load=Math.min(1,s.torque/16.2)
 const level=(.018+.043*Math.min(1,v*.245))*(cutoff?.64:1)
 const rpm=Math.min(1,v*.222)
 return {
    speed:v,
    note:Math.max(.681,rate)*(reverse?66+v*39:73+v*47-1.69*s.torque),
    bearing:level*(cutoff?.41:.55+.18*load),
    mesh:level*(cutoff?.097:.213),
    texture:.3+.39*rpm+.27*load,
    hum:level,
    teeth:level*(reverse?.29:cutoff?.081:.162),
    brush:level*(cutoff?.86:reverse?2.88:2.22+load),
    pan:reverse?-.19:.093
 }
}
export function gearNoise(ctx,noise,effects){
 const total=ctx.createGain(),brush=ctx.createBiquadFilter()
 const pan=ctx.createStereoPanner?.()
 if(pan){total.connect(pan);pan.connect(effects)}
 else total.connect(effects)
 brush.type='bandpass';brush.Q.value=2.327
 const rotor=ctx.createOscillator(),teeth=ctx.createOscillator(),carbon=ctx.createBufferSource()
 const bearing=ctx.createOscillator(),mesh=ctx.createOscillator()
 rotor.type='triangle';teeth.type='sine';bearing.type='triangle';mesh.type='triangle'
 carbon.buffer=noise;carbon.loop=true;carbon.connect(brush)
 const gains=[rotor,teeth,brush,bearing,mesh].map(o=>{
   const g=ctx.createGain()
   g.gain.value=0;o.connect(g);g.connect(total)
   return g.gain
 })
 const emitters=[rotor,teeth,carbon,bearing,mesh]
 for(const o of emitters)o.start()
 const follow=(v,n,d=.027)=>v.setTargetAtTime(n,ctx.currentTime,d)
 return {
    update(p){
       follow(rotor.frequency,p.note)
       // Paired tooth tones beat at the difference between pinion and hub.
       follow(bearing.frequency,p.note*.499,.045)
       follow(teeth.frequency,p.note*4.79)
       follow(mesh.frequency,p.note*4.834)
       follow(brush.frequency,460+p.note*4.24*p.texture)
       if(pan)follow(pan.pan,p.pan,.047)
       follow(gains[0],p.hum);follow(gains[1],p.teeth);follow(gains[2],p.brush)
       follow(gains[3],p.bearing);follow(gains[4],p.mesh)
    },
    stop(){
       follow(total.gain,0,.021)
       carbon.onended=()=>{total.disconnect?.();pan?.disconnect?.()}
       for(const o of emitters)o.stop(ctx.currentTime+.184)
    }
 }
}
