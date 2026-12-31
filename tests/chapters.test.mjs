import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {metadata} from '../tools/stage-renderer/chapters.mjs'
import {sunChapters,sunCuts,firstLightFrame} from '../tools/stage-renderer/firstlight.mjs'
import {patrolChapters,patrolCuts} from '../src/inspection.js'
import {chaptersAt,sequence,previewPose} from '../src/prologue.js'
import {dawnReel} from '../src/shots.js'
test('24 and 60 fps exports and trimmed ranges address the same seconds in MP4 chapters',()=>{
 for(const [points,edits,duration,fps] of [[sunChapters,sunCuts,30,24],[sunChapters,sunCuts,30,60],[patrolChapters,patrolCuts,60,24],[patrolChapters,patrolCuts,60,60],[chaptersAt,sequence,75,24]]){
   for(const [n] of edits)assert.ok(Number.isInteger(n*fps/24))
   for(const [a,b] of [[0,duration],[3.5,duration-1],[5,6],[duration-4,duration]]){
     const body=metadata('clip',points,points.map(String),a,b,fps)
     const markers=[...body.matchAll(/TIMEBASE=1\/(\d+)\nSTART=(\d+)\nEND=(\d+)/g)]
     const times=[a,...points.filter(v=>v>a&&v<b),b].map(v=>v-a)
     assert.deepEqual(markers.map(([,hz,start,end])=>[start/hz,end/hz]),times.slice(1).map((t,i)=>[times[i],t]))
   }
 }
 assert.throws(()=>metadata('Bad edit',[.5],['Title'],0,1,24))
})
test('full sunrise export uses exactly the interactive camera after fitting out all 14 wing tips',()=>{
 for(const aspect of [9/16,16/9,21/9]){
   for(let i=0;i<1800;i+=3){
     const d=firstLightFrame((i+.5)/60)
     assert.deepEqual(previewPose(d,aspect),dawnReel(d.phase,aspect,true))
   }
 }
})
