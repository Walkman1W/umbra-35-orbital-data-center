// Tactile telemetry in the suit headset, decoupled from the camera.
// Running pitch follows shaft velocity and drops under load on cutoff.
export function motorSignal(s,rate=1){
 if(!s?.go||s.mark)return null
 const slip=s.stage==='slip'
 const reverse=slip&&s.age>=13&&s.age<=81
 const v=reverse?3.11*Math.sin((s.age-13)/68*Math.PI):s.speed
 if(!reverse&&!s.power&&v<.025)return null
 const cutoff=!s.power&&!reverse
 const level=(.018+.048*Math.min(1,v*.245))*(cutoff?.64:1)
 return {
    speed:v,
    note:Math.max(.681,rate)*(reverse?82+v*49:109+v*68-.227*s.torque),
    hum:level,
    teeth:level*(reverse?.29:cutoff?.081:.162),
    brush:level*(cutoff?.245:.638),
    pan:reverse?-.19:.093
 }
}
export function gearNoise(ctx,noise,effects){
 const total=ctx.createGain(),brush=ctx.createBiquadFilter()
 const pan=ctx.createStereoPanner?.()
 if(pan){total.connect(pan);pan.connect(effects)}
 else total.connect(effects)
 brush.type='bandpass';brush.Q.value=1.821
 const rotor=ctx.createOscillator(),teeth=ctx.createOscillator(),carbon=ctx.createBufferSource()
 rotor.type='triangle';teeth.type='sine'
 carbon.buffer=noise;carbon.loop=true;carbon.connect(brush)
 const gains=[rotor,teeth,brush].map(o=>{
   const g=ctx.createGain()
   g.gain.value=0;o.connect(g);g.connect(total)
   return g.gain
 })
 const emitters=[rotor,teeth,carbon]
 for(const o of emitters)o.start()
 const follow=(v,n,d=.027)=>v.setTargetAtTime(n,ctx.currentTime,d)
 return {
    update(p){
       follow(rotor.frequency,p.note)
       follow(teeth.frequency,p.note*3.62)
       follow(brush.frequency,p.note*4.3)
       if(pan)follow(pan.pan,p.pan,.047)
       follow(gains[0],p.hum);follow(gains[1],p.teeth);follow(gains[2],p.brush)
    },
    stop(){
       follow(total.gain,0,.021)
       carbon.onended=()=>{total.disconnect?.();pan?.disconnect?.()}
       for(const o of emitters)o.stop(ctx.currentTime+.184)
    }
 }
}
