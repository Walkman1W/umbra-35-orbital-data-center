const paths={
 power:'M12 2v10M7 4.7a9 9 0 1 0 10 0', chip:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
 film:'M3 8h18v12H3zM3 8L2 5l17-3 1 3zM7 4l3 3m3-4 3 3M10 11v6l5-3Z',
 back:'M20 12H4m7-7-7 7 7 7', home:'m3 11 9-8 9 8v10h-6v-7H9v7H3Z',
 arrow:'M3 12h17m-7-7 7 7-7 7',next:'m9 5 7 7-7 7',prev:'m15 5-7 7 7 7',
 close:'M5 5l14 14M5 19 19 5',check:'m4 12 5 5L20 6',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
 sheet:'M4 6h16M4 12h16M4 18h16',pause:'M8 5v14m8-14v14',play:'M6 4v16l13-8Z',
 reset:'M3 4v6h6M3 10a9 9 0 1 1 2 8',
 focus:'M8 3H3v5m0 8v5h5m8 0h5v-5m0-8V3h-5M9 12h6m-3-3v6',
 up:'M12 21V3M5 10l7-7 7 7',down:'M12 3v18M5 14l7 7 7-7',
 full:'M3 9V3h6M15 3h6v6M3 15v6h6m6 0h6v-6',
 exit:'M3 8h5V3m8 0v5h5M3 16h5v5m8 0v-5h5',
 sound:'M2 9h4l5-5v16l-5-5H2zM15 8c2 2 2 6 0 8m3-11c4 4 4 10 0 14',
 mute:'M2 9h4l5-5v16l-5-5H2zM16 9l6 6m0-6-6 6',
 gear:'M3 6h8m4 0h6M3 18h8m4 0h6M3 12h3m4 0h11M11 4v4h4V4zM6 10v4h4v-4zM11 16v4h4v-4z',
 art:'M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 6M14 8h1',
 camera:'M3 7h5l2-3h5l2 3h4v13H3ZM8 13a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
 station:'M3 9h5v6H3zM16 9h5v6h-5zM10 4h4v16h-4zM2 12h20',
 solar:'M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2',
 moon:'M21 14A9 9 0 0 1 10 3a9.25 9.25 0 0 0 11 11Z',
 lab:'M2 12h5l3-9 4 18 3-9h5',
 thermal:'M12 2v20M3 7l18 10M3 17l18-10M9 4l3 3 3-3M9 20l3-3 3 3',
 cell:'M2 6h17v12H2ZM22 10v4M7 9v6m5-6v6',
 ai:'M5 5h14v14H5ZM9 9h6v6H9ZM8 2v3m4-3v3m4-3v3M8 19v3m4-3v3m4-3v3M2 8h3m-3 4h3m-3 4h3m14 0h3m-3-4h3m-3-4h3',
 laser:'M2 12h20M6 7l5 5-5 5m7-13 8 8-8 8', 
 campaign:'M2 18h3v3H2zM19 3h3v3h-3zM10 10h4v4h-4zM5 18l5-5m4-3 5-5M3 12V4h9m0 16h9v-8',
 arm:'M3 20h8m-6 0 1-4h2l1 4M6 16l-2-8 2-2 4 8-2 2M6 6l9-3 2 3-9 4M16 5l4 5m-1-1-4 4 2 3m2-7 3 3-1 3',
 launch:'M8 15C8 9 13 4 21 3c0 8-6 13-12 13ZM9 10H5l-3 5 6-1m6 1v4l-5 3 1-6M3 21l3-3m10-10h.2',
 yard:'M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5m-9 5v10M7 5l10 5',
 link:'M4 14 2 9l4-3 4 3-2 5ZM16 7l-2-4 4-2 4 2-2 4ZM14 21l-2-4 4-2 4 2-2 4ZM10 9l4-3M8 14l4 3M18 7l-1 8',
 map:'M2.5 12a9.5 9.5 0 1 0 19 0 9.5 9.5 0 1 0-19 0M3 12h18M12 2C6 8 6 16 12 22M12 2c6 6 6 14 0 20',
 info:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 11v5m0-9v.4',
 trophy:'M7 3h10v7a5 5 0 0 1-10 0ZM7 5H3v3q0 4 5 4m9-7h4v3q0 4-5 4M12 15v5m-5 1h10',
 undo:'M3 11l5-5m-5 5 5 5m-5-5h12q6 0 6 7',rotate:'M6 3H3v5h5M4 8a9 9 0 1 1 1 10M12 8v4l3 2',
 orbit:'M5 12a7 7 0 1 0 14 0 7 7 0 1 0-14 0M2 18C-2 12 20 1 22 6S4 23 2 18',
 save:'M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
}
export const ico=name=>'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[name]+'"/></svg>'
export const btn=(action,label,cls='',extra='')=>'<button type="button" data-go="'+action+'" class="'+cls+'" '+extra+'>'+label+'</button>'
export const ib=(action,k,label,cls='')=>btn(action,ico(k),'ib '+cls,'aria-label="'+label+'" title="'+label+'"')
export const brand=`<svg viewBox="0 0 52 46" class="emblem" aria-hidden="true">
  <path d="M41 12A18 18 0 1 0 43 30A16.8 16.8 0 0 1 14 15Q23 1 41 12" fill="currentColor"/>
  <path d="M10 24Q-13 50 28 26T41 11" fill="none" stroke="#ffac66" stroke-width="2"/>
  <circle cx="40" cy="18.4" r="2.9" fill="#ffb775"/></svg>`
