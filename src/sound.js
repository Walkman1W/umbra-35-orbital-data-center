import {motorSignal,gearNoise} from './eva-motor.js'
import {asset} from './rig.js'

export function sound(get){
  let ctx,main,music,effects,launch,noise,suspension=false
  let chosen='score',active='',cue=null
  const songs=new Map()
  function channel(name){
    if(!songs.has(name)){
      const channel=ctx.createGain()
      channel.gain.value=0
      channel.connect(music)
      const element=new Audio(asset(name,'audio/'+name+'.mp3'))
      element.loop=!['dawn','voyage','patrol','return','arc'].includes(name)
      ctx.createMediaElementSource(element).connect(channel)
      songs.set(name,{channel,element,timer:null})
    }
    return songs.get(name)
  }
  function play(name){
    const entry=channel(name)
    if(cue&&cue.track===name){
      align(entry.element)
      if(!cue.running)return
    }
    entry.element.play().catch(()=>{if(active===name)active=''})
  }
  function align(element){
    if(!cue)return
    // For HTML media a currentTime assignment is asynchronous. Avoid
    // restarting a pending seek every frame, in particular on iOS.
    if(!element.seeking&&Math.abs(element.currentTime-cue.seconds)>(cue.running?.24:.035)){
      try{element.currentTime=cue.seconds}catch{}
    }
    if(element.playbackRate!==cue.rate)element.playbackRate=cue.rate
    if(!cue.running&&!element.paused)element.pause()
  }
  function follow(seconds,running,rate=1,track='dawn'){
    if(seconds==null){cue=null;return}
    cue={seconds,running,rate,track}
    if(chosen!==track||active!==track)return theme(track,true)
    if(!ctx||!get().audio||suspension)return
    const {element}=songs.get(track)
    align(element)
    if(running&&element.paused)play(track)
  }
  function theme(name,restart=false){
    if(cue&&name!==cue.track)cue=null
    chosen=name
    if(!ctx||!get().audio||suspension||!restart&&active===name)return
    active=name
    const time=ctx.currentTime
    const pick=channel(name)
    for(const [song,entry] of songs){
      const {channel,element}=entry
      clearTimeout(entry.timer)
      const value=song===name?1:0
      channel.gain.cancelScheduledValues(time)
      channel.gain.setTargetAtTime(value,time,name==='dawn'?.28:.56)
      if(!value)entry.timer=setTimeout(()=>{if(active!==song)element.pause()},2500)
    }
    if(['dawn','voyage','patrol','return','arc'].includes(name)||pick.element.ended){
      pick.element.playbackRate=cue?.track===name?cue.rate:1
      pick.element.currentTime=cue?.track===name?cue.seconds:0
    }
    play(name)
  }
  function unlock(){
    if(!get().audio)return
    try{
      if(!ctx){
        ctx=new AudioContext()
        main=ctx.createDynamicsCompressor()
        main.threshold.value=-10;main.knee.value=14;main.ratio.value=6
        main.connect(ctx.destination)
        music=ctx.createGain();effects=ctx.createGain()
        music.connect(main);effects.connect(main)
        noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
        let a=noise.getChannelData(0)
        for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
        launch=new Audio(asset('launchSound','audio/launch.mp3'))
        launch.preload='auto'
        ctx.createMediaElementSource(launch).connect(effects)
        update()
      }
      if(ctx.state==='suspended'&&!suspension)ctx.resume().catch(()=>{})
      theme(chosen)
      if(active===chosen&&songs.get(active)?.element.paused&&!suspension&&!songs.get(active).element.ended)play(active)
    }catch{ /* Every timed event has a visual cue. */ }
  }
  function update(){
    const opt=get()
    if(!ctx)return
    music.gain.setTargetAtTime(opt.audio?opt.music*.014:0,ctx.currentTime,.12)
    effects.gain.setTargetAtTime(opt.audio?opt.fx*.007:0,ctx.currentTime,.024)
  }
  function tone(f,end,duration,gain,offset=0,shape='sine'){
    if(!ctx||!get().audio)return
    const g=ctx.createGain(),o=ctx.createOscillator(),at=ctx.currentTime+offset
    o.type=shape
    o.frequency.setValueAtTime(f,at);o.frequency.exponentialRampToValueAtTime(end,at+duration)
    g.gain.setValueAtTime(.00001,at)
    g.gain.exponentialRampToValueAtTime(gain,at+.012)
    g.gain.exponentialRampToValueAtTime(.00001,at+duration)
    o.connect(g);g.connect(effects)
    o.start(at);o.stop(at+duration+.01)
  }
  function hiss(cut,to,span,amount,offset=0){
    if(!ctx||!get().audio)return
    const g=ctx.createGain(),filter=ctx.createBiquadFilter(),o=ctx.createBufferSource()
    o.buffer=noise;o.loop=true
    const at=ctx.currentTime+offset
    filter.type='bandpass';filter.Q.value=.77
    filter.frequency.setValueAtTime(cut,at)
    filter.frequency.exponentialRampToValueAtTime(to,at+span)
    g.gain.setValueAtTime(.00001,at);g.gain.exponentialRampToValueAtTime(amount,at+.017)
    g.gain.exponentialRampToValueAtTime(.00001,at+span)
    o.connect(filter);filter.connect(g);g.connect(effects)
    o.start(at);o.stop(at+span+.01)
  }
  let motor=null,motorAt=0
  function wrench(s,rate=1){
    if(!ctx||!motor&&!s)return
    const signal=!suspension&&get().audio&&motorSignal(s,rate)
    if(!signal){
       motor?.stop();motor=null;motorAt=0
       return
    }
    if(ctx.currentTime<motorAt)return
    if(!motor)motor=gearNoise(ctx,noise,effects)
    motor.update(signal)
    motorAt=ctx.currentTime+.012
  }
  const fire=name=>{
    if(!ctx||!get().audio||suspension)return
    switch(name){
      case 'lift':launch.currentTime=0;launch.play().catch(()=>{});break
      case 'hover':tone(1500,1190,.043,.028);break
      case 'puff':hiss(5100,1050,.47,.239);tone(151,56,.38,.105);break
      case 'press':tone(635,298,.112,.096);hiss(2110,1300,.125,.14);break
      case 'tick':tone(920,920,.22,.136);break
      case 'data':tone(990,1024,.071,.016);tone(1320,1314,.075,.012,.04);break
      case 'fade':tone(390,252,.125,.038);break
      case 'pulse':tone(64,51,.78,.118);tone(650,885,.23,.052,.14);break
      case 'alert':for(let i=0;i<2;i++)tone(310,282,.3,.13,i*.26,'triangle');break
      case 'failure':hiss(2200,80,1.8,.35);tone(185,62,1.6,.24);tone(139,74,1.4,.15,.2);break
      case 'zeroTick':tone(1469,1297,.052,.032);break
      case 'zeroBrake':tone(214,70,.462,.116,0,'triangle');hiss(1369,244,.286,.112);break
      case 'zeroJog':tone(667,864,.081,.084);tone(435,426,.105,.067,.25);break
      case 'zeroMotor':tone(136,308,.48,.113,0,'triangle');hiss(389,1795,.227,.065);break
      case 'chuck':hiss(2381,746,.135,.147);tone(377,198,.15,.085,0,'triangle');tone(832,504,.09,.042,.114);break
      case 'ratchet':for(let i=0;i<4;i++){tone(194,123,.091,.082,i*.064,'triangle');hiss(2170,693,.081,.131,i*.064)}break
      case 'servo':hiss(886,1850,.76,.13);tone(198,446,.69,.084,0,'triangle');break
      case 'release':hiss(8700,240,1.23,.42);tone(92,29,1.47,.49);tone(330,81,.32,.27,.076,'triangle');break
      case 'brace':hiss(2190,672,.094,.17);tone(302,121,.12,.129,0,'triangle');tone(189,116,.168,.096,.067);break
      case 'index':hiss(2900,1370,.106,.089);tone(785,783,.191,.061,.008);tone(1047,1047,.33,.054,.089);break
      case 'clamp':for(let i of [0,.16]){hiss(1120,130,.29,.52,i);tone(139,42,.46,.31,i)}tone(931,933,.38,.1,.32);break
      case 'success':
        for(let [i,f] of [146.83,220,330,440,554.37,659.26,880].entries()){
          tone(f,f,2.5,.136-i*.013,i*.106)
          tone(f*.993,f,2,.04,i*.106,'triangle')
        }
        hiss(370,3800,2.1,.17);break
      case 'link':tone(622,622,.28,.091);tone(932,932,.4,.096,.107);break
    }
  }
  return {unlock,fire,update,theme,follow,wrench,
    playhead:()=>active==='dawn'&&!songs.get(active).element.paused?songs.get(active).element.currentTime:null,
    stop(){if(launch){launch.pause();delete launch.dataset.active}},
    pause(paused){
      if(suspension===paused)return
      suspension=paused
      if(!ctx)return
      if(paused){
        ctx.suspend().catch(()=>{})
        if(active)songs.get(active)?.element.pause()
        if(!launch.paused){launch.dataset.active='yes';launch.pause()}
      }
      else if(get().audio){
        ctx.resume().catch(()=>{})
        if(active&&active===chosen&&!songs.get(active).element.ended)play(active)
        else if(chosen!==active)theme(chosen)
        if(launch.dataset.active){delete launch.dataset.active;launch.play().catch(()=>{})}
      }
    }}
}
