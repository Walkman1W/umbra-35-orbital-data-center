import {plotLink} from '../../src/link-plate.js'
import {linkSession} from '../../src/link-actions.js'
import {tapes} from '../link-study.mjs'
import {advance,command,Hz} from '../../src/downlink.js'
import {defaults} from '../../src/profile.js'
import {replay} from '../../src/survey.js'
import {loadImage,createCanvas} from '@napi-rs/canvas'
import {mkdir,writeFile} from 'node:fs/promises'
const [dir='work/echo-cards']=process.argv.slice(2)
const photo=await loadImage('concepts/25-tidal-delta.png')
const card=createCanvas(1,1)
const p=defaults()
await mkdir(dir,{recursive:true})
for(const [i,list] of [[3,7,19,29],[11,3,5,15,19,29],[3,7,9,13,25,23,19,29]].entries()){
 const tide=replay(i,'',list)
 const c=linkSession(p,i,{s:tide}).link
 const s=c.s
 for(const [sec,k] of tapes[i].at(-1)){
    advance(s,Hz*sec)
    command(s,k)
 }
 advance(s,s.end)
 for(const language of ['zh','en']){
    plotLink(card,photo,c,(zh,en)=>language==='zh'?zh:en)
    await writeFile(dir+'/Echo-0'+(i+1)+'-'+language+'.png',card.toBuffer('image/png'))
 }
}