export const mark=`<svg class="logotype" role="img" aria-label="UMBRA 35" viewBox="0 0 526 68" fill="currentColor">
  <path d="M1 2H12V43Q12 55 25 55H37Q50 55 50 43V2H61V43Q61 66 37 66H25Q1 66 1 43Z"/>
  <path d="M82 65V2H94L122 39L149 2H161V65H150V19L122 56L93 19V65Z"/>
  <path fill-rule="evenodd" d="M183 2H226Q246 2 246 18Q246 28 237 32Q249 35 249 48Q249 65 227 65H183ZM194 12V28H225Q235 28 235 20T225 12ZM194 38V55H226Q238 55 238 46Q238 38 226 38Z"/>
  <path d="M269 65V2H312Q334 2 334 22Q334 38 318 42L337 65H322L303 42H288L294 32H311Q323 32 323 22Q323 12 311 12H280V65Z"/>
  <path d="M347 65L383 2H394L430 65H417L388 14L360 65Z"/>
  <g fill="#ffac6e">
  <path d="M448 2H479V8L464 30Q483 30 483 47Q483 65 463 65H444V58H463Q475 58 475 47Q475 36 462 36H453V31L469 9H448Z"/>
  <path d="M493 2H525V9H500L499 28H508Q526 28 526 46Q526 65 507 65H490V58H507Q518 58 518 46Q518 35 507 35H491Z"/>
  </g></svg>`
export const pad=n=>('0'+n).slice(-2)
export const number=n=>Number(n).toFixed(1)
// A failing margin must never round to an apparently passing value.
// Tolerances match flight.verdict. Preserve direction for sub-Wh gaps.
export function measured(qty,limit){
  const delta=qty-limit
  const eps=limit===2?1e-9:1e-6
  if(Math.abs(delta)>=.05||Math.abs(delta)<=eps)return number(qty)
  const precise=qty.toFixed(3)
  if(Number(precise)!==limit)return precise
  return (delta<0?'&lt;':'&gt;')+limit
}
export const signed=n=>(n>0?'+':'')+number(n)
export const formatTime=n=>pad(Math.floor(n))+':'+pad(Math.floor((n%1)*60))
export const stars=n=>'<span class="stars" aria-label="'+n+' / 3">'+[1,2,3].map(k=>'<i class="'+(k<=n?'lit':'')+'"></i>').join('')+'</span>'
