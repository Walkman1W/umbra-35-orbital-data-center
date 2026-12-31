// Enumerate every minimum gross hardware set. A jumper only affects its
// own cut, so a failing cut dictates the cheapest reinforcement locally.
import {balance,contracts,BRIDGE,referenceStart,price} from '../src/berth.js'
const choose=(n,r,exclude=0)=>{
  const out=[]
  for(let i=1;i<(1<<n);i++)if((i&exclude)===0&&i.toString(2).replaceAll('0','').length===r)out.push(i)
  return out
}
for(const [mode,c] of contracts.entries()){
  const original=referenceStart[mode],pass=[],count={}
  const target=balance(mode,[1,1,+(c.need===3),0,0,0,0]).need
  const pv=choose(7,target.pv,c.pv>=0?1<<c.pv:0)
  const rad=choose(6,target.fin,c.fin>=0?1<<c.fin:0)
  let checked=0
  for(const ai of choose(7,c.need))for(const cell of choose(7,target.battery,ai)){
    for(const panel of pv)for(const fin of rad){
      const design=Array.from({length:7},(_,i)=>((ai>>i)&1)|((cell>>i&1)<<1)|((panel>>i&1)<<2)|((fin>>i&1)<<3))
      const stats=balance(mode,design)
      ++checked
      let distance=0,bad=false
      for(let i=0;i<7;i++){
        if(stats.links[i]?.over){
          const e=stats.links[i]
          if(Math.abs(e.umbra)>c.bus+40||Math.abs(e.daylight)>c.bus+40||Math.abs(e.loop)>c.heat+32){bad=true;break}
          design[i]|=BRIDGE
        }
        const delta=design[i]^original[i]
        distance+=Number(!!(delta&3))+Number(!!(delta&4))+Number(!!(delta&8))+Number(!!(delta&16))
      }
      if(bad)continue
      const mass=design.reduce((n,v)=>n+price(v),0)
      count[mass]=(count[mass]||0)+1
      if(mass<=c.par+3){
        const m=balance(mode,design)
        pass.push({mass,distance,design,max:Math.round(m.worst*100)})
      }
    }
  }
  pass.sort((a,b)=>a.mass-b.mass||a.distance-b.distance||a.max-b.max)
  console.log(JSON.stringify({mode,target,checked,count,first:pass.slice(0,2),easy:pass.sort((a,b)=>a.distance-b.distance||a.mass-b.mass)[0]}))
}
