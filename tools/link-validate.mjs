// Holdouts for the frozen downlink manifest.
import {writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {run,tapes} from './link-study.mjs'
import {modes,dense,standard,Hz} from '../src/downlink.js'
const tape=[],report={jitter:[],routes:[],variants:[],seed:3502411,trials:128,range:2.5}
let n=report.seed
const draw=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
for(const [mode,task] of modes.entries()){
 const [safe,fast,best]=tapes[mode]
 const group=mode?[safe,fast,best]:[[[119,1]],safe,best]
 report.routes.push(group.map((e,i)=>{
    const p=run(mode,e,{tape:i===2,verify:true})
    assert.equal(p.summary.stars,i+1,JSON.stringify(p.summary))
    if(i===2){
      assert.deepEqual(p.summary.tiles,task.packets)
      tape.push(...p.rows.map(([az,alt,t,id,lock])=>[az,alt,t,id,lock,mode]))
    }
    return {events:e,...p.summary}
 }))
 const sample=[]
 for(let i=0;i<report.trials;i++){
    const events=best.map(([t,k])=>[t?Math.round((t+(draw()*2-1)*report.range)*Hz)/Hz:0,k]).sort((a,b)=>a[0]-b[0])
    const r=run(mode,events,{verify:true})
    sample.push(r.summary.total)
 }
 const count=sample.filter(x=>x>=task.goals[2]).length
 report.jitter.push({mode,count,min:Math.min(...sample),max:Math.max(...sample),sample})
 console.log(mode,count,Math.min(...sample),Math.max(...sample))
 for(const kit of ['','cell','cool','laser']){
    report.variants.push({mode,kit,...run(mode,best,{kit,verify:true}).summary})
 }
}
const protectedTape=tapes[1][2]
const highOnly=protectedTape.filter(e=>e[1]!==standard&&e[1]!==dense||e[0]===0)
report.coding={highOnly:run(1,highOnly,{verify:true}).summary,switch:run(1,protectedTape,{verify:true}).summary}
report.mountChecks=tape.length
writeFileSync(process.argv[2]??'work/experiments/linkHeld.json',JSON.stringify(report,null,2))
writeFileSync(process.argv[3]??'work/linkTape.json',JSON.stringify(tape))
console.log(report.coding.highOnly.total,'vs',report.coding.switch.total,tape.length)
assert.ok(report.coding.highOnly.total<report.coding.switch.total)
assert.ok(report.jitter.every(j=>j.count>report.trials*.7))
