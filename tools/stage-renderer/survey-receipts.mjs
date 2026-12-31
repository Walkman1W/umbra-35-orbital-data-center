import {plotSurvey} from '../../src/survey-plate.js'
import {replay} from '../../src/survey.js'
import {loadImage,createCanvas} from '@napi-rs/canvas'
import {mkdir,writeFile} from 'node:fs/promises'
const [dir='work/receipts']=process.argv.slice(2)
const photo=await loadImage('concepts/25-tidal-delta.png')
const card=createCanvas(1,1)
await mkdir(dir,{recursive:true})
for(const [i,list] of [[3,7,19,29],[11,3,5,15,19,29],[3,7,9,13,25,23,19,29]].entries()){
 const time=replay(i,'',list)
 for(const language of ['zh','en']){
    plotSurvey(card,photo,time,(zh,en)=>language==='zh'?zh:en)
    await writeFile(dir+'/Tide-0'+(i+1)+'-'+language+'.png',card.toBuffer('image/png'))
 }
}
