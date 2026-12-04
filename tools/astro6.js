(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));
 try{closeOv()}catch{};pickedHero='ast';heroPick();startMatch(false);render();await W(400);
 const cards=[...G.deck.p.slice(0,6)];UI_VIEW.chooseCard('list-card',tx('choice.title.default','Выбор карты'),cards,true);await W(300);
 const info=document.getElementById('info'),ir=info.getBoundingClientRect(),cs=getComputedStyle(info);
 const vis=(r,c)=>{const t=Math.max(r.top,c.top),b=Math.min(r.bottom,c.bottom),l=Math.max(r.left,c.left),rr=Math.min(r.right,c.right);return Math.max(0,b-t)*Math.max(0,rr-l)/(r.width*r.height||1);};
 const ic={top:ir.top+info.clientTop,bottom:ir.top+info.clientTop+info.clientHeight,left:ir.left,right:ir.right};
 const opts=[...info.querySelectorAll('.astro-inline-option')].map(o=>{const r=o.getBoundingClientRect();const f=[...o.querySelectorAll('b,span,small')].map(x=>parseFloat(getComputedStyle(x).fontSize));return {w:Math.round(r.width),h:Math.round(r.height),visibleFraction:+vis(r,ic).toFixed(2),fonts:f};});
 const sk=info.querySelector('.astro-skip'),skr=sk&&sk.getBoundingClientRect();
 const hdr=[...info.querySelectorAll('.astro-inline>header b,.astro-inline>header span')].map(x=>parseFloat(getComputedStyle(x).fontSize));
 const de=document.scrollingElement;
 return {vw:innerWidth,vh:innerHeight,info:{h:Math.round(ir.height),clientH:info.clientHeight,scrollH:info.scrollHeight,overflowY:cs.overflowY,fontSize:cs.fontSize},
  options:opts,skip:skr?{w:Math.round(skr.width),h:Math.round(skr.height),visibleFraction:+vis(skr,ic).toFixed(2),font:parseFloat(getComputedStyle(sk).fontSize)}:null,headerFonts:hdr,
  docScroll:de.scrollHeight-innerHeight};})()
