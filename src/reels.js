// Shared transport. Keep chapter selection, soundtrack, deep links and
// gameplay handoffs on the same immutable time base after a reel change.
import {previewFrame,duration,chaptersAt,sequenceIndex} from './prologue.js'
import {inspectionFrame,patrolDuration,patrolChapters,entrances} from './inspection.js'
import {arcFrame,arcChapters,arcDuration,arcEntrances} from './arc.js'
export const films={
 preview:{poster:'launch',sub:['从发射到组网','Launch to constellation'],title:['任务预演','Voyage'],frame:previewFrame,duration,chaptersAt,track:'voyage',hash:'#flight',log:0},
 inspection:{poster:'mote',sub:['太阳翼、液冷与检修艇','Arrays, cooling & the service craft'],title:['破晓巡检','Dawn patrol'],frame:inspectionFrame,duration:patrolDuration,chaptersAt:patrolChapters,
   entrances,track:'patrol',hash:'#inspection',log:1},
 arc:{poster:'receiver',sub:['从晨昏线到山顶接收站','From orbit to the summit'],title:['光的归途','First Return'],frame:arcFrame,duration:arcDuration,chaptersAt:arcChapters,
   entrances:arcEntrances,track:'arc',hash:'#return',log:3}
}
export const currentFilm=u=>films[u.preview.name]||films.preview
export const startFilm=hash=>Object.keys(films).find(id=>films[id].hash===hash)
export const receiverWait=u=>u.view==='preview'&&u.preview.name==='arc'&&u.receiver&&u.receiver!=='ready'&&
  sequenceIndex(u.preview.time,arcChapters)===5
