// Chapters are trimmed in source seconds; the ticks and the declared
// time base must ALWAYS use the actual output clock.
export function metadata(title,points,names,first,last,fps){
 if(points.length!==names.length||!Number.isInteger(fps)||fps<=0||first>=last)throw Error('Invalid chapter sequence')
 const chapters=[';FFMETADATA1','title=UMBRA 35 · '+title,'artist=Flynn Guo','comment=Captured in the original UMBRA 35 engine. Time and formation distances compressed.']
 let count=0
 for(const [i,at] of points.entries()){
   const until=Math.min(last,points[i+1]??last)
   if(until<=first||at>=last)continue
   const start=Math.round((Math.max(first,at)-first)*fps),end=Math.round((until-first)*fps)
   if(start!==count||start>=end)throw Error('Missing or empty chapter at '+i)
   chapters.push('[CHAPTER]','TIMEBASE=1/'+fps,'START='+start,'END='+end,'title='+names[i])
   count=end
 }
 if(!count||count!==Math.round((last-first)*fps))throw Error('Wrong duration')
 return chapters.join('\n')+'\n'
}
