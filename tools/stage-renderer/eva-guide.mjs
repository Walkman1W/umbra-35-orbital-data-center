import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {recorder} from './sequence.mjs'
import {evaFrame,evaStills,evaMovie} from '../../src/eva-shots.js'
const [out,size='1080x608',samples='1',list='-']=process.argv.slice(2)
const tour=list.startsWith('film')
const rows=tour?(list.split(':')[1]||evaStills.join(',')).split(',').map(f=>[f]):list==='-'?[
  ['hero'],['metal',{},.832,null,0],['sky',{},.832,null,-1],
  ['chest',{},.833,[-1.215,.633,1.117,-.16,.425,.596,42]],
  ['head',{},.833,[-1.32,.728,.643,-.125,.709,.754,30.5]],
  ['socket',{},.838,[-.921,.294,.721,-.372,.128,.341,30]],
  ['sole',{},.843,[-.87,-.539,1.747,-.086,-.829,.888,38]],
  ['reverse',{row:1},.876,[2.396,.981,1.989,.18,.042,.591,41]]
]:JSON.parse(await readFile(list,'utf8'))
const [w,h]=size.split('x').map(Number)
await mkdir(out,{recursive:true})
const all=rows.map(([name,...argv])=>tour?evaMovie(+name):evaFrame(...argv))
const r=await recorder(w,h,+samples,t=>all[Math.floor(t)],+samples>1)
const result=[]
try{
 for(let i=0;i<rows.length;i++){
    const [name]=rows[i]
    const started=performance.now()
    await r.capture(out+'/'+name+(+samples>1?'.png':'.jpg'),i)
    const {cam,flagship}=r.game.objects
    if(!flagship.eva)throw Error('No EVA hardware')
    result.push({name,elapsed:performance.now()-started,eye:cam.position.toArray(),angle:cam.fov,metrics:r.game.metrics.at(-1)})
    console.log(name)
 }
 await writeFile(out+'/report.json',JSON.stringify(result,null,2))
}finally{r.release()}
