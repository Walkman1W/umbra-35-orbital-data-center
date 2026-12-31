// Shared manifests for the two optical hops. All rates and tile counts
// are teaching parameters for a fictional multispectral task.
import {replay,record,delivery,jobs} from './survey.js'
export const modes=[
 {id:'HAVEN',name:['港湾晨报','Harbor report'],packets:[29,35],base:[9,10],goals:[23,38,55],bursts:1},
 {id:'SQUALL',name:['云隙接力','Cloud break'],packets:[30,34,42],base:[10,11,12],goals:[42,64,86],bursts:2},
 {id:'NEAP',name:['追逐潮线','Race the tide'],packets:[18,32,30,34],base:[9,15,9,12],goals:[57,87,106],bursts:3}
]
export const kitOK=k=>['','cell','cool','laser'].includes(k)
export function validSurvey(mode,source){
 if(!source||!kitOK(source.kit))return null
 const s=replay(mode,source.kit,source.play)
 return s?.ended&&delivery(s).done.size?record(s):null
}
// A completed strip contributes one point, or two at high resolution.
// All strips are tiled and interleaved across the available relay passes.
// The training buffer has a limit equal to the highest job requirement.
export function supply(mode,survey){
 const quota=modes[mode].packets
 if(!survey)return quota.slice()
 const size=jobs[mode].goals[2]
 return quota.map(n=>Math.floor(n*Math.min(survey.score,size)/size))
}
export function payloadRank(mode,tiles){
 const {base,goals,packets}=modes[mode]
 const total=tiles.reduce((v,r)=>v+r,0),possible=packets.reduce((v,r)=>v+r,0)
 const delivered=tiles.reduce((v,r,i)=>v+Number(r>=base[i]),0)
 const covered=delivered===packets.length
 const stars=covered?goals.filter(g=>total>=g).length:0
 return {covered,delivered,total,possible,stars}
}
