// Offline design study. Generate reproducible keyed task graphs and find
// difficult but soluble starts. This implementation has no runtime dependency.
const banks=[0,1,2,3]
function totals(w,home){
  return banks.map(row=>home.reduce((v,x,j)=>x===row?v+w[j]:v,0))
}
export function minMoves(m,home=m.home,next=0){
  let layer=[[home,next,[]]]
  const visited=new Set()
  let width=1
  for(let depth=0;layer.length;depth++){
    const todo=[]
    for(const [h,from,trace] of layer){
      let p=from
      const loads=totals(m.w,h)
      while(p<m.foil.length&&!loads[m.foil[p]])p++
      const tag=h.join('')+'/'+p
      if(visited.has(tag))continue
      visited.add(tag)
      if(p===m.foil.length&&loads.every(v=>v>0&&v<4))return {depth,trace,visited:visited.size,width}
      for(const i of h.keys())for(const b of banks)if(h[i]!==b&&(m.allow[i]&(1<<b))&&loads[b]+m.w[i]<=4){
        const copy=[...h]
        copy[i]=b
        todo.push([copy,p,[...trace,4*i+b]])
      }
    }
    width=Math.max(width,todo.length);layer=todo
  }
  return {depth:-1,visited:visited.size,width}
}
if(process.argv.includes('--generate')){
 let seed=422126
 const random=n=>((seed=(1664525*seed+1013904223)>>>0)>>>1)%n
 const sets=[
   [[2,2,2,1,1,1,1],[0,1,2,2,0,1,3],[2],3,4],
   [[2,1,2,1,2,1,2,1],[0,0,1,1,2,2,3,3],[1,3],6,8],
   [[3,2,1,2,1,2,1],[0,1,1,2,2,3,3],[3,2,0],10,14]]
 for(const [i,[w,home,foil,lower,upper]] of sets.entries()){
    let n=0
    for(let j=0;j<450&&n<4;j++){
      const allow=home.map((b,k)=>{
        let a=1<<b
        const u=1+(random(4)<(i===0?4:i===1?2:1)?1:0)
        for(let k=0;k<u;k++){
          const free=banks.filter(x=>!(a&(1<<x)))
          a|=1<<free[random(free.length)]
        }
        return a
      })
      const m={w,home,foil,allow}
      const r=minMoves(m)
      if(r.depth>=lower&&r.depth<=upper){
        console.log(i,j,JSON.stringify(allow),JSON.stringify(r));n++
      }
    }
 }
}
